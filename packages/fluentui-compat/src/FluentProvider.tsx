import React from 'react';
import {
  useFluent_unstable as useFluent,
  ThemeContext_unstable as ThemeContext,
} from '@fluentui/react-shared-contexts';
import { FluentProvider as OriginalFluentProvider } from '@fluentui/react-components';
import type { FluentProviderProps } from '@fluentui/react-components';
import { isNotProd } from './env';

/**
 * Helper to compare theme objects for equality.
 * Performs a shallow equality check on theme properties to handle cases where
 * callers construct new theme objects whose token values remain identical.
 *
 * @internal
 */
function areThemesEqual(theme1: unknown, theme2: unknown): boolean {
  // Fast path: referential equality
  if (theme1 === theme2) return true;

  // If either is null/undefined, they're not equal unless both are
  if (!theme1 || !theme2) return false;

  // Type guard: ensure both are objects
  if (typeof theme1 !== 'object' || typeof theme2 !== 'object') return false;

  const t1 = theme1 as Record<string, unknown>;
  const t2 = theme2 as Record<string, unknown>;

  const keys1 = Object.keys(t1);
  const keys2 = Object.keys(t2);

  if (keys1.length !== keys2.length) return false;

  for (const key of keys1) {
    if (!Object.prototype.hasOwnProperty.call(t2, key)) return false;
    if (!Object.is(t1[key], t2[key])) return false;
  }

  return true;
}

/**
 * Props accepted by {@link SmartFluentProvider}.
 * Extends Fluent UI's `FluentProviderProps` with an opt-out flag for redundancy skipping.
 *
 * @public
 */
export interface SmartFluentProviderProps extends FluentProviderProps {
  /** Whether to always render the underlying `FluentProvider` even when redundant (useful for testing). */
  forceRender?: boolean;
}

/**
 * A smart `FluentProvider` that detects when it would be redundant relative to
 * an ancestor `FluentProvider` and skips mounting a nested provider instance.
 *
 * Redundancy is detected when a parent theme context already exists and this
 * provider introduces no new `theme`, `dir`, `targetDocument`,
 * `applyStylesToPortals`, `overrides_unstable`, or `customStyleHooks_unstable`.
 *
 * When redundant:
 * - In non-production builds, logs a development warning so redundant wrappers can be cleaned up.
 * - Skips rendering `<OriginalFluentProvider>` to eliminate duplicate React context providers and
 *   CSS variable injection overhead.
 * - If a `ref`, `as` prop, or HTML wrapper props (such as `className`, `style`, `id`, or `data-*`) are
 *   supplied, renders a lightweight wrapper element to preserve DOM semantics; otherwise renders
 *   children directly without an extra wrapper node.
 *
 * @example
 * ```tsx
 * import { SmartFluentProvider } from '@cascadiacollections/fluentui-compat';
 * import { webLightTheme } from '@fluentui/react-components';
 *
 * function App() {
 *   return (
 *     <SmartFluentProvider theme={webLightTheme}>
 *       <MyComponent />
 *     </SmartFluentProvider>
 *   );
 * }
 * ```
 *
 * @public
 */
export const SmartFluentProvider = React.forwardRef<
  HTMLDivElement,
  SmartFluentProviderProps
>((props, ref) => {
  const {
    forceRender = false,
    theme,
    dir,
    targetDocument,
    applyStylesToPortals,
    overrides_unstable,
    customStyleHooks_unstable,
    as: asProp,
    children,
    ...restProps
  } = props;
  const parentContext = useFluent();
  const parentTheme = React.useContext(ThemeContext);

  // Check if this provider would be redundant relative to an existing ancestor provider
  const wouldBeRedundant = React.useMemo(() => {
    if (forceRender) return false;
    // Never redundant when there is no ancestor theme context (even if theme is omitted)
    if (!parentTheme) return false;

    // Redundant only if theme is omitted (inherits parent) or shallow-equal to parentTheme
    if (!theme || areThemesEqual(parentTheme, theme)) {
      const effectiveDir = dir ?? parentContext.dir;
      const effectiveTargetDocument =
        targetDocument ?? parentContext.targetDocument;
      const hasOverrides =
        overrides_unstable != null &&
        Object.keys(overrides_unstable).length > 0;
      const hasCustomStyleHooks =
        customStyleHooks_unstable != null &&
        Object.keys(customStyleHooks_unstable).length > 0;

      return (
        effectiveDir === parentContext.dir &&
        effectiveTargetDocument === parentContext.targetDocument &&
        applyStylesToPortals === undefined &&
        !hasOverrides &&
        !hasCustomStyleHooks
      );
    }

    return false;
  }, [
    forceRender,
    theme,
    parentTheme,
    dir,
    targetDocument,
    applyStylesToPortals,
    overrides_unstable,
    customStyleHooks_unstable,
    parentContext.dir,
    parentContext.targetDocument,
  ]);

  // Warn in non-production builds when a redundant provider is detected
  React.useEffect(() => {
    if (isNotProd() && wouldBeRedundant) {
      console.warn(
        'SmartFluentProvider: This provider appears redundant. ' +
          'It provides the same theme and context as its parent. ' +
          'Consider removing it to improve performance.',
      );
    }
  }, [wouldBeRedundant]);

  if (wouldBeRedundant) {
    const hasWrapperProps =
      asProp !== undefined ||
      ref != null ||
      Object.values(restProps).some((value) => value !== undefined);

    if (hasWrapperProps) {
      const WrapperTag: React.ElementType = asProp ?? 'div';
      return (
        <WrapperTag ref={ref} dir={dir} {...restProps}>
          {children}
        </WrapperTag>
      );
    }

    return <>{children}</>;
  }

  return (
    <OriginalFluentProvider
      ref={ref}
      theme={theme}
      dir={dir}
      targetDocument={targetDocument}
      applyStylesToPortals={applyStylesToPortals}
      overrides_unstable={overrides_unstable}
      customStyleHooks_unstable={customStyleHooks_unstable}
      as={asProp}
      {...restProps}
    >
      {children}
    </OriginalFluentProvider>
  );
});

SmartFluentProvider.displayName = 'SmartFluentProvider';

// Also export the original FluentProvider for cases where the smart behavior isn't wanted
export { OriginalFluentProvider as FluentProvider };

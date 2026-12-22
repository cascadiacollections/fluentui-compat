import React from 'react';
import { ThemeContext_unstable as ThemeContext } from '@fluentui/react-shared-contexts';
import type { ThemeContextValue_unstable } from '@fluentui/react-shared-contexts';

function shallowEqual(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
): boolean {
  const keysA = Object.keys(a);
  if (keysA.length !== Object.keys(b).length) {
    return false;
  }
  return keysA.every(
    (key) =>
      Object.prototype.hasOwnProperty.call(b, key) && Object.is(a[key], b[key]),
  );
}

/** Returns the previous value while the new one is shallowly equal to it. */
function useShallowStable<T extends object | undefined>(value: T): T {
  const ref = React.useRef(value);
  const prev = ref.current;
  const stable =
    prev === value ||
    (prev !== undefined &&
      value !== undefined &&
      shallowEqual(
        prev as Record<string, unknown>,
        value as Record<string, unknown>,
      ))
      ? prev
      : value;
  React.useEffect(() => {
    ref.current = stable;
  });
  return stable;
}

/**
 * Props accepted by {@link FluentThemeConsumer}.
 *
 * @public
 */
export interface FluentThemeConsumerProps {
  /** Override specific theme tokens without creating a full provider. */
  themeOverrides?: Partial<ThemeContextValue_unstable>;
  /** Class name to apply to the wrapper `<div>` element. */
  className?: string;
  /** Children to render with the merged theme context. */
  children: React.ReactNode;
}

/**
 * Lightweight alternative to `FluentProvider` for simple theme token overrides.
 * Use this instead of nesting `FluentProvider` when you only need to override
 * theme context tokens for a subtree.
 *
 * @example
 * ```tsx
 * import { FluentThemeConsumer } from '@cascadiacollections/fluentui-compat';
 * import { webDarkTheme } from '@fluentui/react-components';
 *
 * function SidebarSection() {
 *   return (
 *     <FluentThemeConsumer themeOverrides={webDarkTheme}>
 *       <Sidebar />
 *     </FluentThemeConsumer>
 *   );
 * }
 * ```
 *
 * @public
 */
export const FluentThemeConsumer = React.memo<FluentThemeConsumerProps>(
  ({ themeOverrides, className, children }) => {
    const parentTheme = React.useContext(ThemeContext);

    // An inline themeOverrides object is new on every render. Keep the previous
    // one while its keys and values are the same, so the merged theme (the
    // context value) keeps its identity and consumers do not all re-render.
    const stableOverrides = useShallowStable(themeOverrides);

    // Shallow merge with parent theme
    const mergedTheme = React.useMemo(
      () =>
        stableOverrides ? { ...parentTheme, ...stableOverrides } : parentTheme,
      [parentTheme, stableOverrides],
    );

    // Conditionally provide overridden theme context
    return themeOverrides ? (
      <div className={className} data-theme-override>
        <ThemeContext.Provider value={mergedTheme}>
          {children}
        </ThemeContext.Provider>
      </div>
    ) : (
      <div className={className}>{children}</div>
    );
  },
);

FluentThemeConsumer.displayName = 'FluentThemeConsumer';

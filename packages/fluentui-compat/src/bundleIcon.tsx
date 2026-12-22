import React from 'react';
import { FluentIcon } from '@fluentui/react-icons';

/**
 * Props accepted by a bundled icon component created with {@link bundleIcon}.
 *
 * @public
 */
export interface BundledIconProps extends React.SVGProps<SVGSVGElement> {
  /** Whether to render the filled variant (`true`) or regular variant (`false`, default). */
  filled?: boolean;
  /** Primary fill color forwarded to the underlying Fluent icon. */
  primaryFill?: string;
  /** Optional CSS class name appended to the variant's base icon class. */
  className?: string;
}

const iconFilledClassName = 'fui-Icon--filled';
const iconRegularClassName = 'fui-Icon--regular';

/**
 * Joins a base icon class name with an optional user-provided class name
 * without pulling in `@fluentui/react-components`.
 *
 * @internal
 */
function joinClassNames(base: string, extra?: string): string {
  if (!extra) {
    return base;
  }
  const trimmed = extra.trim();
  return trimmed ? `${base} ${trimmed}` : base;
}

/**
 * Extracts a meaningful display name from a FluentIcon component.
 *
 * @internal
 */
function getComponentName(component: FluentIcon): string {
  const name = component.displayName || component.name || '';
  if (!name || name === 'mockConstructor') {
    return '';
  }
  return name;
}

/**
 * Derives a descriptive `displayName` from the filled and regular icon components.
 *
 * @internal
 */
function deriveDisplayName(
  FilledIcon: FluentIcon,
  RegularIcon: FluentIcon,
): string {
  const filledName = getComponentName(FilledIcon);
  const regularName = getComponentName(RegularIcon);

  if (filledName && regularName) {
    const filledStem = filledName.endsWith('Filled')
      ? filledName.slice(0, -'Filled'.length)
      : '';
    const regularStem = regularName.endsWith('Regular')
      ? regularName.slice(0, -'Regular'.length)
      : '';

    if (filledStem && filledStem === regularStem) {
      return `CompoundIcon(${filledStem})`;
    }
    if (filledName === regularName) {
      return `CompoundIcon(${filledName})`;
    }
    return `CompoundIcon(${filledName}, ${regularName})`;
  }

  if (filledName) {
    return `CompoundIcon(${filledName})`;
  }
  if (regularName) {
    return `CompoundIcon(${regularName})`;
  }
  return 'CompoundIcon';
}

/**
 * Creates an optimized bundled icon component that renders either a filled or regular icon
 * based on the `filled` prop.
 *
 * The returned component is wrapped in `React.memo` and `React.forwardRef`, derives a
 * descriptive `displayName` from the wrapped icon components for React DevTools, and
 * has zero runtime dependency on `@fluentui/react-components`.
 *
 * @example
 * ```tsx
 * import { useRef } from 'react';
 * import { bundleIcon } from '@cascadiacollections/fluentui-compat';
 * import { HeartFilled, HeartRegular } from '@fluentui/react-icons';
 *
 * const HeartIcon = bundleIcon(HeartFilled, HeartRegular);
 *
 * function LikeButton({ isLiked, onToggle }: { isLiked: boolean; onToggle: () => void }) {
 *   const iconRef = useRef<SVGSVGElement>(null);
 *   return <HeartIcon ref={iconRef} filled={isLiked} onClick={onToggle} />;
 * }
 * ```
 *
 * @param FilledIcon - The filled variant of the icon
 * @param RegularIcon - The regular variant of the icon
 * @returns A memoized, ref-forwarding React component that renders the appropriate icon variant
 *
 * @public
 */
export const bundleIcon = (
  FilledIcon: FluentIcon,
  RegularIcon: FluentIcon,
): React.NamedExoticComponent<
  React.PropsWithoutRef<BundledIconProps> & React.RefAttributes<SVGSVGElement>
> => {
  const displayName = deriveDisplayName(FilledIcon, RegularIcon);

  const ForwardedIcon = React.forwardRef<SVGSVGElement, BundledIconProps>(
    (props, ref) => {
      const { className, filled, ...rest } = props;

      return filled ? (
        <FilledIcon
          {...rest}
          ref={ref}
          className={joinClassNames(iconFilledClassName, className)}
        />
      ) : (
        <RegularIcon
          {...rest}
          ref={ref}
          className={joinClassNames(iconRegularClassName, className)}
        />
      );
    },
  );

  ForwardedIcon.displayName = displayName;

  const Component = React.memo(ForwardedIcon);
  Component.displayName = displayName;

  return Component;
};

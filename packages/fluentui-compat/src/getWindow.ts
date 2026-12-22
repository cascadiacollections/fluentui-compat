/**
 * Gets the window object associated with a DOM element.
 * Returns `undefined` if not in a browser environment (SSR-safe).
 *
 * This is a minimal implementation for use with the {@link Async} class
 * and browser-safe utilities, providing cross-environment compatibility.
 *
 * @param element - Optional element to get the owning window from
 * @returns The `Window` object or `undefined` if not in a browser environment
 *
 * @example
 * ```typescript
 * import { getWindow } from '@cascadiacollections/fluentui-compat';
 *
 * const win = getWindow(elementRef.current);
 * const width = win?.innerWidth ?? 0;
 * ```
 *
 * @public
 */
export function getWindow(element?: Element | null): Window | undefined {
  // If we have an element, try to get its owner document's default view
  if (element?.ownerDocument?.defaultView) {
    return element.ownerDocument.defaultView;
  }

  // Fall back to global window if available
  if (typeof window !== 'undefined') {
    return window;
  }

  // Return undefined if not in a browser environment
  return undefined;
}

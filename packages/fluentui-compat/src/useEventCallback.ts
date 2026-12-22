import * as React from 'react';
import { useConst } from './useConst';
import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect';

/**
 * Hook to create a stable event handler that always calls the latest version of the callback.
 *
 * This hook solves the problem where event handlers need access to the latest props/state
 * without causing unnecessary re-renders or re-registrations of event listeners.
 *
 * **Key Features**:
 * - **Stable reference**: The returned callback has a stable identity that never changes
 * - **Fresh values**: Always executes the latest version of the callback with current props/state
 * - **Performance optimized**: Prevents re-renders in child components that depend on the callback
 * - **Type safe**: Full TypeScript support with generic argument and return types
 * - **SSR & React 19 compatible**: Uses {@link useIsomorphicLayoutEffect} for synchronous client updates without SSR warnings
 *
 * **When to use**:
 * - Event handlers that depend on frequently changing props/state
 * - Callbacks passed to memoized child components to prevent unnecessary re-renders
 * - Event listeners attached to window, document, or long-lived DOM elements
 * - Callbacks in `useEffect` dependencies that shouldn't trigger the effect on every change
 *
 * **Implementation Details**:
 * - Uses {@link useIsomorphicLayoutEffect} to keep the callback ref synchronized before browser paint (and falls back to `useEffect` during SSR)
 * - Leverages {@link useConst} for a truly stable wrapper function whose identity never changes
 * - Minimal overhead with no additional dependencies or complex state management
 *
 * @param fn - The callback function to wrap. Can access current props/state when invoked.
 * @returns A stable callback that always invokes the latest version of `fn`.
 *
 * @example
 * ```tsx
 * import { useState } from 'react';
 * import { useEventCallback } from '@cascadiacollections/fluentui-compat';
 *
 * function SearchComponent() {
 *   const [query, setQuery] = useState('');
 *   const [filters, setFilters] = useState({});
 *
 *   // Stable identity across query/filters updates so MemoizedResults won't re-render
 *   const handleSearch = useEventCallback(() => {
 *     performSearch(query, filters);
 *   });
 *
 *   return (
 *     <>
 *       <input value={query} onChange={e => setQuery(e.target.value)} />
 *       <MemoizedResults onSearch={handleSearch} />
 *     </>
 *   );
 * }
 * ```
 *
 * @example
 * ```tsx
 * import { useEffect, useState } from 'react';
 * import { useEventCallback } from '@cascadiacollections/fluentui-compat';
 *
 * function ResizeComponent() {
 *   const [width, setWidth] = useState(0);
 *
 *   const handleResize = useEventCallback(() => {
 *     setWidth(window.innerWidth);
 *   });
 *
 *   useEffect(() => {
 *     window.addEventListener('resize', handleResize);
 *     return () => window.removeEventListener('resize', handleResize);
 *   }, [handleResize]); // handleResize never changes, so effect only runs once
 *
 *   return <div>Width: {width}px</div>;
 * }
 * ```
 *
 * @see {@link https://react.dev/reference/react/useCallback | React.useCallback} for dependency-based memoization
 * @see {@link useConst} for creating constant values with stable identity
 * @see {@link useIsomorphicLayoutEffect} for SSR-safe layout effects
 *
 * @public
 */
export function useEventCallback<Args extends unknown[], Return>(
  fn: (...args: Args) => Return,
): (...args: Args) => Return {
  // Store the latest callback in a ref that updates synchronously on the client
  const callbackRef = React.useRef<typeof fn>(fn);

  // Update the ref synchronously before paint on the client, and safely via useEffect during SSR
  useIsomorphicLayoutEffect(() => {
    callbackRef.current = fn;
  }, [fn]);

  // Create a stable wrapper function that never changes identity
  return useConst(() => (...args: Args): Return => {
    const callback = callbackRef.current;
    return callback(...args);
  });
}

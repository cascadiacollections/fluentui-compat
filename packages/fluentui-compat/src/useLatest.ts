import * as React from 'react';
import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect';

/**
 * Hook that returns a ref object whose `.current` property always holds the
 * latest value passed during the most recent render.
 *
 * Useful for reading fresh props, state, or callbacks inside timers,
 * subscriptions, or cleanup effects without adding them to dependency arrays
 * and causing unnecessary teardowns.
 *
 * Uses {@link useIsomorphicLayoutEffect} to synchronize the ref after commit
 * so it is safe under React 18/19 concurrent rendering and server-side rendering.
 *
 * @param value - The value to keep up to date in the returned ref.
 * @returns A stable React ref object whose `.current` property holds the latest `value`.
 *
 * @example
 * ```tsx
 * import { useEffect } from 'react';
 * import { useLatest } from '@cascadiacollections/fluentui-compat';
 *
 * function PollingComponent({ onTick }: { onTick: () => void }) {
 *   const latestOnTick = useLatest(onTick);
 *
 *   useEffect(() => {
 *     const id = setInterval(() => {
 *       latestOnTick.current();
 *     }, 1000);
 *     return () => clearInterval(id);
 *   }, [latestOnTick]);
 *
 *   return null;
 * }
 * ```
 *
 * @see {@link useEventCallback} for a stable callback wrapper
 * @see {@link useUnmount} for unmount callbacks powered by `useLatest`
 *
 * @public
 */
export function useLatest<T>(value: T): React.RefObject<T> {
  const ref = React.useRef<T>(value);

  useIsomorphicLayoutEffect(() => {
    ref.current = value;
  });

  return ref;
}

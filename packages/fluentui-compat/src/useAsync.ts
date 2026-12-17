import { Async } from './Async';
import * as React from 'react';
import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect';

/**
 * Sentinel value to indicate uninitialized async instance.
 * Using Symbol ensures no possible collision with user values.
 * @internal
 */
const UNINITIALIZED = Symbol('useAsync.uninitialized');

/**
 * Hook to provide an Async instance that is automatically cleaned up on dismount.
 *
 * This implementation is optimized for:
 * - **Memory efficiency**: Uses `useRef` instead of `useMemo` to avoid closure overhead
 * - **Render performance**: Minimizes effect overhead by consolidating development checks
 * - **Immutability**: Ensures stable reference identity across all renders
 * - **Type safety**: Leverages TypeScript strict mode and const assertions
 *
 * @returns \{Async\} A stable Async instance that will be disposed on component unmount.
 *                   The returned instance maintains referential identity across renders.
 *
 * @example
 * ```tsx
 * import { useCallback } from 'react';
 *
 * function MyComponent() {
 *   const async = useAsync();
 *
 *   const handleClick = useCallback(() => {
 *     async.setTimeout(() => {
 *       console.log('Delayed action');
 *     }, 1000);
 *   }, [async]);
 *
 *   return <button onClick={handleClick}>Start Timer</button>;
 * }
 * ```
 *
 * @public
 */
export function useAsync(): Async {
  // Use useRef for memory efficiency - no closure allocation like useMemo
  // Following the pattern from useConst for optimal performance
  const asyncRef = React.useRef<Async | typeof UNINITIALIZED>(UNINITIALIZED);

  // Lazy initialization - only create instance on first render
  if (asyncRef.current === UNINITIALIZED) {
    asyncRef.current = new Async();
  }

  // React StrictMode runs mount, cleanup, mount again. The cleanup disposes the
  // instance, so the second mount revives that same instance instead of making
  // a new one: effects and children that captured it during the first render
  // (for example a mount-only effect) must keep a working instance, and the
  // hook promises the same reference on every render. On a real unmount
  // nothing runs after the cleanup, so the instance stays disposed.
  //
  // A layout effect, because StrictMode re-runs every layout effect in the tree
  // before any passive effect: a child's useEffect that schedules through this
  // instance then sees it revived, even though child effects run first.
  const disposedRef = React.useRef(false);
  useIsomorphicLayoutEffect(() => {
    if (disposedRef.current) {
      disposedRef.current = false;
      (asyncRef.current as Async)['_revive']();
    }
    // Type assertion is safe - we guarantee initialization before effect runs
    const instance = asyncRef.current as Async;

    // Development-time monitoring - cache check result
    const isDevelopment = process.env.NODE_ENV === 'development';
    let startTime: number | undefined;

    if (isDevelopment) {
      startTime = Date.now();
    }

    // Cleanup function - runs on unmount
    return () => {
      // Always dispose the instance
      instance.dispose();
      disposedRef.current = true;

      // Development warnings for common mistakes
      if (isDevelopment && startTime !== undefined) {
        const duration = Date.now() - startTime;
        if (duration < 16) {
          // Less than one frame
          console.warn(
            'useAsync: Component unmounted very quickly. Ensure async operations are properly handled.',
          );
        }
      }
    };
  }, []); // Empty deps - only run on mount/unmount

  // Call useDebugValue on every render. React's production build turns the hook
  // into an empty function, and a conditional call would change hook order between
  // development and production.
  React.useDebugValue(
    process.env.NODE_ENV === 'development' ? asyncRef.current : null,
    (async) => (async ? 'Async(active)' : 'Async(disposed)'),
  );

  // Type assertion is safe - we guarantee initialization above
  // Return value is immutable (same reference on every render)
  return asyncRef.current as Async;
}

import * as React from 'react';

/**
 * Hook that returns a stable getter function indicating whether the component
 * is currently mounted.
 *
 * Useful for guarding asynchronous continuations (promises, network requests,
 * timers) so state updates or side effects are skipped after the component
 * unmounts.
 *
 * Fully compatible with React 18/19 StrictMode double-invocation and
 * server-side rendering.
 *
 * @returns A stable function `() => boolean` that returns `true` while the
 *   component is mounted and `false` before mount or after unmount.
 *
 * @example
 * ```tsx
 * import { useEffect, useState } from 'react';
 * import { useMountedState } from '@cascadiacollections/fluentui-compat';
 *
 * function UserProfile({ userId }: { userId: string }) {
 *   const isMounted = useMountedState();
 *   const [name, setName] = useState<string | null>(null);
 *
 *   useEffect(() => {
 *     fetch(`/api/users/${userId}`)
 *       .then((res) => res.json())
 *       .then((data: { name: string }) => {
 *         if (isMounted()) {
 *           setName(data.name);
 *         }
 *       });
 *   }, [userId, isMounted]);
 *
 *   return <div>{name ?? 'Loading...'}</div>;
 * }
 * ```
 *
 * @see {@link useUnmount} for running cleanup logic on unmount
 * @see {@link useAsync} for managed timers that auto-cancel on unmount
 *
 * @public
 */
export function useMountedState(): () => boolean {
  const mountedRef = React.useRef<boolean>(false);
  const get = React.useCallback((): boolean => mountedRef.current, []);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  return get;
}

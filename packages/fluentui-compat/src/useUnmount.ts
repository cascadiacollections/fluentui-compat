import * as React from 'react';
import { useLatest } from './useLatest';

/**
 * Hook that invokes a cleanup callback when the component unmounts.
 *
 * Unlike a plain `useEffect(() => () => fn(), [])`, `useUnmount` always calls
 * the **latest** version of `callback` (avoiding stale closures over props or
 * state) without re-running the effect on every render.
 *
 * @param callback - The cleanup function to execute when the component unmounts.
 *
 * @example
 * ```tsx
 * import { useState } from 'react';
 * import { useUnmount } from '@cascadiacollections/fluentui-compat';
 *
 * function DraftEditor() {
 *   const [draft, setDraft] = useState('');
 *
 *   // Always saves the latest draft value on unmount without re-registering
 *   useUnmount(() => {
 *     if (draft) {
 *       localStorage.setItem('draft', draft);
 *     }
 *   });
 *
 *   return <textarea value={draft} onChange={(e) => setDraft(e.target.value)} />;
 * }
 * ```
 *
 * @see {@link useLatest} for keeping a ref synchronized with the latest value
 * @see {@link useMountedState} for checking mount status in async callbacks
 *
 * @public
 */
export function useUnmount(callback: () => void): void {
  const callbackRef = useLatest(callback);

  React.useEffect(
    () => () => {
      callbackRef.current();
    },
    [callbackRef],
  );
}

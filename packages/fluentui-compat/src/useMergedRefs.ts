import * as React from 'react';
import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect';

/**
 * Hook to merge multiple refs into a single ref callback.
 *
 * When working with React refs, you often need to handle multiple refs on the same element:
 * - Your own ref for component logic
 * - A forwarded ref from a parent component  
 * - Refs from third-party libraries
 *
 * This hook merges all refs into a single callback ref that updates all of them.
 *
 * **Features**:
 * - **Flexible input**: Accepts any combination of callback refs, ref objects, and null/undefined
 * - **Type safe**: Full TypeScript support with proper type inference
 * - **Performance optimized**: Memoizes the callback to prevent unnecessary re-renders
 * - **Cleanup safe**: Properly cleans up all refs when the element unmounts
 * - **SSR compatible**: Works correctly with server-side rendering
 *
 * @param refs - Array of refs to merge (callback refs, ref objects, or null/undefined)
 * @returns A single callback ref that updates all provided refs. Like
 * `@fluentui/react-hooks`, it also exposes the attached element as `current`.
 *
 * @example
 * ```typescript
 * // Forward ref while keeping internal ref
 * const FancyInput = React.forwardRef<HTMLInputElement, Props>((props, forwardedRef) => {
 *   const internalRef = useRef<HTMLInputElement>(null);
 *   const mergedRef = useMergedRefs(internalRef, forwardedRef);
 *
 *   useEffect(() => {
 *     // Can use internalRef for component logic
 *     if (internalRef.current) {
 *       internalRef.current.focus();
 *     }
 *   }, []);
 *
 *   return <input ref={mergedRef} {...props} />;
 * });
 * ```
 *
 * @example
 * ```typescript
 * // Combine multiple refs from different sources
 * function EditableDiv({
 *   contentRef,
 *   containerRef,
 *   externalRef
 * }: {
 *   contentRef?: React.Ref<HTMLDivElement>;
 *   containerRef?: React.Ref<HTMLDivElement>;
 *   externalRef?: React.Ref<HTMLDivElement>;
 * }) {
 *   const internalRef = useRef<HTMLDivElement>(null);
 *   const mergedRef = useMergedRefs(
 *     internalRef,
 *     contentRef,
 *     containerRef,
 *     externalRef
 *   );
 *
 *   return <div ref={mergedRef} contentEditable />;
 * }
 * ```
 *
 * @example
 * ```typescript
 * // With third-party libraries
 * function ResizablePanel({ onResize }: { onResize: (size: number) => void }) {
 *   const panelRef = useRef<HTMLDivElement>(null);
 *   const resizeObserverRef = useRef<ResizeObserver | null>(null);
 *
 *   // Library might provide a ref
 *   const [thirdPartyRef, setThirdPartyRef] = useState<HTMLDivElement | null>(null);
 *
 *   const mergedRef = useMergedRefs(panelRef, setThirdPartyRef);
 *
 *   useEffect(() => {
 *     if (panelRef.current) {
 *       resizeObserverRef.current = new ResizeObserver(entries => {
 *         onResize(entries[0].contentRect.height);
 *       });
 *       resizeObserverRef.current.observe(panelRef.current);
 *     }
 *
 *     return () => resizeObserverRef.current?.disconnect();
 *   }, [onResize]);
 *
 *   return <div ref={mergedRef}>Resizable content</div>;
 * }
 * ```
 *
 * @example
 * ```typescript
 * // Conditional refs
 * function ConditionalRefExample({
 *   shouldUseExternalRef,
 *   externalRef
 * }: {
 *   shouldUseExternalRef: boolean;
 *   externalRef?: React.Ref<HTMLDivElement>;
 * }) {
 *   const internalRef = useRef<HTMLDivElement>(null);
 *
 *   // Can pass undefined/null refs - they'll be ignored
 *   const mergedRef = useMergedRefs(
 *     internalRef,
 *     shouldUseExternalRef ? externalRef : null
 *   );
 *
 *   return <div ref={mergedRef}>Content</div>;
 * }
 * ```
 *
 * @see {@link https://react.dev/reference/react/forwardRef | React.forwardRef} for forwarding refs
 * @see {@link https://react.dev/reference/react/useRef | React.useRef} for creating refs
 *
 * @public
 */
export function useMergedRefs<T = any>(
  ...refs: Array<React.Ref<T> | undefined | null>
): React.RefCallback<T> & { current: T | null } {
  type MergedRef = React.RefCallback<T> & { current: T | null };
  // The refs are compared by hand rather than as a useCallback dependency list:
  // React only compares as many entries as both lists share, so a ref added
  // or removed on a later render left the old callback in place (and React
  // warned that the list changed size).
  const committed = React.useRef<{
    refs: Array<React.Ref<T> | undefined | null>;
    merged: MergedRef;
  } | null>(null);

  const previous = committed.current;
  const merged =
    previous && sameRefs(previous.refs, refs)
      ? previous.merged
      : createMergedRef(refs);

  useIsomorphicLayoutEffect(() => {
    committed.current = { refs, merged };
  });

  return merged;
}

function sameRefs<T>(
  a: Array<React.Ref<T> | undefined | null>,
  b: Array<React.Ref<T> | undefined | null>,
): boolean {
  return a.length === b.length && a.every((ref, i) => ref === b[i]);
}

function createMergedRef<T>(
  refs: Array<React.Ref<T> | undefined | null>,
): React.RefCallback<T> & { current: T | null } {
  type MergedRef = React.RefCallback<T> & { current: T | null };
  const mergedRef = function mergedRef(instance: T | null) {
    // Expose the element on the merged ref itself, as @fluentui/react-hooks does.
    (mergedRef as MergedRef).current = instance;

    // Update all provided refs with the new instance, collecting how to undo each.
    // React 19 calls the returned cleanup instead of calling the ref with null,
    // so a callback ref's own cleanup must be passed through; React 18 ignores it.
    const cleanups: Array<() => void> = [];
    refs.forEach((ref) => {
      if (ref === null || ref === undefined) {
        // Skip null/undefined refs
        return;
      }

      if (typeof ref === 'function') {
        // Callback ref - call it with the instance
        const cleanup = ref(instance);
        cleanups.push(
          typeof cleanup === 'function' ? cleanup : () => ref(null),
        );
      } else {
        // RefObject - update the current property
        // Cast to mutable ref to allow assignment
        (ref as React.MutableRefObject<T | null>).current = instance;
        cleanups.push(() => {
          (ref as React.MutableRefObject<T | null>).current = null;
        });
      }
    });

    return () => {
      (mergedRef as MergedRef).current = null;
      cleanups.forEach((cleanup) => cleanup());
    };
  } as MergedRef;
  // Not attached yet.
  mergedRef.current = null;
  return mergedRef;
}

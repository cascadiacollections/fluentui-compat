import * as React from 'react';
import { useEventCallback } from './useEventCallback';
import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect';

/**
 * Target accepted by `useOnEvent`: a direct DOM `EventTarget`, a React ref object
 * pointing to an `EventTarget`, or `null` / `undefined` to skip listener attachment.
 *
 * Uses a covariant readonly `{ current }` shape so `React.RefObject<HTMLDivElement | null>`,
 * `React.RefObject<HTMLDivElement>`, and `React.MutableRefObject<T | null>` all work
 * seamlessly across React 16–19.
 *
 * @public
 */
export type EventTargetOrRef<T extends EventTarget = EventTarget> =
  | T
  | { readonly current: T | null | undefined }
  | null
  | undefined;

/**
 * Type guard that checks for an `EventTarget` first (`window` can have a `current` global).
 *
 * @internal
 */
function _isEventTarget(
  target: EventTargetOrRef<EventTarget>,
): target is EventTarget {
  return (
    target !== null &&
    target !== undefined &&
    typeof (target as unknown as { addEventListener?: unknown })
      .addEventListener === 'function'
  );
}

/**
 * Snapshot of the currently attached listener so updates can diff values
 * without churning `addEventListener`/`removeEventListener` on inline options objects.
 *
 * @internal
 */
interface AttachedListener {
  target: EventTarget;
  eventName: string;
  handler: EventListener;
  options: boolean | AddEventListenerOptions | undefined;
  isOptionsObject: boolean;
  capture: boolean | undefined;
  once: boolean | undefined;
  passive: boolean | undefined;
  signal: AbortSignal | undefined;
}

/**
 * Hook to attach a typed event listener to `window` (or a ref to `window`) with
 * automatic cleanup and stabilized options.
 *
 * - **Automatic cleanup**: Removes listeners on unmount or when target/event/options change
 * - **Type safe**: Infers the exact event type from `WindowEventMap`
 * - **Zero churn**: Stabilizes inline `options` objects (`capture`, `once`, `passive`, `signal`)
 *   and handler callbacks so passing `{ passive: true }` inline won't re-register every render
 * - **Ref ergonomic**: Accepts either a direct `EventTarget` or a React `RefObject`
 * - **SSR safe**: Gracefully no-ops when `window` is undefined
 *
 * @param target - `window`, a ref to `window`, or `null`/`undefined` to skip
 * @param eventName - The window event name to listen for
 * @param handler - The event handler callback
 * @param options - Optional event listener options (`capture`, `once`, `passive`, `signal`, or boolean)
 *
 * @example
 * ```tsx
 * import { useState } from 'react';
 * import { useOnEvent } from '@cascadiacollections/fluentui-compat';
 *
 * function ScrollTracker() {
 *   const [scrollY, setScrollY] = useState(0);
 *
 *   // Inline options object is stabilized — no listener churn across renders
 *   useOnEvent(window, 'scroll', () => setScrollY(window.scrollY), { passive: true });
 *
 *   return <div>Scroll position: {scrollY}px</div>;
 * }
 * ```
 *
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener | addEventListener on MDN}
 * @see {@link useEventCallback} for the stable callback implementation
 * @see {@link useIsomorphicLayoutEffect} for SSR-safe effects
 *
 * @public
 */
export function useOnEvent<K extends keyof WindowEventMap>(
  target: EventTargetOrRef<Window>,
  eventName: K,
  handler: (event: WindowEventMap[K]) => void,
  options?: boolean | AddEventListenerOptions,
): void;

/**
 * Hook to attach a typed event listener to `document` (or a ref to `document`) with
 * automatic cleanup and stabilized options.
 *
 * @param target - `document`, a ref to `document`, or `null`/`undefined` to skip
 * @param eventName - The document event name to listen for
 * @param handler - The event handler callback
 * @param options - Optional event listener options (`capture`, `once`, `passive`, `signal`, or boolean)
 *
 * @example
 * ```tsx
 * import { useOnEvent } from '@cascadiacollections/fluentui-compat';
 *
 * function EscapeListener({ onEscape }: { onEscape: () => void }) {
 *   useOnEvent(document, 'keydown', (event) => {
 *     if (event.key === 'Escape') {
 *       onEscape();
 *     }
 *   });
 *   return null;
 * }
 * ```
 *
 * @public
 */
export function useOnEvent<K extends keyof DocumentEventMap>(
  target: EventTargetOrRef<Document>,
  eventName: K,
  handler: (event: DocumentEventMap[K]) => void,
  options?: boolean | AddEventListenerOptions,
): void;

/**
 * Hook to attach a typed event listener to an `HTMLElement` or a React `RefObject<HTMLElement | null>`
 * with automatic cleanup and stabilized options.
 *
 * @param target - An `HTMLElement`, a React ref pointing to an `HTMLElement`, or `null`/`undefined` to skip
 * @param eventName - The HTML element event name to listen for
 * @param handler - The event handler callback
 * @param options - Optional event listener options (`capture`, `once`, `passive`, `signal`, or boolean)
 *
 * @example
 * ```tsx
 * import { useRef } from 'react';
 * import { useOnEvent } from '@cascadiacollections/fluentui-compat';
 *
 * function ClickableBox({ onClick }: { onClick: (e: MouseEvent) => void }) {
 *   const boxRef = useRef<HTMLDivElement>(null);
 *   useOnEvent(boxRef, 'click', onClick);
 *   return <div ref={boxRef}>Click me</div>;
 * }
 * ```
 *
 * @public
 */
export function useOnEvent<K extends keyof HTMLElementEventMap>(
  target: EventTargetOrRef<HTMLElement>,
  eventName: K,
  handler: (event: HTMLElementEventMap[K]) => void,
  options?: boolean | AddEventListenerOptions,
): void;

/**
 * Hook to attach a custom or generic event listener to any `EventTarget` (or ref to one)
 * with automatic cleanup and stabilized options.
 *
 * @param target - Any `EventTarget`, a React ref pointing to one, or `null`/`undefined` to skip
 * @param eventName - The event name to listen for
 * @param handler - The event handler callback
 * @param options - Optional event listener options (`capture`, `once`, `passive`, `signal`, or boolean)
 *
 * @example
 * ```tsx
 * import { useOnEvent } from '@cascadiacollections/fluentui-compat';
 *
 * function CustomEventListener() {
 *   useOnEvent(window, 'my-custom-event', (event) => {
 *     console.log((event as CustomEvent).detail);
 *   });
 *   return null;
 * }
 * ```
 *
 * @public
 */
export function useOnEvent(
  target: EventTargetOrRef<EventTarget>,
  eventName: string,
  handler: (event: Event) => void,
  options?: boolean | AddEventListenerOptions,
): void;

export function useOnEvent(
  target: EventTargetOrRef<EventTarget>,
  eventName: string,
  handler: (event: any) => void,
  options?: boolean | AddEventListenerOptions,
): void {
  const stableHandler = useEventCallback(handler);
  const attachedRef = React.useRef<AttachedListener | null>(null);

  const isOptionsObject = typeof options === 'object' && options !== null;
  const capture = isOptionsObject ? options.capture : options;
  const passive = isOptionsObject ? options.passive : undefined;
  const once = isOptionsObject ? options.once : undefined;
  const signal = isOptionsObject ? options.signal : undefined;

  // Clean up on unmount (and StrictMode simulated unmount). Declared before
  // the sync effect so a StrictMode remount clears before re-attaching.
  useIsomorphicLayoutEffect(() => {
    return () => {
      const current = attachedRef.current;
      if (current !== null) {
        current.target.removeEventListener(
          current.eventName,
          current.handler,
          current.options,
        );
        attachedRef.current = null;
      }
    };
  }, []);

  // Sync after commit (once React has updated ref.current) so a RefObject
  // target that mounts later, unmounts, or swaps elements updates its listener
  // while comparing option values avoids churn on inline `{ passive: true }` objects.
  useIsomorphicLayoutEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    let resolvedTarget: EventTarget | null = null;
    if (target) {
      const candidate = _isEventTarget(target) ? target : target.current;
      if (candidate && typeof candidate.addEventListener === 'function') {
        resolvedTarget = candidate;
      }
    }

    const current = attachedRef.current;
    if (
      current !== null &&
      current.target === resolvedTarget &&
      current.eventName === eventName &&
      current.handler === stableHandler &&
      current.isOptionsObject === isOptionsObject &&
      current.capture === capture &&
      current.passive === passive &&
      current.once === once &&
      current.signal === signal
    ) {
      return;
    }

    if (current !== null) {
      current.target.removeEventListener(
        current.eventName,
        current.handler,
        current.options,
      );
      attachedRef.current = null;
    }

    if (resolvedTarget !== null) {
      resolvedTarget.addEventListener(eventName, stableHandler, options);
      attachedRef.current = {
        target: resolvedTarget,
        eventName,
        handler: stableHandler,
        options,
        isOptionsObject,
        capture,
        once,
        passive,
        signal,
      };
    }
  });
}

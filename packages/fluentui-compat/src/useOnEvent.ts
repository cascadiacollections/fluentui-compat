import * as React from 'react';
import type { RefObject } from 'react';
import { useEventCallback } from './useEventCallback';
import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect';

/**
 * Hook to attach event listeners to window or document with automatic cleanup.
 *
 * This hook provides a declarative way to manage event listeners that:
 * - **Automatically cleans up**: Removes listeners on unmount or when dependencies change
 * - **Type safe**: Full TypeScript support for event types
 * - **Performance optimized**: Uses stable callbacks to prevent re-registration
 * - **SSR safe**: Handles server-side rendering gracefully
 * - **Flexible target**: Supports window, document, or any event target
 *
 * **Common use cases**:
 * - Window resize, scroll events
 * - Document click/keydown for global interactions
 * - Custom events on event targets
 * - Keyboard shortcuts
 * - Outside click detection
 *
 * @param target - The event target (window, document, or EventTarget), a ref object holding one, or null to skip
 * @param eventName - The name of the event to listen for
 * @param handler - The event handler callback
 * @param options - Optional event listener options (capture, passive, once)
 *
 * @example
 * ```typescript
 * // Window resize listener
 * function ResponsiveComponent() {
 *   const [width, setWidth] = useState(window.innerWidth);
 *
 *   useOnEvent(window, 'resize', () => {
 *     setWidth(window.innerWidth);
 *   });
 *
 *   return <div>Window width: {width}px</div>;
 * }
 * ```
 *
 * @example
 * ```typescript
 * // Keyboard shortcuts
 * function KeyboardShortcuts() {
 *   const [lastKey, setLastKey] = useState('');
 *
 *   useOnEvent(document, 'keydown', (event: KeyboardEvent) => {
 *     if (event.ctrlKey && event.key === 's') {
 *       event.preventDefault();
 *       console.log('Save shortcut triggered');
 *     }
 *     setLastKey(event.key);
 *   });
 *
 *   return <div>Last key pressed: {lastKey}</div>;
 * }
 * ```
 *
 * @example
 * ```typescript
 * // Outside click detection
 * function Dropdown() {
 *   const [isOpen, setIsOpen] = useState(false);
 *   const dropdownRef = useRef<HTMLDivElement>(null);
 *
 *   useOnEvent(document, 'mousedown', (event: MouseEvent) => {
 *     if (isOpen && dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
 *       setIsOpen(false);
 *     }
 *   });
 *
 *   return (
 *     <div ref={dropdownRef}>
 *       <button onClick={() => setIsOpen(!isOpen)}>Toggle</button>
 *       {isOpen && <div>Dropdown content</div>}
 *     </div>
 *   );
 * }
 * ```
 *
 * @example
 * ```typescript
 * // With event options (passive for scroll performance)
 * function ScrollTracker() {
 *   const [scrollY, setScrollY] = useState(0);
 *
 *   useOnEvent(
 *     window,
 *     'scroll',
 *     () => {
 *       setScrollY(window.scrollY);
 *     },
 *     { passive: true } // Improves scroll performance
 *   );
 *
 *   return <div>Scroll position: {scrollY}px</div>;
 * }
 * ```
 *
 * @example
 * ```typescript
 * // Conditional event listening
 * function ConditionalListener({ shouldListen }: { shouldListen: boolean }) {
 *   const [clicks, setClicks] = useState(0);
 *
 *   // Pass null to skip event listener registration
 *   useOnEvent(
 *     shouldListen ? document : null,
 *     'click',
 *     () => setClicks(c => c + 1)
 *   );
 *
 *   return <div>Document clicks: {clicks}</div>;
 * }
 * ```
 *
 * @example
 * ```typescript
 * // Custom events
 * function CustomEventListener() {
 *   const [data, setData] = useState<any>(null);
 *
 *   useOnEvent(window, 'my-custom-event', (event: Event) => {
 *     setData((event as CustomEvent).detail);
 *   });
 *
 *   return <div>Custom event data: {JSON.stringify(data)}</div>;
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
  target: Window | null | undefined,
  eventName: K,
  handler: (event: WindowEventMap[K]) => void,
  options?: boolean | AddEventListenerOptions,
): void;

export function useOnEvent<K extends keyof DocumentEventMap>(
  target: Document | null | undefined,
  eventName: K,
  handler: (event: DocumentEventMap[K]) => void,
  options?: boolean | AddEventListenerOptions,
): void;

export function useOnEvent<K extends keyof HTMLElementEventMap>(
  target:
    | HTMLElement
    | RefObject<HTMLElement | null | undefined>
    | null
    | undefined,
  eventName: K,
  handler: (event: HTMLElementEventMap[K]) => void,
  options?: boolean | AddEventListenerOptions,
): void;

export function useOnEvent(
  target:
    | EventTarget
    | RefObject<EventTarget | null | undefined>
    | null
    | undefined,
  eventName: string,
  handler: (event: Event) => void,
  options?: boolean | AddEventListenerOptions,
): void;

export function useOnEvent(
  target:
    | EventTarget
    | RefObject<EventTarget | null | undefined>
    | null
    | undefined,
  eventName: string,
  handler: (event: any) => void,
  options?: boolean | AddEventListenerOptions,
): void {
  // Create a stable event handler that always calls the latest version
  const stableHandler = useEventCallback(handler);

  // Depend on the option values rather than the options object, which is
  // usually written inline and so is a new object on every render. Depending
  // on the object re-added the listener each render, which also undid `once`.
  const isOptionsObject = typeof options === 'object' && options !== null;
  const capture = isOptionsObject ? options.capture : options;
  const passive = isOptionsObject ? options.passive : undefined;
  const once = isOptionsObject ? options.once : undefined;
  const signal = isOptionsObject ? options.signal : undefined;

  const attachedRef = React.useRef<{
    element: EventTarget;
    eventName: string;
    handler: EventListener;
    listenerOptions: boolean | AddEventListenerOptions | undefined;
    isOptionsObject: boolean;
    capture: boolean | undefined;
    passive: boolean | undefined;
    once: boolean | undefined;
    signal: AbortSignal | undefined;
  } | null>(null);

  // Clean up on unmount (and StrictMode simulated unmount). Declared before
  // the sync effect so a StrictMode remount clears before re-attaching.
  useIsomorphicLayoutEffect(() => {
    return () => {
      const current = attachedRef.current;
      if (current) {
        current.element.removeEventListener(
          current.eventName,
          current.handler,
          current.listenerOptions,
        );
        attachedRef.current = null;
      }
    };
  }, []);

  // Sync after commit (once React has updated ref.current) so a RefObject
  // target that mounts later, unmounts, or swaps elements updates its listener
  // even though the ref object identity does not change.
  useIsomorphicLayoutEffect(() => {
    // Skip in SSR
    if (typeof window === 'undefined') {
      return;
    }

    // Like @fluentui/react-hooks, accept a ref object and use its element.
    // Check for an event target first: `window` can have a `current` global.
    const resolved = !target
      ? null
      : _isEventTarget(target)
        ? target
        : target.current;
    const element =
      resolved && typeof resolved.addEventListener === 'function'
        ? resolved
        : null;

    const current = attachedRef.current;
    if (
      current &&
      current.element === element &&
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

    if (current) {
      current.element.removeEventListener(
        current.eventName,
        current.handler,
        current.listenerOptions,
      );
      attachedRef.current = null;
    }

    if (!element) {
      return;
    }

    const listenerOptions = isOptionsObject
      ? { capture, passive, once, signal }
      : capture;

    // Add the event listener
    element.addEventListener(eventName, stableHandler, listenerOptions);
    attachedRef.current = {
      element,
      eventName,
      handler: stableHandler,
      listenerOptions,
      isOptionsObject,
      capture,
      passive,
      once,
      signal,
    };
  });
}

function _isEventTarget(
  target: EventTarget | RefObject<EventTarget | null | undefined>,
): target is EventTarget {
  return typeof (target as EventTarget).addEventListener === 'function';
}

/**
 * Performance-focused React 16–19 compatibility layer and complementary utilities
 * for Fluent UI v8 to v9 migrations.
 *
 * Provides zero-bloat memoized icon bundling (`bundleIcon`), redundant-provider
 * elimination (`SmartFluentProvider`, `FluentThemeConsumer`), drop-in hooks
 * (`useAsync`, `useBoolean`, `useConst`, `useEventCallback`, `useForceUpdate`,
 * `useId`, `useIsomorphicLayoutEffect`, `useLatest`, `useMergedRefs`,
 * `useMountedState`, `useOnEvent`, `usePrevious`, `useSetTimeout`, `useUnmount`),
 * and core utilities (`Async`, `EventGroup`, `memoizeFunction`, `createMemoizer`,
 * `resetMemoizations`, `getWindow`).
 *
 * @packageDocumentation
 */

export { bundleIcon } from './bundleIcon';
export type { BundledIconProps } from './bundleIcon';
export { Async } from './Async';
export type {
  ICancelable,
  DebounceOptions,
  ThrottleOptions,
  AsyncPerformanceMetrics,
} from './Async';
export { EventGroup } from './EventGroup';
export type { EventListenerOptions, IEventTarget } from './EventGroup';
export { useAsync } from './useAsync';
export { useBoolean } from './useBoolean';
export type { IUseBooleanCallbacks } from './useBoolean';
export { useConst } from './useConst';
export { useEventCallback } from './useEventCallback';
export { useForceUpdate } from './useForceUpdate';
export { useId, resetIdCounter } from './useId';
export { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect';
export { useLatest } from './useLatest';
export { useMergedRefs } from './useMergedRefs';
export { useMountedState } from './useMountedState';
export { useOnEvent } from './useOnEvent';
export type { EventTargetOrRef } from './useOnEvent';
export { usePrevious } from './usePrevious';
export { useSetTimeout } from './useSetTimeout';
export type { UseSetTimeoutReturnType, TimeoutId } from './useSetTimeout';
export { useUnmount } from './useUnmount';
export {
  memoizeFunction,
  createMemoizer,
  resetMemoizations,
  setMemoizeWeakMap,
} from './memoizeFunction';
export { getWindow } from './getWindow';
export { SmartFluentProvider, FluentProvider } from './FluentProvider';
export type { SmartFluentProviderProps } from './FluentProvider';
export { FluentThemeConsumer } from './FluentThemeConsumer';
export type { FluentThemeConsumerProps } from './FluentThemeConsumer';

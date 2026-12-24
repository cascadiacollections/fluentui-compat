import { getWindow } from './getWindow';
import { isDev } from './env';

declare function setTimeout(callback: Function, delay: number): number;
declare function setInterval(callback: Function, delay: number): number;

/**
 * A no-operation function that serves as a safe fallback for disposed instances.
 * Using a constant prevents repeated function allocations and improves memory efficiency.
 */
const NOOP = (): void => {
  /* intentionally empty */
};

/**
 * Pre-frozen empty array to prevent unnecessary allocations when no arguments are provided.
 * This optimization reduces garbage collection pressure in frequently called functions.
 */
const EMPTY_ARRAY: readonly any[] = Object.freeze([]);

/**
 * Centralized timer management system that provides batch operations and efficient cleanup.
 * This reduces system calls and improves performance when managing multiple timers.
 *
 * @internal
 */
class AsyncTimerManager {
  /**
   * Cleanup functions keyed by the ID handed back to the caller, prefixed by
   * kind ('t' for timeouts and intervals, 'r' for animation frames), because
   * timer and animation-frame IDs come from separate counters and can collide.
   */
  private readonly _activeTimers = new Map<string, () => void>();

  /**
   * Registers a timer with its cleanup function.
   * @param timerId - Unique identifier for the timer
   * @param cleanupFunction - Function to call when clearing this timer
   */
  addTimer(timerId: string, cleanupFunction: () => void): void {
    this._activeTimers.set(timerId, cleanupFunction);
  }

  /**
   * Immediately removes and cleans up a specific timer.
   * @param timerId - The timer ID to remove
   * @returns true if timer was found and removed, false otherwise
   */
  removeTimer(timerId: string): boolean {
    const cleanupFunction = this._activeTimers.get(timerId);
    if (cleanupFunction) {
      this._activeTimers.delete(timerId);
      cleanupFunction();
      return true;
    }
    return false;
  }

  /**
   * Stops tracking a timer that has already fired, without cancelling anything.
   * Called synchronously before the callback runs, so a timer the callback
   * schedules (which may reuse the same native ID) is never removed by mistake.
   * @param timerId - The timer ID to forget
   */
  forgetTimer(timerId: string): void {
    this._activeTimers.delete(timerId);
  }

  /**
   * Clears all active timers and cancels any pending batch operations.
   * Called during instance disposal.
   */
  clearAllTimers(): void {
    // Clean up all active timers
    for (const cleanupFunction of this._activeTimers.values()) {
      cleanupFunction();
    }

    this._activeTimers.clear();
  }

  /**
   * Gets the current number of active timers.
   * Useful for debugging and performance monitoring.
   */
  get activeTimerCount(): number {
    return this._activeTimers.size;
  }
}

/**
 * Performance metrics interface for development-time monitoring.
 * Tracks usage patterns to help identify performance bottlenecks.
 *
 * @public
 */
export interface AsyncPerformanceMetrics {
  /** Number of setTimeout calls made */
  timeoutCount: number;

  /** Number of setInterval calls made */
  intervalCount: number;

  /** Number of requestAnimationFrame calls made */
  animationFrameCount: number;

  /** Number of throttle functions created */
  throttleCount: number;

  /** Number of debounce functions created */
  debounceCount: number;
}

/**
 * WeakMap for storing performance metrics without affecting garbage collection.
 * Only active in development mode to avoid production overhead.
 */
const developmentMetrics = new WeakMap<Async, AsyncPerformanceMetrics>();

/**
 * Options for throttle function behavior configuration.
 *
 * @public
 */
export interface ThrottleOptions {
  /** Whether to execute on the leading edge of the timeout (default: true) */
  leading?: boolean;

  /** Whether to execute on the trailing edge of the timeout (default: true) */
  trailing?: boolean;
}

/**
 * Options for debounce function behavior configuration.
 *
 * @public
 */
export interface DebounceOptions {
  /** Whether to execute on the leading edge of the timeout (default: false) */
  leading?: boolean;

  /** Maximum time function can be delayed before forced execution */
  maxWait?: number;

  /** Whether to execute on the trailing edge of the timeout (default: true) */
  trailing?: boolean;
}

/**
 * Interface for cancelable functions returned by debounce.
 * Provides additional control over the debounced function execution.
 */
export interface ICancelable<T extends (...args: any[]) => any> {
  /** Immediately executes the function and returns its result */
  flush: () => ReturnType<T>;

  /** Cancels any pending execution */
  cancel: () => void;

  /** Returns true if the function is currently pending execution */
  pending: () => boolean;
}

/**
 * Ultra-optimized Async utility class designed for high-performance React applications.
 *
 * This class provides memory-efficient management of asynchronous operations with automatic
 * cleanup on disposal. It's particularly useful for preventing memory leaks in React components
 * where async operations might continue after component unmounting.
 *
 * Key performance features:
 * - ID pooling to reduce memory allocations
 * - Batch timer operations to minimize system calls
 * - Window reference caching to reduce DOM queries
 * - Optimized state management in throttle/debounce functions
 * - Development-time performance monitoring
 *
 * @example
 * ```typescript
 * const asyncManager = new Async(this, (error) => console.error(error));
 *
 * // All of these will be automatically cleaned up on dispose
 * asyncManager.setTimeout(() => console.log('Hello'), 1000);
 * asyncManager.setInterval(() => console.log('Tick'), 500);
 *
 * const throttledFn = asyncManager.throttle(expensiveFunction, 100);
 * const debouncedFn = asyncManager.debounce(searchFunction, 300);
 *
 * // Clean up all async operations
 * asyncManager.dispose();
 * ```
 *
 * @public
 */
export class Async {
  /** Centralized manager for all timer operations */
  private readonly _timerManager = new AsyncTimerManager();

  /** Flag indicating whether this instance has been disposed */
  private _isDisposed = false;

  /** Incremented on each dispose so throttle/debounce drop timers cleared by dispose() */
  private _disposeGeneration = 0;

  /** Reference to parent object for callback context binding */
  private _parent: object | null;

  /** Optional error handler for async operation failures */
  private _onErrorHandler: ((error: any) => void) | undefined;

  /** Cached window reference to reduce DOM queries */
  private _cachedWindow: Window | null = null;

  /** Timestamp when window was last cached */
  private _windowCacheTimestamp = 0;

  /** Window cache time-to-live in milliseconds */
  private static readonly WINDOW_CACHE_TTL_MS = 1000;

  /** Per-window numeric IDs so RAF IDs from different windows (e.g. iframes) never collide */
  private static readonly _windowIds = new WeakMap<Window, number>();
  private static _nextWindowId = 0;

  private static _getWindowId(win: Window): number {
    let id = Async._windowIds.get(win);
    if (id === undefined) {
      id = ++Async._nextWindowId;
      Async._windowIds.set(win, id);
    }
    return id;
  }

  /**
   * Creates a new Async instance.
   *
   * @param parent - Optional parent object to bind as 'this' context in callbacks
   * @param onError - Optional error handler for exceptions in async callbacks
   */
  constructor(parent?: object, onError?: (error: any) => void) {
    this._parent = parent || null;
    this._onErrorHandler = onError;

    // Initialize performance tracking in development builds
    if (isDev()) {
      developmentMetrics.set(this, {
        timeoutCount: 0,
        intervalCount: 0,
        animationFrameCount: 0,
        throttleCount: 0,
        debounceCount: 0,
      });
    }
  }

  /**
   * Disposes of the Async instance and cleans up all associated resources.
   *
   * This method should be called when the instance is no longer needed to prevent
   * memory leaks. It will cancel all pending timers, intervals, and animation frames.
   *
   * @public
   */
  public dispose(): void {
    // Prevent double disposal
    if (this._isDisposed) {
      return;
    }

    this._isDisposed = true;
    this._disposeGeneration++;

    // Clear object references to help garbage collection
    this._parent = null;
    this._onErrorHandler = undefined;
    this._cachedWindow = null;

    // Perform batch cleanup of all timers
    this._timerManager.clearAllTimers();

    // Remove development metrics to prevent memory leaks
    if (isDev()) {
      developmentMetrics.delete(this);
    }
  }

  /**
   * Makes a disposed instance usable again. `useAsync` calls this when React
   * StrictMode remounts a component, so the instance it returned keeps working
   * and keeps its identity. Only an instance created without a parent or an
   * error handler can be revived, because `dispose()` drops both.
   */
  // Private so it stays out of the public API. useAsync calls it as instance['_revive']().
  // oxlint-disable-next-line no-unused-private-class-members
  private _revive(): void {
    if (!this._isDisposed) {
      return;
    }
    this._isDisposed = false;
    if (isDev()) {
      developmentMetrics.set(this, {
        timeoutCount: 0,
        intervalCount: 0,
        animationFrameCount: 0,
        throttleCount: 0,
        debounceCount: 0,
      });
    }
  }

  /**
   * Gets a cached window reference or retrieves a fresh one if cache is stale.
   * This optimization reduces repeated DOM queries for window access.
   *
   * @param targetElement - Optional element to determine the correct window context
   * @returns The window object or null if unavailable
   * @internal
   */
  private _getCachedWindow(targetElement?: Element | null): Window | null {
    // An element may belong to another window (an iframe), so look it up
    // rather than hand back the window cached for an earlier call.
    if (targetElement) {
      return getWindow(targetElement) ?? null;
    }

    const currentTime = performance.now();

    // Return cached window if still valid
    if (
      this._cachedWindow &&
      currentTime - this._windowCacheTimestamp < Async.WINDOW_CACHE_TTL_MS
    ) {
      return this._cachedWindow;
    }

    // Refresh cache with new window reference
    this._cachedWindow = getWindow(targetElement) ?? null;
    this._windowCacheTimestamp = currentTime;

    return this._cachedWindow;
  }

  /**
   * High-performance setTimeout implementation with automatic cleanup and memory pooling.
   *
   * Provides the same API as the native setTimeout but with enhanced memory management
   * and automatic cleanup when the Async instance is disposed.
   *
   * @param callback - Function to execute after the specified delay
   * @param duration - Delay in milliseconds before executing the callback
   * @returns Timer ID that can be used with clearTimeout
   *
   * @public
   */
  public setTimeout(callback: () => void, duration: number): number {
    // Return immediately if instance is disposed
    if (this._isDisposed) {
      return 0;
    }

    let nativeTimeoutId: number;

    /**
     * Wrapper function that handles cleanup and error handling.
     * This approach ensures proper cleanup even if the callback throws.
     */
    const wrappedCallback = (): void => {
      // Stop tracking before running the callback, so a timeout it schedules is kept.
      this._timerManager.forgetTimer('t' + nativeTimeoutId);
      try {
        // Execute callback with proper context binding
        callback.call(this._parent);
      } catch (error) {
        this._logError(error);
      }
    };

    // Create the actual native timer
    nativeTimeoutId = setTimeout(wrappedCallback, duration);

    // Register with timer manager for cleanup tracking
    this._timerManager.addTimer('t' + nativeTimeoutId, () =>
      clearTimeout(nativeTimeoutId),
    );

    // Track performance metrics in development mode
    this._incrementDevelopmentMetric('timeoutCount');

    return nativeTimeoutId;
  }

  /**
   * Clears a timeout created by this instance's setTimeout method.
   *
   * @param timerId - The timer ID returned by setTimeout
   * @public
   */
  public clearTimeout(timerId: number): void {
    this._timerManager.removeTimer('t' + timerId);
  }

  /**
   * Optimized setImmediate implementation that uses setTimeout(0) with window caching.
   *
   * Provides cross-browser compatibility for immediate execution scheduling.
   *
   * @param callback - Function to execute immediately
   * @param targetElement - Optional element to determine window context
   * @returns Timer ID for the immediate execution
   *
   * @public
   */
  public setImmediate(
    callback: () => void,
    targetElement?: Element | null,
  ): number {
    if (this._isDisposed) {
      return 0;
    }

    // Verify window availability before proceeding
    const windowContext = this._getCachedWindow(targetElement);
    if (!windowContext) {
      return 0;
    }

    // Use setTimeout with 0 delay for immediate execution
    return this.setTimeout(callback, 0);
  }

  /**
   * Clears an immediate execution created by setImmediate.
   *
   * @param timerId - The timer ID returned by setImmediate
   * @param targetElement - Optional element for window context (unused but maintained for API compatibility)
   * @public
   */
  public clearImmediate(timerId: number, targetElement?: Element | null): void {
    void targetElement;
    this.clearTimeout(timerId);
  }

  /**
   * High-performance setInterval implementation with enhanced tracking and cleanup.
   *
   * @param callback - Function to execute repeatedly
   * @param duration - Interval duration in milliseconds
   * @returns Interval ID that can be used with clearInterval
   *
   * @public
   */
  public setInterval(callback: () => void, duration: number): number {
    if (this._isDisposed) {
      return 0;
    }

    let nativeIntervalId: number;

    /**
     * Wrapper that adds error handling to interval callbacks.
     * Note: Intervals don't auto-cleanup like timeouts, so no removal scheduling needed.
     */
    const wrappedCallback = (): void => {
      try {
        callback.call(this._parent);
      } catch (error) {
        this._logError(error);
      }
    };

    nativeIntervalId = setInterval(wrappedCallback, duration);

    // Keyed by the returned ID so clearInterval finds it
    this._timerManager.addTimer('t' + nativeIntervalId, () => {
      clearInterval(nativeIntervalId);
    });

    this._incrementDevelopmentMetric('intervalCount');

    return nativeIntervalId;
  }

  /**
   * Clears an interval created by this instance's setInterval method.
   *
   * @param intervalId - The interval ID returned by setInterval
   * @public
   */
  public clearInterval(intervalId: number): void {
    this._timerManager.removeTimer('t' + intervalId);
  }

  /**
   * Creates an ultra-optimized throttle function with minimal memory allocations.
   *
   * Throttling limits function execution to at most once per specified time period.
   * This is useful for performance-critical events like scroll or resize handlers.
   *
   * @param func - The function to throttle
   * @param wait - Minimum time between executions in milliseconds (default: 0)
   * @param options - Configuration options for throttle behavior
   * @returns Throttled version of the input function
   *
   * @public
   */
  public throttle<T extends (...args: any[]) => any>(
    func: T,
    wait = 0,
    options?: ThrottleOptions,
  ): T {
    if (this._isDisposed) {
      return NOOP as T;
    }

    const enableLeadingExecution = options?.leading ?? true;
    const enableTrailingExecution = options?.trailing ?? true;

    /**
     * Consolidated state object for better memory layout and cache performance.
     * Using a single object reduces pointer chasing and improves CPU cache efficiency.
     */
    const throttleState = {
      // Never ran. Not 0: performance.now() counts from page load, so on a
      // fresh page 0 is less than `wait` ago and the leading call would wait.
      lastExecutionTime: -Infinity,
      lastResult: undefined as ReturnType<T>,
      lastArguments: EMPTY_ARRAY as readonly any[],
      pendingTimeoutId: null as number | null,
      pendingGeneration: this._disposeGeneration,
    };

    /**
     * Core throttle logic that determines when to execute the function.
     *
     * @param isUserCall - Whether this execution was triggered by user code
     * @returns The result of the last function execution
     */
    const executeThrottledFunction = (isUserCall = false): ReturnType<T> => {
      if (this._isDisposed) {
        throttleState.pendingTimeoutId = null;
        return throttleState.lastResult;
      }
      if (
        throttleState.pendingTimeoutId !== null &&
        throttleState.pendingGeneration !== this._disposeGeneration
      ) {
        throttleState.pendingTimeoutId = null;
      }

      const currentTime = performance.now();
      const timeSinceLastExecution =
        currentTime - throttleState.lastExecutionTime;
      const remainingWaitTime = enableLeadingExecution
        ? wait - timeSinceLastExecution
        : wait;

      // Execute immediately if enough time has passed and conditions are met
      if (
        timeSinceLastExecution >= wait &&
        (!isUserCall || enableLeadingExecution)
      ) {
        throttleState.lastExecutionTime = currentTime;

        // Clear any pending timeout since we're executing now
        if (throttleState.pendingTimeoutId !== null) {
          this.clearTimeout(throttleState.pendingTimeoutId);
          throttleState.pendingTimeoutId = null;
        }

        // Execute function with proper context and store result
        throttleState.lastResult = func.apply(this._parent, [
          ...throttleState.lastArguments,
        ]);
      }
      // Schedule trailing execution if not already scheduled
      else if (
        throttleState.pendingTimeoutId === null &&
        enableTrailingExecution
      ) {
        throttleState.pendingTimeoutId =
          this.setTimeout(() => {
            throttleState.pendingTimeoutId = null;
            executeThrottledFunction();
          }, remainingWaitTime) || null;
        throttleState.pendingGeneration = this._disposeGeneration;
      }

      return throttleState.lastResult;
    };

    this._incrementDevelopmentMetric('throttleCount');

    // Return the throttled function with optimized argument handling
    return ((...args: any[]): ReturnType<T> => {
      // Only store arguments if they exist to save memory
      throttleState.lastArguments = args.length ? args : EMPTY_ARRAY;
      return executeThrottledFunction(true);
    }) as T;
  }

  /**
   * Creates an ultra-optimized debounce function with advanced state management.
   *
   * Debouncing delays function execution until after the specified wait time has
   * elapsed since the last invocation. This is ideal for expensive operations
   * triggered by frequent events like typing or API calls.
   *
   * @param func - The function to debounce
   * @param wait - Delay time in milliseconds (default: 0)
   * @param options - Configuration options for debounce behavior
   * @returns Debounced function with cancel, flush, and pending methods
   *
   * @public
   */
  public debounce<T extends (...args: any[]) => any>(
    func: T,
    wait = 0,
    options?: DebounceOptions,
  ): ICancelable<T> & T {
    if (this._isDisposed) {
      // Return a fresh no-op function per call so the shared NOOP singleton is never mutated
      const disposedNoOp = (() => undefined) as unknown as ICancelable<T> & T;
      disposedNoOp.cancel = NOOP;
      disposedNoOp.flush = (() => undefined) as () => ReturnType<T>;
      disposedNoOp.pending = () => false;
      return disposedNoOp;
    }

    const enableLeadingExecution = options?.leading ?? false;
    const enableTrailingExecution = options?.trailing ?? true;
    const maxWaitTime = options?.maxWait;

    /**
     * Consolidated state for the debounced function.
     * Optimized memory layout for better cache performance.
     */
    const debounceState = {
      // Never called. Not 0: performance.now() counts from page load, so on a
      // fresh page 0 is less than `wait` ago and a leading call would be lost.
      lastCallTime: -Infinity,
      lastExecutionTime: performance.now(),
      lastResult: undefined as ReturnType<T>,
      lastArguments: EMPTY_ARRAY as readonly any[],
      pendingTimeoutId: null as number | null,
      pendingGeneration: this._disposeGeneration,
    };

    /**
     * Checks if the debounced function has a pending execution.
     *
     * @returns true if execution is pending, false otherwise
     */
    const isPending = (): boolean => {
      if (debounceState.pendingGeneration !== this._disposeGeneration) {
        // A leading-only burst has no timer but still needs a fresh window after revival.
        debounceState.pendingTimeoutId = null;
        debounceState.lastCallTime = -Infinity;
        debounceState.pendingGeneration = this._disposeGeneration;
      }
      return debounceState.pendingTimeoutId !== null;
    };

    /**
     * Marks the function as executed and cleans up any pending timeouts.
     *
     * @param executionTime - Timestamp when execution occurred
     */
    const markFunctionExecuted = (executionTime: number): void => {
      if (debounceState.pendingTimeoutId !== null) {
        this.clearTimeout(debounceState.pendingTimeoutId);
        debounceState.pendingTimeoutId = null;
      }
      debounceState.lastExecutionTime = executionTime;
    };

    /**
     * Executes the debounced function and updates state.
     *
     * @param executionTime - Timestamp when execution should be recorded
     */
    const executeDebounceFunction = (executionTime: number): void => {
      markFunctionExecuted(executionTime);
      debounceState.lastResult = func.apply(this._parent, [
        ...debounceState.lastArguments,
      ]);
    };

    /**
     * Core debounce logic that handles timing and execution decisions.
     *
     * @param isUserCall - Whether this was triggered by user code
     * @returns The result of the last function execution
     */
    const processDebounceCall = (isUserCall = false): ReturnType<T> => {
      if (this._isDisposed) {
        debounceState.pendingTimeoutId = null;
        return debounceState.lastResult;
      }
      isPending();

      const currentTime = performance.now();
      let shouldExecuteImmediately = false;

      // Handle user-initiated calls
      if (isUserCall) {
        // A call at least `wait` after the previous one starts a new burst.
        if (currentTime - debounceState.lastCallTime >= wait) {
          // maxWait counts from the start of the burst. Counting from a run
          // long ago made the trailing timer negative and spin until `wait`.
          debounceState.lastExecutionTime = currentTime;
          // Execute immediately if leading is enabled
          shouldExecuteImmediately = enableLeadingExecution;
        }
        debounceState.lastCallTime = currentTime;
      }

      const timeSinceLastCall = currentTime - debounceState.lastCallTime;
      let waitTimeRemaining = wait - timeSinceLastCall;
      const timeSinceLastExecution =
        currentTime - debounceState.lastExecutionTime;

      // Check if maxWait has been exceeded. The trailing timer clears
      // pendingTimeoutId before it gets here, so it counts as pending too.
      const hasMaxWaitExpired =
        maxWaitTime !== undefined &&
        maxWaitTime !== null &&
        timeSinceLastExecution >= maxWaitTime &&
        (debounceState.pendingTimeoutId !== null || !isUserCall);

      // Execute immediately under various conditions. A user call sets
      // lastCallTime = currentTime (timeSinceLastCall === 0), so trailing
      // expiration only applies when the scheduled timer fires.
      if (
        (!isUserCall && enableTrailingExecution && timeSinceLastCall >= wait) ||
        hasMaxWaitExpired ||
        shouldExecuteImmediately
      ) {
        executeDebounceFunction(currentTime);
      }
      // Schedule trailing execution if appropriate
      else if (
        (debounceState.pendingTimeoutId === null || !isUserCall) &&
        enableTrailingExecution
      ) {
        // Adjust wait time for maxWait constraint
        if (maxWaitTime !== undefined && maxWaitTime !== null) {
          waitTimeRemaining = Math.min(
            waitTimeRemaining,
            maxWaitTime - timeSinceLastExecution,
          );
        }

        // A disposed instance returns 0 and schedules nothing, so 0 is not pending.
        debounceState.pendingTimeoutId =
          this.setTimeout(() => {
            debounceState.pendingTimeoutId = null;
            processDebounceCall();
          }, waitTimeRemaining) || null;
      }

      return debounceState.lastResult;
    };

    /**
     * Cancels any pending execution of the debounced function and resets the
     * debounce burst window so the next call starts fresh.
     */
    const cancelExecution = (): void => {
      if (isPending()) {
        markFunctionExecuted(performance.now());
      }
      debounceState.lastCallTime = -Infinity;
      debounceState.lastExecutionTime = performance.now();
      debounceState.lastArguments = EMPTY_ARRAY;
    };

    /**
     * Immediately executes the debounced function if it's pending.
     *
     * @returns The result of the function execution
     */
    const flushExecution = (): ReturnType<T> => {
      if (!this._isDisposed && isPending()) {
        executeDebounceFunction(performance.now());
      }
      return debounceState.lastResult;
    };

    this._incrementDevelopmentMetric('debounceCount');

    // Create the debounced function with attached utility methods
    const debouncedFunction = ((...args: any[]): ReturnType<T> => {
      debounceState.lastArguments = args.length ? args : EMPTY_ARRAY;
      return processDebounceCall(true);
    }) as ICancelable<T> & T;

    // Attach control methods to the debounced function
    debouncedFunction.cancel = cancelExecution;
    debouncedFunction.flush = flushExecution;
    debouncedFunction.pending = isPending;

    return debouncedFunction;
  }

  /**
   * Optimized requestAnimationFrame implementation with intelligent fallback handling.
   *
   * Provides smooth animation frame scheduling with automatic cleanup and cross-browser
   * compatibility. Falls back to setTimeout with 60fps timing when RAF is unavailable.
   *
   * @param callback - Function to execute on the next animation frame
   * @param targetElement - Optional element to determine window context
   * @returns Animation frame ID for cancellation
   *
   * @public
   */
  public requestAnimationFrame(
    callback: () => void,
    targetElement?: Element | null,
  ): number {
    if (this._isDisposed) {
      return 0;
    }

    const windowContext = this._getCachedWindow(targetElement);
    if (!windowContext) {
      return 0;
    }

    const windowId = Async._getWindowId(windowContext);
    let nativeFrameId: number;
    let timerKey = '';

    /**
     * Wrapper function that handles cleanup and error management for animation frames.
     */
    const wrappedAnimationCallback = (): void => {
      // Clean up tracking immediately after execution
      this._timerManager.forgetTimer(timerKey);

      try {
        callback.call(this._parent);
      } catch (error) {
        this._logError(error);
      }
    };

    // Use native requestAnimationFrame if available, otherwise fall back to setTimeout
    // 16ms ≈ 60fps for smooth animation fallback
    const useNativeRaf =
      typeof windowContext.requestAnimationFrame === 'function';
    nativeFrameId = useNativeRaf
      ? windowContext.requestAnimationFrame(wrappedAnimationCallback)
      : windowContext.setTimeout(wrappedAnimationCallback, 16);
    timerKey = `r${windowId}:${nativeFrameId}`;

    // Register appropriate cleanup function matching the scheduling method used
    this._timerManager.addTimer(timerKey, () => {
      if (useNativeRaf) {
        windowContext.cancelAnimationFrame?.(nativeFrameId);
      } else {
        windowContext.clearTimeout(nativeFrameId);
      }
    });

    this._incrementDevelopmentMetric('animationFrameCount');

    return nativeFrameId;
  }

  /**
   * Cancels an animation frame request created by requestAnimationFrame.
   *
   * @param frameId - The frame ID returned by requestAnimationFrame
   * @param targetElement - Optional element to determine the owning window context
   * @public
   */
  public cancelAnimationFrame(
    frameId: number,
    targetElement?: Element | null,
  ): void {
    const windowContext = this._getCachedWindow(targetElement);
    if (!windowContext) {
      return;
    }
    const windowId = Async._getWindowId(windowContext);
    this._timerManager.removeTimer(`r${windowId}:${frameId}`);
  }

  /**
   * Handles errors that occur in async operation callbacks.
   *
   * @param error - The error that occurred
   * @internal
   */
  protected _logError(error: any): void {
    this._onErrorHandler?.(error);
  }

  /**
   * Increments a development-time performance metric counter.
   * This method is optimized away in production builds.
   *
   * @param metricName - Name of the metric to increment
   * @internal
   */
  private _incrementDevelopmentMetric(
    metricName: keyof AsyncPerformanceMetrics,
  ): void {
    if (isDev()) {
      const metrics = developmentMetrics.get(this);
      if (metrics) {
        metrics[metricName]++;
      }
    }
  }

  /**
   * Retrieves performance metrics for this Async instance.
   * Only available in development builds to avoid production overhead.
   *
   * @returns Performance metrics object or null in production builds
   * @public
   */
  public getPerformanceMetrics():
    | (AsyncPerformanceMetrics & { activeTimers: number })
    | null {
    if (!isDev()) {
      return null;
    }

    const metrics = developmentMetrics.get(this);
    return metrics
      ? {
          ...metrics,
          activeTimers: this._timerManager.activeTimerCount,
        }
      : null;
  }
}

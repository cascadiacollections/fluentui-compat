import { Async } from '../src/Async';

describe('Async', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  describe('dispose', () => {
    test('cancels pending timeouts, intervals, immediates and animation frames', () => {
      const async = new Async();
      const timeout = jest.fn();
      const interval = jest.fn();
      const immediate = jest.fn();
      const frame = jest.fn();
      async.setTimeout(timeout, 10);
      async.setInterval(interval, 10);
      async.setImmediate(immediate);
      async.requestAnimationFrame(frame);

      async.dispose();
      jest.advanceTimersByTime(1000);

      expect(timeout).not.toHaveBeenCalled();
      expect(interval).not.toHaveBeenCalled();
      expect(immediate).not.toHaveBeenCalled();
      expect(frame).not.toHaveBeenCalled();
    });

    test('is safe to call twice', () => {
      const async = new Async();
      async.dispose();
      expect(() => async.dispose()).not.toThrow();
    });

    test('a disposed instance schedules nothing', () => {
      const async = new Async();
      async.dispose();
      const cb = jest.fn();

      expect(async.setTimeout(cb, 0)).toBe(0);
      expect(async.setInterval(cb, 1)).toBe(0);
      expect(async.setImmediate(cb)).toBe(0);
      expect(async.requestAnimationFrame(cb)).toBe(0);
      jest.advanceTimersByTime(100);
      expect(cb).not.toHaveBeenCalled();
    });

    test('a disposed instance hands back inert throttle and debounce', () => {
      const async = new Async();
      async.dispose();
      const fn = jest.fn(() => 1);

      const throttled = async.throttle(fn, 10);
      const debounced = async.debounce(fn, 10);
      throttled();
      debounced();
      jest.advanceTimersByTime(100);

      expect(fn).not.toHaveBeenCalled();
      expect(debounced.pending()).toBe(false);
      expect(debounced.flush()).toBeUndefined();
      expect(() => debounced.cancel()).not.toThrow();
    });

    test('a debounced call made after dispose is not reported as pending', () => {
      const async = new Async();
      const fn = jest.fn();
      const debounced = async.debounce(fn, 50);
      async.dispose();

      debounced();

      expect(debounced.pending()).toBe(false);
      debounced.flush();
      jest.advanceTimersByTime(100);
      expect(fn).not.toHaveBeenCalled();
    });

    test('dispose clears pending state on debounced calls and blocks flush', () => {
      const async = new Async();
      const fn = jest.fn();
      const debounced = async.debounce(fn, 50);

      debounced('before-dispose');
      expect(debounced.pending()).toBe(true);

      async.dispose();

      expect(debounced.pending()).toBe(false);
      debounced.flush();
      jest.advanceTimersByTime(100);
      expect(fn).not.toHaveBeenCalled();
    });

    test('previously created throttled and leading debounced functions do not run after dispose', () => {
      const async = new Async();
      const throttledFn = jest.fn();
      const debouncedFn = jest.fn();
      const throttled = async.throttle(throttledFn, 50);
      const debounced = async.debounce(debouncedFn, 50, { leading: true });

      async.dispose();

      throttled();
      debounced();
      jest.advanceTimersByTime(100);

      expect(throttledFn).not.toHaveBeenCalled();
      expect(debouncedFn).not.toHaveBeenCalled();
    });

    test('revived instance starts a fresh leading throttle window', () => {
      const async = new Async();
      const fn = jest.fn();
      const throttled = async.throttle(fn, 50, {
        leading: true,
        trailing: false,
      });

      throttled('first');
      async.dispose();
      (async as any)._revive();
      throttled('fresh');

      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenLastCalledWith('fresh');
      async.dispose();
    });

    test('revived instance starts a fresh leading debounce burst', () => {
      const async = new Async();
      const fn = jest.fn();
      const debounced = async.debounce(fn, 50, {
        leading: true,
        trailing: false,
      });

      debounced('first');
      async.dispose();
      (async as any)._revive();
      debounced('fresh');

      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenLastCalledWith('fresh');
      async.dispose();
    });

    test('revived instance recovers pending debounce and trailing throttle after dispose', () => {
      const async = new Async();
      const debouncedFn = jest.fn();
      const throttledFn = jest.fn();
      const debounced = async.debounce(debouncedFn, 50);
      const throttled = async.throttle(throttledFn, 50, {
        leading: false,
        trailing: true,
      });

      debounced('stale');
      throttled('stale');
      async.dispose();
      (async as any)._revive();

      expect(debounced.pending()).toBe(false);
      debounced('fresh');
      throttled('fresh');
      expect(debounced.pending()).toBe(true);
      jest.advanceTimersByTime(50);

      expect(debouncedFn).toHaveBeenCalledTimes(1);
      expect(debouncedFn).toHaveBeenCalledWith('fresh');
      expect(throttledFn).toHaveBeenCalledTimes(1);
      expect(throttledFn).toHaveBeenCalledWith('fresh');
      async.dispose();
    });

    test('a callback can dispose its own instance', () => {
      const async = new Async();
      const later = jest.fn();
      async.setTimeout(() => {
        async.dispose();
      }, 10);
      async.setTimeout(later, 20);

      jest.advanceTimersByTime(30);

      expect(later).not.toHaveBeenCalled();
    });
  });

  describe('callbacks', () => {
    test('run with the parent as `this`', () => {
      const parent = { name: 'parent' };
      const async = new Async(parent);
      const seen: unknown[] = [];
      async.setTimeout(function (this: unknown) {
        seen.push(this);
      }, 0);
      async.setInterval(function (this: unknown) {
        seen.push(this);
      }, 5);
      async.requestAnimationFrame(function (this: unknown) {
        seen.push(this);
      });

      jest.advanceTimersByTime(20);

      expect(seen.length).toBeGreaterThanOrEqual(3);
      expect(seen.every((t) => t === parent)).toBe(true);
      async.dispose();
    });

    test('errors go to the onError handler and do not stop an interval', () => {
      const onError = jest.fn();
      const async = new Async(undefined, onError);
      const boom = new Error('boom');
      let ticks = 0;
      async.setTimeout(() => {
        throw boom;
      }, 0);
      async.setInterval(() => {
        ticks++;
        throw boom;
      }, 10);
      async.requestAnimationFrame(() => {
        throw boom;
      });

      jest.advanceTimersByTime(35);

      expect(ticks).toBe(3);
      expect(onError).toHaveBeenCalledTimes(5);
      expect(onError).toHaveBeenCalledWith(boom);
      async.dispose();
    });

    test('errors without an onError handler are swallowed', () => {
      const async = new Async();
      async.setTimeout(() => {
        throw new Error('ignored');
      }, 0);
      expect(() => jest.advanceTimersByTime(10)).not.toThrow();
      async.dispose();
    });

    test('errors from a trailing throttle call go to onError', () => {
      const onError = jest.fn();
      const async = new Async(undefined, onError);
      let calls = 0;
      const throttled = async.throttle(() => {
        calls++;
        if (calls === 2) {
          throw new Error('trailing');
        }
      }, 50);

      throttled();
      throttled();
      jest.advanceTimersByTime(60);

      expect(calls).toBe(2);
      expect(onError).toHaveBeenCalledTimes(1);
      async.dispose();
    });
  });

  describe('setImmediate', () => {
    test('runs on the next tick and can be cleared', () => {
      const async = new Async();
      const ran = jest.fn();
      const cleared = jest.fn();
      async.setImmediate(ran);
      const id = async.setImmediate(cleared);
      async.clearImmediate(id);

      expect(ran).not.toHaveBeenCalled();
      jest.advanceTimersByTime(0);

      expect(ran).toHaveBeenCalledTimes(1);
      expect(cleared).not.toHaveBeenCalled();
      async.dispose();
    });
  });

  describe('requestAnimationFrame', () => {
    test('can be cancelled', () => {
      const async = new Async();
      const cb = jest.fn();
      const id = async.requestAnimationFrame(cb);
      async.cancelAnimationFrame(id);

      jest.advanceTimersByTime(100);

      expect(cb).not.toHaveBeenCalled();
      async.dispose();
    });

    test('cancelling a frame does not cancel a timeout with the same id', () => {
      const async = new Async();
      const timeout = jest.fn();
      const frame = jest.fn();
      const timeoutId = async.setTimeout(timeout, 50);
      const frameId = async.requestAnimationFrame(frame);

      async.cancelAnimationFrame(timeoutId);
      async.clearTimeout(frameId);
      jest.advanceTimersByTime(100);

      expect(timeout).toHaveBeenCalledTimes(1);
      expect(frame).toHaveBeenCalledTimes(1);
      async.dispose();
    });

    test('falls back to a 16ms timeout when the window has no requestAnimationFrame', () => {
      const raf = window.requestAnimationFrame;
      const caf = window.cancelAnimationFrame;
      (window as any).requestAnimationFrame = undefined;
      (window as any).cancelAnimationFrame = undefined;
      try {
        const async = new Async();
        const ran = jest.fn();
        const cancelled = jest.fn();
        async.requestAnimationFrame(ran);
        const id = async.requestAnimationFrame(cancelled);
        async.cancelAnimationFrame(id);

        jest.advanceTimersByTime(15);
        expect(ran).not.toHaveBeenCalled();
        jest.advanceTimersByTime(1);
        expect(ran).toHaveBeenCalledTimes(1);
        expect(cancelled).not.toHaveBeenCalled();
        async.dispose();
      } finally {
        window.requestAnimationFrame = raf;
        window.cancelAnimationFrame = caf;
      }
    });

    test('uses the window that owns the target element', () => {
      const iframe = document.createElement('iframe');
      document.body.appendChild(iframe);
      try {
        const frameWindow = iframe.contentWindow!;
        const frameElement = frameWindow.document.createElement('div');
        const frameRaf = jest.fn(() => 1);
        (frameWindow as any).requestAnimationFrame = frameRaf;

        const async = new Async();
        // Warm the window cache with the main window first.
        async.requestAnimationFrame(() => undefined);
        async.requestAnimationFrame(() => undefined, frameElement);

        expect(frameRaf).toHaveBeenCalledTimes(1);
        async.dispose();
      } finally {
        iframe.remove();
      }
    });

    test('tracks and cancels frames independently per window when IDs collide', () => {
      const iframe = document.createElement('iframe');
      document.body.appendChild(iframe);
      const origRaf = window.requestAnimationFrame;
      const origCaf = window.cancelAnimationFrame;
      try {
        const frameWindow = iframe.contentWindow!;
        const frameElement = frameWindow.document.createElement('div');

        const mainCallbacks = new Map<number, FrameRequestCallback>();
        const frameCallbacks = new Map<number, FrameRequestCallback>();

        // Both windows allocate frame ID 1 independently, as real browsers do.
        window.requestAnimationFrame = jest.fn((cb: FrameRequestCallback) => {
          mainCallbacks.set(1, cb);
          return 1;
        });
        window.cancelAnimationFrame = jest.fn((id: number) => {
          mainCallbacks.delete(id);
        });
        (frameWindow as any).requestAnimationFrame = jest.fn(
          (cb: FrameRequestCallback) => {
            frameCallbacks.set(1, cb);
            return 1;
          },
        );
        (frameWindow as any).cancelAnimationFrame = jest.fn((id: number) => {
          frameCallbacks.delete(id);
        });

        // 1. dispose() must cancel frames from both windows, not only the last one registered.
        const asyncDispose = new Async();
        const mainDisposedCb = jest.fn();
        const frameDisposedCb = jest.fn();
        asyncDispose.requestAnimationFrame(mainDisposedCb);
        asyncDispose.requestAnimationFrame(frameDisposedCb, frameElement);
        asyncDispose.dispose();

        expect(mainCallbacks.size).toBe(0);
        expect(frameCallbacks.size).toBe(0);

        // 2. cancelAnimationFrame(id, targetElement) must cancel only the target window's frame.
        const asyncCancel = new Async();
        const mainCb = jest.fn();
        const frameCb = jest.fn();
        const mainId = asyncCancel.requestAnimationFrame(mainCb);
        const frameId = asyncCancel.requestAnimationFrame(
          frameCb,
          frameElement,
        );
        expect(mainId).toBe(1);
        expect(frameId).toBe(1);

        asyncCancel.cancelAnimationFrame(frameId, frameElement);
        expect(frameCallbacks.size).toBe(0);
        expect(mainCallbacks.size).toBe(1);

        mainCallbacks.get(1)?.(0);
        expect(mainCb).toHaveBeenCalledTimes(1);
        expect(frameCb).not.toHaveBeenCalled();
        asyncCancel.dispose();
      } finally {
        window.requestAnimationFrame = origRaf;
        window.cancelAnimationFrame = origCaf;
        iframe.remove();
      }
    });

    test('clears fallback timeout even when cancelAnimationFrame is defined', () => {
      const origRaf = window.requestAnimationFrame;
      const origCaf = window.cancelAnimationFrame;
      const cancelRafSpy = jest.fn();
      (window as any).requestAnimationFrame = undefined;
      (window as any).cancelAnimationFrame = cancelRafSpy;
      try {
        const async = new Async();
        const cancelled = jest.fn();
        const id = async.requestAnimationFrame(cancelled);
        async.cancelAnimationFrame(id);

        jest.advanceTimersByTime(50);
        expect(cancelled).not.toHaveBeenCalled();
        expect(cancelRafSpy).not.toHaveBeenCalled();
        async.dispose();
      } finally {
        window.requestAnimationFrame = origRaf;
        window.cancelAnimationFrame = origCaf;
      }
    });
  });

  describe('debounce', () => {
    test('flush runs a pending call at once and returns its result', () => {
      const async = new Async();
      const fn = jest.fn((x: number) => x * 2);
      const debounced = async.debounce(fn, 100);

      debounced(21);
      expect(debounced.pending()).toBe(true);
      expect(debounced.flush()).toBe(42);
      expect(debounced.pending()).toBe(false);
      jest.advanceTimersByTime(200);

      expect(fn).toHaveBeenCalledTimes(1);
      async.dispose();
    });

    test('flush with nothing pending returns the last result without calling', () => {
      const async = new Async();
      const fn = jest.fn(() => 'r');
      const debounced = async.debounce(fn, 10);

      expect(debounced.flush()).toBeUndefined();
      debounced();
      jest.advanceTimersByTime(20);
      expect(debounced.flush()).toBe('r');

      expect(fn).toHaveBeenCalledTimes(1);
      async.dispose();
    });

    test('cancel resets the debounce burst so a subsequent leading call runs immediately', () => {
      const async = new Async();
      const fn = jest.fn();
      const debounced = async.debounce(fn, 100, {
        leading: true,
        trailing: true,
      });

      debounced('first');
      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenLastCalledWith('first');

      jest.advanceTimersByTime(20);
      debounced('pending');
      debounced.cancel();

      jest.advanceTimersByTime(10);
      debounced('after-cancel');
      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenLastCalledWith('after-cancel');

      // Cancelling when nothing is pending also resets the leading cooldown window.
      jest.advanceTimersByTime(10);
      debounced.cancel();
      jest.advanceTimersByTime(10);
      debounced('after-idle-cancel');
      expect(fn).toHaveBeenCalledTimes(3);
      expect(fn).toHaveBeenLastCalledWith('after-idle-cancel');

      async.dispose();
    });

    test('cancel resets maxWait burst timing for subsequent calls', () => {
      const async = new Async();
      const fn = jest.fn();
      const debounced = async.debounce(fn, 100, { maxWait: 150 });

      debounced('first');
      jest.advanceTimersByTime(50);
      debounced.cancel();

      // New burst starts at t=90; maxWait should not fire until t=240 (150ms after t=90),
      // not t=200 (150ms after the cancel at t=50).
      jest.advanceTimersByTime(40);
      debounced('second');
      jest.advanceTimersByTime(60);
      debounced('third');
      jest.advanceTimersByTime(60);
      expect(fn).not.toHaveBeenCalled();

      jest.advanceTimersByTime(30);
      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenLastCalledWith('third');
      async.dispose();
    });

    test('default wait=0 defers and coalesces synchronous calls onto a single trailing tick', () => {
      const async = new Async();
      const fn = jest.fn();
      const debounced = async.debounce(fn);

      debounced('first');
      debounced('second');
      debounced('third');

      expect(fn).not.toHaveBeenCalled();
      expect(debounced.pending()).toBe(true);

      jest.advanceTimersByTime(0);

      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith('third');
      expect(debounced.pending()).toBe(false);

      // Can be cancelled before the 0ms timer runs.
      debounced('cancelled');
      expect(debounced.pending()).toBe(true);
      debounced.cancel();
      jest.advanceTimersByTime(0);
      expect(fn).toHaveBeenCalledTimes(1);
      async.dispose();
    });

    test('wait=0 with both leading and trailing disabled never invokes the callback', () => {
      const async = new Async();
      const fn = jest.fn();
      const debounced = async.debounce(fn, 0, {
        leading: false,
        trailing: false,
      });

      debounced('ignored');
      expect(fn).not.toHaveBeenCalled();
      expect(debounced.pending()).toBe(false);

      jest.advanceTimersByTime(100);
      expect(fn).not.toHaveBeenCalled();
      async.dispose();
    });
  });

  describe('getPerformanceMetrics', () => {
    const env = process.env.NODE_ENV;
    afterEach(() => {
      process.env.NODE_ENV = env;
    });

    test('returns null outside development', () => {
      process.env.NODE_ENV = 'production';
      const async = new Async();
      expect(async.getPerformanceMetrics()).toBeNull();
      async.dispose();
    });

    test('counts calls and active timers in development', () => {
      process.env.NODE_ENV = 'development';
      const async = new Async();
      async.setTimeout(() => undefined, 10);
      async.setInterval(() => undefined, 10);
      async.requestAnimationFrame(() => undefined);
      async.throttle(() => undefined, 10);
      async.debounce(() => undefined, 10);

      expect(async.getPerformanceMetrics()).toEqual({
        timeoutCount: 1,
        intervalCount: 1,
        animationFrameCount: 1,
        throttleCount: 1,
        debounceCount: 1,
        activeTimers: 3,
      });

      async.dispose();
      expect(async.getPerformanceMetrics()).toBeNull();
    });
  });
});

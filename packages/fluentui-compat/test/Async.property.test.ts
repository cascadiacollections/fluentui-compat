import { Async } from '../src/Async';
import { mulberry32, randInt } from './prng';

const SEEDS = [1, 2, 3, 42, 1337, 2026];

describe('Async (property tests)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  test('clearTimeout with the returned id cancels the timeout', () => {
    const async = new Async();
    const cb = jest.fn();
    // Burn a few ids so the native id and the internal pool id differ.
    for (let i = 0; i < 5; i++) setTimeout(() => undefined, 0);
    const id = async.setTimeout(cb, 100);
    async.clearTimeout(id);
    jest.advanceTimersByTime(200);
    expect(cb).not.toHaveBeenCalled();
    async.dispose();
  });

  test('clearInterval with the returned id stops the interval', () => {
    const async = new Async();
    const cb = jest.fn();
    for (let i = 0; i < 5; i++) setTimeout(() => undefined, 0);
    const id = async.setInterval(cb, 10);
    jest.advanceTimersByTime(25);
    const callsBeforeClear = cb.mock.calls.length;
    async.clearInterval(id);
    jest.advanceTimersByTime(100);
    expect(cb.mock.calls.length).toBe(callsBeforeClear);
    async.dispose();
  });

  test('cancelAnimationFrame with the returned id cancels the frame', () => {
    const async = new Async();
    const cb = jest.fn();
    for (let i = 0; i < 5; i++) requestAnimationFrame(() => undefined);
    const id = async.requestAnimationFrame(cb);
    async.cancelAnimationFrame(id);
    jest.advanceTimersByTime(100);
    expect(cb).not.toHaveBeenCalled();
    async.dispose();
  });

  test('a timeout scheduled from inside a fired timeout callback still runs', () => {
    const async = new Async();
    const inner = jest.fn();
    async.setTimeout(() => {
      async.setTimeout(inner, 50);
    }, 10);
    jest.advanceTimersByTime(100);
    expect(inner).toHaveBeenCalledTimes(1);
    async.dispose();
  });

  test('debounce.cancel() prevents the pending trailing call', () => {
    const async = new Async();
    const fn = jest.fn();
    const debounced = async.debounce(fn, 100);
    debounced();
    debounced.cancel();
    jest.advanceTimersByTime(500);
    expect(fn).not.toHaveBeenCalled();
    async.dispose();
  });

  test('debounce: repeated calls inside the wait window still produce one trailing call', () => {
    const async = new Async();
    const fn = jest.fn();
    const debounced = async.debounce(fn, 100);
    debounced(1);
    jest.advanceTimersByTime(50);
    debounced(2); // timer at t=100 fires early, must reschedule from its own callback
    jest.advanceTimersByTime(500);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenLastCalledWith(2);
    async.dispose();
  });

  test('debounce on a disposed Async returns a fresh no-op per call without mutating shared NOOP', () => {
    const async = new Async();
    async.dispose();

    const debouncedA = async.debounce(() => 'a', 100);
    const debouncedB = async.debounce(() => 'b', 100);
    const throttled = async.throttle(() => 'c', 100);

    expect(debouncedA).not.toBe(debouncedB);
    expect(debouncedA()).toBeUndefined();
    expect(debouncedA.pending()).toBe(false);
    expect(debouncedA.flush()).toBeUndefined();

    // Mutating one disposed debounced wrapper must not affect others or throttled NOOP
    const customCancel = jest.fn();
    debouncedA.cancel = customCancel;
    expect(debouncedB.cancel).not.toBe(customCancel);
    expect(
      (throttled as unknown as { cancel?: unknown }).cancel,
    ).toBeUndefined();
  });

  test.each(SEEDS)(
    'random setTimeout/clearTimeout schedule matches a model (seed %i)',
    (seed) => {
      const rand = mulberry32(seed);
      const async = new Async();
      const fired = new Set<number>();
      const expected = new Set<number>();
      const live: Array<{ key: number; id: number }> = [];
      let key = 0;

      for (let step = 0; step < 60; step++) {
        const op = rand();
        if (op < 0.5) {
          const k = key++;
          const delay = randInt(rand, 0, 50);
          const id = async.setTimeout(() => fired.add(k), delay);
          live.push({ key: k, id });
          expected.add(k);
        } else if (op < 0.8 && live.length) {
          const [victim] = live.splice(randInt(rand, 0, live.length - 1), 1);
          async.clearTimeout(victim.id);
          if (!fired.has(victim.key)) expected.delete(victim.key);
        } else {
          jest.advanceTimersByTime(randInt(rand, 0, 30));
        }
      }
      jest.advanceTimersByTime(1000);
      expect([...fired].sort((a, b) => a - b)).toEqual(
        [...expected].sort((a, b) => a - b),
      );
      async.dispose();
    },
  );

  // performance.now() counts from page load, so a fresh page is inside the
  // first wait window. The first call must still count as long after "the
  // last one": a throttle used to wait out the rest of that window, and a
  // leading-only debounce dropped the call.
  test.each(SEEDS)(
    'the first throttled call runs at once, whenever the page started (seed %i)',
    (seed) => {
      const rand = mulberry32(seed);
      for (let trial = 0; trial < 20; trial++) {
        const wait = randInt(rand, 1, 2000);
        jest.useFakeTimers({ now: 0 });
        jest.advanceTimersByTime(randInt(rand, 0, 2 * wait));
        const async = new Async();
        const fn = jest.fn();
        async.throttle(fn, wait)('first');
        expect(fn).toHaveBeenCalledWith('first');
        async.dispose();
      }
    },
  );

  test.each(SEEDS)(
    'the first leading debounced call runs at once, whenever the page started (seed %i)',
    (seed) => {
      const rand = mulberry32(seed);
      for (let trial = 0; trial < 20; trial++) {
        const wait = randInt(rand, 1, 2000);
        jest.useFakeTimers({ now: 0 });
        jest.advanceTimersByTime(randInt(rand, 0, 2 * wait));
        const async = new Async();
        const fn = jest.fn();
        async.debounce(fn, wait, { leading: true, trailing: rand() < 0.5 })(
          'first',
        );
        expect(fn).toHaveBeenCalledWith('first');
        async.dispose();
      }
    },
  );

  /** Calls `fn` at random gaps; returns the call times and what ran when. */
  function drive(
    rand: () => number,
    wait: number,
    make: (fn: (arg: number) => void) => (arg: number) => void,
  ) {
    jest.useFakeTimers({ now: 0 });
    jest.advanceTimersByTime(randInt(rand, 0, 2 * wait));
    const runs: Array<{ at: number; arg: number }> = [];
    const calls: number[] = [];
    const wrapped = make((arg) => runs.push({ at: performance.now(), arg }));
    const count = randInt(rand, 1, 30);
    for (let i = 0; i < count; i++) {
      calls.push(performance.now());
      wrapped(i);
      if (i < count - 1) jest.advanceTimersByTime(randInt(rand, 0, 2 * wait));
    }
    jest.advanceTimersByTime(10 * wait);
    return { runs, calls };
  }

  test.each(SEEDS)(
    'throttle runs at most once per wait, first call at once, last arguments always (seed %i)',
    (seed) => {
      const rand = mulberry32(seed);
      for (let trial = 0; trial < 20; trial++) {
        const wait = randInt(rand, 1, 200);
        const async = new Async();
        const { runs, calls } = drive(rand, wait, (fn) =>
          async.throttle(fn, wait),
        );
        expect(runs[0]).toEqual({ at: calls[0], arg: 0 });
        for (let i = 1; i < runs.length; i++) {
          expect(runs[i].at - runs[i - 1].at).toBeGreaterThanOrEqual(wait);
        }
        expect(runs[runs.length - 1].arg).toBe(calls.length - 1);
        async.dispose();
      }
    },
  );

  test.each(SEEDS)(
    'trailing debounce runs once per burst, wait after its last call (seed %i)',
    (seed) => {
      const rand = mulberry32(seed);
      for (let trial = 0; trial < 20; trial++) {
        const wait = randInt(rand, 1, 200);
        const async = new Async();
        const { runs, calls } = drive(rand, wait, (fn) =>
          async.debounce(fn, wait),
        );
        // A burst ends at a call followed by a quiet gap of at least wait.
        const expected = calls
          .map((at, i) => ({ at: at + wait, arg: i }))
          .filter(
            (_, i) => i === calls.length - 1 || calls[i + 1] - calls[i] >= wait,
          );
        expect(runs).toEqual(expected);
        async.dispose();
      }
    },
  );

  // The trailing timer clears its own id before it re-checks, so maxWait never
  // counted as expired there: it rescheduled at 0ms until `wait` had passed.
  test('debounce maxWait runs from the trailing timer once maxWait has passed', () => {
    jest.useFakeTimers({ now: 0 });
    const async = new Async();
    const runs: Array<{ at: number; arg: number }> = [];
    const debounced = async.debounce(
      (arg: number) => runs.push({ at: performance.now(), arg }),
      50,
      { maxWait: 100 },
    );
    for (const at of [0, 30, 60, 90]) {
      jest.advanceTimersByTime(at - performance.now());
      debounced(at);
    }
    jest.advanceTimersByTime(500);
    expect(runs).toEqual([{ at: 100, arg: 90 }]);
    async.dispose();
  });

  // maxWait counted from the last run, however long ago, so the first call
  // after a quiet spell scheduled a negative delay and spun 0ms timers.
  test('debounce maxWait after a quiet spell waits `wait` with one timer', () => {
    jest.useFakeTimers({ now: 0 });
    const async = new Async();
    const setTimeoutSpy = jest.spyOn(async, 'setTimeout');
    const fn = jest.fn();
    const debounced = async.debounce(fn, 50, { maxWait: 100 });
    jest.advanceTimersByTime(1000);
    debounced();
    jest.advanceTimersByTime(49);
    expect(fn).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
    async.dispose();
  });

  test.each(SEEDS)(
    'debounce maxWait runs every call within maxWait, without spinning (seed %i)',
    (seed) => {
      const rand = mulberry32(seed);
      for (let trial = 0; trial < 20; trial++) {
        const wait = randInt(rand, 1, 200);
        const maxWait = randInt(rand, 1, 400);
        const leading = rand() < 0.3;
        const async = new Async();
        const setTimeoutSpy = jest.spyOn(async, 'setTimeout');
        const { runs, calls } = drive(rand, wait, (fn) =>
          async.debounce(fn, wait, { maxWait, leading }),
        );
        // Each call's arguments, or a later call's, run within maxWait of it.
        calls.forEach((at, i) => {
          const next = runs.find((run) => run.arg >= i);
          expect(next).toBeDefined();
          expect(next!.at - at).toBeLessThanOrEqual(maxWait);
        });
        expect(runs[runs.length - 1].arg).toBe(calls.length - 1);
        expect(setTimeoutSpy.mock.calls.length).toBeLessThanOrEqual(
          2 * calls.length,
        );
        async.dispose();
      }
    },
  );
});

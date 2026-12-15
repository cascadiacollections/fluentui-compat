import { EventGroup, EventListenerOptions } from '../src/EventGroup';
import { mulberry32, randInt } from './prng';

const SEEDS = [1, 2, 3, 42, 1337, 2026];
const OPTIONS: Array<EventListenerOptions | undefined> = [
  undefined,
  false,
  true,
  { capture: false },
  { capture: true },
  { passive: true },
];

const captureOf = (options: EventListenerOptions | undefined): boolean =>
  typeof options === 'boolean' ? options : !!options?.capture;

interface Listener {
  target: number;
  callback: number;
  capture: boolean;
}

/**
 * Runs random on()/off() sequences against real elements and checks which
 * callbacks a click reaches against a model of addEventListener semantics.
 */
function run(seed: number, withParent: boolean): void {
  const rand = mulberry32(seed);
  const pick = <T>(items: readonly T[]): T =>
    items[randInt(rand, 0, items.length - 1)];

  const targets = [0, 1, 2].map(() => document.createElement('div'));
  const calls = [0, 0, 0, 0];
  const callbacks = calls.map((_, i) => () => {
    calls[i]++;
  });
  const group = new EventGroup(withParent ? {} : undefined);
  let model: Listener[] = [];

  for (let step = 0; step < 60; step++) {
    const roll = rand();
    if (roll < 0.55) {
      const target = randInt(rand, 0, targets.length - 1);
      const callback = randInt(rand, 0, callbacks.length - 1);
      const options = pick(OPTIONS);
      group.on(targets[target], 'click', callbacks[callback], options);
      const listener = { target, callback, capture: captureOf(options) };
      // The DOM ignores a second identical listener. With a parent, each on()
      // registers its own wrapper, so every call adds a listener.
      const duplicate = model.some(
        (l) =>
          l.target === target &&
          l.callback === callback &&
          l.capture === listener.capture,
      );
      if (withParent || !duplicate) {
        model.push(listener);
      }
    } else if (roll < 0.97) {
      const target =
        rand() < 0.15 ? undefined : randInt(rand, 0, targets.length - 1);
      const callback =
        rand() < 0.3 ? undefined : randInt(rand, 0, callbacks.length - 1);
      const options = pick(OPTIONS);
      group.off(
        target === undefined ? undefined : targets[target],
        rand() < 0.2 ? undefined : 'click',
        callback === undefined ? undefined : callbacks[callback],
        options,
      );
      model = model.filter(
        (l) =>
          !(
            (target === undefined || l.target === target) &&
            (callback === undefined || l.callback === callback) &&
            (options === undefined || l.capture === captureOf(options))
          ),
      );
    } else {
      group.off();
      model = [];
    }

    calls.fill(0);
    targets.forEach((t) => t.click());
    const expected = callbacks.map(
      (_, i) => model.filter((l) => l.callback === i).length,
    );
    expect({ seed, step, calls }).toEqual({ seed, step, calls: expected });
  }

  group.dispose();
  calls.fill(0);
  targets.forEach((t) => t.click());
  expect(calls).toEqual([0, 0, 0, 0]);
}

describe('EventGroup (property tests)', () => {
  test.each(SEEDS)(
    'on/off match addEventListener semantics (seed %i)',
    (seed) => {
      run(seed, false);
    },
  );

  test.each(SEEDS)(
    'on/off match addEventListener semantics with a parent (seed %i)',
    (seed) => {
      run(seed, true);
    },
  );
});

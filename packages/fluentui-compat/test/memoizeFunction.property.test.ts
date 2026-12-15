import { memoizeFunction, resetMemoizations } from '../src/memoizeFunction';
import { mulberry32, randInt } from './prng';

const SEEDS = [1, 7, 99, 2026];

// Pool of edge-case primitives. Object.is decides whether two are the same argument.
const EDGE_VALUES: unknown[] = [
  0,
  -0,
  NaN,
  1,
  -1,
  Infinity,
  -Infinity,
  '',
  '0',
  'a',
  true,
  false,
  null,
  undefined,
  Symbol.for('s'),
  0n,
  1n,
];

describe('memoizeFunction (property tests)', () => {
  beforeEach(() => resetMemoizations());

  test('distinguishes 0 from -0', () => {
    const inv = memoizeFunction((x: number) => 1 / x);
    expect(inv(0)).toBe(Infinity);
    expect(inv(-0)).toBe(-Infinity);
  });

  test.each(SEEDS)(
    'memoized result equals direct result for edge primitives (seed %i)',
    (seed) => {
      const rand = mulberry32(seed);
      const raw = (...args: unknown[]) =>
        args
          .map((a) =>
            Object.is(a, -0)
              ? '-0'
              : typeof a === 'symbol'
                ? a.toString()
                : String(a),
          )
          .join('|');
      const memo = memoizeFunction(raw, 0);
      for (let i = 0; i < 500; i++) {
        const n = randInt(rand, 0, 3);
        const args = Array.from(
          { length: n },
          () => EDGE_VALUES[randInt(rand, 0, EDGE_VALUES.length - 1)],
        );
        expect(memo(...args)).toBe(raw(...args));
      }
    },
  );
});

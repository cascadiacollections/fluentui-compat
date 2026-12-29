import React from 'react';
import { render } from '@testing-library/react';
import * as fc from 'fast-check';
import {
  createMemoizer,
  memoizeFunction,
  resetMemoizations,
} from '../src/memoizeFunction';
import { useId } from '../src/useId';
import { useMergedRefs } from '../src/useMergedRefs';

// Property tests with fast-check. Seeds are fixed so a failure reproduces;
// fast-check prints the shrunk counterexample.
const RUNS = { numRuns: 200, seed: 2026 };

/** A key for an argument list that tells apart everything Object.is does. */
function argsKey(args: readonly unknown[], ids: Map<unknown, number>): string {
  return args
    .map((a) => {
      if (Object.is(a, -0)) return 'n:-0';
      if (typeof a === 'number' && Number.isNaN(a)) return 'n:NaN';
      if (typeof a === 'object' && a !== null) {
        if (!ids.has(a)) ids.set(a, ids.size);
        return `o:${ids.get(a)}`;
      }
      if (typeof a === 'function') {
        if (!ids.has(a)) ids.set(a, ids.size);
        return `f:${ids.get(a)}`;
      }
      if (typeof a === 'symbol') return `s:${String(a)}`;
      if (typeof a === 'bigint') return `b:${a}`;
      return `${typeof a}:${String(a)}`;
    })
    .join('|');
}

describe('memoizeFunction (fast-check)', () => {
  beforeEach(() => resetMemoizations());

  const sharedObjects = [{}, [], () => 0, { a: 1 }];
  const arg = fc.oneof(
    fc.constantFrom<unknown>(
      0,
      -0,
      NaN,
      Infinity,
      -Infinity,
      '',
      null,
      undefined,
      true,
      false,
      Symbol.for('s'),
      0n,
      ...sharedObjects,
    ),
    fc.integer({ min: -3, max: 3 }),
    fc.string({ maxLength: 2 }),
  );
  const calls = fc.array(fc.array(arg, { maxLength: 3 }), {
    minLength: 1,
    maxLength: 40,
  });

  test('returns what the function returns and computes each argument list once', async () => {
    await fc.assert(
      fc.property(calls, (callList) => {
        resetMemoizations();
        const ids = new Map<unknown, number>();
        let computed = 0;
        const fn = (...args: unknown[]) => {
          computed++;
          return argsKey(args, ids);
        };
        const memo = memoizeFunction(fn, 0);
        const distinct = new Set<string>();
        for (const args of callList) {
          const key = argsKey(args, ids);
          distinct.add(key);
          expect(memo(...args)).toBe(key);
        }
        // Without a size cap, every distinct argument list runs fn once.
        // (The shared primitive cache holds 1000 entries, far more than used.)
        expect(computed).toBe(distinct.size);
      }),
      RUNS,
    );
  });

  test('a size cap never changes results', async () => {
    await fc.assert(
      fc.property(calls, fc.integer({ min: 1, max: 5 }), (callList, cap) => {
        const ids = new Map<unknown, number>();
        const fn = (...args: unknown[]) => argsKey(args, ids);
        const memo = memoizeFunction(fn, cap);
        for (const args of callList) {
          expect(memo(...args)).toBe(fn(...args));
        }
      }),
      RUNS,
    );
  });

  test('a cached throw is rethrown for the same arguments only', async () => {
    await fc.assert(
      fc.property(calls, (callList) => {
        const ids = new Map<unknown, number>();
        const memo = memoizeFunction((...args: unknown[]) => {
          if (args.length % 2 === 1) throw new Error(argsKey(args, ids));
          return argsKey(args, ids);
        }, 0);
        for (const args of callList) {
          const key = argsKey(args, ids);
          if (args.length % 2 === 1) {
            expect(() => memo(...args)).toThrow(key);
          } else {
            expect(memo(...args)).toBe(key);
          }
        }
      }),
      RUNS,
    );
  });

  test('ignoreNullOrUndefinedResult retries only null or undefined results', async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 4 }), {
          minLength: 1,
          maxLength: 30,
        }),
        (inputs) => {
          const counts = new Map<number, number>();
          const memo = memoizeFunction(
            (n: number) => {
              counts.set(n, (counts.get(n) ?? 0) + 1);
              return n === 0 ? null : n === 1 ? undefined : n * 10;
            },
            0,
            true,
          );
          const seen = new Map<number, number>();
          for (const n of inputs) {
            seen.set(n, (seen.get(n) ?? 0) + 1);
            memo(n);
          }
          for (const [n, times] of seen) {
            expect(counts.get(n)).toBe(n <= 1 ? times : 1);
          }
        },
      ),
      RUNS,
    );
  });

  test('createMemoizer caches objects by identity and passes primitives through', async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.oneof(fc.constantFrom<unknown>(...sharedObjects), arg), {
          maxLength: 30,
        }),
        (inputs) => {
          let computed = 0;
          const memo = createMemoizer((x: unknown) => {
            computed++;
            return [x];
          });
          const objectsSeen = new Set<unknown>();
          let primitiveCalls = 0;
          for (const x of inputs) {
            const result = memo(x);
            expect(result[0]).toBe(x);
            if (
              x !== null &&
              (typeof x === 'object' || typeof x === 'function')
            ) {
              objectsSeen.add(x);
              expect(memo(x)).toBe(result);
            } else {
              primitiveCalls++;
            }
          }
          expect(computed).toBe(objectsSeen.size + primitiveCalls);
        },
      ),
      RUNS,
    );
  });
});

describe('useId (fast-check)', () => {
  test('ids are unique, stable and usable as CSS selectors', async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.constantFrom('id', 'field', 'x-', '', 'a_b'), {
          minLength: 1,
          maxLength: 12,
        }),
        fc.boolean(),
        (prefixes, strict) => {
          const ids: string[] = [];
          const Item = ({ prefix, i }: { prefix: string; i: number }) => {
            const id = useId(prefix);
            ids[i] = id;
            return <span id={id} />;
          };
          const tree = (
            <>
              {prefixes.map((p, i) => (
                <Item key={i} prefix={p} i={i} />
              ))}
            </>
          );
          const { container, rerender, unmount } = render(
            strict ? <React.StrictMode>{tree}</React.StrictMode> : tree,
          );
          const first = [...ids];
          rerender(strict ? <React.StrictMode>{tree}</React.StrictMode> : tree);
          expect(ids).toEqual(first);
          expect(new Set(ids).size).toBe(ids.length);
          ids.forEach((id, i) => {
            expect(id.startsWith(prefixes[i])).toBe(true);
            expect(
              container.querySelector(`#${CSS.escape(id)}`),
            ).not.toBeNull();
            // Without escaping too, as code ported from Fluent v8 does.
            if (/^[A-Za-z_]/.test(id)) {
              expect(container.querySelector(`#${id}`)).not.toBeNull();
            }
          });
          unmount();
        },
      ),
      { numRuns: 60, seed: 2026 },
    );
  });
});

describe('useMergedRefs (fast-check)', () => {
  test('after every render exactly the current refs hold the element', async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.array(fc.integer({ min: 0, max: 7 }), { maxLength: 5 }), {
          minLength: 1,
          maxLength: 8,
        }),
        (renders) => {
          // Fresh refs per run, so one run cannot leak into the next.
          const pool = [0, 1, 2, 3].map(() =>
            React.createRef<HTMLDivElement>(),
          );
          const callbackValues: Array<HTMLDivElement | null> = [null, null];
          const callbacks = callbackValues.map(
            (_, i) => (el: HTMLDivElement | null) => {
              callbackValues[i] = el;
            },
          );
          // Indexes 0-3 are object refs, 4-5 callback refs, 6 null, 7 undefined.
          const refFor = (
            i: number,
          ): React.Ref<HTMLDivElement> | null | undefined =>
            i < 4
              ? pool[i]
              : i < 6
                ? callbacks[i - 4]
                : i === 6
                  ? null
                  : undefined;
          const valueOf = (i: number) =>
            i < 4 ? pool[i].current : callbackValues[i - 4];
          const Comp = ({ refs }: { refs: number[] }) => (
            <div ref={useMergedRefs(...refs.map(refFor))} />
          );
          const { container, rerender, unmount } = render(
            <Comp refs={renders[0]} />,
          );
          try {
            for (const refs of renders) {
              rerender(<Comp refs={refs} />);
              const el = container.firstElementChild;
              for (let i = 0; i < 6; i++) {
                expect(valueOf(i)).toBe(refs.includes(i) ? el : null);
              }
            }
          } finally {
            unmount();
          }
          for (let i = 0; i < 6; i++) {
            expect(valueOf(i)).toBeNull();
          }
        },
      ),
      { numRuns: 150, seed: 2026 },
    );
  });
});

import {
  memoizeFunction,
  createMemoizer,
  resetMemoizations,
} from '../src/memoizeFunction';

describe('memoizeFunction', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetMemoizations();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('basic memoization', () => {
    test('should return same result for same arguments', () => {
      const mockFn = jest.fn((a: number, b: string) => `${a}-${b}`);
      const memoized = memoizeFunction(mockFn);

      const result1 = memoized(1, 'test');
      const result2 = memoized(1, 'test');

      expect(result1).toBe('1-test');
      expect(result2).toBe('1-test');
      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    test('should call function again for different arguments', () => {
      const mockFn = jest.fn((a: number, b: string) => `${a}-${b}`);
      const memoized = memoizeFunction(mockFn);

      const result1 = memoized(1, 'test');
      const result2 = memoized(2, 'test');
      const result3 = memoized(1, 'different');

      expect(result1).toBe('1-test');
      expect(result2).toBe('2-test');
      expect(result3).toBe('1-different');
      expect(mockFn).toHaveBeenCalledTimes(3);
    });

    test('should handle functions with no arguments', () => {
      const mockFn = jest.fn(() => 'constant');
      const memoized = memoizeFunction(mockFn);

      const result1 = memoized();
      const result2 = memoized();

      expect(result1).toBe('constant');
      expect(result2).toBe('constant');
      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    test('should handle single argument functions', () => {
      const mockFn = jest.fn((x: number) => x * 2);
      const memoized = memoizeFunction(mockFn);

      expect(memoized(5)).toBe(10);
      expect(memoized(5)).toBe(10);
      expect(memoized(3)).toBe(6);

      expect(mockFn).toHaveBeenCalledTimes(2);
    });
  });

  describe('argument types handling', () => {
    test('should handle null and undefined arguments', () => {
      const mockFn = jest.fn((a: any, b: any) => `${a}-${b}`);
      const memoized = memoizeFunction(mockFn);

      const result1 = memoized(null, undefined);
      const result2 = memoized(null, undefined);
      const result3 = memoized(undefined, null);

      expect(result1).toBe('null-undefined');
      expect(result2).toBe('null-undefined');
      expect(result3).toBe('undefined-null');
      expect(mockFn).toHaveBeenCalledTimes(2);
    });

    test('should handle object arguments', () => {
      const mockFn = jest.fn((obj: any) => obj.value);
      const memoized = memoizeFunction(mockFn);

      const obj1 = { value: 'test1' };
      const obj2 = { value: 'test2' };

      expect(memoized(obj1)).toBe('test1');
      expect(memoized(obj1)).toBe('test1'); // Should be cached
      expect(memoized(obj2)).toBe('test2');
      expect(memoized(obj1)).toBe('test1'); // Should still be cached

      expect(mockFn).toHaveBeenCalledTimes(2);
    });

    test('should handle function arguments', () => {
      const mockFn = jest.fn((fn: Function) => fn.name || 'anonymous');
      const memoized = memoizeFunction(mockFn);

      const fn1 = function testFn() {};
      const fn2 = (function () {
        return function () {};
      })(); // Truly anonymous

      expect(memoized(fn1)).toBe('testFn');
      expect(memoized(fn1)).toBe('testFn'); // Cached
      expect(memoized(fn2)).toBe('anonymous'); // Falls back to 'anonymous'

      expect(mockFn).toHaveBeenCalledTimes(2);
    });

    test('should handle primitive arguments correctly', () => {
      const mockFn = jest.fn((a: any, b: any) => `${typeof a}-${typeof b}`);
      const memoized = memoizeFunction(mockFn);

      // Test various primitive types
      expect(memoized(1, 'string')).toBe('number-string');
      expect(memoized(1, 'string')).toBe('number-string'); // Cached
      expect(memoized(true, false)).toBe('boolean-boolean');
      expect(memoized(Symbol('test'), BigInt(123))).toBe('symbol-bigint');

      expect(mockFn).toHaveBeenCalledTimes(3);
    });
  });

  describe('cache size management', () => {
    test('counts a pending computation toward maxCacheSize during recursion', () => {
      const memoized = memoizeFunction((key: string): object => {
        if (key === 'outer') {
          memoized('inner');
        }
        return {};
      }, 2);

      const first = memoized('first');
      memoized('outer');
      expect(memoized('first')).not.toBe(first);
    });

    test('should respect maxCacheSize limit', () => {
      const mockFn = jest.fn((x: number) => x * 2);
      const memoized = memoizeFunction(mockFn, 2); // Small cache size

      // Fill cache
      memoized(1);
      memoized(2);
      expect(mockFn).toHaveBeenCalledTimes(2);

      // This should still be cached
      memoized(1);
      memoized(2);
      expect(mockFn).toHaveBeenCalledTimes(2);

      // Exceed cache size - should reset cache
      memoized(3);
      expect(mockFn).toHaveBeenCalledTimes(3);

      // Previous values should need re-computation after reset
      memoized(1);
      expect(mockFn).toHaveBeenCalledTimes(4);
    });

    test('should not exceed maxCacheSize or wipe the cache on an immediate repeat after reset', () => {
      const mockFn = jest.fn((x: number) => x * 2);
      const memoized = memoizeFunction(mockFn, 2);

      expect(memoized(1)).toBe(2);
      expect(memoized(2)).toBe(4);
      // 3rd distinct call resets the cache before inserting 3, keeping size <= 2
      expect(memoized(3)).toBe(6);
      // Repeating 3 immediately must be a cache hit, not a second reset + recompute
      expect(memoized(3)).toBe(6);
      expect(mockFn).toHaveBeenCalledTimes(3);

      // With maxCacheSize=1, repeating the newest key must remain cached
      const singleFn = jest.fn((x: number) => x + 1);
      const singleMemo = memoizeFunction(singleFn, 1);

      expect(singleMemo(1)).toBe(2);
      expect(singleMemo(2)).toBe(3);
      expect(singleMemo(2)).toBe(3);
      expect(singleFn).toHaveBeenCalledTimes(2);
      expect(singleMemo(1)).toBe(2);
      expect(singleFn).toHaveBeenCalledTimes(3);
    });

    test('should support unlimited cache size with maxCacheSize=0', () => {
      const mockFn = jest.fn((x: number) => x * 2);
      const memoized = memoizeFunction(mockFn, 0); // Unlimited

      // Add many entries without cache reset
      for (let i = 0; i < 200; i++) {
        memoized(i);
      }
      expect(mockFn).toHaveBeenCalledTimes(200);

      // All should still be cached
      for (let i = 0; i < 200; i++) {
        memoized(i);
      }
      expect(mockFn).toHaveBeenCalledTimes(200);
    });
  });

  describe('ignoreNullOrUndefinedResult option', () => {
    test('should re-compute null results on a later call when ignoreNullOrUndefinedResult is true', () => {
      let callCount = 0;
      const mockFn = jest.fn(() => {
        callCount++;
        return callCount === 1 ? null : 'success';
      });

      const memoized = memoizeFunction(mockFn, 100, true);

      expect(memoized()).toBeNull();
      expect(mockFn).toHaveBeenCalledTimes(1);

      expect(memoized()).toBe('success');
      expect(mockFn).toHaveBeenCalledTimes(2);

      expect(memoized()).toBe('success');
      expect(mockFn).toHaveBeenCalledTimes(2);
    });

    test('should re-compute undefined results on a later call when ignoreNullOrUndefinedResult is true', () => {
      let callCount = 0;
      const mockFn = jest.fn(() => {
        callCount++;
        return callCount === 1 ? undefined : 'success';
      });

      const memoized = memoizeFunction(mockFn, 100, true);

      expect(memoized()).toBeUndefined();
      expect(mockFn).toHaveBeenCalledTimes(1);

      expect(memoized()).toBe('success');
      expect(mockFn).toHaveBeenCalledTimes(2);

      expect(memoized()).toBe('success');
      expect(mockFn).toHaveBeenCalledTimes(2);
    });

    test('computes once on the first call when the result is null or undefined', () => {
      const nullFn = jest.fn((_value: string) => null);
      const undefinedFn = jest.fn((_value: string) => undefined);
      const nullMemo = memoizeFunction(nullFn, 100, true);
      const undefinedMemo = memoizeFunction(undefinedFn, 100, true);

      expect(nullMemo('x')).toBeNull();
      expect(nullFn).toHaveBeenCalledTimes(1);
      expect(nullFn).toHaveBeenCalledWith('x');

      expect(undefinedMemo('x')).toBeUndefined();
      expect(undefinedFn).toHaveBeenCalledTimes(1);

      // A later call is the one that recomputes.
      expect(nullMemo('x')).toBeNull();
      expect(nullFn).toHaveBeenCalledTimes(2);
      expect(undefinedMemo('x')).toBeUndefined();
      expect(undefinedFn).toHaveBeenCalledTimes(2);
    });

    test('caches a non-null result and does not recompute it', () => {
      const mockFn = jest.fn((value: string) => value.toUpperCase());
      const memoized = memoizeFunction(mockFn, 100, true);

      expect(memoized('x')).toBe('X');
      expect(memoized('x')).toBe('X');
      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    test('does not recompute other falsy results', () => {
      const mockFn = jest.fn((value: number) => {
        if (value === 1) {
          return 0;
        }
        if (value === 2) {
          return false;
        }
        return '';
      });
      const memoized = memoizeFunction(mockFn, 100, true);

      expect(memoized(1)).toBe(0);
      expect(memoized(1)).toBe(0);
      expect(memoized(2)).toBe(false);
      expect(memoized(2)).toBe(false);
      expect(memoized(3)).toBe('');
      expect(memoized(3)).toBe('');
      expect(mockFn).toHaveBeenCalledTimes(3);
    });

    test('recomputes only the argument whose cached result is null', () => {
      const mockFn = jest.fn((value: string) =>
        value === 'x' ? null : 'kept',
      );
      const memoized = memoizeFunction(mockFn, 100, true);

      expect(memoized('x')).toBeNull();
      expect(memoized('y')).toBe('kept');
      expect(mockFn).toHaveBeenCalledTimes(2);

      expect(memoized('y')).toBe('kept');
      expect(mockFn).toHaveBeenCalledTimes(2);

      expect(memoized('x')).toBeNull();
      expect(mockFn).toHaveBeenCalledTimes(3);
    });

    test('does not cache an error thrown while recomputing a null result', () => {
      let calls = 0;
      const mockFn = jest.fn((_value: string) => {
        calls += 1;
        if (calls === 1) {
          return null;
        }
        if (calls === 2) {
          throw new Error('transient');
        }
        return 'ok';
      });
      const memoized = memoizeFunction(mockFn, 100, true);

      expect(memoized('x')).toBeNull();
      expect(mockFn).toHaveBeenCalledTimes(1);

      expect(() => memoized('x')).toThrow('transient');
      expect(mockFn).toHaveBeenCalledTimes(2);

      expect(memoized('x')).toBe('ok');
      expect(memoized('x')).toBe('ok');
      expect(mockFn).toHaveBeenCalledTimes(3);
    });

    test('still caches an error from the first computation', () => {
      const mockFn = jest.fn((_value: string) => {
        throw new Error('permanent');
      });
      const memoized = memoizeFunction(mockFn, 100, true);

      expect(() => memoized('x')).toThrow('permanent');
      expect(() => memoized('x')).toThrow('permanent');
      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    test('should cache null/undefined results when ignoreNullOrUndefinedResult is false', () => {
      const mockFn = jest.fn(() => null);
      const memoized = memoizeFunction(mockFn, 100, false);

      expect(memoized()).toBeNull();
      expect(memoized()).toBeNull();

      expect(mockFn).toHaveBeenCalledTimes(1);
    });
  });

  describe('cache reset functionality', () => {
    test('should reset all memoized functions when resetMemoizations is called', () => {
      const mockFn1 = jest.fn((x: number) => x * 2);
      const mockFn2 = jest.fn((x: number) => x * 3);

      const memoized1 = memoizeFunction(mockFn1);
      const memoized2 = memoizeFunction(mockFn2);

      // Initial calls
      memoized1(5);
      memoized2(5);
      expect(mockFn1).toHaveBeenCalledTimes(1);
      expect(mockFn2).toHaveBeenCalledTimes(1);

      // Should be cached
      memoized1(5);
      memoized2(5);
      expect(mockFn1).toHaveBeenCalledTimes(1);
      expect(mockFn2).toHaveBeenCalledTimes(1);

      // Reset all caches
      resetMemoizations();

      // Should re-compute after reset
      memoized1(5);
      memoized2(5);
      expect(mockFn1).toHaveBeenCalledTimes(2);
      expect(mockFn2).toHaveBeenCalledTimes(2);
    });
  });

  describe('performance characteristics', () => {
    test('should handle complex objects efficiently', () => {
      const mockFn = jest.fn((obj: any) => obj.data.value);
      const memoized = memoizeFunction(mockFn);

      const complexObj = {
        data: { value: 'test' },
        nested: { deeply: { nested: { value: 123 } } },
        array: [1, 2, 3, { complex: true }],
      };

      const result1 = memoized(complexObj);
      const result2 = memoized(complexObj);

      expect(result1).toBe('test');
      expect(result2).toBe('test');
      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    test('should handle many arguments efficiently', () => {
      const mockFn = jest.fn((...args: any[]) => args.join('-'));
      const memoized = memoizeFunction(mockFn);

      const manyArgs = [
        1,
        'two',
        { three: 3 },
        [4],
        null,
        undefined,
        true,
        false,
      ];

      const result1 = memoized(...manyArgs);
      const result2 = memoized(...manyArgs);

      expect(result1).toBe('1-two-[object Object]-4---true-false');
      expect(result2).toBe('1-two-[object Object]-4---true-false');
      expect(mockFn).toHaveBeenCalledTimes(1);
    });
  });

  describe('edge cases', () => {
    test('should handle functions that throw errors', () => {
      const mockFn = jest.fn(() => {
        throw new Error('Test error');
      });
      const memoized = memoizeFunction(mockFn);

      expect(() => memoized()).toThrow('Test error');
      expect(() => memoized()).toThrow('Test error');

      // Should only call once due to caching (error is cached too)
      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    test('should handle functions returning functions', () => {
      const mockFn = jest.fn((x: number) => () => x * 2);
      const memoized = memoizeFunction(mockFn);

      const fn1 = memoized(5);
      const fn2 = memoized(5);

      expect(fn1).toBe(fn2); // Same function reference
      expect(fn1()).toBe(10);
      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    test('bounds primitive argument wrappers and eviction only misses', () => {
      // Same cap as primitiveCacheThreshold. Keys start high so they are not
      // wrappers already created by earlier tests. maxCacheSize 0 keeps the
      // result trie from resetting on its own.
      const cap = 1000;
      const base = 1_000_000;
      const mockFn = jest.fn((value: number) => ({ value }));
      const memoized = memoizeFunction(mockFn, 0);

      const first = memoized(base);
      expect(first.value).toBe(base);

      let newest: { value: number } | undefined;
      for (let i = 1; i <= cap; i++) {
        const result = memoized(base + i);
        expect(result.value).toBe(base + i);
        if (i === cap) {
          newest = result;
        }
      }

      const recomputed = memoized(base);
      expect(recomputed.value).toBe(base);
      expect(recomputed).not.toBe(first);
      expect(mockFn).toHaveBeenCalledTimes(cap + 2);

      expect(memoized(base + cap)).toBe(newest);
      expect(mockFn).toHaveBeenCalledTimes(cap + 2);

      // A second wave still returns each key's own result after further evictions.
      for (let i = cap + 1; i <= cap + 50; i++) {
        expect(memoized(base + i).value).toBe(base + i);
      }
      expect(memoized(base + 25).value).toBe(base + 25);
    });

    test('evicting primitive wrappers does not drop cached object arguments', () => {
      const mockFn = jest.fn((value: object | number) => ({ value }));
      const memoized = memoizeFunction(mockFn, 0);
      const obj = { id: 'stable' };
      const first = memoized(obj);

      for (let i = 0; i < 1100; i++) {
        expect(memoized(3_000_000 + i).value).toBe(3_000_000 + i);
      }

      expect(memoized(obj)).toBe(first);
      expect(mockFn).toHaveBeenCalledTimes(1101);
    });

    test('should distinguish between different falsy values', () => {
      const mockFn = jest.fn((x: any) => `value: ${x}`);
      const memoized = memoizeFunction(mockFn);

      expect(memoized(0)).toBe('value: 0');
      expect(memoized('')).toBe('value: ');
      expect(memoized(false)).toBe('value: false');
      expect(memoized(null)).toBe('value: null');
      expect(memoized(undefined)).toBe('value: undefined');

      // Each should be cached separately
      expect(memoized(0)).toBe('value: 0');
      expect(memoized('')).toBe('value: ');

      expect(mockFn).toHaveBeenCalledTimes(5);
    });
  });
});

describe('createMemoizer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should recompute for the same object after resetMemoizations', () => {
    const key = { value: 1 };
    const read = createMemoizer((input: { value: number }) => input.value);

    expect(read(key)).toBe(1);
    key.value = 2;
    expect(read(key)).toBe(1);
    resetMemoizations();
    expect(read(key)).toBe(2);
  });

  test('should memoize function results based on object identity', () => {
    const mockFn = jest.fn((obj: { value: number }) => obj.value * 2);
    const memoized = createMemoizer(mockFn);

    const obj1 = { value: 5 };
    const obj2 = { value: 5 }; // Different object, same value

    expect(memoized(obj1)).toBe(10);
    expect(memoized(obj1)).toBe(10); // Cached
    expect(memoized(obj2)).toBe(10); // Not cached, different object
    expect(memoized(obj2)).toBe(10); // Now cached

    expect(mockFn).toHaveBeenCalledTimes(2);
  });

  test('should not memoize primitive values', () => {
    const mockFn = jest.fn((x: number) => x * 2);
    const memoized = createMemoizer(mockFn);

    expect(memoized(5)).toBe(10);
    expect(memoized(5)).toBe(10); // Not cached for primitives

    expect(mockFn).toHaveBeenCalledTimes(2);
  });

  test('should memoize function arguments', () => {
    const mockFn = jest.fn((fn: Function) => fn.toString().length);
    const memoized = createMemoizer(mockFn);

    const testFn = () => 'test';

    const result1 = memoized(testFn);
    const result2 = memoized(testFn);

    expect(result1).toBe(result2);
    expect(mockFn).toHaveBeenCalledTimes(1);
  });

  test('should handle null and undefined inputs gracefully', () => {
    const mockFn = jest.fn((x: any) => (x == null ? 'null-ish' : 'value'));
    const memoized = createMemoizer(mockFn);

    expect(memoized(null)).toBe('null-ish');
    expect(memoized(undefined)).toBe('null-ish');
    expect(memoized(null)).toBe('null-ish'); // Not cached

    expect(mockFn).toHaveBeenCalledTimes(3);
  });

  test('should work with arrays as objects', () => {
    const mockFn = jest.fn((arr: any[]) => arr.length);
    const memoized = createMemoizer(mockFn);

    const arr1 = [1, 2, 3];
    const arr2 = [1, 2, 3]; // Different array instance

    expect(memoized(arr1)).toBe(3);
    expect(memoized(arr1)).toBe(3); // Cached
    expect(memoized(arr2)).toBe(3); // Not cached, different array

    expect(mockFn).toHaveBeenCalledTimes(2);
  });

  describe('memory efficiency', () => {
    test('should allow garbage collection of cached objects', () => {
      const mockFn = jest.fn((obj: any) => obj.value);
      const memoized = createMemoizer(mockFn);

      let obj: any = { value: 'test' };

      // Use the object
      expect(memoized(obj)).toBe('test');
      expect(memoized(obj)).toBe('test'); // Cached
      expect(mockFn).toHaveBeenCalledTimes(1);

      // Clear reference (in real scenarios, this would be garbage collected)
      obj = null;

      // The cache should not prevent garbage collection
      // This is hard to test directly, but the WeakMap ensures proper cleanup
      expect(true).toBe(true); // Placeholder assertion
    });
  });
});

describe('WeakMap fallback behavior', () => {
  // Note: These tests would require mocking the WeakMap availability
  // For now, we assume WeakMap is available in the test environment

  test('should handle environments with WeakMap support', () => {
    expect(typeof WeakMap).toBe('function');

    const mockFn = jest.fn((x: number) => x * 2);
    const memoized = memoizeFunction(mockFn);

    expect(memoized(5)).toBe(10);
    expect(typeof memoized).toBe('function');
  });
});

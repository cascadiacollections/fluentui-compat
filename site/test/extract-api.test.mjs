import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractWorkspaceApi } from '../lib/extract-api.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');

describe('extractWorkspaceApi', () => {
  const api = extractWorkspaceApi(REPO_ROOT);

  it('extracts only registered ESLint rules and excludes internal helpers like importFix', () => {
    const ruleNames = api.eslint.items.map((item) => item.name).sort();
    assert.deepEqual(ruleNames, [
      'no-direct-fluentui-utilities',
      'prefer-fluentui-compat-bundle-icon',
      'prefer-fluentui-compat-hooks',
      'prefer-fluentui-compat-use-async',
    ]);
    assert.equal(api.counts.eslintRules, 4);
  });

  it('preserves the declared type of useIsomorphicLayoutEffect', () => {
    const hook = api.core.items.find((item) => item.name === 'useIsomorphicLayoutEffect');
    assert.equal(hook.signatures[0], 'const useIsomorphicLayoutEffect: typeof React.useEffect');
  });

  it('preserves full generic signatures when constraints contain arrow function types', () => {
    const memoize = api.core.items.find((item) => item.name === 'memoizeFunction');
    assert.ok(memoize, 'memoizeFunction should be extracted');
    assert.equal(
      memoize.signatures[0],
      'function memoizeFunction<T extends (...args: any[]) => RetType, RetType>(fn: T, maxCacheSize: number = 100, ignoreNullOrUndefinedResult: boolean = false,): T',
    );

    const createMemoizer = api.core.items.find((item) => item.name === 'createMemoizer');
    assert.ok(createMemoizer, 'createMemoizer should be extracted');
    assert.equal(
      createMemoizer.signatures[0],
      'function createMemoizer<F extends (input: any) => any>(getValue: F): F',
    );
  });

  it('extracts Async.throttle, Async.debounce, and full getPerformanceMetrics return type', () => {
    const asyncClass = api.core.items.find((item) => item.name === 'Async');
    assert.ok(asyncClass, 'Async class should be extracted');
    const methodNames = asyncClass.methods.map((m) => m.name);

    assert.ok(methodNames.includes('throttle'), 'Async.throttle should be extracted');
    assert.ok(methodNames.includes('debounce'), 'Async.debounce should be extracted');

    const throttle = asyncClass.methods.find((m) => m.name === 'throttle');
    assert.equal(
      throttle.signatures[0],
      'throttle<T extends (...args: any[]) => any>(func: T, wait = 0, options?: ThrottleOptions,): T',
    );

    const debounce = asyncClass.methods.find((m) => m.name === 'debounce');
    assert.equal(
      debounce.signatures[0],
      'debounce<T extends (...args: any[]) => any>(func: T, wait = 0, options?: DebounceOptions,): ICancelable<T> & T',
    );

    const metrics = asyncClass.methods.find((m) => m.name === 'getPerformanceMetrics');
    assert.ok(metrics, 'Async.getPerformanceMetrics should be extracted');
    assert.equal(
      metrics.signatures[0],
      'getPerformanceMetrics(): | (AsyncPerformanceMetrics & { activeTimers: number }) | null',
    );
  });

  it('extracts complete object type aliases without truncating at property semicolons', () => {
    const retType = api.core.items.find((item) => item.name === 'UseSetTimeoutReturnType');
    assert.ok(retType, 'UseSetTimeoutReturnType should be extracted');
    const sig = retType.signatures[0];
    assert.match(sig, /setTimeout:/);
    assert.match(sig, /clearTimeout:/);
    assert.ok(sig.trimEnd().endsWith('}'), `expected full object type ending in }, got: ${sig}`);
  });
});

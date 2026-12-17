import React from 'react';
import { render } from '@testing-library/react';
import { ThemeContext_unstable as ThemeContext } from '@fluentui/react-shared-contexts';
import { webLightTheme } from '@fluentui/react-components';
import { Async } from '../src/Async';
import { EventGroup } from '../src/EventGroup';
import type { IEventTarget } from '../src/EventGroup';
import { useAsync } from '../src/useAsync';
import { SmartFluentProvider } from '../src/FluentProvider';
import { FluentThemeConsumer } from '../src/FluentThemeConsumer';

// Paths the other suites do not reach.

describe('Async revival (used by useAsync under StrictMode)', () => {
  const originalEnv = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  test('reviving an instance that is not disposed changes nothing', () => {
    const async = new Async();
    (async as unknown as { _revive(): void })._revive();
    const cb = jest.fn();
    jest.useFakeTimers();
    async.setTimeout(cb, 1);
    jest.advanceTimersByTime(2);
    jest.useRealTimers();
    expect(cb).toHaveBeenCalledTimes(1);
  });

  test('a revived instance reports fresh development metrics', () => {
    process.env.NODE_ENV = 'development';
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    let instance!: Async;
    const Comp = () => {
      instance = useAsync();
      return null;
    };
    render(
      <React.StrictMode>
        <Comp />
      </React.StrictMode>,
    );
    expect(instance.getPerformanceMetrics()).toEqual(
      expect.objectContaining({ timeoutCount: 0, activeTimers: 0 }),
    );
    jest.restoreAllMocks();
  });
});

describe('EventGroup callback wrapper', () => {
  /** A target that keeps its listeners, so a test can call them directly. */
  function fakeTarget() {
    const listeners: Array<(...args: unknown[]) => void> = [];
    const target: IEventTarget = {
      addEventListener: (_name: string, cb: unknown) => {
        listeners.push(cb as (...args: unknown[]) => void);
      },
      removeEventListener: () => undefined,
    };
    return { target, listeners };
  }

  test('rethrows a callback error and logs it in development', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const parent = {};
    const group = new EventGroup(parent);
    const { target, listeners } = fakeTarget();
    group.on(target, 'boom', () => {
      throw new Error('boom');
    });
    expect(() => listeners[0]()).toThrow('boom');
    expect(error).toHaveBeenCalledWith(
      'EventGroup: Error in event callback:',
      expect.any(Error),
    );
    error.mockRestore();
    process.env.NODE_ENV = originalEnv;
  });

  test('a listener a target still holds does nothing after dispose', () => {
    const parent = {};
    const group = new EventGroup(parent);
    const { target, listeners } = fakeTarget();
    const cb = jest.fn();
    group.on(target, 'tick', cb);
    listeners[0]('a');
    expect(cb).toHaveBeenCalledWith('a');
    group.dispose();
    listeners[0]('b');
    expect(cb).toHaveBeenCalledTimes(1);
  });
});

describe('SmartFluentProvider theme comparison', () => {
  const originalEnv = process.env.NODE_ENV;
  let warn: jest.SpyInstance;
  beforeEach(() => {
    process.env.NODE_ENV = 'development';
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    warn.mockRestore();
  });

  test.each([
    ['fewer tokens', { colorNeutralForeground1: '#000' }],
    [
      'the same number of tokens with a different name',
      Object.fromEntries(
        Object.keys(webLightTheme).map((k, i) => [i === 0 ? 'other' : k, 1]),
      ),
    ],
    [
      'the same tokens with a different value',
      { ...webLightTheme, colorNeutralForeground1: 'red' },
    ],
  ])('a child theme with %s is not redundant', (_label, theme) => {
    render(
      <SmartFluentProvider theme={webLightTheme}>
        <SmartFluentProvider theme={theme as typeof webLightTheme}>
          x
        </SmartFluentProvider>
      </SmartFluentProvider>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  test('an equal copy of the parent theme is redundant', () => {
    render(
      <SmartFluentProvider theme={webLightTheme}>
        <SmartFluentProvider theme={{ ...webLightTheme }}>
          x
        </SmartFluentProvider>
      </SmartFluentProvider>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('FluentThemeConsumer overrides', () => {
  test('adding or removing an override key reaches consumers', () => {
    const seen: Array<Record<string, unknown>> = [];
    const Consumer = () => {
      seen.push(React.useContext(ThemeContext) as Record<string, unknown>);
      return null;
    };
    const tree = (overrides?: Record<string, string>) => (
      <ThemeContext.Provider value={webLightTheme}>
        <FluentThemeConsumer themeOverrides={overrides}>
          <Consumer />
        </FluentThemeConsumer>
      </ThemeContext.Provider>
    );
    const { rerender } = render(tree({ colorNeutralForeground1: 'red' }));
    rerender(
      tree({ colorNeutralForeground1: 'red', colorNeutralForeground2: 'blue' }),
    );
    expect(seen[seen.length - 1].colorNeutralForeground2).toBe('blue');
    rerender(tree({ colorNeutralForeground1: 'red' }));
    expect(seen[seen.length - 1].colorNeutralForeground2).toBe(
      (webLightTheme as Record<string, unknown>).colorNeutralForeground2,
    );
    rerender(tree(undefined));
    expect(seen[seen.length - 1]).toBe(webLightTheme);
  });
});

describe('memoization without WeakMap', () => {
  test('memoizeFunction and createMemoizer return the function unchanged', () => {
    const originalWeakMap = global.WeakMap;
    let mod!: typeof import('../src/memoizeFunction');
    try {
      // @ts-expect-error -- simulating a runtime without WeakMap
      global.WeakMap = undefined;
      jest.isolateModules(() => {
        mod = require('../src/memoizeFunction');
      });
    } finally {
      global.WeakMap = originalWeakMap;
    }
    const fn = (x: number) => x;
    expect(mod.memoizeFunction(fn)).toBe(fn);
    expect(mod.createMemoizer(fn)).toBe(fn);
  });
});

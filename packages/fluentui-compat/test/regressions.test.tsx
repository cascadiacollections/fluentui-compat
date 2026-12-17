import React from 'react';
import { act, render } from '@testing-library/react';
import { ThemeContext_unstable as ThemeContext } from '@fluentui/react-shared-contexts';
import { webLightTheme } from '@fluentui/react-components';
import type { Async } from '../src/Async';
import { useAsync } from '../src/useAsync';
import { useMergedRefs } from '../src/useMergedRefs';
import { SmartFluentProvider } from '../src/FluentProvider';
import { FluentThemeConsumer } from '../src/FluentThemeConsumer';

describe('useAsync under StrictMode', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('a mount effect that schedules through the instance still fires', () => {
    // The instance is documented as stable, so a mount-only effect is a
    // natural way to use it. StrictMode's remount must not leave that effect
    // holding an instance the first cleanup disposed.
    const cb = jest.fn();
    const Comp = () => {
      const async = useAsync();
      React.useEffect(() => {
        async.setTimeout(cb, 10);
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return null;
    };
    render(
      <React.StrictMode>
        <Comp />
      </React.StrictMode>,
    );
    act(() => {
      jest.advanceTimersByTime(20);
    });
    expect(cb).toHaveBeenCalledTimes(1);
  });

  test('returns the same instance on every render, including StrictMode', () => {
    const seen = new Set<Async>();
    let rerender!: () => void;
    const Comp = () => {
      const [, setN] = React.useState(0);
      rerender = () => setN((n) => n + 1);
      seen.add(useAsync());
      return null;
    };
    render(
      <React.StrictMode>
        <Comp />
      </React.StrictMode>,
    );
    act(() => rerender());
    expect(seen.size).toBe(1);
  });

  test('a child effect scheduling through a parent instance still fires', () => {
    // On the StrictMode remount, child effects run before the parent's.
    const cb = jest.fn();
    const Child = ({ async }: { async: Async }) => {
      React.useEffect(() => {
        const id = async.setTimeout(cb, 10);
        return () => async.clearTimeout(id);
      }, [async]);
      return null;
    };
    const Parent = () => <Child async={useAsync()} />;
    render(
      <React.StrictMode>
        <Parent />
      </React.StrictMode>,
    );
    act(() => {
      jest.advanceTimersByTime(20);
    });
    expect(cb).toHaveBeenCalledTimes(1);
  });

  test('still cancels pending work on a real unmount', () => {
    const cb = jest.fn();
    let instance!: Async;
    const Comp = () => {
      instance = useAsync();
      return null;
    };
    const { unmount } = render(
      <React.StrictMode>
        <Comp />
      </React.StrictMode>,
    );
    instance.setTimeout(cb, 10);
    unmount();
    jest.advanceTimersByTime(20);
    expect(cb).not.toHaveBeenCalled();
    // Calls after unmount are ignored.
    instance.setTimeout(cb, 10);
    jest.advanceTimersByTime(20);
    expect(cb).not.toHaveBeenCalled();
  });
});

describe('SmartFluentProvider redundancy check', () => {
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

  const redundantWarnings = () =>
    warn.mock.calls.filter((c) => String(c[0]).includes('redundant')).length;

  test('a provider without a theme that changes dir is not redundant', () => {
    render(
      <SmartFluentProvider theme={webLightTheme}>
        <SmartFluentProvider dir="rtl">x</SmartFluentProvider>
      </SmartFluentProvider>,
    );
    expect(redundantWarnings()).toBe(0);
  });

  test('a provider without a theme that sets overrides is not redundant', () => {
    render(
      <SmartFluentProvider theme={webLightTheme}>
        <SmartFluentProvider
          overrides_unstable={{ inputDefaultAppearance: 'filled-darker' }}
        >
          x
        </SmartFluentProvider>
      </SmartFluentProvider>,
    );
    expect(redundantWarnings()).toBe(0);
  });

  test('a provider without a theme that changes nothing is redundant', () => {
    render(
      <SmartFluentProvider theme={webLightTheme}>
        <SmartFluentProvider>x</SmartFluentProvider>
      </SmartFluentProvider>,
    );
    expect(redundantWarnings()).toBe(1);
  });
});

describe('FluentThemeConsumer context identity', () => {
  test('an inline but equal themeOverrides object does not re-render theme consumers', () => {
    let consumerRenders = 0;
    const Consumer = React.memo(() => {
      React.useContext(ThemeContext);
      consumerRenders++;
      return null;
    });
    let bump!: () => void;
    const App = () => {
      const [, setN] = React.useState(0);
      bump = () => setN((n) => n + 1);
      return (
        <ThemeContext.Provider value={webLightTheme}>
          <FluentThemeConsumer
            themeOverrides={{ colorNeutralForeground1: 'red' }}
          >
            <Consumer />
          </FluentThemeConsumer>
        </ThemeContext.Provider>
      );
    };
    render(<App />);
    const afterMount = consumerRenders;
    act(() => bump());
    act(() => bump());
    expect(consumerRenders).toBe(afterMount);
  });

  test('a changed override value still reaches consumers', () => {
    const seen: string[] = [];
    const Consumer = () => {
      const theme = React.useContext(ThemeContext) as Record<string, string>;
      seen.push(theme.colorNeutralForeground1);
      return null;
    };
    const { rerender } = render(
      <FluentThemeConsumer themeOverrides={{ colorNeutralForeground1: 'red' }}>
        <Consumer />
      </FluentThemeConsumer>,
    );
    rerender(
      <FluentThemeConsumer themeOverrides={{ colorNeutralForeground1: 'blue' }}>
        <Consumer />
      </FluentThemeConsumer>,
    );
    expect(seen[seen.length - 1]).toBe('blue');
  });
});

describe('useMergedRefs with a changing number of refs', () => {
  test('a ref added on a later render is attached', () => {
    const a = React.createRef<HTMLDivElement>();
    const b = React.createRef<HTMLDivElement>();
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    const Comp = ({ refs }: { refs: Array<React.Ref<HTMLDivElement>> }) => (
      <div ref={useMergedRefs(...refs)} />
    );
    const { rerender } = render(<Comp refs={[a]} />);
    rerender(<Comp refs={[a, b]} />);
    expect(a.current).toBeInstanceOf(HTMLDivElement);
    expect(b.current).toBeInstanceOf(HTMLDivElement);
    // No "changed size between renders" warning from React either.
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  test('a ref dropped on a later render is detached', () => {
    const a = React.createRef<HTMLDivElement>();
    const b = React.createRef<HTMLDivElement>();
    const Comp = ({ refs }: { refs: Array<React.Ref<HTMLDivElement>> }) => (
      <div ref={useMergedRefs(...refs)} />
    );
    const { rerender } = render(<Comp refs={[a, b]} />);
    rerender(<Comp refs={[a]} />);
    expect(a.current).toBeInstanceOf(HTMLDivElement);
    expect(b.current).toBeNull();
  });
});

describe('useId with older React id formats', () => {
  // React 18 returns ':r0:' and React 19.0/19.1 return '«r0»'. Neither works in
  // a CSS selector, which breaks `querySelector('#' + id)`. Fluent v8's
  // getId-based ids and Fluent v9's useId (which strips ':') both do.
  const loadWithNativeId = (nativeId: string) => {
    let mod!: typeof import('../src/useId');
    jest.isolateModules(() => {
      jest.doMock('react', () => ({
        useId: () => nativeId,
        useRef: () => ({ current: null }),
      }));
      mod = require('../src/useId');
    });
    return mod;
  };

  test.each([':r0:', '«r0»', ':R1a2:', '«R1a2»'])(
    'turns %s into an id usable in a CSS selector',
    (nativeId) => {
      const id = loadWithNativeId(nativeId).useId('field');
      document.body.innerHTML = `<div></div>`;
      document.body.firstElementChild!.id = id;
      expect(() => document.querySelector(`#${id}`)).not.toThrow();
      expect(document.querySelector(`#${id}`)).toBe(
        document.body.firstElementChild,
      );
      expect(id.startsWith('field')).toBe(true);
    },
  );

  test('distinct native ids stay distinct', () => {
    const ids = [':r0:', ':r1:', '«r0»', '«r1»', '_r_0_', '_r_1_'].map((n) =>
      loadWithNativeId(n).useId(),
    );
    // React 18 and 19.1 ids of the same counter map to one value, which is
    // fine because a page only runs one React version.
    expect(new Set(ids.slice(0, 2)).size).toBe(2);
    expect(new Set(ids.slice(2, 4)).size).toBe(2);
    expect(new Set(ids.slice(4)).size).toBe(2);
  });
});

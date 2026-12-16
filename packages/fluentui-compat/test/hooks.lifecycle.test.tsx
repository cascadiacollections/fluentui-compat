import React from 'react';
import { render } from '@testing-library/react';
import { useAsync } from '../src/useAsync';
import { useMergedRefs } from '../src/useMergedRefs';
import { useOnEvent } from '../src/useOnEvent';
import { useSetTimeout } from '../src/useSetTimeout';
import type { Async } from '../src/Async';

describe('hook lifecycle', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('useAsync instance still works after a StrictMode effect remount', () => {
    let instance: Async | undefined;
    const Comp = () => {
      instance = useAsync();
      return null;
    };
    render(
      <React.StrictMode>
        <Comp />
      </React.StrictMode>,
    );
    const cb = jest.fn();
    instance!.setTimeout(cb, 10);
    jest.advanceTimersByTime(20);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  test('useMergedRefs runs React 19 ref cleanup functions returned by callback refs', () => {
    const cleanup = jest.fn();
    const calls: Array<HTMLDivElement | null> = [];
    const cbRef = (el: HTMLDivElement | null) => {
      calls.push(el);
      return cleanup;
    };
    const Comp = () => {
      const merged = useMergedRefs<HTMLDivElement>(cbRef);
      return <div ref={merged} />;
    };
    const { unmount } = render(<Comp />);
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(calls).not.toContain(null);
  });

  test('useSetTimeout does not fire a timeout scheduled after unmount', () => {
    let api: ReturnType<typeof useSetTimeout> | undefined;
    const Comp = () => {
      api = useSetTimeout();
      return null;
    };
    const { unmount } = render(<Comp />);
    unmount();
    const cb = jest.fn();
    api!.setTimeout(cb, 10);
    jest.advanceTimersByTime(20);
    expect(cb).not.toHaveBeenCalled();
  });

  test('useSetTimeout keeps a timeout a child effect schedules during a StrictMode remount', () => {
    // On the StrictMode remount, child effects run before the parent's, so
    // the child calls setTimeout before useSetTimeout's own effect remounts.
    const cb = jest.fn();
    const Child = ({
      schedule,
    }: {
      schedule: ReturnType<typeof useSetTimeout>['setTimeout'];
    }) => {
      React.useEffect(() => {
        schedule(cb, 10);
      }, [schedule]);
      return null;
    };
    const Parent = () => {
      const { setTimeout } = useSetTimeout();
      return <Child schedule={setTimeout} />;
    };
    const { unmount } = render(
      <React.StrictMode>
        <Parent />
      </React.StrictMode>,
    );

    jest.advanceTimersByTime(20);
    expect(cb).toHaveBeenCalledTimes(1);
    unmount();
  });

  test('useOnEvent leaves exactly one listener after a StrictMode remount', () => {
    const handler = jest.fn();
    const Comp = () => {
      useOnEvent(window, 'resize', handler, { passive: true });
      return null;
    };
    const { unmount } = render(
      <React.StrictMode>
        <Comp />
      </React.StrictMode>,
    );

    window.dispatchEvent(new Event('resize'));
    expect(handler).toHaveBeenCalledTimes(1);

    unmount();
    window.dispatchEvent(new Event('resize'));
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

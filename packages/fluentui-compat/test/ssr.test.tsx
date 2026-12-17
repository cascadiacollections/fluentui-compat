/**
 * @jest-environment node
 */
import React from 'react';
import { renderToString } from 'react-dom/server';
import { Async } from '../src/Async';
import { getWindow } from '../src/getWindow';
import { useAsync } from '../src/useAsync';
import { useBoolean } from '../src/useBoolean';
import { useConst } from '../src/useConst';
import { useEventCallback } from '../src/useEventCallback';
import { useForceUpdate } from '../src/useForceUpdate';
import { useId } from '../src/useId';
import { useIsomorphicLayoutEffect } from '../src/useIsomorphicLayoutEffect';
import { useMergedRefs } from '../src/useMergedRefs';
import { useOnEvent } from '../src/useOnEvent';
import { usePrevious } from '../src/usePrevious';
import { useSetTimeout } from '../src/useSetTimeout';

describe('server rendering (no window)', () => {
  test('there is no window in this environment', () => {
    expect(typeof window).toBe('undefined');
    expect(getWindow()).toBeUndefined();
    expect(getWindow(null)).toBeUndefined();
  });

  test('every hook renders to a string without touching the DOM', () => {
    const errors = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const effect = jest.fn();
    const Comp = () => {
      const async = useAsync();
      const [on, { toggle }] = useBoolean(true);
      const constant = useConst(() => ({ n: 1 }));
      const onClick = useEventCallback(() => toggle());
      useForceUpdate();
      const id = useId('ssr');
      const providedId = useId('ssr', 'given');
      useIsomorphicLayoutEffect(effect);
      const ref = useMergedRefs<HTMLDivElement>(React.useRef(null));
      useOnEvent(null, 'click', () => undefined);
      useOnEvent({ current: null }, 'click', () => undefined, {
        passive: true,
      });
      const previous = usePrevious(on);
      const { setTimeout } = useSetTimeout();
      void async;
      void setTimeout;
      return (
        <div id={id} data-given={providedId} ref={ref} onClick={onClick}>
          {`${on}-${constant.n}-${previous}`}
        </div>
      );
    };

    const html = renderToString(<Comp />);

    expect(html).toContain('id="ssr');
    expect(html).toContain('data-given="given"');
    expect(html).toContain('true-1-undefined');
    // Effects never run on the server.
    expect(effect).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  test('Async skips window-only scheduling and keeps plain timers', () => {
    jest.useFakeTimers();
    try {
      const async = new Async();
      const cb = jest.fn();

      expect(async.setImmediate(cb)).toBe(0);
      expect(async.requestAnimationFrame(cb)).toBe(0);
      async.setTimeout(cb, 5);
      jest.advanceTimersByTime(10);

      expect(cb).toHaveBeenCalledTimes(1);
      async.dispose();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('server rendering without useLayoutEffect', () => {
  // React 18 logs "useLayoutEffect does nothing on the server" on every server
  // render of a component that calls it, so no hook may call it directly.
  test('no hook calls React.useLayoutEffect on the server', () => {
    const realReact = jest.requireActual<typeof React>('react');
    const layoutEffect = jest.fn();
    let hooks!: typeof import('../src/index');
    jest.isolateModules(() => {
      jest.doMock('react', () => ({
        ...realReact,
        useLayoutEffect: layoutEffect,
      }));
      hooks = require('../src/index');
    });
    const ref = realReact.createRef<HTMLDivElement>();
    const Comp = () => {
      hooks.useAsync();
      hooks.useBoolean(false);
      hooks.useConst(1);
      hooks.useEventCallback(() => 1);
      hooks.useForceUpdate();
      hooks.useId();
      hooks.useMergedRefs(ref);
      hooks.useOnEvent(undefined, 'click', () => undefined);
      hooks.usePrevious(1);
      hooks.useSetTimeout();
      return null;
    };
    renderToString(<Comp />);
    expect(layoutEffect).not.toHaveBeenCalled();
  });
});

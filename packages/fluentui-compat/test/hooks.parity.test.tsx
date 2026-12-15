import React from 'react';
import { act, fireEvent, render, renderHook } from '@testing-library/react';
import { useId } from '../src/useId';
import { useMergedRefs } from '../src/useMergedRefs';
import { useOnEvent } from '../src/useOnEvent';

describe('useOnEvent options', () => {
  test('an inline options object does not re-subscribe on every render', () => {
    const addSpy = jest.spyOn(window, 'addEventListener');
    const handler = jest.fn();
    const { rerender } = renderHook(() =>
      useOnEvent(window, 'resize', handler, { passive: true }),
    );
    const resizeAdds = () =>
      addSpy.mock.calls.filter(([name]) => name === 'resize').length;

    expect(resizeAdds()).toBe(1);
    rerender();
    rerender();
    expect(resizeAdds()).toBe(1);
    addSpy.mockRestore();
  });

  test('{ once: true } fires once even when the handler re-renders', () => {
    const handler = jest.fn();
    const Comp = () => {
      const [count, setCount] = React.useState(0);
      useOnEvent(
        document,
        'click',
        () => {
          handler();
          setCount((c) => c + 1);
        },
        { once: true },
      );
      return <span>{count}</span>;
    };
    render(<Comp />);

    act(() => {
      fireEvent.click(document);
    });
    act(() => {
      fireEvent.click(document);
    });

    expect(handler).toHaveBeenCalledTimes(1);
  });

  test('re-subscribes when the capture flag changes', () => {
    const addSpy = jest.spyOn(document, 'addEventListener');
    const removeSpy = jest.spyOn(document, 'removeEventListener');
    const { rerender } = renderHook(
      ({ capture }) =>
        useOnEvent(document, 'keydown', () => undefined, { capture }),
      { initialProps: { capture: false } },
    );
    rerender({ capture: true });

    const adds = addSpy.mock.calls.filter(([name]) => name === 'keydown');
    const removes = removeSpy.mock.calls.filter(([name]) => name === 'keydown');
    expect(adds).toHaveLength(2);
    expect(removes).toHaveLength(1);
    expect(adds[1][2]).toEqual(expect.objectContaining({ capture: true }));
    expect(removes[0][2]).toEqual(expect.objectContaining({ capture: false }));
    addSpy.mockRestore();
    removeSpy.mockRestore();
  });

  test('stops listening when an AbortSignal option aborts', () => {
    const controller = new AbortController();
    const handler = jest.fn();
    renderHook(() =>
      useOnEvent(window, 'focus', handler, { signal: controller.signal }),
    );

    window.dispatchEvent(new Event('focus'));
    controller.abort();
    window.dispatchEvent(new Event('focus'));

    expect(handler).toHaveBeenCalledTimes(1);
  });
});

describe('@fluentui/react-hooks parity', () => {
  test('useOnEvent accepts a ref object and listens on its current element', () => {
    const handler = jest.fn();
    const Comp = () => {
      const ref = React.useRef<HTMLButtonElement>(null);
      useOnEvent(ref, 'click', handler);
      return <button ref={ref}>b</button>;
    };
    const { getByRole, unmount } = render(<Comp />);

    fireEvent.click(getByRole('button'));
    expect(handler).toHaveBeenCalledTimes(1);

    const button = getByRole('button');
    unmount();
    fireEvent.click(button);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  test('useOnEvent listens on window even when a global named `current` exists', () => {
    const element = document.createElement('div');
    (window as any).current = element;
    try {
      const handler = jest.fn();
      renderHook(() => useOnEvent(window, 'resize', handler));

      window.dispatchEvent(new Event('resize'));
      expect(handler).toHaveBeenCalledTimes(1);
    } finally {
      delete (window as any).current;
    }
  });

  test('useOnEvent ignores a ref object that is still empty', () => {
    const ref = { current: null };
    expect(() =>
      renderHook(() => useOnEvent(ref, 'click', () => undefined)),
    ).not.toThrow();
  });

  test('useOnEvent ignores a ref to something that cannot listen', () => {
    const ref = { current: {} as EventTarget };
    expect(() =>
      renderHook(() => useOnEvent(ref, 'click', () => undefined)),
    ).not.toThrow();
  });

  test('useId returns the provided id when one is given', () => {
    const { result, rerender } = renderHook(
      ({ id }: { id?: string }) => useId('field', id),
      { initialProps: { id: 'from-props' } as { id?: string } },
    );
    expect(result.current).toBe('from-props');

    rerender({ id: undefined });
    expect(result.current).toMatch(/^field/);
  });

  test('useMergedRefs result exposes the current element', () => {
    let merged: ReturnType<typeof useMergedRefs<HTMLDivElement>> | undefined;
    const Comp = () => {
      merged = useMergedRefs<HTMLDivElement>(React.useRef(null));
      return <div data-testid="el" />;
    };
    const Host = () => {
      const [, force] = React.useState(0);
      void force;
      return <Comp />;
    };
    render(<Host />);
    expect(merged!.current).toBeNull();

    const el = document.createElement('div');
    act(() => {
      merged!(el);
    });
    expect(merged!.current).toBe(el);
  });
});

<<<<<<< HEAD
import React, { useRef, useState } from 'react';
import { render, renderHook, fireEvent, screen } from '@testing-library/react';
||||||| parent of e391d3d (fix(fluentui-compat): track ref.current changes in useOnEvent)
import { renderHook } from '@testing-library/react';
=======
import React from 'react';
import { render, renderHook } from '@testing-library/react';
>>>>>>> e391d3d (fix(fluentui-compat): track ref.current changes in useOnEvent)
import { useOnEvent } from '../src/useOnEvent';

describe('useOnEvent', () => {
  beforeEach(() => {
    // Clear any event listeners
    jest.clearAllMocks();
  });

  it('attaches event listener to window', () => {
    const handler = jest.fn();
    const addEventListenerSpy = jest.spyOn(window, 'addEventListener');

    renderHook(() => {
      useOnEvent(window, 'resize', handler);
    });

    expect(addEventListenerSpy).toHaveBeenCalledWith(
      'resize',
      expect.any(Function),
      undefined,
    );

    addEventListenerSpy.mockRestore();
  });

  it('attaches event listener to document', () => {
    const handler = jest.fn();
    const addEventListenerSpy = jest.spyOn(document, 'addEventListener');

    renderHook(() => {
      useOnEvent(document, 'click', handler);
    });

    expect(addEventListenerSpy).toHaveBeenCalledWith(
      'click',
      expect.any(Function),
      undefined,
    );

    addEventListenerSpy.mockRestore();
  });

  it('removes event listener on unmount', () => {
    const handler = jest.fn();
    const removeEventListenerSpy = jest.spyOn(window, 'removeEventListener');

    const { unmount } = renderHook(() => {
      useOnEvent(window, 'scroll', handler);
    });

    unmount();

    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      'scroll',
      expect.any(Function),
      undefined,
    );

    removeEventListenerSpy.mockRestore();
  });

  it('handles null target gracefully', () => {
    const handler = jest.fn();
    const addEventListenerSpy = jest.spyOn(window, 'addEventListener');

    renderHook(() => {
      useOnEvent(null, 'resize', handler);
    });

    expect(addEventListenerSpy).not.toHaveBeenCalled();

    addEventListenerSpy.mockRestore();
  });

  it('handles undefined target gracefully', () => {
    const handler = jest.fn();
    const addEventListenerSpy = jest.spyOn(window, 'addEventListener');

    renderHook(() => {
      useOnEvent(undefined, 'resize', handler);
    });

    expect(addEventListenerSpy).not.toHaveBeenCalled();

    addEventListenerSpy.mockRestore();
  });

  it('passes event listener options', () => {
    const handler = jest.fn();
    const addEventListenerSpy = jest.spyOn(window, 'addEventListener');
    const options = { passive: true, capture: false };

    renderHook(() => {
      useOnEvent(window, 'scroll', handler, options);
    });

    expect(addEventListenerSpy).toHaveBeenCalledWith(
      'scroll',
      expect.any(Function),
      options,
    );

    addEventListenerSpy.mockRestore();
  });

  it('re-attaches listener when target changes', () => {
    const handler = jest.fn();
    const addEventListenerSpy = jest.spyOn(window, 'addEventListener');
    const removeEventListenerSpy = jest.spyOn(window, 'removeEventListener');

    const { rerender } = renderHook<void, { target: Window | null }>(
      ({ target }) => {
        useOnEvent(target, 'resize', handler);
      },
      { initialProps: { target: window } },
    );

    expect(addEventListenerSpy).toHaveBeenCalledTimes(1);

    // Change to null (should remove listener)
    rerender({ target: null });
    expect(removeEventListenerSpy).toHaveBeenCalledTimes(1);

    // Change back to window (should add listener again)
    rerender({ target: window });
    expect(addEventListenerSpy).toHaveBeenCalledTimes(2);

    addEventListenerSpy.mockRestore();
    removeEventListenerSpy.mockRestore();
  });

  it('re-attaches listener when event name changes', () => {
    const handler = jest.fn();
    const addEventListenerSpy = jest.spyOn(window, 'addEventListener');
    const removeEventListenerSpy = jest.spyOn(window, 'removeEventListener');

    const { rerender } = renderHook(
      ({ eventName }) => {
        useOnEvent(window, eventName, handler);
      },
      { initialProps: { eventName: 'resize' as keyof WindowEventMap } },
    );

    expect(addEventListenerSpy).toHaveBeenCalledWith(
      'resize',
      expect.any(Function),
      undefined,
    );

    rerender({ eventName: 'scroll' as keyof WindowEventMap });

    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      'resize',
      expect.any(Function),
      undefined,
    );
    expect(addEventListenerSpy).toHaveBeenCalledWith(
      'scroll',
      expect.any(Function),
      undefined,
    );

    addEventListenerSpy.mockRestore();
    removeEventListenerSpy.mockRestore();
  });

  it('uses stable handler callback', () => {
    let callCount = 0;

    const { rerender } = renderHook(
      ({ count }) => {
        useOnEvent(window, 'resize', () => {
          callCount = count;
        });
      },
      { initialProps: { count: 0 } },
    );

    // Trigger resize event
    window.dispatchEvent(new Event('resize'));
    expect(callCount).toBe(0);

    // Re-render with new count
    rerender({ count: 5 });

    // Trigger resize again - should use new handler
    window.dispatchEvent(new Event('resize'));
    expect(callCount).toBe(5);
  });

  it('works with custom HTMLElement', () => {
    const element = document.createElement('div');
    const handler = jest.fn();
    const addEventListenerSpy = jest.spyOn(element, 'addEventListener');

    renderHook(() => {
      useOnEvent(element, 'click', handler);
    });

    expect(addEventListenerSpy).toHaveBeenCalledWith(
      'click',
      expect.any(Function),
      undefined,
    );

    addEventListenerSpy.mockRestore();
  });

  it('attaches listener with boolean capture option', () => {
    const handler = jest.fn();
    const addEventListenerSpy = jest.spyOn(document, 'addEventListener');

    renderHook(() => {
      useOnEvent(document, 'click', handler, true);
    });

    expect(addEventListenerSpy).toHaveBeenCalledWith(
      'click',
      expect.any(Function),
      true,
    );

    addEventListenerSpy.mockRestore();
  });

  it('handles multiple event listeners in same component', () => {
    const handler1 = jest.fn();
    const handler2 = jest.fn();
    const addEventListenerSpy = jest.spyOn(window, 'addEventListener');

    renderHook(() => {
      useOnEvent(window, 'resize', handler1);
      useOnEvent(window, 'scroll', handler2);
    });

    expect(addEventListenerSpy).toHaveBeenCalledWith(
      'resize',
      expect.any(Function),
      undefined,
    );
    expect(addEventListenerSpy).toHaveBeenCalledWith(
      'scroll',
      expect.any(Function),
      undefined,
    );

    addEventListenerSpy.mockRestore();
  });

  it('cleans up all listeners on unmount', () => {
    const handler1 = jest.fn();
    const handler2 = jest.fn();
    const removeEventListenerSpy = jest.spyOn(window, 'removeEventListener');

    const { unmount } = renderHook(() => {
      useOnEvent(window, 'resize', handler1);
      useOnEvent(window, 'scroll', handler2);
    });

    unmount();

    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      'resize',
      expect.any(Function),
      undefined,
    );
    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      'scroll',
      expect.any(Function),
      undefined,
    );

    removeEventListenerSpy.mockRestore();
  });

  it('handles conditional target', () => {
    const handler = jest.fn();
    const addEventListenerSpy = jest.spyOn(window, 'addEventListener');

    const { rerender } = renderHook(
      ({ shouldListen }) => {
        useOnEvent(shouldListen ? window : null, 'resize', handler);
      },
      { initialProps: { shouldListen: false } },
    );

    expect(addEventListenerSpy).not.toHaveBeenCalled();

    rerender({ shouldListen: true });

    expect(addEventListenerSpy).toHaveBeenCalledTimes(1);

    addEventListenerSpy.mockRestore();
  });

  it('accepts a React RefObject and fires events on the referenced element', () => {
    const onClick = jest.fn();

    function Box() {
      const boxRef = useRef<HTMLDivElement>(null);
      useOnEvent(boxRef, 'click', onClick);
      return (
        <div ref={boxRef} data-testid="box">
          Click me
        </div>
      );
    }

    const { unmount } = render(<Box />);

    const box = screen.getByTestId('box');
    fireEvent.click(box);
    expect(onClick).toHaveBeenCalledTimes(1);

    unmount();
    fireEvent.click(box);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('attaches and detaches when a RefObject element mounts and unmounts conditionally', () => {
    const onClick = jest.fn();

    function ConditionalBox() {
      const [shown, setShown] = useState(false);
      const boxRef = useRef<HTMLDivElement>(null);
      useOnEvent(boxRef, 'click', onClick);
      return (
        <div>
          <button data-testid="toggle" onClick={() => setShown((s) => !s)}>
            Toggle
          </button>
          {shown && (
            <div ref={boxRef} data-testid="cond-box">
              Conditional
            </div>
          )}
        </div>
      );
    }

    render(<ConditionalBox />);
    expect(screen.queryByTestId('cond-box')).not.toBeInTheDocument();

    // Mount the ref element
    fireEvent.click(screen.getByTestId('toggle'));
    fireEvent.click(screen.getByTestId('cond-box'));
    expect(onClick).toHaveBeenCalledTimes(1);

    // Unmount the ref element and re-mount it
    fireEvent.click(screen.getByTestId('toggle'));
    fireEvent.click(screen.getByTestId('toggle'));
    fireEvent.click(screen.getByTestId('cond-box'));
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('does not churn listeners across re-renders when inline options objects have identical values', () => {
    const handler = jest.fn();
    const addSpy = jest.spyOn(window, 'addEventListener');
    const removeSpy = jest.spyOn(window, 'removeEventListener');

    const { rerender, unmount } = renderHook(
      ({ tick }) => {
        void tick;
        // Brand-new object literal on every render
        useOnEvent(window, 'scroll', handler, {
          passive: true,
          capture: false,
        });
      },
      { initialProps: { tick: 0 } },
    );

    expect(addSpy).toHaveBeenCalledTimes(1);
    expect(removeSpy).toHaveBeenCalledTimes(0);

    rerender({ tick: 1 });
    rerender({ tick: 2 });
    rerender({ tick: 3 });

    // No churn! Still only 1 addEventListener and 0 removeEventListener calls
    expect(addSpy).toHaveBeenCalledTimes(1);
    expect(removeSpy).toHaveBeenCalledTimes(0);

    unmount();
    expect(removeSpy).toHaveBeenCalledTimes(1);

    addSpy.mockRestore();
    removeSpy.mockRestore();
  });

  it('re-attaches listener when option values actually change', () => {
    const handler = jest.fn();
    const addSpy = jest.spyOn(window, 'addEventListener');
    const removeSpy = jest.spyOn(window, 'removeEventListener');

    const { rerender } = renderHook(
      ({ passive }) => {
        useOnEvent(window, 'scroll', handler, { passive });
      },
      { initialProps: { passive: true } },
    );

    expect(addSpy).toHaveBeenCalledTimes(1);
    expect(removeSpy).toHaveBeenCalledTimes(0);

    rerender({ passive: false });

    expect(removeSpy).toHaveBeenCalledTimes(1);
    expect(addSpy).toHaveBeenCalledTimes(2);

    addSpy.mockRestore();
    removeSpy.mockRestore();
  });

  it('attaches listener when a ref target mounts on a later render', () => {
    const handler = jest.fn();

    function ConditionalRef({ show }: { show: boolean }) {
      const ref = React.useRef<HTMLButtonElement>(null);
      useOnEvent(ref, 'click', handler);
      return show ? <button ref={ref}>Click</button> : null;
    }

    const { rerender, getByRole } = render(<ConditionalRef show={false} />);
    rerender(<ConditionalRef show />);

    getByRole('button').click();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('moves listener when a ref target swaps elements and detaches when it unmounts', () => {
    const handler = jest.fn();

    function SwappingRef({ mode }: { mode: 'a' | 'b' | 'none' }) {
      const ref = React.useRef<HTMLButtonElement>(null);
      useOnEvent(ref, 'click', handler);
      if (mode === 'none') {
        return null;
      }
      return (
        <button key={mode} ref={ref}>
          {mode}
        </button>
      );
    }

    const { rerender, getByRole } = render(<SwappingRef mode="a" />);
    const first = getByRole('button');
    first.click();
    expect(handler).toHaveBeenCalledTimes(1);

    rerender(<SwappingRef mode="b" />);
    const second = getByRole('button');
    expect(second).not.toBe(first);

    first.click();
    expect(handler).toHaveBeenCalledTimes(1);

    second.click();
    expect(handler).toHaveBeenCalledTimes(2);

    rerender(<SwappingRef mode="none" />);
    second.click();
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it('does not re-register a ref target listener across unrelated re-renders', () => {
    const handler = jest.fn();

    function OnceRef({ count }: { count: number }) {
      const ref = React.useRef<HTMLButtonElement>(null);
      useOnEvent(ref, 'click', handler, { once: true });
      return <button ref={ref}>{count}</button>;
    }

    const { rerender, getByRole } = render(<OnceRef count={0} />);
    const button = getByRole('button');
    button.click();
    expect(handler).toHaveBeenCalledTimes(1);

    rerender(<OnceRef count={1} />);
    button.click();
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

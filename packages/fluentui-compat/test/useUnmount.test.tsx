import React from 'react';
import { render, renderHook } from '@testing-library/react';
import { useUnmount } from '../src/useUnmount';

describe('useUnmount', () => {
  it('does not invoke callback on mount or re-render', () => {
    const cleanup = jest.fn();

    const { rerender } = renderHook(({ cb }) => useUnmount(cb), {
      initialProps: { cb: cleanup },
    });

    expect(cleanup).not.toHaveBeenCalled();

    rerender({ cb: cleanup });
    rerender({ cb: cleanup });

    expect(cleanup).not.toHaveBeenCalled();
  });

  it('invokes callback once on unmount', () => {
    const cleanup = jest.fn();

    const { unmount } = renderHook(() => useUnmount(cleanup));

    expect(cleanup).not.toHaveBeenCalled();

    unmount();

    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('always invokes the latest callback closure on unmount', () => {
    const observed: string[] = [];

    const { rerender, unmount } = renderHook(
      ({ draft }) => {
        useUnmount(() => {
          observed.push(draft);
        });
      },
      { initialProps: { draft: 'v1' } },
    );

    rerender({ draft: 'v2' });
    rerender({ draft: 'v3-final' });

    expect(observed).toEqual([]);

    unmount();

    expect(observed).toEqual(['v3-final']);
  });

  it('does not run earlier callback versions when replaced before unmount', () => {
    const first = jest.fn();
    const second = jest.fn();

    const { rerender, unmount } = renderHook(({ cb }) => useUnmount(cb), {
      initialProps: { cb: first },
    });

    rerender({ cb: second });
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();

    unmount();

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('works cleanly under React.StrictMode', () => {
    const cleanup = jest.fn();
    const Comp = () => {
      useUnmount(cleanup);
      return null;
    };

    const { unmount } = render(
      <React.StrictMode>
        <Comp />
      </React.StrictMode>,
    );

    // StrictMode runs a simulated mount -> cleanup -> mount cycle
    expect(cleanup).toHaveBeenCalledTimes(1);

    unmount();

    expect(cleanup).toHaveBeenCalledTimes(2);
  });
});

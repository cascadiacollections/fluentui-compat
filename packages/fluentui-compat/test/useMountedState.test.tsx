import React from 'react';
import { renderHook } from '@testing-library/react';
import { useMountedState } from '../src/useMountedState';

describe('useMountedState', () => {
  it('returns true while mounted and false after unmount', () => {
    const { result, unmount } = renderHook(() => useMountedState());

    expect(result.current()).toBe(true);

    unmount();

    expect(result.current()).toBe(false);
  });

  it('maintains a stable getter function reference across re-renders', () => {
    const { result, rerender } = renderHook(
      ({ tick }) => {
        void tick;
        return useMountedState();
      },
      { initialProps: { tick: 0 } },
    );

    const firstGetter = result.current;
    expect(firstGetter()).toBe(true);

    rerender({ tick: 1 });
    expect(result.current).toBe(firstGetter);
    expect(result.current()).toBe(true);

    rerender({ tick: 2 });
    expect(result.current).toBe(firstGetter);
  });

  it('guards asynchronous continuations after unmount', async () => {
    let resolvePromise!: (value: string) => void;
    const pending = new Promise<string>((resolve) => {
      resolvePromise = resolve;
    });

    const onResolvedWhileMounted = jest.fn();

    const { result, unmount } = renderHook(() => useMountedState());
    const isMounted = result.current;

    const continuation = pending.then((val) => {
      if (isMounted()) {
        onResolvedWhileMounted(val);
      }
    });

    unmount();
    resolvePromise('late-data');
    await continuation;

    expect(onResolvedWhileMounted).not.toHaveBeenCalled();
  });

  it('remains true after React.StrictMode double-invocation and false after real unmount', () => {
    const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
      <React.StrictMode>{children}</React.StrictMode>
    );

    const { result, unmount } = renderHook(() => useMountedState(), {
      wrapper,
    });

    expect(result.current()).toBe(true);

    unmount();

    expect(result.current()).toBe(false);
  });
});

import React, { useEffect, useState } from 'react';
import {
  render,
  renderHook,
  act,
  fireEvent,
  screen,
} from '@testing-library/react';
import { useLatest } from '../src/useLatest';

describe('useLatest', () => {
  it('initializes with the initial value', () => {
    const { result } = renderHook(() => useLatest(42));
    expect(result.current.current).toBe(42);
  });

  it('maintains a stable ref object identity across renders while updating .current', () => {
    const { result, rerender } = renderHook(({ value }) => useLatest(value), {
      initialProps: { value: 'first' },
    });

    const initialRef = result.current;
    expect(initialRef.current).toBe('first');

    rerender({ value: 'second' });
    expect(result.current).toBe(initialRef);
    expect(result.current.current).toBe('second');

    rerender({ value: 'third' });
    expect(result.current).toBe(initialRef);
    expect(result.current.current).toBe('third');
  });

  it('handles falsy values accurately', () => {
    const { result, rerender } = renderHook<
      React.RefObject<unknown>,
      { value: unknown }
    >(({ value }) => useLatest(value), { initialProps: { value: 0 } });

    expect(result.current.current).toBe(0);

    rerender({ value: false });
    expect(result.current.current).toBe(false);

    rerender({ value: '' });
    expect(result.current.current).toBe('');

    rerender({ value: null });
    expect(result.current.current).toBeNull();

    rerender({ value: undefined });
    expect(result.current.current).toBeUndefined();
  });

  it('provides the latest callback inside a long-lived effect without re-running the effect', () => {
    jest.useFakeTimers();
    const observed: number[] = [];
    let effectRuns = 0;

    function TimerComponent() {
      const [count, setCount] = useState(0);
      const latestCount = useLatest(count);

      useEffect(() => {
        effectRuns++;
        const id = setInterval(() => {
          observed.push(latestCount.current);
        }, 100);
        return () => clearInterval(id);
      }, [latestCount]);

      return (
        <button data-testid="inc" onClick={() => setCount((c) => c + 1)}>
          {count}
        </button>
      );
    }

    const { unmount } = render(<TimerComponent />);

    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(observed).toEqual([0]);

    fireEvent.click(screen.getByTestId('inc'));
    fireEvent.click(screen.getByTestId('inc'));

    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(observed).toEqual([0, 2]);
    expect(effectRuns).toBe(1);

    unmount();
    jest.useRealTimers();
  });

  it('works cleanly under React.StrictMode', () => {
    const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
      <React.StrictMode>{children}</React.StrictMode>
    );

    const { result, rerender } = renderHook(({ value }) => useLatest(value), {
      initialProps: { value: 1 },
      wrapper,
    });

    expect(result.current.current).toBe(1);
    rerender({ value: 99 });
    expect(result.current.current).toBe(99);
  });
});

import { isDev, isNotProd } from '../src/env';
import { Async } from '../src/Async';
import { EventGroup } from '../src/EventGroup';

describe('env helpers and process-undefined browser safety', () => {
  const originalProcess = globalThis.process;

  afterEach(() => {
    Object.defineProperty(globalThis, 'process', {
      value: originalProcess,
      configurable: true,
      writable: true,
    });
  });

  it('reports development and production modes accurately', () => {
    const origNodeEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'development';
      expect(isDev()).toBe(true);
      expect(isNotProd()).toBe(true);

      process.env.NODE_ENV = 'production';
      expect(isDev()).toBe(false);
      expect(isNotProd()).toBe(false);

      process.env.NODE_ENV = 'test';
      expect(isDev()).toBe(false);
      expect(isNotProd()).toBe(true);
    } finally {
      process.env.NODE_ENV = origNodeEnv;
    }
  });

  it('does not throw when global process is undefined (Vite / pure ESM browsers)', () => {
    Object.defineProperty(globalThis, 'process', {
      value: undefined,
      configurable: true,
      writable: true,
    });

    expect(isDev()).toBe(false);
    expect(isNotProd()).toBe(false);

    // Core utilities should operate cleanly without a process global
    const asyncInstance = new Async();
    expect(asyncInstance.getPerformanceMetrics()).toBeNull();
    asyncInstance.dispose();

    const events = new EventGroup();
    events.dispose();
    // Calling on() on a disposed EventGroup checks isDev()
    events.on(window, 'click', () => {});
  });
});

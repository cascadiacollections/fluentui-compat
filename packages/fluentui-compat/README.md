# @cascadiacollections/fluentui-compat

> Performance-focused React 16–19 compatibility layer, hooks, and complementary utilities for Fluent UI React v8 → v9 migrations.

📚 **[Full API Documentation](https://cascadiacollections.github.io/fluentui-compat/)** · 🌐 **[Custom Domain Cutover](../../docs/CUSTOM_DOMAIN.md)** · 📦 **[Monorepo Overview](../../README.md)**

---

## Installation

`@cascadiacollections/fluentui-compat` is published to **GitHub Packages**. Configure the scope registry in your project's `.npmrc`:

```ini
@cascadiacollections:registry=https://npm.pkg.github.com
```

Then install the package:

```bash
npm install @cascadiacollections/fluentui-compat
```

The package declares `"sideEffects": false` and clean `"exports"` (`"."` and `"./package.json"`) for optimal tree-shaking.

---

## API Overview

### Components

| Export | Description |
| --- | --- |
| `bundleIcon(FilledIcon, RegularIcon)` | Memoized, ref-forwarding compound icon HOC with derived `displayName` and zero `@fluentui/react-components` runtime dependency |
| `SmartFluentProvider` | Drop-in `FluentProvider` that detects and skips redundant nested providers (warns in non-production builds) |
| `FluentProvider` | Direct re-export of `FluentProvider` from `@fluentui/react-components` |
| `FluentThemeConsumer` | Lightweight theme override wrapper (`themeOverrides`, `className`, `children`) avoiding nested `FluentProvider` overhead |

### Hooks

| Export | Signature | Description |
| --- | --- | --- |
| `useAsync` | `() => Async` | Provides an `Async` instance automatically disposed on unmount |
| `useBoolean` | `(initialState: boolean) => [boolean, IUseBooleanCallbacks]` | Boolean state with referentially stable `{ setTrue, setFalse, toggle }` callbacks |
| `useConst` | `<T>(initialValue: T \| (() => T)) => T` | Evaluates once and returns a constant value with guaranteed stable identity |
| `useEventCallback` | `<Args, R>(fn: (...args: Args) => R) => (...args: Args) => R` | Stable callback reference that always invokes the latest function (SSR-safe) |
| `useForceUpdate` | `() => () => void` | Forces a component re-render via `useReducer` with dev-mode diagnostics |
| `useId` | `(prefix?: string) => string` | Stable unique ID using native `React.useId` on React 18+ with SSR-safe fallback on React 16–17 |
| `resetIdCounter` | `(counter?: number) => void` | Resets the React 16–17 fallback ID counter (for test suites) |
| `useIsomorphicLayoutEffect` | `typeof React.useEffect` | `useLayoutEffect` in browsers, `useEffect` during SSR |
| `useLatest` | `<T>(value: T) => React.RefObject<T>` | Ref synchronized with the latest render value via `useIsomorphicLayoutEffect` |
| `useMergedRefs` | `<T>(...refs: Array<React.Ref<T> \| null \| undefined>) => React.RefCallback<T>` | Merges callback refs and ref objects into a single callback ref (supports React 19 ref cleanups) |
| `useMountedState` | `() => () => boolean` | Stable getter returning whether the component is currently mounted (StrictMode-safe) |
| `useOnEvent` | `(target: EventTargetOrRef<T>, eventName, handler, options?) => void` | Typed event listener for `window`, `document`, `HTMLElement`, `EventTarget`, or React `RefObject` with stabilized options |
| `usePrevious` | `<T>(value: T) => T \| undefined` | Returns the value from the previous render |
| `useSetTimeout` | `() => UseSetTimeoutReturnType` | Managed `{ setTimeout, clearTimeout }` with automatic cleanup on unmount |
| `useUnmount` | `(callback: () => void) => void` | Invokes the latest `callback` when the component unmounts without re-registering effects |

### Utilities

| Export | Description |
| --- | --- |
| `Async` | High-performance timer/RAF/throttle/debounce manager with ID pooling and `dispose()` |
| `EventGroup` | Centralized DOM event listener manager with `on`, `off`, `raise`, `declare`, and `dispose()` |
| `memoizeFunction` | WeakMap-backed multi-argument memoizer with configurable `maxCacheSize` and `ignoreNullOrUndefinedResult` |
| `createMemoizer` | WeakMap-backed single-object-argument memoizer with automatic GC cleanup |
| `resetMemoizations` | Globally invalidates all `memoizeFunction` caches |
| `getWindow` | SSR-safe helper returning the `Window` for an optional `Element` or `undefined` |
| `setMemoizeWeakMap` | *(Deprecated)* Retained as a no-op for backward compatibility |

### Exported Types

`BundledIconProps`, `SmartFluentProviderProps`, `FluentThemeConsumerProps`, `ICancelable`, `DebounceOptions`, `ThrottleOptions`, `AsyncPerformanceMetrics`, `EventListenerOptions`, `IEventTarget`, `EventTargetOrRef`, `IUseBooleanCallbacks`, `UseSetTimeoutReturnType`, `TimeoutId`.

---

## Components

### `bundleIcon`

Creates a memoized, ref-forwarding compound icon component that switches between filled and regular variants. Derives a descriptive `displayName` (for example `CompoundIcon(Heart)`) and does not depend on `@fluentui/react-components`.

```tsx
import { useCallback, useRef, useState } from 'react';
import { bundleIcon } from '@cascadiacollections/fluentui-compat';
import { HeartFilled, HeartRegular } from '@fluentui/react-icons';

const HeartIcon = bundleIcon(HeartFilled, HeartRegular);

function FavoriteButton() {
  const [isFavorited, setIsFavorited] = useState(false);
  const iconRef = useRef<SVGSVGElement>(null);

  const toggle = useCallback(() => setIsFavorited((prev) => !prev), []);

  return (
    <HeartIcon
      ref={iconRef}
      filled={isFavorited}
      onClick={toggle}
      className="heart-icon"
    />
  );
}
```

**`BundledIconProps`**: Extends `React.SVGProps<SVGSVGElement>` with `filled?: boolean`, `primaryFill?: string`, and `className?: string`.

---

### `SmartFluentProvider` & `FluentProvider`

`SmartFluentProvider` inspects the ancestor theme and Fluent context. When an ancestor provider already supplies an equivalent theme, `dir`, `targetDocument`, and no overrides or custom style hooks are added:

- Logs a warning in non-production builds.
- Skips mounting a nested `<FluentProvider>` to avoid duplicate context providers and CSS variable injection.
- Renders `<div ref={ref} {...restProps}>{children}</div>` if `ref` or HTML wrapper props (`className`, `style`, `id`, `data-*`, etc.) are passed; otherwise renders `<>{children}</>` with zero extra DOM nodes.
- Never falsely treats a root provider as redundant when no parent `ThemeContext` exists.

```tsx
import { SmartFluentProvider, FluentProvider } from '@cascadiacollections/fluentui-compat';
import { webLightTheme } from '@fluentui/react-components';

function App() {
  return (
    <SmartFluentProvider theme={webLightTheme}>
      {/* Skipped automatically when redundant (pass forceRender to opt out) */}
      <SmartFluentProvider theme={webLightTheme}>
        <MainView />
      </SmartFluentProvider>
    </SmartFluentProvider>
  );
}
```

**`SmartFluentProviderProps`**: Extends `FluentProviderProps` with `forceRender?: boolean`. Use `FluentProvider` directly when you always want the underlying Fluent UI provider.

---

### `FluentThemeConsumer`

Lightweight alternative to nesting `FluentProvider` when you only need to override a subset of theme tokens via `ThemeContext`.

```tsx
import { FluentThemeConsumer } from '@cascadiacollections/fluentui-compat';

function Sidebar() {
  return (
    <FluentThemeConsumer
      themeOverrides={{ colorBrandBackground: '#0f6cbd' }}
      className="sidebar"
    >
      <NavItems />
    </FluentThemeConsumer>
  );
}
```

**`FluentThemeConsumerProps`**: `{ themeOverrides?: Partial<ThemeContextValue_unstable>; className?: string; children: React.ReactNode }`.

---

## Hooks

### `useAsync`

Provides an `Async` instance automatically disposed when the component unmounts.

```tsx
import { useCallback } from 'react';
import { useAsync } from '@cascadiacollections/fluentui-compat';

function DelayedButton() {
  const async = useAsync();

  const handleClick = useCallback(() => {
    async.setTimeout(() => {
      console.log('Delayed action');
    }, 1000);
  }, [async]);

  return <button onClick={handleClick}>Start Timer</button>;
}
```

### `useBoolean`

Manages boolean state with stable `setTrue`, `setFalse`, and `toggle` callbacks.

```tsx
import { useBoolean } from '@cascadiacollections/fluentui-compat';

function Disclosure() {
  const [isOpen, { setTrue: open, setFalse: close, toggle }] = useBoolean(false);

  return (
    <div>
      <button onClick={toggle}>{isOpen ? 'Open' : 'Closed'}</button>
      <button onClick={open}>Open</button>
      <button onClick={close}>Close</button>
    </div>
  );
}
```

### `useConst`

Initializes a constant value (or initializer function) once and preserves its exact identity for the component's lifetime.

```tsx
import { useConst } from '@cascadiacollections/fluentui-compat';

function EmailValidator() {
  const emailRegex = useConst(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  return <span>{emailRegex.source}</span>;
}
```

### `useEventCallback`

Returns a referentially stable callback that always executes the latest version of `fn` (synchronized via `useIsomorphicLayoutEffect` for SSR safety).

```tsx
import { useState } from 'react';
import { useEventCallback } from '@cascadiacollections/fluentui-compat';

function SearchBox({ onSearch }: { onSearch: (q: string) => void }) {
  const [query, setQuery] = useState('');

  const handleSubmit = useEventCallback(() => {
    onSearch(query);
  });

  return (
    <>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      <MemoizedSubmitButton onSubmit={handleSubmit} />
    </>
  );
}
```

### `useForceUpdate`

Forces a component re-render when integrating with external non-React state.

```tsx
import { useForceUpdate } from '@cascadiacollections/fluentui-compat';

function ExternalStoreView() {
  const forceUpdate = useForceUpdate();
  return <button onClick={forceUpdate}>Refresh</button>;
}
```

### `useId` & `resetIdCounter`

Generates a stable, unique ID with an optional prefix. Uses native `React.useId` on React 18+ and falls back to a deterministic counter on React 16–17. Call `resetIdCounter()` in test setup when asserting deterministic fallback IDs.

```tsx
import { useId } from '@cascadiacollections/fluentui-compat';

function FormField({ label }: { label: string }) {
  const inputId = useId('field');
  return (
    <div>
      <label htmlFor={inputId}>{label}</label>
      <input id={inputId} type="text" />
    </div>
  );
}
```

### `useIsomorphicLayoutEffect`

Drop-in replacement for `React.useLayoutEffect` that falls back to `React.useEffect` during SSR.

```tsx
import { useRef, useState } from 'react';
import { useIsomorphicLayoutEffect } from '@cascadiacollections/fluentui-compat';

function MeasuredBox() {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  useIsomorphicLayoutEffect(() => {
    if (ref.current) setHeight(ref.current.offsetHeight);
  }, []);

  return <div ref={ref}>Height: {height}px</div>;
}
```

### `useLatest`

Returns a stable `React.RefObject<T>` whose `.current` property always holds the latest render value without forcing effects to re-run.

```tsx
import { useEffect } from 'react';
import { useLatest } from '@cascadiacollections/fluentui-compat';

function Poller({ onTick }: { onTick: () => void }) {
  const latestOnTick = useLatest(onTick);

  useEffect(() => {
    const id = setInterval(() => latestOnTick.current(), 1000);
    return () => clearInterval(id);
  }, [latestOnTick]);

  return null;
}
```

### `useMergedRefs`

Merges any combination of callback refs, ref objects, and `null`/`undefined` into a single callback ref with React 19 cleanup support.

```tsx
import { forwardRef, useRef } from 'react';
import { useMergedRefs } from '@cascadiacollections/fluentui-compat';

const FancyInput = forwardRef<HTMLInputElement>((props, forwardedRef) => {
  const internalRef = useRef<HTMLInputElement>(null);
  const mergedRef = useMergedRefs(internalRef, forwardedRef);
  return <input ref={mergedRef} {...props} />;
});
```

### `useMountedState`

Returns a stable `() => boolean` getter indicating whether the component is currently mounted (compatible with React 18/19 StrictMode and SSR).

```tsx
import { useEffect, useState } from 'react';
import { useMountedState } from '@cascadiacollections/fluentui-compat';

function UserProfile({ userId }: { userId: string }) {
  const isMounted = useMountedState();
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/users/${userId}`)
      .then((res) => res.json())
      .then((data: { name: string }) => {
        if (isMounted()) setName(data.name);
      });
  }, [userId, isMounted]);

  return <div>{name ?? 'Loading...'}</div>;
}
```

### `useOnEvent`

Attaches a typed DOM event listener to `window`, `document`, an `HTMLElement`, any `EventTarget`, or a React `RefObject` with automatic cleanup. Inline `options` objects (`capture`, `once`, `passive`, `signal`) are value-compared so passing `{ passive: true }` inline never churns listeners across renders.

```tsx
import { useRef, useState } from 'react';
import { useOnEvent } from '@cascadiacollections/fluentui-compat';

function InteractiveBox() {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scrollY, setScrollY] = useState(0);

  // Direct EventTarget with stabilized inline options
  useOnEvent(window, 'scroll', () => setScrollY(window.scrollY), { passive: true });

  // React RefObject target
  useOnEvent(boxRef, 'click', (event) => {
    console.log('Clicked at', event.clientX, event.clientY);
  });

  return <div ref={boxRef}>Scroll: {scrollY}px</div>;
}
```

### `usePrevious`

Returns the value from the previous render (`undefined` on the initial render).

```tsx
import { useState } from 'react';
import { usePrevious } from '@cascadiacollections/fluentui-compat';

function Counter() {
  const [count, setCount] = useState(0);
  const previousCount = usePrevious(count);
  return (
    <button onClick={() => setCount((c) => c + 1)}>
      Current: {count} (Previous: {previousCount ?? 'none'})
    </button>
  );
}
```

### `useSetTimeout`

Provides `{ setTimeout, clearTimeout }` with automatic cleanup of all pending timers on unmount.

```tsx
import { useSetTimeout } from '@cascadiacollections/fluentui-compat';

function Notification() {
  const { setTimeout, clearTimeout } = useSetTimeout();

  const schedule = () => {
    const id = setTimeout(() => console.log('Dismissed'), 3000);
    return () => clearTimeout(id);
  };

  return <button onClick={schedule}>Show</button>;
}
```

### `useUnmount`

Invokes the latest `callback` when the component unmounts, avoiding stale closures without re-registering effects on every render.

```tsx
import { useState } from 'react';
import { useUnmount } from '@cascadiacollections/fluentui-compat';

function DraftEditor() {
  const [draft, setDraft] = useState('');

  useUnmount(() => {
    if (draft) localStorage.setItem('draft', draft);
  });

  return <textarea value={draft} onChange={(e) => setDraft(e.target.value)} />;
}
```

---

## Utilities

### `Async`

Manages timers (`setTimeout`, `setInterval`, `setImmediate`, `requestAnimationFrame`), `throttle`, and `debounce` (returning `ICancelable<T> & T` with `.cancel()`, `.flush()`, `.pending()`) with a single `dispose()` call. For function components, prefer `useAsync`.

```ts
import { Async } from '@cascadiacollections/fluentui-compat';

const async = new Async();
const debouncedSave = async.debounce((value: string) => save(value), 250, { trailing: true });
debouncedSave('hello');
// Later: cancels all timers, RAF callbacks, throttles, and debounces
async.dispose();
```

### `EventGroup`

Centralized DOM event listener manager (`on`, `off`, `raise`, `declare`, `dispose`) suited for class components or non-React controllers. For function components, prefer `useOnEvent`.

```ts
import { EventGroup } from '@cascadiacollections/fluentui-compat';

const events = new EventGroup(this);
events.on(window, 'resize', handleResize);
// Later:
events.dispose();
```

### `memoizeFunction`, `createMemoizer`, & `resetMemoizations`

WeakMap-backed memoization utilities with configurable cache caps and automatic garbage collection for object arguments.

```ts
import {
  memoizeFunction,
  createMemoizer,
  resetMemoizations,
} from '@cascadiacollections/fluentui-compat';

const compute = memoizeFunction((a: number, b: string) => a * b.length, 100);
const transform = createMemoizer((obj: { id: string }) => ({ ...obj, seen: true }));

// Globally invalidate all memoizeFunction caches (e.g. between tests)
resetMemoizations();
```

### `getWindow`

Returns the `Window` for an optional DOM `Element` (via `ownerDocument.defaultView`), falling back to global `window`, or `undefined` in SSR/non-browser environments.

```ts
import { getWindow } from '@cascadiacollections/fluentui-compat';

const win = getWindow();
if (win) {
  console.log(win.innerWidth);
}
```

---

## Peer Dependencies

- **Required**:
  - `react` `>=16.14.0 <20.0.0`
  - `react-dom` `>=16.14.0 <20.0.0`
- **Optional** (declared in `peerDependenciesMeta` as optional — install only what you use):
  - `@fluentui/react-components` `>=9.0.0` *(needed for `SmartFluentProvider` / `FluentProvider`)*
  - `@fluentui/react-icons` `>=2.0.0` *(needed for `bundleIcon`)*
  - `@fluentui/react-shared-contexts` `>=9.0.0` *(needed for `SmartFluentProvider` / `FluentThemeConsumer`)*

## License

MIT

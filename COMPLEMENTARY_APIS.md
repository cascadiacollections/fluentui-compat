# Complementary Fluent UI APIs

This document tracks implemented APIs and potential future complementary hooks for `@cascadiacollections/fluentui-compat`, focused on React 16–19 compatibility, render performance, and memory safety.

## Implemented APIs

The following APIs are **implemented and exported** from `@cascadiacollections/fluentui-compat`:

### Components (4)
- **`bundleIcon`** — Memoized, ref-forwarding compound icon HOC with derived `displayName` and zero `@fluentui/react-components` runtime dependency
- **`SmartFluentProvider`** — Redundancy-detecting `FluentProvider` that skips redundant nested providers
- **`FluentProvider`** — Direct re-export of `@fluentui/react-components`'s `FluentProvider`
- **`FluentThemeConsumer`** — Lightweight shallow theme override wrapper

### Hooks (14)
| Hook | Status | Notes |
| --- | --- | --- |
| `useAsync` | Implemented | Auto-disposing `Async` instance with dev warnings |
| `useBoolean` | Implemented | Boolean state with stable `{ setTrue, setFalse, toggle }` callbacks |
| `useConst` | Implemented | Evaluates once; guaranteed stable identity |
| `useEventCallback` | Implemented | Stable callback reading latest props/state (SSR-safe via `useIsomorphicLayoutEffect`) |
| `useForceUpdate` | Implemented | `useReducer`-backed re-render trigger with dev diagnostics |
| `useId` (+ `resetIdCounter`) | Implemented | Uses native `React.useId` on React 18+ with deterministic React 16–17 fallback |
| `useIsomorphicLayoutEffect` | Implemented | `useLayoutEffect` on client, `useEffect` on server |
| `useLatest` | Implemented | Ref synchronized with latest render value via `useIsomorphicLayoutEffect` |
| `useMergedRefs` | Implemented | Merges callback refs and ref objects with React 19 cleanup support |
| `useMountedState` | Implemented | Stable `() => boolean` mount-status getter (StrictMode & SSR safe) |
| `useOnEvent` | Implemented | Typed listener for `EventTarget` or `RefObject` with stabilized inline options |
| `usePrevious` | Implemented | Tracks previous render value |
| `useSetTimeout` | Implemented | Managed `{ setTimeout, clearTimeout }` with automatic unmount cleanup |
| `useUnmount` | Implemented | Runs latest cleanup callback on unmount without re-registering effects |

### Utilities (7)
- **`Async`** — Timer, RAF, `throttle`, and `debounce` manager with ID pooling and `dispose()`
- **`EventGroup`** — Centralized DOM event listener manager
- **`memoizeFunction`**, **`createMemoizer`**, **`resetMemoizations`** — WeakMap-backed memoization utilities
- **`getWindow`** — SSR-safe `Window` accessor
- **`setMemoizeWeakMap`** — *(Deprecated no-op retained for backward compatibility)*

---

## Future Candidate APIs

The following hooks remain genuine candidates for future releases.

### High Priority — Performance & Rate Limiting

#### 1. `useDebounce`

**Purpose**: Debounce a rapidly changing value or callback to limit expensive work.

**Use Cases**:
- Search inputs triggering network requests
- Live form validation on user keystrokes
- Expensive derived computations on rapid state changes

**Design Notes**:
- Can build cleanly on top of `useSetTimeout` / `useAsync` for guaranteed unmount cleanup.
- Note: callback debouncing is already available via `useAsync().debounce(fn, wait, options)`.

```ts
function SearchInput() {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);

  useEffect(() => {
    if (debouncedQuery) searchAPI(debouncedQuery);
  }, [debouncedQuery]);

  return <input value={query} onChange={(e) => setQuery(e.target.value)} />;
}
```

---

#### 2. `useThrottle`

**Purpose**: Throttle a value or callback to execute at most once per interval.

**Use Cases**:
- High-frequency scroll, pointer, or resize updates
- Rate-limiting UI state updates without losing leading responsiveness

**Design Notes**:
- Callback throttling is already available via `useAsync().throttle(fn, wait, options)`; a dedicated `useThrottle` hook would provide ergonomic value throttling with leading/trailing options.

```ts
function ScrollIndicator() {
  const [scrollY, setScrollY] = useState(0);
  const handleScroll = useThrottle(() => setScrollY(window.scrollY), 100);
  useOnEvent(window, 'scroll', handleScroll, { passive: true });
  return <div>Scroll position: {scrollY}</div>;
}
```

---

### Medium Priority — Component Ergonomics

#### 3. `useControlled`

**Purpose**: Unify controlled and uncontrolled state management in reusable form and UI components.

**Use Cases**:
- Inputs, checkboxes, dialogs, and accordions supporting both `value` and `defaultValue`
- Dev-mode warnings when switching between controlled and uncontrolled modes

```ts
function TextInput({ value: controlledValue, defaultValue = '', onChange }: Props) {
  const [value, setValue] = useControlled(controlledValue, defaultValue);
  return (
    <input
      value={value}
      onChange={(e) => {
        setValue(e.target.value);
        onChange?.(e.target.value);
      }}
    />
  );
}
```

---

#### 4. `useMount`

**Purpose**: Expressive one-time mount effect paired with `useUnmount`.

**Use Cases**:
- One-time analytics events or imperative initialization
- Clearer intent than `useEffect(..., [])` when no cleanup is needed

```ts
function Dashboard() {
  useMount(() => {
    logPageView('dashboard');
  });
  return <div>Dashboard</div>;
}
```

---

### Lower Priority — Specialized UI Patterns

#### 5. `useMediaQuery`

**Purpose**: Subscribe to `window.matchMedia` queries with SSR-safe defaults and automatic listener cleanup.

```ts
function ResponsiveShell() {
  const isCompact = useMediaQuery('(max-width: 768px)');
  return isCompact ? <CompactNav /> : <SidebarNav />;
}
```

---

#### 6. `useClickOutside`

**Purpose**: Invoke a callback when a pointer event occurs outside a referenced element (for menus, popovers, and dialogs).

**Design Notes**:
- Can compose `useOnEvent(document, 'mousedown', ...)` and `useEventCallback` cleanly.

```ts
function Dropdown({ isOpen, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => {
    if (isOpen) onClose();
  });
  return <div ref={ref}>Dropdown content</div>;
}
```

---

## Design Principles

Every new API added to `@cascadiacollections/fluentui-compat` must follow:

1. **Performance First**: Minimize allocations, closures, and unnecessary re-renders; maintain stable callback/ref identities.
2. **Memory Safety**: Automatically dispose timers, listeners, and async handles on unmount (StrictMode-safe).
3. **SSR & Browser ESM Safe**: Use `useIsomorphicLayoutEffect`, `getWindow()`, and guarded `process.env.NODE_ENV` checks.
4. **React 16–19 Compatible**: Support `react >=16.14.0 <20.0.0` with zero new mandatory peer dependencies.
5. **Tree-Shakeable & Typed**: Clean TypeScript strict-mode types, complete TSDoc with `@example` blocks, zero API Extractor warnings, and comprehensive Jest + React Testing Library tests.

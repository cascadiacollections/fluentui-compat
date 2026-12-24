# Changelog

All notable changes to the `@cascadiacollections/fluentui-compat` monorepo are documented in this file.

## [1.2.1] - 2026-12-23

- Publishes patch release `1.2.1` of all three `@cascadiacollections/*` packages to GitHub Packages and GitHub Releases:
  - `@cascadiacollections/fluentui-compat@1.2.1`: `debounce` cancel/zero-wait trailing fixes, `Async` per-window rAF tracking and timer/hook cleanup fixes, and `memoizeFunction` runtime fix (#328).
  - `@cascadiacollections/fluentui-compat-webpack-plugin@1.2.1`: multiple-mapping import rewrite fix (#328).
  - `@cascadiacollections/eslint-plugin-fluentui-compat@1.2.1`: type-only `Async` import handling fix (#328).
  - Documentation site and release workflow fixes (API extractor generic arrows/type aliases, `typeof` annotations, HTML escaping, and `./` tarball path prefix).

## [1.2.0] - 2026-12-21

- Publishes fresh builds of all three `@cascadiacollections/*` packages to GitHub Packages (`https://npm.pkg.github.com`) and GitHub Releases, superseding the immutable pre-upgrade `1.1.0` entries on GitHub Packages:
  - `@cascadiacollections/fluentui-compat@1.2.0`: `useLatest`, `useMountedState`, and `useUnmount` hooks; zero-dep `bundleIcon` with `forwardRef`/`memo`; `SmartFluentProvider`, `Async`, `EventGroup`, and `useOnEvent` fixes; modern `exports` and `sideEffects: false`.
  - `@cascadiacollections/fluentui-compat-webpack-plugin@1.2.0`: unified `DEFAULT_MAPPINGS` (9 `@fluentui/utilities`, 11 `@fluentui/react-hooks` symbols) and `import type`/subpath preservation.
  - `@cascadiacollections/eslint-plugin-fluentui-compat@1.2.0`: `no-direct-fluentui-utilities` prototype lookup fix and clean `exports` map.

## [1.1.0] - 2026-12-22

### `@cascadiacollections/fluentui-compat`
- **New hooks**: Added `useLatest`, `useMountedState`, and `useUnmount` with full TypeScript types, TSDoc, and unit tests.
- **`bundleIcon`**: Removed runtime `@fluentui/react-components` (`mergeClasses`) dependency, added `React.forwardRef` + `React.memo`, and derived meaningful `displayName` values from wrapped icons.
- **`SmartFluentProvider`**: Fixed redundancy detection when no parent `ThemeContext` exists and skipped mounting redundant nested `FluentProvider` instances while preserving `ref`, `as`, and HTML wrapper props.
- **`useOnEvent`**: Added React `RefObject` target support (`EventTargetOrRef`), tracked `ref.current` lifecycle updates across mounts/unmounts, and stabilized inline listener options (`capture`, `once`, `passive`, `signal`).
- **`useEventCallback`**: Switched to `useIsomorphicLayoutEffect` for SSR safety.
- **`Async` & `EventGroup`**: Enforced dispose/revive state in `Async.debounce`/`throttle` (returning fresh cancelable no-ops when disposed), respected `off()`/`dispose()` during `EventGroup.raise()`, and untracked/detached `{ once: true }` listeners after first delivery.
- **Browser & packaging polish**: Guarded `process.env.NODE_ENV` checks for Vite/pure-ESM environments, marked `@fluentui/*` peer dependencies optional, added `"sideEffects": false` and clean `"exports"`, resolved all API Extractor warnings, and updated `homepage` to `https://fluentui-compat.cascadiacollections.com/`.

### `@cascadiacollections/fluentui-compat-webpack-plugin`
- Unified `DEFAULT_MAPPINGS` into a single source of truth shared between the plugin and `importRewriteLoader`, expanding defaults to 9 `@fluentui/utilities` and 11 `@fluentui/react-hooks` symbols.
- Preserved bare-package / unmapped subpaths and `import type` statements.
- Added clean `"exports"` map and updated `homepage` to `https://fluentui-compat.cascadiacollections.com/`.

### `@cascadiacollections/eslint-plugin-fluentui-compat`
- Fixed prototype-chain lookup crash in `no-direct-fluentui-utilities` using `Object.prototype.hasOwnProperty`.
- Added clean `"exports"` map and updated `homepage` to `https://fluentui-compat.cascadiacollections.com/`.

### Documentation Site & Release Pipeline
- Launched the pure-Node static marketing and API documentation site at [https://fluentui-compat.cascadiacollections.com/](https://fluentui-compat.cascadiacollections.com/) on Cloudflare Pages (`node site/build.mjs`), replacing `.NET 8` + DocFX.
- Added tag-driven GitHub Packages + GitHub Release workflow (`.github/workflows/release.yml`) publishing all three packages with tarball artifacts and `SHA256SUMS.txt`.

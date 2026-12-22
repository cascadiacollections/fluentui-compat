# fluentui-compat

[![CI](https://github.com/cascadiacollections/fluentui-compat/actions/workflows/ci.yml/badge.svg)](https://github.com/cascadiacollections/fluentui-compat/actions/workflows/ci.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/cascadiacollections/fluentui-compat/badge)](https://scorecard.dev/viewer/?uri=github.com/cascadiacollections/fluentui-compat)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

> Performance-focused React 16–19 compatibility layer, hooks, and migration tooling for Fluent UI React v8 → v9.

Built and maintained by [Cascadia Collections](https://cascadiacollections.com).

📚 **[Documentation & API Reference](https://cascadiacollections.github.io/fluentui-compat/)** · 🌐 **[Custom Domain Cutover (`fluentui-compat.cascadiacollections.com`)](./docs/CUSTOM_DOMAIN.md)** · 📦 **[Monorepo Guide](./MONOREPO.md)**

---

## Packages

This Rush monorepo publishes three scoped packages to **GitHub Packages** (`https://npm.pkg.github.com`):

| Package | Purpose | Docs |
| --- | --- | --- |
| [`@cascadiacollections/fluentui-compat`](./packages/fluentui-compat) | Core React 16–19 compatibility library: 4 components, 14 hooks, and 7 utilities (`sideEffects: false`, optional Fluent UI peer deps) | [README](./packages/fluentui-compat/README.md) |
| [`@cascadiacollections/fluentui-compat-webpack-plugin`](./packages/fluentui-compat-webpack-plugin) | Webpack 4 & 5 plugin that rewrites `@fluentui/utilities` and `@fluentui/react-hooks` imports automatically via Babel AST + resolution hooks | [README](./packages/fluentui-compat-webpack-plugin/README.md) |
| [`@cascadiacollections/eslint-plugin-fluentui-compat`](./packages/eslint-plugin-fluentui-compat) | Autofixable ESLint plugin with `recommended` and `strict` configs to enforce `@cascadiacollections/fluentui-compat` imports | [README](./packages/eslint-plugin-fluentui-compat/README.md) |

---

## Quick Start

### 1. Configure GitHub Packages Registry

`@cascadiacollections/*` packages are published to GitHub Packages. Add the scope mapping to your project's `.npmrc`:

```ini
@cascadiacollections:registry=https://npm.pkg.github.com
```

### 2. Install

```bash
# Core library
npm install @cascadiacollections/fluentui-compat

# Optional: automated migration tooling
npm install --save-dev \
  @cascadiacollections/fluentui-compat-webpack-plugin \
  @cascadiacollections/eslint-plugin-fluentui-compat
```

All Fluent UI peer dependencies (`@fluentui/react-components`, `@fluentui/react-icons`, `@fluentui/react-shared-contexts`) are marked **optional** in `peerDependenciesMeta`, so hook-only or icon-only consumers never pull unnecessary Fluent UI bundles.

---

## Highlights & Usage

### Zero-Bloat Memoized Icons (`bundleIcon`)

`bundleIcon` wraps `React.forwardRef` + `React.memo`, derives a descriptive `displayName` (e.g. `CompoundIcon(Heart)`), and has **zero runtime dependency on `@fluentui/react-components`**.

```tsx
import { useCallback, useRef, useState } from 'react';
import { bundleIcon } from '@cascadiacollections/fluentui-compat';
import { HeartFilled, HeartRegular } from '@fluentui/react-icons';

const HeartIcon = bundleIcon(HeartFilled, HeartRegular);

function FavoriteButton() {
  const [filled, setFilled] = useState(false);
  const iconRef = useRef<SVGSVGElement>(null);
  const toggle = useCallback(() => setFilled((prev) => !prev), []);

  return <HeartIcon ref={iconRef} filled={filled} onClick={toggle} className="heart-icon" />;
}
```

### Redundant Provider Elimination (`SmartFluentProvider` & `FluentThemeConsumer`)

- **`SmartFluentProvider`** detects when an ancestor `FluentProvider` already supplies the same theme and context, warns in non-production builds, and **skips mounting a redundant nested provider** (rendering a lightweight `<div>` only when `ref` or HTML wrapper props are supplied, or a fragment otherwise).
- **`FluentThemeConsumer`** provides lightweight shallow `themeOverrides` without mounting a full `FluentProvider`.

```tsx
import { SmartFluentProvider, FluentThemeConsumer } from '@cascadiacollections/fluentui-compat';
import { webLightTheme } from '@fluentui/react-components';

function App() {
  return (
    <SmartFluentProvider theme={webLightTheme}>
      {/* Redundant nested provider is skipped automatically */}
      <SmartFluentProvider theme={webLightTheme}>
        <FluentThemeConsumer themeOverrides={{ colorBrandBackground: '#0f6cbd' }} className="sidebar">
          <Sidebar />
        </FluentThemeConsumer>
      </SmartFluentProvider>
    </SmartFluentProvider>
  );
}
```

### Ergonomic, Leak-Free Hooks

```tsx
import { useRef, useState } from 'react';
import {
  useAsync,
  useBoolean,
  useEventCallback,
  useMountedState,
  useOnEvent,
  useUnmount,
} from '@cascadiacollections/fluentui-compat';

function InteractivePanel({ onClose }: { onClose: () => void }) {
  const [isOpen, { toggle }] = useBoolean(true);
  const panelRef = useRef<HTMLDivElement>(null);
  const async = useAsync();
  const isMounted = useMountedState();
  const [saved, setSaved] = useState(false);

  // Accepts a React RefObject or EventTarget and stabilizes inline options (no listener churn)
  useOnEvent(panelRef, 'click', () => {
    async.setTimeout(() => {
      if (isMounted()) setSaved(true);
    }, 300);
  }, { passive: true });

  // Stable identity across renders while reading fresh props/state (SSR-safe)
  const handleEscape = useEventCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape' && isOpen) onClose();
  });
  useOnEvent(document, 'keydown', handleEscape);

  // Runs latest cleanup callback on unmount without re-registering effects
  useUnmount(() => {
    if (saved) console.log('Panel unmounted after save');
  });

  return (
    <div ref={panelRef}>
      <button onClick={toggle}>{isOpen ? 'Open' : 'Closed'}</button>
    </div>
  );
}
```

### Full API Surface (`@cascadiacollections/fluentui-compat`)

| Category | Exports |
| --- | --- |
| **Components (4)** | `bundleIcon`, `SmartFluentProvider`, `FluentProvider`, `FluentThemeConsumer` |
| **Hooks (14)** | `useAsync`, `useBoolean`, `useConst`, `useEventCallback`, `useForceUpdate`, `useId` (+ `resetIdCounter`), `useIsomorphicLayoutEffect`, `useLatest`, `useMergedRefs`, `useMountedState`, `useOnEvent`, `usePrevious`, `useSetTimeout`, `useUnmount` |
| **Utilities (7)** | `Async`, `EventGroup`, `memoizeFunction`, `createMemoizer`, `resetMemoizations`, `getWindow`, `setMemoizeWeakMap` *(deprecated)* |
| **Types (13)** | `BundledIconProps`, `SmartFluentProviderProps`, `FluentThemeConsumerProps`, `ICancelable`, `DebounceOptions`, `ThrottleOptions`, `AsyncPerformanceMetrics`, `EventListenerOptions`, `IEventTarget`, `EventTargetOrRef`, `IUseBooleanCallbacks`, `UseSetTimeoutReturnType`, `TimeoutId` |

See the [`@cascadiacollections/fluentui-compat` README](./packages/fluentui-compat/README.md) for full signatures and examples, and [COMPLEMENTARY_APIS.md](./COMPLEMENTARY_APIS.md) for the future hook roadmap.

---

## Automated Migration Tooling

### Webpack Plugin (`@cascadiacollections/fluentui-compat-webpack-plugin`)

Automatically rewrites imports from `@fluentui/utilities` (9 symbols, including `Async`, `EventGroup`, `memoizeFunction`, `useAsync`, `useConst`, `useIsomorphicLayoutEffect`) and `@fluentui/react-hooks` (11 hooks) to `@cascadiacollections/fluentui-compat` at build time:

```js
// webpack.config.js
const FluentUICompatPlugin = require('@cascadiacollections/fluentui-compat-webpack-plugin');

module.exports = {
  plugins: [new FluentUICompatPlugin()],
};
```

```ts
// Before
import { Async, memoizeFunction } from '@fluentui/utilities';
import { useBoolean, useConst } from '@fluentui/react-hooks';

// After (automatically rewritten 1:1 at build time)
import { Async, memoizeFunction } from '@cascadiacollections/fluentui-compat';
import { useBoolean, useConst } from '@cascadiacollections/fluentui-compat';
```

See the [Webpack plugin README](./packages/fluentui-compat-webpack-plugin/README.md) for the full `DEFAULT_MAPPINGS` table and custom mapping examples.

### ESLint Plugin (`@cascadiacollections/eslint-plugin-fluentui-compat`)

Enforce and autofix (`eslint --fix`) imports across your codebase:

```json
{
  "extends": ["plugin:@cascadiacollections/fluentui-compat/recommended"]
}
```

See the [ESLint plugin README](./packages/eslint-plugin-fluentui-compat/README.md) for all 4 rules, `strict` preset, and ESLint 9+ flat config setup.

---

## Documentation & Site

- **Live Documentation**: [https://cascadiacollections.github.io/fluentui-compat/](https://cascadiacollections.github.io/fluentui-compat/)
- **Custom Domain Cutover**: See [docs/CUSTOM_DOMAIN.md](./docs/CUSTOM_DOMAIN.md) for Cloudflare Pages / GitHub Pages setup on `https://fluentui-compat.cascadiacollections.com`.
- **Site Generator**: Built with a zero-dependency Node.js script (`node site/build.mjs` → `site/dist/`) that extracts live TSDoc from package sources alongside guides and blog posts.

---

## Repository Structure

```
fluentui-compat/
├── packages/
│   ├── fluentui-compat/                  # Core library (@cascadiacollections/fluentui-compat)
│   ├── fluentui-compat-webpack-plugin/   # Webpack 4/5 import-rewriting plugin
│   └── eslint-plugin-fluentui-compat/    # ESLint rules & autofix plugin
├── site/                                 # Zero-dependency Node static docs & marketing site
├── blog/ & blog-posts/                   # Technical articles rendered into the docs site
├── docs/                                 # Operational docs (CUSTOM_DOMAIN.md)
├── common/                               # Rush 5.170.1 / pnpm 9.15.9 config, scripts, changefiles
└── rush.json                             # Rush workspace configuration
```

---

## Development

### Prerequisites

- **Node.js 24** (recommended, matches CI; Rush supports LTS ranges `18.20.3+`, `20.14.0+`, `22.x`, `24.x`)
- **Rush CLI**: `npm install -g @microsoft/rush` (repo uses Rush `5.170.1` + pnpm `9.15.9`)

### Common Commands

```bash
# Install dependencies
rush update

# Lint all packages (Oxlint --type-aware + ESLint)
rush lint

# Build all packages (lint + native TypeScript 7.1.1-rc + API Extractor)
rush build

# Build a specific package
rush build --to @cascadiacollections/fluentui-compat

# Run tests (per package: runs native tsc --noEmit + Jest 30)
cd packages/fluentui-compat && npm test
cd packages/fluentui-compat-webpack-plugin && npm test
cd packages/eslint-plugin-fluentui-compat && npm test

# Build the static marketing & API reference site
node site/build.mjs
```

### DevContainer & AI Tooling

- **DevContainer**: Open the repository in VS Code with the Dev Containers extension to get a preconfigured Node.js, Rush, ESLint, and Jest environment.
- **RushStack MCP Server**: Preconfigured via `.cursor/mcp.json` using Rush's autoinstaller (`common/autoinstallers/rush-mcp-server`).

### Contributing

1. Run `rush update` and make your changes.
2. Run `rush lint`, `rush build`, and per-package `npm test` (plus `node site/build.mjs` if touching docs/API).
3. **Create a Rush change file** for any modified package under `packages/*`:
   ```bash
   rush change
   rush change --verify
   ```
4. Open a pull request. Change files are verified automatically by CI and git hooks — see [MONOREPO.md](./MONOREPO.md) for details.

## License

MIT

# GitHub Copilot Instructions

## Scope and Applicability

These instructions apply to the entire **fluentui-compat** repository and all packages and tooling within it:

- **TypeScript/JavaScript source files** (`.ts`, `.tsx`, `.js`, `.mjs`, `.jsx`)
- **Test files** using Jest 30 and React Testing Library 16
- **Static documentation site** under `site/` (`node site/build.mjs`)
- **Configuration files** for Rush, TypeScript, Oxlint, ESLint, Jest, Webpack, and API Extractor
- **Documentation files** (`.md`)

## Project Overview

**fluentui-compat** is a Rush monorepo by Cascadia Collections providing high-performance, React 16–19 compatible replacements and utilities for Fluent UI React (`@fluentui/utilities`, `@fluentui/react-hooks`, `@fluentui/react-icons`, `@fluentui/react-components`), along with Webpack and ESLint tooling for automated migration.

## Architecture

### Monorepo Structure

- **Rush `5.170.1`** with **pnpm `9.15.9`** (`rush.json`)
- **Three published packages** (scoped under `@cascadiacollections`, published to GitHub Packages):
  - `packages/fluentui-compat/` (`@cascadiacollections/fluentui-compat`) — Core compatibility library:
    - **Components**: `bundleIcon`, `SmartFluentProvider`, `FluentProvider`, `FluentThemeConsumer`
    - **Hooks**: `useAsync`, `useBoolean`, `useConst`, `useEventCallback`, `useForceUpdate`, `useId` (+ `resetIdCounter`), `useIsomorphicLayoutEffect`, `useLatest`, `useMergedRefs`, `useMountedState`, `useOnEvent`, `usePrevious`, `useSetTimeout`, `useUnmount`
    - **Utilities**: `Async`, `EventGroup`, `memoizeFunction`, `createMemoizer`, `resetMemoizations`, `getWindow`
  - `packages/fluentui-compat-webpack-plugin/` (`@cascadiacollections/fluentui-compat-webpack-plugin`) — Webpack 4/5 plugin with Babel AST loader + module resolution hooks for automatic import rewriting
  - `packages/eslint-plugin-fluentui-compat/` (`@cascadiacollections/eslint-plugin-fluentui-compat`) — ESLint plugin with autofixable rules encouraging `@cascadiacollections/fluentui-compat` imports
- **Documentation & Marketing Site**:
  - `site/` — Zero-dependency pure-Node static site generator (`node site/build.mjs` → `site/dist/`)
  - `docs/CUSTOM_DOMAIN.md` — Hosting and custom-domain cutover runbook (`fluentui-compat.cascadiacollections.com`)

### Build System & Tooling

- **Node.js `24`** in CI (`rush.json` supports LTS ranges `18.20.3+`, `20.14.0+`, `22.x`, `24.x`)
- **TypeScript `7.1.1-rc`** native compiler (`@typescript/native`, `es2020` target, strict mode)
- **Oxlint (`--type-aware`) + ESLint** two-stage linting (`eslint-plugin-oxlint` avoids duplicate rules)
- **API Extractor `7.60.2`** for API reports (`temp/fluentui-compat.api.md`), JSON doc model, and `.d.ts` rollup
- **Jest `30.x`** with **React Testing Library `16.x`** and React 19 support

## Development Workflow

### Change File Requirements

**CRITICAL**: All modifications to packages under `packages/*` MUST include Rush change files created with `rush change`. This is enforced by CI (`rush change --verify`) and git hooks.

```bash
# After making changes to any package under packages/*
rush change

# Verify change files before pushing
rush change --verify
```

**Important Notes**:
- Change files are stored in `common/changes/@cascadiacollections/<package-name>/`.
- Each change file is JSON describing the change type (`major`, `minor`, `patch`, or `none`) and comment.
- Change files MUST be committed alongside package modifications (including package READMEs or metadata).
- In shallow clones where `rush change` cannot find the merge base, run `git fetch origin main:refs/remotes/origin/main` first.

### Common Commands

> **Note:** There is no global `rush test` command in `common/config/rush/command-line.json`. Run tests per package.

```bash
# Install / update dependencies
rush update
rush install

# Lint all packages (Oxlint --type-aware + ESLint)
rush lint

# Build all packages (lint + native tsc + api-extractor)
rush build
rush rebuild

# Build a specific package
rush build --to @cascadiacollections/fluentui-compat

# Run tests (per package: runs native tsc --noEmit + Jest)
cd packages/fluentui-compat && npm test
cd packages/fluentui-compat-webpack-plugin && npm test
cd packages/eslint-plugin-fluentui-compat && npm test

# Run API Extractor manually in core package
cd packages/fluentui-compat && npm run api-extract

# Build the static marketing & API reference site
node site/build.mjs

# Record & verify Rush change files
rush change
rush change --verify
```

## Code Style & Conventions

### TypeScript
- **Target**: `es2020` with `strict: true` and `isolatedModules: true`
- **Module resolution**: Do not set `moduleResolution` to `"node"` or `"node10"` (incompatible with `typescript-go` used by `oxlint --type-aware`)
- **API Extractor**: Export all types referenced in public signatures from `src/index.ts` and keep TSDoc clean (zero API Extractor warnings)
- **Browser / ESM safety**: Guard `process.env.NODE_ENV` checks with `typeof process !== 'undefined'`

### React Components & Hooks
- **Performance-first**: Minimize allocations, avoid unnecessary re-renders, use stable references (`useConst`, `useEventCallback`, `React.memo`)
- **React 16–19 compatible**: Support `react >=16.14.0 <20.0.0` and SSR (use `useIsomorphicLayoutEffect` instead of raw `useLayoutEffect`)
- **Clean peer dependencies**: Keep `@fluentui/react-components` optional in `peerDependenciesMeta` so icon/hook consumers do not pull unnecessary bundles
- **Proper cleanup**: Always dispose timers, listeners, and async handles on unmount

### Testing
- **Jest 30** + **React Testing Library 16** in each package's `test/` directory
- **Typecheck before Jest**: Each package's `npm test` runs `tsc --noEmit -p tsconfig.test.json` first
- **Modern patterns**: Avoid legacy fake timers; verify cleanup and unmount safety in hook tests

### Static Site (`site/`)
- Pure Node.js (`site/build.mjs`), zero external runtime dependencies
- Supports `SITE_URL` and `BASE_PATH` env vars so `site/dist/` works identically on GitHub Pages subpath (`https://cascadiacollections.github.io/fluentui-compat/`) and the custom domain (`https://fluentui-compat.cascadiacollections.com`)

## Documentation

- **Live Documentation Site**: Currently hosted on GitHub Pages at `https://cascadiacollections.github.io/fluentui-compat/` (see `docs/CUSTOM_DOMAIN.md` for `https://fluentui-compat.cascadiacollections.com` cutover).
- **Site Build Pipeline**: `node site/build.mjs` → `site/dist/` (replaces legacy `.NET 8` + DocFX).
- **Package READMEs**: Keep root `README.md`, package READMEs, `MONOREPO.md`, and `COMPLEMENTARY_APIS.md` synchronized with actual exports and `@cascadiacollections/*` scoped package names (published to GitHub Packages `https://npm.pkg.github.com`).

## React 19 Compatibility

- Peer dependencies cover `react >=16.14.0 <20.0.0` and `react-dom >=16.14.0 <20.0.0`.
- `common/config/rush/.pnpmfile.cjs` extends peer dependency ranges for third-party packages where needed for React 19 compatibility.
- `useId` delegates to native `React.useId` on React 18+ with a deterministic counter fallback on React 16–17.
- `useMergedRefs` forwards React 19 ref cleanup functions cleanly.

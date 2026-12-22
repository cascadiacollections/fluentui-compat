# fluentui-compat Monorepo

This repository is a [Rush](https://rushjs.io/) monorepo hosting the `@cascadiacollections` Fluent UI compatibility packages and static documentation site.

## Toolchain

| Tool | Version | Notes |
| --- | --- | --- |
| Rush | `5.170.1` | Monorepo orchestration (`rush.json`) |
| pnpm | `9.15.9` | Workspace package manager managed by Rush |
| Node.js | `24` (CI) | Supported LTS range: `18.20.3+`, `20.14.0+`, `22.x`, `24.x` |
| TypeScript | `7.1.1-rc` | Native compiler (`@typescript/native`) for builds & typechecking |
| Linting | Oxlint + ESLint | Type-aware `oxlint --type-aware` followed by `eslint` via `rush lint` |
| Testing | Jest `30.x` | Per-package unit & React Testing Library 16 tests |
| API Surface | API Extractor `7.60.2` | Generates `temp/fluentui-compat.api.md`, `.api.json`, and `.d.ts` rollup |
| Docs Site | Pure Node (`site/build.mjs`) | Zero-dependency static site builder outputting `site/dist/` |

## Workspace Layout

| Path | Package / Purpose |
| --- | --- |
| `packages/fluentui-compat` | `@cascadiacollections/fluentui-compat` — core React 16–19 Fluent UI compatibility components, hooks, and utilities |
| `packages/fluentui-compat-webpack-plugin` | `@cascadiacollections/fluentui-compat-webpack-plugin` — Webpack 4/5 plugin that rewrites Fluent UI imports automatically |
| `packages/eslint-plugin-fluentui-compat` | `@cascadiacollections/eslint-plugin-fluentui-compat` — ESLint rules with autofix to migrate Fluent UI imports |
| `site/` | Static marketing, guides, blog, and API reference site (`node site/build.mjs` → `site/dist/`) |
| `common/` | Rush configuration, pnpm lockfile, scripts, and change files |
| `docs/` | Operational documentation (including [CUSTOM_DOMAIN.md](./docs/CUSTOM_DOMAIN.md)) |

## Commands

### Install Dependencies

```bash
rush update
# Or in CI / frozen lockfile installs:
rush install
```

### Build

```bash
# Build all packages (runs lint + TypeScript compile + API Extractor)
rush build

# Full clean rebuild
rush rebuild

# Build a specific package and its dependencies
rush build --to @cascadiacollections/fluentui-compat
```

### Lint

`rush lint` is a custom bulk command defined in `common/config/rush/command-line.json` that runs Oxlint (including type-aware rules) followed by ESLint across all packages:

```bash
# Lint all packages
rush lint

# Lint a single package
cd packages/fluentui-compat && npm run lint
```

### Test

> **Note:** This repository does not define a global `rush test` command. Run tests inside each package directory (which runs native `tsc --noEmit -p tsconfig.test.json` followed by Jest):

```bash
# Core library
cd packages/fluentui-compat && npm test

# Webpack plugin
cd packages/fluentui-compat-webpack-plugin && npm test

# ESLint plugin
cd packages/eslint-plugin-fluentui-compat && npm test
```

You can also invoke `rushx test` from inside any package folder.

### Build the Documentation Site

```bash
# Build static marketing & API reference site into site/dist/
node site/build.mjs

# Build with explicit URL/base path (e.g. GitHub Pages subpath)
SITE_URL=https://cascadiacollections.github.io/fluentui-compat/ node site/build.mjs
```

See [docs/CUSTOM_DOMAIN.md](./docs/CUSTOM_DOMAIN.md) for deployment and custom-domain cutover instructions (`https://fluentui-compat.cascadiacollections.com`).

### Clean Build Outputs

```bash
rush purge
```

## Publishing Workflow

Packages are published under the `@cascadiacollections` scope to **GitHub Packages** (`https://npm.pkg.github.com`) automatically on pushes to `main` via `.github/workflows/ci.yml`.

Consumers installing `@cascadiacollections/*` packages must configure the scope registry in `.npmrc`:

```ini
@cascadiacollections:registry=https://npm.pkg.github.com
```

### Change File Requirements

**Important:** All modifications to packages under `packages/*` **must** include change files. This is enforced by CI (`rush change --verify`) and git hooks.

```bash
# Record changes for publishing (REQUIRED after modifying packages)
rush change

# Verify change files (also run automatically in CI)
rush change --verify
```

Change files live in `common/changes/@cascadiacollections/<package-name>/` and:
- Document what changed and the semver bump (`major`, `minor`, `patch`, or `none`)
- Are processed during release to bump versions and generate changelogs
- Are required for all package modifications (including package READMEs and metadata)

If running on a shallow clone and `rush change` cannot determine the merge base, fetch `main` first:

```bash
git fetch origin main:refs/remotes/origin/main
```

### Release Pipeline

```bash
# Apply version bumps, rebuild, and publish to GitHub Packages (for maintainers / CI)
rush release
```

The CI pipeline in `.github/workflows/ci.yml` automatically:
1. Verifies change files (`rush change --verify`)
2. Installs dependencies and rebuilds all 3 packages (`rush rebuild --verbose`)
3. Runs Jest test suites for all 3 packages
4. On pushes to `main`, executes `rush release` (`common/scripts/release.js`) to apply version bumps and publish to GitHub Packages

For additional built-in Rush commands, run `rush --help`.

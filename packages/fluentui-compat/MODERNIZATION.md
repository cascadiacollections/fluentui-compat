# Build System & Toolchain Architecture

`@cascadiacollections/fluentui-compat` uses a fast, modern TypeScript and static-documentation pipeline orchestrated by Rush (`5.170.1`) and pnpm (`9.15.9`).

## Core Toolchain

### TypeScript Native Compiler (`@typescript/native` 7.1.1-rc)

Package builds and test type-checking compile directly with the native TypeScript compiler (`node node_modules/@typescript/native/bin/tsc`) targeting `es2020` with `strict: true`, declaration maps, and source maps.

- **Build compilation**: Emits `dist/` JavaScript and `.d.ts` declarations from `src/`.
- **Test type-checking**: `tsc --noEmit -p tsconfig.test.json` validates test files prior to running Jest.

### Two-Stage Linting: Oxlint + ESLint

Every package's `lint` script (also invoked as the first step of `build` and via `rush lint`) runs:

1. **`oxlint --type-aware src`** — High-speed native linting with type-aware rules via `oxlint-tsgolint`.
2. **`eslint src`** — Runs remaining rules not yet covered by Oxlint (`eslint-plugin-oxlint` disables overlapping rules so checks never duplicate work).

### API Extractor (`7.60.2`)

[API Extractor](https://api-extractor.com/) runs as part of `npm run build` (`npm run api-extract`) to guard and package the public TypeScript surface:

- **API Report**: Writes a tracked public signature summary to `temp/fluentui-compat.api.md`.
- **Declaration Rollup**: Produces a single consolidated type definition file at `dist/fluentui-compat.d.ts`.
- **Doc Model**: Emits machine-readable API metadata to `temp/fluentui-compat.api.json`.

### Testing: Jest 30 & React Testing Library 16

Unit, integration, and property-based tests run with Jest `30.x` (`jest-environment-jsdom`) and React Testing Library `16.x`, validating compatibility across React 16.14 through React 19.

### Pure-Node Documentation Site (`site/`)

The legacy `.NET 8` + DocFX + API Documenter pipeline has been replaced by a zero-dependency Node.js static site generator at `site/build.mjs`:

- Runs directly on Node 20+/24+ via `node site/build.mjs` (no `.NET` SDK or DocFX required).
- Extracts public API documentation and TSDoc directly from the package sources alongside curated guides and articles in `blog/` and `blog-posts/`.
- Outputs the static marketing and API reference site to `site/dist/`, hosted on Cloudflare Pages at [https://fluentui-compat.cascadiacollections.com/](https://fluentui-compat.cascadiacollections.com/) and validated in CI via `.github/workflows/docs.yml` (see [CUSTOM_DOMAIN.md](../../docs/CUSTOM_DOMAIN.md)).

## Configuration Files

- `tsconfig.json` — Production TypeScript compilation settings (`es2020`, strict mode, `react-jsx`).
- `tsconfig.test.json` — Type-checking configuration for `test/`.
- `api-extractor.json` — API Extractor report, doc model, and `.d.ts` rollup settings.
- `eslint.config.mjs` & `.oxlintrc.json` — ESLint and Oxlint configuration.
- `jest.config.js` — Jest test runner configuration.

## Package Scripts

- `npm run lint` — Runs `oxlint --type-aware src && eslint src`.
- `npm run build` — Runs linting, native TypeScript compilation, and `api-extractor`.
- `npm run api-extract` — Runs `api-extractor run --local --verbose`.
- `npm run docs` — Runs `node ../../site/build.mjs` to build the static marketing and API reference site into `site/dist/`.
- `npm test` — Runs native `tsc --noEmit -p tsconfig.test.json` followed by Jest.

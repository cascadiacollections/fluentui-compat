# @cascadiacollections/eslint-plugin-fluentui-compat

ESLint plugin with autofixable rules to encourage migrating from legacy Fluent UI imports to optimized, React 16–19 compatible APIs in `@cascadiacollections/fluentui-compat`.

📚 **[Full Documentation](https://cascadiacollections.github.io/fluentui-compat/)** · 📦 **[Monorepo Overview](../../README.md)**

---

## Installation

`@cascadiacollections/*` packages are published to **GitHub Packages**. Configure the scope registry in your `.npmrc`:

```ini
@cascadiacollections:registry=https://npm.pkg.github.com
```

Then install the ESLint plugin and core compatibility package:

```bash
npm install @cascadiacollections/fluentui-compat
npm install --save-dev @cascadiacollections/eslint-plugin-fluentui-compat
```

---

## Usage

### Presets (`.eslintrc.json`)

Use the `recommended` preset (warnings) or `strict` preset (errors):

```json
{
  "extends": ["plugin:@cascadiacollections/fluentui-compat/recommended"]
}
```

```json
{
  "extends": ["plugin:@cascadiacollections/fluentui-compat/strict"]
}
```

### Manual Configuration (`.eslintrc.json`)

> **Note:** By ESLint convention, the `eslint-plugin-` prefix is omitted in plugin identifiers, so `@cascadiacollections/eslint-plugin-fluentui-compat` is referenced as `@cascadiacollections/fluentui-compat`.

```json
{
  "plugins": ["@cascadiacollections/fluentui-compat"],
  "rules": {
    "@cascadiacollections/fluentui-compat/prefer-fluentui-compat-bundle-icon": "warn",
    "@cascadiacollections/fluentui-compat/prefer-fluentui-compat-hooks": "warn",
    "@cascadiacollections/fluentui-compat/prefer-fluentui-compat-use-async": "warn",
    "@cascadiacollections/fluentui-compat/no-direct-fluentui-utilities": "warn"
  }
}
```

### ESLint 9+ Flat Config (`eslint.config.js`)

```js
import fluentuiCompat from '@cascadiacollections/eslint-plugin-fluentui-compat';

export default [
  {
    plugins: {
      '@cascadiacollections/fluentui-compat': fluentuiCompat,
    },
    rules: {
      '@cascadiacollections/fluentui-compat/prefer-fluentui-compat-bundle-icon': 'warn',
      '@cascadiacollections/fluentui-compat/prefer-fluentui-compat-hooks': 'warn',
      '@cascadiacollections/fluentui-compat/prefer-fluentui-compat-use-async': 'warn',
      '@cascadiacollections/fluentui-compat/no-direct-fluentui-utilities': 'warn',
    },
  },
];
```

---

## Rules

All rules support `eslint --fix` and automatically split mixed imports while preserving aliases.

| Rule | Source Package(s) | Autofix | Recommended | Strict |
| --- | --- | --- | --- | --- |
| `prefer-fluentui-compat-bundle-icon` | `@fluentui/react-icons` | Yes | `warn` | `error` |
| `prefer-fluentui-compat-hooks` | `@fluentui/react-hooks` | Yes | `warn` | `error` |
| `prefer-fluentui-compat-use-async` | `@fluentui/utilities` (`Async`) | Yes | `warn` | `error` |
| `no-direct-fluentui-utilities` | `@fluentui/utilities`, `@fluentui/react-hooks`, `@fluentui/react-icons` | Yes | `warn` | `error` |

### `prefer-fluentui-compat-bundle-icon`

Prefers `bundleIcon` from `@cascadiacollections/fluentui-compat` over `@fluentui/react-icons` (memoized, ref-forwarding, zero `@fluentui/react-components` runtime dependency).

```ts
// Bad
import { bundleIcon } from '@fluentui/react-icons';

// Good
import { bundleIcon } from '@cascadiacollections/fluentui-compat';
```

### `prefer-fluentui-compat-hooks`

Prefers optimized React 16–19 hooks from `@cascadiacollections/fluentui-compat` over `@fluentui/react-hooks`.

**Covered hooks (10):** `useBoolean`, `useConst`, `useEventCallback`, `useForceUpdate`, `useId`, `useIsomorphicLayoutEffect`, `useMergedRefs`, `useOnEvent`, `usePrevious`, `useSetTimeout`.

```ts
// Bad
import { useBoolean, useConst } from '@fluentui/react-hooks';

// Good
import { useBoolean, useConst } from '@cascadiacollections/fluentui-compat';
```

### `prefer-fluentui-compat-use-async`

Encourages replacing `Async` from `@fluentui/utilities` with the auto-cleaning `useAsync` hook from `@cascadiacollections/fluentui-compat` in React components.

```ts
// Bad
import { Async } from '@fluentui/utilities';

// Good
import { useAsync } from '@cascadiacollections/fluentui-compat';
```

### `no-direct-fluentui-utilities`

Comprehensive catch-all rule flagging imports across Fluent UI packages that have `@cascadiacollections/fluentui-compat` equivalents:

- **`@fluentui/utilities`**: `Async` *(autofixes to `useAsync`)*, `EventGroup`, `memoizeFunction`, `createMemoizer`, `resetMemoizations`
- **`@fluentui/react-hooks`**: `useBoolean`, `useConst`, `useEventCallback`, `useForceUpdate`, `useId`, `useIsomorphicLayoutEffect`, `useMergedRefs`, `useOnEvent`, `usePrevious`, `useSetTimeout`
- **`@fluentui/react-icons`**: `bundleIcon`

```ts
// Bad
import { Async, EventGroup } from '@fluentui/utilities';
import { useBoolean } from '@fluentui/react-hooks';
import { bundleIcon } from '@fluentui/react-icons';

// Good
import { useAsync, EventGroup, useBoolean, bundleIcon } from '@cascadiacollections/fluentui-compat';
```

---

## Automated Migration Workflow

```bash
# 1. Install plugin and core library
npm install @cascadiacollections/fluentui-compat
npm install --save-dev @cascadiacollections/eslint-plugin-fluentui-compat

# 2. Autofix imports across your codebase
npx eslint --fix "src/**/*.{ts,tsx}"
```

For zero-source-change migration at bundle time, pair this plugin with [`@cascadiacollections/fluentui-compat-webpack-plugin`](../fluentui-compat-webpack-plugin/README.md).

---

## Peer Dependencies

- `eslint` `>=8.0.0`

## License

MIT

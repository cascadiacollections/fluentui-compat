# @cascadiacollections/fluentui-compat-webpack-plugin

A Webpack 4 & 5 plugin that automatically rewrites imports from Fluent UI packages (`@fluentui/utilities` and `@fluentui/react-hooks`) to their performance-optimized equivalents in `@cascadiacollections/fluentui-compat`.

📚 **[Full Documentation](https://cascadiacollections.github.io/fluentui-compat/)** · 📦 **[Monorepo Overview](../../README.md)**

---

## Features

- **Webpack 4 & 5 Compatible**: Automatically hooks `beforeResolve` (Webpack 5) or `resolver` (Webpack 4).
- **Selective AST Import Rewriting**: Uses a Babel loader (`importRewriteLoader`) to split mixed imports so only mapped symbols move to `@cascadiacollections/fluentui-compat` while unmapped symbols stay on the original package.
- **Deep-Import Resolution Hooks**: Intercepts module resolution for submodule imports such as `@fluentui/utilities/lib/Async`.
- **Single Source of Truth**: Exports `DEFAULT_MAPPINGS` so custom configurations can cleanly extend the built-in mapping list.
- **ES Modules, CommonJS & TypeScript**: Handles `import` statements, `require()` calls, `.js`, `.mjs`, `.jsx`, `.ts`, and `.tsx`.

---

## Installation

`@cascadiacollections/*` packages are published to **GitHub Packages**. Configure the scope registry in your `.npmrc`:

```ini
@cascadiacollections:registry=https://npm.pkg.github.com
```

Then install the plugin and core compatibility package:

```bash
npm install @cascadiacollections/fluentui-compat
npm install --save-dev @cascadiacollections/fluentui-compat-webpack-plugin
```

---

## Quick Start

```js
// webpack.config.js
const FluentUICompatPlugin = require('@cascadiacollections/fluentui-compat-webpack-plugin');

module.exports = {
  // ... your existing webpack config
  plugins: [new FluentUICompatPlugin()],
};
```

---

## Default Mappings (`DEFAULT_MAPPINGS`)

Out of the box, `FluentUICompatPlugin` applies the unified `DEFAULT_MAPPINGS` exported from `@cascadiacollections/fluentui-compat-webpack-plugin` (shared by both the Babel AST loader and module resolution hooks). All default rewrites are 1:1 symbol mappings to `@cascadiacollections/fluentui-compat`:

### From `@fluentui/utilities` (9 symbols)

| Original Symbol | Rewritten Symbol | Notes |
| --- | --- | --- |
| `Async` | `Async` | ID-pooled async timer/throttle/debounce manager |
| `EventGroup` | `EventGroup` | Centralized DOM event listener manager |
| `createMemoizer` | `createMemoizer` | WeakMap-backed single-object memoizer |
| `getWindow` | `getWindow` | SSR-safe window accessor |
| `memoizeFunction` | `memoizeFunction` | Configurable multi-argument memoizer |
| `resetMemoizations` | `resetMemoizations` | Global memoization cache reset |
| `useAsync` | `useAsync` | Auto-disposing `Async` hook |
| `useConst` | `useConst` | Stable constant initializer hook |
| `useIsomorphicLayoutEffect` | `useIsomorphicLayoutEffect` | SSR-safe layout effect hook |

### From `@fluentui/react-hooks` (11 symbols)

| Original Symbol | Rewritten Symbol | Notes |
| --- | --- | --- |
| `useAsync` | `useAsync` | Auto-disposing `Async` hook |
| `useBoolean` | `useBoolean` | Boolean state with stable callbacks |
| `useConst` | `useConst` | Stable constant initializer hook |
| `useEventCallback` | `useEventCallback` | Stable callback reading latest props/state |
| `useForceUpdate` | `useForceUpdate` | Re-render trigger with dev diagnostics |
| `useId` | `useId` | React 18+ `React.useId` with React 16–17 fallback |
| `useIsomorphicLayoutEffect` | `useIsomorphicLayoutEffect` | SSR-safe layout effect hook |
| `useMergedRefs` | `useMergedRefs` | Ref merger with React 19 cleanup support |
| `useOnEvent` | `useOnEvent` | Typed event listener hook (supports `RefObject` & stabilized options) |
| `usePrevious` | `usePrevious` | Previous render value hook |
| `useSetTimeout` | `useSetTimeout` | Auto-cleaning timeout hook |

### Example Transformation

**Before:**

```ts
import { Async, memoizeFunction, css } from '@fluentui/utilities';
import { useBoolean, useConst } from '@fluentui/react-hooks';
```

**After (automatically rewritten at build time):**

```ts
import { css } from '@fluentui/utilities';
import { Async, memoizeFunction } from '@cascadiacollections/fluentui-compat';
import { useBoolean, useConst } from '@cascadiacollections/fluentui-compat';
```

Notice that unmapped symbols (`css`) remain untouched on `@fluentui/utilities`.

---

## Configuration

### Extending `DEFAULT_MAPPINGS`

You can import `DEFAULT_MAPPINGS` and add extra rules (for example, rewriting `bundleIcon` from `@fluentui/react-icons`):

```js
const {
  FluentUICompatPlugin,
  DEFAULT_MAPPINGS,
} = require('@cascadiacollections/fluentui-compat-webpack-plugin');

module.exports = {
  plugins: [
    new FluentUICompatPlugin({
      mappings: [
        ...DEFAULT_MAPPINGS,
        {
          from: '@fluentui/react-icons',
          to: '@cascadiacollections/fluentui-compat',
          exports: {
            bundleIcon: 'bundleIcon',
          },
        },
      ],
      verbose: process.env.NODE_ENV === 'development',
    }),
  ],
};
```

### Verbose Logging

```js
new FluentUICompatPlugin({
  verbose: true,
});
```

### API Reference

#### `PluginOptions`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `mappings` | `ImportMapping[]` | `DEFAULT_MAPPINGS` | Array of import rewrite rules |
| `verbose` | `boolean` | `false` | Log rewrite operations to stdout |

#### `ImportMapping`

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `from` | `string` | Yes | Source package to match (e.g. `'@fluentui/utilities'`) |
| `to` | `string` | Yes | Target package to rewrite to (e.g. `'@cascadiacollections/fluentui-compat'`) |
| `exports` | `Record<string, string>` | No | Specific named export mappings (`originalName -> targetName`). If omitted, rewrites all imports from `from`. |

With `exports`, only the listed names move. Other names, imports from `node_modules`, and deep imports of other modules (for example `@fluentui/utilities/lib/css`) keep the original package, because the target package does not have them. A deep import of a listed export (for example `@fluentui/utilities/lib/Async`) goes to the target package.

---

## Framework Integration Examples

### Next.js

```js
// next.config.js
const FluentUICompatPlugin = require('@cascadiacollections/fluentui-compat-webpack-plugin');

module.exports = {
  webpack: (config) => {
    config.plugins.push(new FluentUICompatPlugin());
    return config;
  },
};
```

### Create React App (with CRACO)

```js
// craco.config.js
const FluentUICompatPlugin = require('@cascadiacollections/fluentui-compat-webpack-plugin');

module.exports = {
  webpack: {
    plugins: {
      add: [new FluentUICompatPlugin()],
    },
  },
};
```

---

## Peer Dependencies

- `webpack` `^4.0.0 || ^5.0.0`

## Troubleshooting

- **Imports not rewritten**: Confirm the plugin is in `plugins`, your source files are outside `node_modules`, and enable `verbose: true` to inspect rewrites.
- **Module not found**: Ensure `@cascadiacollections/fluentui-compat` is installed as a runtime dependency in your project.

## License

MIT

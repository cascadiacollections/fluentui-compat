/// <reference types="jest" />
import fs from 'fs';
import path from 'path';
import webpack from 'webpack';
import { FluentUICompatPlugin } from '../src/index';

/**
 * Builds a small app with real webpack and checks what each import resolved
 * to. The packages are stand-ins written to a scratch folder: the original
 * exports `Async` and `css`, the compat package only `Async`, like the real
 * pair.
 */
describe('webpack build', () => {
  let root: string;

  const write = (file: string, content: string) => {
    const full = path.join(root, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  };

  beforeAll(() => {
    root = fs.mkdtempSync(path.join(__dirname, '..', '.webpack-build-'));
    write(
      'node_modules/@fluentui/utilities/index.js',
      `export class Async { origin() { return 'original'; } }\nexport const css = () => 'css from utilities';\n`,
    );
    write(
      'node_modules/@fluentui/utilities/package.json',
      JSON.stringify({ name: '@fluentui/utilities', main: 'index.js' }),
    );
    write(
      'node_modules/@cascadiacollections/fluentui-compat/index.js',
      `export class Async { origin() { return 'compat'; } }\n`,
    );
    write(
      'node_modules/@cascadiacollections/fluentui-compat/package.json',
      JSON.stringify({
        name: '@cascadiacollections/fluentui-compat',
        main: 'index.js',
      }),
    );
    // A library in node_modules that imports from the original package, as
    // Fluent v8's own components do.
    write(
      'node_modules/some-fluent-lib/index.js',
      `import { css } from '@fluentui/utilities';\nexport const libCss = css;\n`,
    );
    write(
      'node_modules/some-fluent-lib/package.json',
      JSON.stringify({ name: 'some-fluent-lib', main: 'index.js' }),
    );
    write(
      'src/entry.js',
      [
        `import { Async, css } from '@fluentui/utilities';`,
        `import { libCss } from 'some-fluent-lib';`,
        `export const result = { origin: new Async().origin(), css: css(), libCss: libCss() };`,
      ].join('\n'),
    );
  });

  afterAll(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('moves Async to the compat package and keeps css working', async () => {
    const compiler = webpack({
      mode: 'development',
      devtool: false,
      context: root,
      entry: './src/entry.js',
      target: 'node',
      output: {
        path: path.join(root, 'dist'),
        filename: 'bundle.js',
        library: { type: 'commonjs2' },
      },
      plugins: [new FluentUICompatPlugin()],
    });
    // The plugin points webpack at the built loader in dist/. Use the source.
    const rule = compiler.options.module.rules[0] as {
      use: { loader: string };
    };
    rule.use.loader = require.resolve('../src/importRewriteLoader');

    const stats = await new Promise<webpack.Stats>((resolve, reject) =>
      compiler.run((err, result) => (err ? reject(err) : resolve(result!))),
    );
    await new Promise((resolve) => compiler.close(resolve));

    const info = stats.toJson({ all: false, errors: true, warnings: true });
    expect(info.errors).toEqual([]);
    expect(info.warnings).toEqual([]);

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const bundle = require(path.join(root, 'dist', 'bundle.js'));
    expect(bundle.result).toEqual({
      origin: 'compat',
      css: 'css from utilities',
      libCss: 'css from utilities',
    });
  }, 60000);

  test('runs importRewriteLoader before user transpiler loaders in module.rules', async () => {
    // Simulates ts-loader or babel-loader lowering ESM imports to CommonJS.
    // Without enforce: 'pre', webpack runs normal rules bottom-to-top, so a
    // user rule executes before the unshifted rewrite loader and hides ESM imports.
    const cjsTranspilerLoader = path.join(root, 'cjs-transpiler-loader.js');
    write(
      'cjs-transpiler-loader.js',
      `module.exports = function cjsTranspilerLoader(source) {
        return source.replace(
          /import\\s*\\{([^}]+)\\}\\s*from\\s*['"]([^'"]+)['"];?/g,
          (_m, names, pkg) => \`const {\${names}} = require(\${JSON.stringify(pkg)});\`
        );
      };\n`,
    );

    const compiler = webpack({
      mode: 'development',
      devtool: false,
      context: root,
      entry: './src/entry.js',
      target: 'node',
      output: {
        path: path.join(root, 'dist-with-transpiler'),
        filename: 'bundle.js',
        library: { type: 'commonjs2' },
      },
      module: {
        rules: [
          {
            test: /\.js$/,
            exclude: /node_modules/,
            use: cjsTranspilerLoader,
          },
        ],
      },
      plugins: [new FluentUICompatPlugin()],
    });
    const rule = compiler.options.module.rules[0] as {
      use: { loader: string };
    };
    rule.use.loader = require.resolve('../src/importRewriteLoader');

    const stats = await new Promise<webpack.Stats>((resolve, reject) =>
      compiler.run((err, result) => (err ? reject(err) : resolve(result!))),
    );
    await new Promise((resolve) => compiler.close(resolve));

    const info = stats.toJson({ all: false, errors: true, warnings: true });
    expect(info.errors).toEqual([]);
    expect(info.warnings).toEqual([]);

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const bundle = require(
      path.join(root, 'dist-with-transpiler', 'bundle.js'),
    );
    expect(bundle.result).toEqual({
      origin: 'compat',
      css: 'css from utilities',
      libCss: 'css from utilities',
    });
  }, 60000);

  test('rewrites imports in .mts modules and deep .js-extension submodule imports', async () => {
    write(
      'node_modules/@fluentui/utilities/lib/Async.js',
      `export class Async { origin() { return 'original-deep'; } }\n`,
    );
    write(
      'src/entry.mts',
      [
        `import { Async as NamedAsync, css } from '@fluentui/utilities';`,
        `import { Async as DeepAsync } from '@fluentui/utilities/lib/Async.js';`,
        `export const result = { named: new NamedAsync().origin(), deep: new DeepAsync().origin(), css: css() };`,
      ].join('\n'),
    );

    const compiler = webpack({
      mode: 'development',
      devtool: false,
      context: root,
      entry: './src/entry.mts',
      target: 'node',
      output: {
        path: path.join(root, 'dist-mts'),
        filename: 'bundle.js',
        library: { type: 'commonjs2' },
      },
      plugins: [new FluentUICompatPlugin()],
    });
    const rule = compiler.options.module.rules[0] as {
      use: { loader: string };
    };
    rule.use.loader = require.resolve('../src/importRewriteLoader');

    const stats = await new Promise<webpack.Stats>((resolve, reject) =>
      compiler.run((err, result) => (err ? reject(err) : resolve(result!))),
    );
    await new Promise((resolve) => compiler.close(resolve));

    const info = stats.toJson({ all: false, errors: true, warnings: true });
    expect(info.errors).toEqual([]);
    expect(info.warnings).toEqual([]);

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const bundle = require(path.join(root, 'dist-mts', 'bundle.js'));
    expect(bundle.result).toEqual({
      named: 'compat',
      deep: 'compat',
      css: 'css from utilities',
    });
  }, 60000);
});

/// <reference types="jest" />
import { parse } from '@babel/parser';
import importRewriteLoader from '../src/importRewriteLoader';
import { FluentUICompatPlugin, ImportMapping } from '../src/index';

const runLoader = (source: string, options: Record<string, unknown> = {}) =>
  importRewriteLoader.call({ getOptions: () => options }, source) as string;

/** Applies the plugin to a stub compiler and returns its beforeResolve hook. */
function resolveHook(plugin: FluentUICompatPlugin) {
  let hook!: (data: { request?: string }) => void;
  plugin.apply({
    options: { module: { rules: [] } },
    hooks: {
      normalModuleFactory: {
        tap: (_name: string, cb: (factory: unknown) => void) =>
          cb({
            hooks: {
              beforeResolve: {
                tap: (_n: string, fn: typeof hook) => {
                  hook = fn;
                },
              },
            },
          }),
      },
    },
  } as never);
  return (request: string) => {
    const data = { request };
    hook(data);
    return data.request;
  };
}

/** Maps each imported name to the module it comes from after the rewrite. */
function importedFrom(code: string): Record<string, string> {
  const ast = parse(code, { sourceType: 'module' });
  const out: Record<string, string> = {};
  for (const node of ast.program.body) {
    if (node.type !== 'ImportDeclaration') continue;
    for (const spec of node.specifiers) {
      const name =
        spec.type === 'ImportSpecifier'
          ? spec.imported.type === 'Identifier'
            ? spec.imported.name
            : spec.imported.value
          : spec.type === 'ImportDefaultSpecifier'
            ? 'default'
            : '*';
      out[name] = node.source.value;
    }
  }
  return out;
}

describe('loader and resolver together', () => {
  test('a name without a compat export still resolves to the original package', () => {
    // The loader moves Async to the compat import and leaves css where it
    // was. The resolver must then not send the remaining '@fluentui/utilities'
    // import to the compat package, which has no css export.
    const resolve = resolveHook(new FluentUICompatPlugin());
    const code = runLoader(
      `import { Async, css } from '@fluentui/utilities';\nnew Async(); css();`,
    );
    const from = importedFrom(code);
    expect(resolve(from.Async)).toBe('@cascadiacollections/fluentui-compat');
    expect(resolve(from.css)).toBe('@fluentui/utilities');
  });

  test('requests from inside node_modules keep their package', () => {
    // Fluent v8 itself imports many names from '@fluentui/utilities'. The
    // loader skips node_modules, so a rewrite here would send all of them to
    // a package that only has a few.
    const resolve = resolveHook(new FluentUICompatPlugin());
    expect(resolve('@fluentui/utilities')).toBe('@fluentui/utilities');
  });

  test('a deep import of a mapped export goes to the compat package', () => {
    const resolve = resolveHook(new FluentUICompatPlugin());
    expect(resolve('@fluentui/utilities/lib/Async')).toBe(
      '@cascadiacollections/fluentui-compat',
    );
  });

  test('a deep import of an unmapped module keeps its path', () => {
    // '@cascadiacollections/fluentui-compat/lib/css' does not exist.
    const resolve = resolveHook(new FluentUICompatPlugin());
    expect(resolve('@fluentui/utilities/lib/css')).toBe(
      '@fluentui/utilities/lib/css',
    );
  });

  test('a mapping without exports still redirects the whole package', () => {
    const resolve = resolveHook(
      new FluentUICompatPlugin({ mappings: [{ from: 'a', to: 'b' }] }),
    );
    expect(resolve('a')).toBe('b');
    expect(resolve('a/lib/x')).toBe('b/lib/x');
  });

  test('earlier selective mappings do not shadow later subpath or package mappings', () => {
    const mappings: ImportMapping[] = [
      {
        from: '@fluentui/utilities',
        to: '@cascadiacollections/fluentui-compat',
        exports: { Async: 'Async' },
      },
      {
        from: '@fluentui/utilities/lib/customHelper',
        to: '@my-org/custom-helper',
      },
      {
        from: '@fluentui/utilities',
        to: '@my-org/extra-utils',
        exports: { css: 'css' },
      },
      {
        from: '@fluentui/utilities',
        to: '@my-org/utilities-fallback',
      },
    ];
    const resolve = resolveHook(new FluentUICompatPlugin({ mappings }));

    expect(resolve('@fluentui/utilities/lib/Async')).toBe(
      '@cascadiacollections/fluentui-compat',
    );
    expect(resolve('@fluentui/utilities/lib/customHelper')).toBe(
      '@my-org/custom-helper',
    );
    expect(resolve('@fluentui/utilities/lib/css')).toBe('@my-org/extra-utils');
    expect(resolve('@fluentui/utilities')).toBe('@my-org/utilities-fallback');
    expect(resolve('@fluentui/utilities/lib/other')).toBe(
      '@my-org/utilities-fallback/lib/other',
    );
  });
});

describe('importRewriteLoader edge cases', () => {
  const mappings: ImportMapping[] = [
    { from: 'old', to: 'new', exports: { Async: 'Async', foo: 'bar' } },
  ];

  test('names inherited from Object.prototype are not treated as mapped', () => {
    const code = runLoader(
      `import { toString, constructor, hasOwnProperty } from 'old';`,
      { mappings },
    );
    expect(importedFrom(code)).toEqual({
      toString: 'old',
      constructor: 'old',
      hasOwnProperty: 'old',
    });
  });

  test('a side-effect import is kept when another import is rewritten', () => {
    const code = runLoader(`import 'old';\nimport { foo } from 'old';`, {
      mappings,
    });
    expect(code).toMatch(/import ['"]old['"];/);
    expect(importedFrom(code)).toEqual({ bar: 'new' });
  });

  test('a type-only import stays type-only', () => {
    const code = runLoader(`import type { Async } from 'old';`, { mappings });
    expect(code).toMatch(/import type \{ Async \} from ['"]new['"]/);
  });

  test('a type-only specifier stays type-only', () => {
    const code = runLoader(`import { type Async, foo } from 'old';`, {
      mappings,
    });
    expect(code).toMatch(
      /import \{ type Async, bar as foo \} from ['"]new['"]/,
    );
  });

  test('a mapping to the same package does not loop', () => {
    const code = runLoader(`import { foo } from 'same';`, {
      mappings: [{ from: 'same', to: 'same', exports: { foo: 'foo' } }],
    });
    expect(importedFrom(code)).toEqual({ foo: 'same' });
  });

  test('verbose logging names the original package', () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    runLoader(`import { x } from 'whole';`, {
      verbose: true,
      mappings: [{ from: 'whole', to: 'other' }],
    });
    expect(log.mock.calls.flat().join('\n')).toContain('whole -> other');
    log.mockRestore();
  });

  test('the loader defaults match the plugin defaults', () => {
    const code = runLoader(
      `import { useIsomorphicLayoutEffect } from '@fluentui/utilities';`,
    );
    expect(importedFrom(code)).toEqual({
      useIsomorphicLayoutEffect: '@cascadiacollections/fluentui-compat',
    });
  });

  test('a file that never mentions a mapped package is returned untouched', () => {
    // Angle-bracket assertions are valid TypeScript but not with the JSX
    // plugin on, so parsing every file would fail the build here.
    const source = `const x = <any>window;`;
    expect(runLoader(source)).toBe(source);
  });

  test('rewrites .ts files containing generic arrow functions and angle-bracket assertions', () => {
    const source = [
      `import { Async, css } from '@fluentui/utilities';`,
      `export const identity = <T>(value: T): T => value;`,
      `export const cast = <string>(unknownValue as unknown);`,
      `export { Async, css };`,
    ].join('\n');

    const code = importRewriteLoader.call(
      {
        resourcePath: '/project/src/utils.ts',
        getOptions: () => ({}),
      },
      source,
    ) as string;

    expect(code).toContain(
      `import { Async } from "@cascadiacollections/fluentui-compat";`,
    );
    expect(code).toContain(`import { css } from '@fluentui/utilities';`);
    expect(code).toMatch(
      /export const identity = <T,?>\(value: T\): T => value;/,
    );
    expect(code).toContain('<string>');
  });

  test('keeps JSX enabled for .tsx files', () => {
    const source = [
      `import { Async } from '@fluentui/utilities';`,
      `export const View = () => <div data-async={String(Boolean(Async))} />;`,
    ].join('\n');

    const code = importRewriteLoader.call(
      {
        resourcePath: '/project/src/View.tsx',
        getOptions: () => ({}),
      },
      source,
    ) as string;

    expect(code).toContain(
      `import { Async } from "@cascadiacollections/fluentui-compat";`,
    );
    expect(code).toContain('<div data-async=');
  });

  test('multiple mappings for the same source package split specifiers in precedence order', () => {
    const multiMappings: ImportMapping[] = [
      { from: 'old', to: 'compat-a', exports: { Async: 'Async' } },
      {
        from: 'old',
        to: 'compat-b',
        exports: { Async: 'WrongAsync', css: 'cls' },
      },
    ];
    const code = runLoader(`import { Async, css, other } from 'old';`, {
      mappings: multiMappings,
    });
    expect(importedFrom(code)).toEqual({
      Async: 'compat-a',
      cls: 'compat-b',
      other: 'old',
    });
  });

  test('selective mapping followed by a whole-package fallback rewrites remaining specifiers', () => {
    const fallbackMappings: ImportMapping[] = [
      { from: 'old', to: 'compat-a', exports: { Async: 'Async' } },
      { from: 'old', to: 'fallback-pkg' },
    ];
    const mixed = runLoader(`import { Async, other } from 'old';`, {
      mappings: fallbackMappings,
    });
    expect(importedFrom(mixed)).toEqual({
      Async: 'compat-a',
      other: 'fallback-pkg',
    });

    const allMapped = runLoader(`import { Async } from 'old';`, {
      mappings: fallbackMappings,
    });
    expect(importedFrom(allMapped)).toEqual({
      Async: 'compat-a',
    });
    expect(allMapped).not.toContain('fallback-pkg');
  });
});

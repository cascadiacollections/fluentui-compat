/// <reference types="jest" />
import { parse } from '@babel/parser';
import * as fc from 'fast-check';
import importRewriteLoader from '../src/importRewriteLoader';
import { FluentUICompatPlugin, ImportMapping } from '../src/index';

// Property tests with fast-check: random import blocks through the loader,
// random requests through the resolver. Fixed seeds; fast-check prints the
// shrunk counterexample on failure.
const RUNS = { numRuns: 300, seed: 2026 };

const MAPPINGS: ImportMapping[] = [
  { from: 'old', to: 'new', exports: { a: 'a', b: 'B', toString: 'ts' } },
  { from: 'whole', to: 'other' },
  { from: 'self', to: 'self', exports: { a: 'a2' } },
];
const SOURCES = ['old', 'whole', 'self', 'keep'];
const NAMES = ['a', 'b', 'c', 'toString', 'constructor', 'default'];

interface Binding {
  source: string;
  imported: string; // 'default', '*' or the export name
  type: boolean;
}

/** Every local binding a module imports, and where it comes from. */
function bindings(code: string): Map<string, Binding> {
  const ast = parse(code, {
    sourceType: 'module',
    plugins: ['typescript'],
  });
  const out = new Map<string, Binding>();
  for (const node of ast.program.body) {
    if (node.type !== 'ImportDeclaration') continue;
    for (const spec of node.specifiers) {
      const imported =
        spec.type === 'ImportSpecifier'
          ? spec.imported.type === 'Identifier'
            ? spec.imported.name
            : spec.imported.value
          : spec.type === 'ImportDefaultSpecifier'
            ? 'default'
            : '*';
      const type =
        node.importKind === 'type' ||
        (spec.type === 'ImportSpecifier' && spec.importKind === 'type');
      expect(out.has(spec.local.name)).toBe(false);
      out.set(spec.local.name, { source: node.source.value, imported, type });
    }
  }
  return out;
}

function sideEffectImports(code: string): string[] {
  const ast = parse(code, { sourceType: 'module', plugins: ['typescript'] });
  return ast.program.body.flatMap((node) =>
    node.type === 'ImportDeclaration' && node.specifiers.length === 0
      ? [node.source.value]
      : [],
  );
}

/** Where a binding should come from after the rewrite. */
function expected(binding: Binding): Binding {
  const mapping = MAPPINGS.find((m) => m.from === binding.source);
  if (!mapping) return binding;
  if (!mapping.exports) return { ...binding, source: mapping.to };
  if (
    binding.imported !== 'default' &&
    binding.imported !== '*' &&
    Object.prototype.hasOwnProperty.call(mapping.exports, binding.imported)
  ) {
    return {
      ...binding,
      source: mapping.to,
      imported: mapping.exports[binding.imported],
    };
  }
  return binding;
}

/** Random import declarations with unique local names. */
const importBlock = fc
  .array(
    fc.record({
      source: fc.constantFrom(...SOURCES),
      typeOnly: fc.boolean(),
      default: fc.boolean(),
      namespace: fc.boolean(),
      named: fc.uniqueArray(
        fc.record({
          name: fc.constantFrom(...NAMES),
          alias: fc.boolean(),
          type: fc.boolean(),
        }),
        { selector: (n) => n.name, maxLength: 4 },
      ),
    }),
    { maxLength: 5 },
  )
  .map((decls) => {
    let n = 0;
    const lines = decls.map((d) => {
      const local = () => `l${n++}`;
      const parts: string[] = [];
      if (d.default) parts.push(local());
      // A namespace import cannot sit next to named imports.
      if (d.namespace && d.named.length === 0) parts.push(`* as ${local()}`);
      if (d.named.length > 0) {
        const named = d.named.map((s) => {
          const kind = s.type && !d.typeOnly ? 'type ' : '';
          // `default` and the like need an alias to be a local binding.
          return `${kind}${s.name} as ${local()}`;
        });
        parts.push(`{ ${named.join(', ')} }`);
      }
      // `import type` takes a default or named imports, not both.
      const typeOnly =
        d.typeOnly && !(d.default && (d.named.length > 0 || d.namespace));
      if (parts.length === 0) return `import '${d.source}';`;
      return `import ${typeOnly ? 'type ' : ''}${parts.join(', ')} from '${d.source}';`;
    });
    return lines.join('\n') + '\nexport const used = 1;\n';
  });

describe('importRewriteLoader (fast-check)', () => {
  const run = (source: string) =>
    importRewriteLoader.call(
      { getOptions: () => ({ mappings: MAPPINGS }) },
      source,
    ) as string;

  test('every binding stays bound, to the module the mapping says', async () => {
    await fc.assert(
      fc.property(importBlock, (source) => {
        const before = bindings(source);
        const after = bindings(run(source));
        expect([...after.keys()].sort()).toEqual([...before.keys()].sort());
        for (const [local, binding] of before) {
          expect(after.get(local)).toEqual(expected(binding));
        }
      }),
      RUNS,
    );
  });

  test('side-effect imports are kept', async () => {
    await fc.assert(
      fc.property(importBlock, (source) => {
        const rewrite = (s: string) =>
          MAPPINGS.find((m) => m.from === s && !m.exports)?.to ?? s;
        expect(sideEffectImports(run(source)).sort()).toEqual(
          sideEffectImports(source).map(rewrite).sort(),
        );
      }),
      RUNS,
    );
  });

  test('a second pass changes nothing more', async () => {
    // 'whole' -> 'other' and the exports mappings are not chained, so the
    // output is a fixed point.
    await fc.assert(
      fc.property(importBlock, (source) => {
        const once = run(source);
        expect(bindings(run(once))).toEqual(bindings(once));
      }),
      RUNS,
    );
  });
});

describe('FluentUICompatPlugin.rewriteRequest (fast-check)', () => {
  const plugin = new FluentUICompatPlugin({ mappings: MAPPINGS });
  const rewrite = (request: string): string =>
    (plugin as unknown as { rewriteRequest(r: string): string }).rewriteRequest(
      request,
    );
  const segment = fc.constantFrom('lib', 'a', 'b', 'c', 'toString', 'x.js', '');
  const request = fc
    .tuple(
      fc.constantFrom(...SOURCES, 'old-ish', 'ol', 'wholesale', './old', ''),
      fc.array(segment, { maxLength: 3 }),
    )
    .map(([pkg, rest]) => [pkg, ...rest].join('/'));

  test('only redirects to a package the mapping names, and never invents a path', async () => {
    await fc.assert(
      fc.property(request, (req) => {
        const out = rewrite(req);
        const mapping = MAPPINGS.find(
          (m) => req === m.from || req.startsWith(m.from + '/'),
        );
        if (!mapping) {
          expect(out).toBe(req);
        } else if (!mapping.exports) {
          expect(out).toBe(mapping.to + req.slice(mapping.from.length));
        } else {
          const sub = req.slice(mapping.from.length + 1);
          const listed = Object.keys(mapping.exports).some(
            (e) => req !== mapping.from && (sub === e || sub.endsWith('/' + e)),
          );
          // Either the compat package itself or the request untouched.
          expect(out).toBe(listed ? mapping.to : req);
        }
      }),
      RUNS,
    );
  });
});

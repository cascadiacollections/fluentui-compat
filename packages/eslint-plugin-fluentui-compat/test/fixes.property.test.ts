/// <reference types="jest" />
import { Linter } from 'eslint';
import fc from 'fast-check';
import { noDirectFluentuiUtilities } from '../src/rules/no-direct-fluentui-utilities';
import { preferBundleIcon } from '../src/rules/prefer-fluentui-compat-bundle-icon';
import { preferCompatHooks } from '../src/rules/prefer-fluentui-compat-hooks';
import { preferUseAsync } from '../src/rules/prefer-fluentui-compat-use-async';

// Property tests with fast-check: random imports through each rule's autofix.
// The fixed code must parse and bind every local name it bound before, from
// the original package or the compat package. Fixed seed; fast-check prints
// the shrunk counterexample on failure.
const COMPAT = '@cascadiacollections/fluentui-compat';
const RULES = {
  'prefer-fluentui-compat-hooks': preferCompatHooks,
  'prefer-fluentui-compat-bundle-icon': preferBundleIcon,
  'prefer-fluentui-compat-use-async': preferUseAsync,
  'no-direct-fluentui-utilities': noDirectFluentuiUtilities,
};
const SOURCES = [
  '@fluentui/react-hooks',
  '@fluentui/react-icons',
  '@fluentui/utilities',
];
const NAMES = [
  'useBoolean',
  'useConst',
  'useTarget',
  'bundleIcon',
  'HeartFilled',
  'Async',
  'EventGroup',
  'css',
];
// The one rename the rules make on purpose.
const RENAMES: Record<string, string> = { Async: 'useAsync' };

const linter = new Linter();
linter.defineParser('ts', require('@typescript-eslint/parser'));
for (const [name, rule] of Object.entries(RULES)) {
  linter.defineRule(name, rule as any);
}

type Bindings = Map<string, { source: string; imported: string }>;

function bindings(code: string): Bindings {
  const parser = require('@typescript-eslint/parser');
  const ast = parser.parse(code, { sourceType: 'module', ecmaVersion: 2020 });
  const out: Bindings = new Map();
  for (const node of ast.body) {
    if (node.type !== 'ImportDeclaration') continue;
    for (const spec of node.specifiers) {
      const imported =
        spec.type === 'ImportSpecifier'
          ? spec.imported.name
          : spec.type === 'ImportDefaultSpecifier'
            ? 'default'
            : '*';
      expect(out.has(spec.local.name)).toBe(false);
      out.set(spec.local.name, { source: node.source.value, imported });
    }
  }
  return out;
}

const importLine = fc
  .record({
    source: fc.constantFrom(...SOURCES),
    default: fc.boolean(),
    named: fc.uniqueArray(
      fc.record({ name: fc.constantFrom(...NAMES), alias: fc.boolean() }),
      { selector: (s) => s.name, minLength: 1, maxLength: 4 },
    ),
    quote: fc.constantFrom(`'`, `"`),
  })
  .map((d) => {
    const named = d.named
      .map((s) => (s.alias ? `${s.name} as my${s.name}` : s.name))
      .join(', ');
    const head = d.default ? `Default, { ${named} }` : `{ ${named} }`;
    return `import ${head} from ${d.quote}${d.source}${d.quote};`;
  });

describe.each(Object.keys(RULES))('%s autofix (fast-check)', (rule) => {
  test('keeps every local binding bound to an equivalent import', () => {
    fc.assert(
      fc.property(importLine, (code) => {
        const before = bindings(code);
        const { output, messages } = linter.verifyAndFix(code, {
          parser: 'ts',
          parserOptions: { ecmaVersion: 2020, sourceType: 'module' },
          rules: { [rule]: 'error' },
        });
        // No parse errors in the fixed code, and nothing left to report.
        expect(messages.filter((m) => m.fatal)).toEqual([]);
        expect(messages).toEqual([]);
        const after = bindings(output);
        // An unaliased `Async` becomes `useAsync`, local name included.
        if (
          before.has('Async') &&
          !after.has('Async') &&
          after.has('useAsync')
        ) {
          after.set('Async', after.get('useAsync')!);
          after.delete('useAsync');
        }
        expect([...after.keys()].sort()).toEqual([...before.keys()].sort());
        for (const [local, was] of before) {
          const now = after.get(local)!;
          if (now.source === was.source) {
            expect(now.imported).toBe(was.imported);
          } else {
            expect(now.source).toBe(COMPAT);
            expect(now.imported).toBe(RENAMES[was.imported] ?? was.imported);
          }
        }
      }),
      { numRuns: 200, seed: 2026 },
    );
  });
});

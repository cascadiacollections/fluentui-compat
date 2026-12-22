import { ESLintUtils } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import { compatSpecifierText, importedName, moveToCompat } from './importFix';

const createRule = ESLintUtils.RuleCreator(
  (name) =>
    `https://github.com/cascadiacollections/fluentui-compat/tree/main/packages/eslint-plugin-fluentui-compat#${name}`,
);

// Utilities that have compat alternatives
const COMPAT_UTILITIES: Record<string, readonly string[]> = {
  '@fluentui/utilities': [
    'Async',
    'EventGroup',
    'memoizeFunction',
    'createMemoizer',
    'resetMemoizations',
  ],
  '@fluentui/react-hooks': [
    'useBoolean',
    'useConst',
    'useEventCallback',
    'useForceUpdate',
    'useId',
    'useIsomorphicLayoutEffect',
    'useMergedRefs',
    'useOnEvent',
    'usePrevious',
    'useSetTimeout',
  ],
  '@fluentui/react-icons': ['bundleIcon'],
};

export const noDirectFluentuiUtilities = createRule({
  name: 'no-direct-fluentui-utilities',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Discourage direct usage of FluentUI utilities that have optimized alternatives in @cascadiacollections/fluentui-compat',
    },
    messages: {
      useCompatAlternative:
        'Import {{name}} from @cascadiacollections/fluentui-compat instead of {{source}} for better performance and React 19 compatibility.',
    },
    fixable: 'code',
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    return {
      ImportDeclaration(node) {
        const source = node.source.value as string;

        if (Object.prototype.hasOwnProperty.call(COMPAT_UTILITIES, source)) {
          const compatUtilities = COMPAT_UTILITIES[source];

          const compatImports = node.specifiers.filter(
            (spec) =>
              spec.type === 'ImportSpecifier' &&
              spec.imported.type === 'Identifier' &&
              compatUtilities.includes(spec.imported.name),
          );

          if (compatImports.length > 0) {
            compatImports.forEach((importSpec) => {
              if (
                importSpec.type === 'ImportSpecifier' &&
                importSpec.imported.type === 'Identifier'
              ) {
                context.report({
                  node: importSpec,
                  messageId: 'useCompatAlternative',
                  data: {
                    name: importSpec.imported.name,
                    source,
                  },
                  fix(fixer) {
                    // Value imports of Async are replaced by useAsync, keeping a local alias.
                    // Type-only Async imports keep Async (a class type, whereas useAsync is a hook).
                    // Other names keep their specifier text.
                    return moveToCompat(
                      fixer,
                      context.getSourceCode(),
                      node,
                      compatImports,
                      compatImports.map((spec) => {
                        const importSpecNode = spec as TSESTree.ImportSpecifier;
                        const isTypeOnly =
                          node.importKind === 'type' ||
                          importSpecNode.importKind === 'type';
                        return !isTypeOnly &&
                          importedName(importSpecNode) === 'Async'
                          ? compatSpecifierText(importSpecNode, 'useAsync')
                          : context.getSourceCode().getText(spec);
                      }),
                    );
                  },
                });
              }
            });
          }
        }
      },
    };
  },
});

import { ESLintUtils } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import { compatSpecifierText, moveToCompat } from './importFix';

const createRule = ESLintUtils.RuleCreator(
  (name) =>
    `https://github.com/cascadiacollections/fluentui-compat/tree/main/packages/eslint-plugin-fluentui-compat#${name}`,
);

export const preferUseAsync = createRule({
  name: 'prefer-fluentui-compat-use-async',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Prefer useAsync hook from @cascadiacollections/fluentui-compat over Async class from @fluentui/utilities',
    },
    messages: {
      preferUseAsync:
        'Use useAsync hook from @cascadiacollections/fluentui-compat instead of Async class from @fluentui/utilities for better React integration and automatic cleanup.',
    },
    fixable: 'code',
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    return {
      ImportDeclaration(node) {
        if (
          node.source.value === '@fluentui/utilities' &&
          node.importKind !== 'type'
        ) {
          const asyncImport = node.specifiers.find(
            (spec) =>
              spec.type === 'ImportSpecifier' &&
              spec.importKind !== 'type' &&
              spec.imported.type === 'Identifier' &&
              spec.imported.name === 'Async',
          );

          if (asyncImport) {
            context.report({
              node: asyncImport,
              messageId: 'preferUseAsync',
              fix(fixer) {
                // Keep a local alias: `Async as A` becomes `useAsync as A`.
                return moveToCompat(
                  fixer,
                  context.getSourceCode(),
                  node,
                  [asyncImport],
                  [
                    compatSpecifierText(
                      asyncImport as TSESTree.ImportSpecifier,
                      'useAsync',
                    ),
                  ],
                );
              },
            });
          }
        }
      },
    };
  },
});

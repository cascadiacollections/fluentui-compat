import { ESLintUtils } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import { compatSpecifierText, moveToCompat } from './importFix';

const createRule = ESLintUtils.RuleCreator(
  (name) =>
    `https://github.com/cascadiacollections/fluentui-compat/tree/main/packages/eslint-plugin-fluentui-compat#${name}`,
);

export const preferBundleIcon = createRule({
  name: 'prefer-fluentui-compat-bundle-icon',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Prefer bundleIcon from @cascadiacollections/fluentui-compat over @fluentui/react-icons',
    },
    messages: {
      preferBundleIcon:
        'Use bundleIcon from @cascadiacollections/fluentui-compat instead of bundleIcon from @fluentui/react-icons for better performance.',
    },
    fixable: 'code',
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    return {
      ImportDeclaration(node) {
        if (node.source.value === '@fluentui/react-icons') {
          const bundleIconImport = node.specifiers.find(
            (spec) =>
              spec.type === 'ImportSpecifier' &&
              spec.imported.type === 'Identifier' &&
              spec.imported.name === 'bundleIcon',
          );

          if (bundleIconImport) {
            context.report({
              node: bundleIconImport,
              messageId: 'preferBundleIcon',
              fix(fixer) {
                return moveToCompat(
                  fixer,
                  context.getSourceCode(),
                  node,
                  [bundleIconImport],
                  [
                    compatSpecifierText(
                      bundleIconImport as TSESTree.ImportSpecifier,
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

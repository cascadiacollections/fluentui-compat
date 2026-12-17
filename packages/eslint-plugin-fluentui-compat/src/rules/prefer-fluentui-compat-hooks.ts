import { ESLintUtils } from '@typescript-eslint/utils';
import { moveToCompat } from './importFix';

const createRule = ESLintUtils.RuleCreator(
  (name) =>
    `https://github.com/cascadiacollections/fluentui-compat/tree/main/packages/eslint-plugin-fluentui-compat#${name}`,
);

// Hooks available in fluentui-compat that should be preferred
const COMPAT_HOOKS = [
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
] as const;

export const preferCompatHooks = createRule({
  name: 'prefer-fluentui-compat-hooks',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Prefer hooks from @cascadiacollections/fluentui-compat over @fluentui/react-hooks for better performance',
    },
    messages: {
      preferCompatHook:
        'Use {{hookName}} from @cascadiacollections/fluentui-compat instead of @fluentui/react-hooks for better performance and React 19 compatibility.',
    },
    fixable: 'code',
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    return {
      ImportDeclaration(node) {
        if (node.source.value === '@fluentui/react-hooks') {
          const compatHookImports = node.specifiers.filter(
            (spec) =>
              spec.type === 'ImportSpecifier' &&
              spec.imported.type === 'Identifier' &&
              COMPAT_HOOKS.includes(spec.imported.name as any),
          );

          if (compatHookImports.length > 0) {
            // Aggregate all compat hook names for the message
            const compatHookNames = compatHookImports
              .map((hookImport) => {
                if (
                  hookImport.type === 'ImportSpecifier' &&
                  hookImport.imported.type === 'Identifier'
                ) {
                  return hookImport.imported.name;
                }
                return '';
              })
              .filter((name) => name !== '')
              .join(', ');

            context.report({
              node,
              messageId: 'preferCompatHook',
              data: {
                hookName: compatHookNames,
              },
              fix(fixer) {
                return moveToCompat(
                  fixer,
                  context.getSourceCode(),
                  node,
                  compatHookImports,
                  compatHookImports.map((spec) =>
                    context.getSourceCode().getText(spec),
                  ),
                );
              },
            });
          }
        }
      },
    };
  },
});

import type { ImportMapping } from './index';

/**
 * Mappings used when none are configured. The plugin and the loader share
 * them, so the loader on its own rewrites the same names.
 */
export const DEFAULT_MAPPINGS: ImportMapping[] = [
  {
    from: '@fluentui/utilities',
    to: '@cascadiacollections/fluentui-compat',
    exports: {
      Async: 'Async',
      useAsync: 'useAsync',
      useConst: 'useConst',
      useIsomorphicLayoutEffect: 'useIsomorphicLayoutEffect',
    },
  },
];

/**
 * Configuration for import mapping rules.
 */
export interface ImportMapping {
  /** The original package/module to match (e.g., `'@fluentui/utilities'`). */
  from: string;
  /** The target package to rewrite to (e.g., `'@cascadiacollections/fluentui-compat'`). */
  to: string;
  /** Specific named exports to map (optional). If omitted, rewrites all imports from `from`. */
  exports?: Record<string, string>;
}

/**
 * Single source of truth for default import mappings from Fluent UI packages
 * to `@cascadiacollections/fluentui-compat` equivalents.
 *
 * Shared by both {@link FluentUICompatPlugin} (module resolution hooks) and
 * `importRewriteLoader` (Babel AST selective import rewriting).
 */
export const DEFAULT_MAPPINGS: ImportMapping[] = [
  {
    from: '@fluentui/utilities',
    to: '@cascadiacollections/fluentui-compat',
    exports: {
      Async: 'Async',
      EventGroup: 'EventGroup',
      createMemoizer: 'createMemoizer',
      getWindow: 'getWindow',
      memoizeFunction: 'memoizeFunction',
      resetMemoizations: 'resetMemoizations',
      useAsync: 'useAsync',
      useConst: 'useConst',
      useIsomorphicLayoutEffect: 'useIsomorphicLayoutEffect',
    },
  },
  {
    from: '@fluentui/react-hooks',
    to: '@cascadiacollections/fluentui-compat',
    exports: {
      useAsync: 'useAsync',
      useBoolean: 'useBoolean',
      useConst: 'useConst',
      useEventCallback: 'useEventCallback',
      useForceUpdate: 'useForceUpdate',
      useId: 'useId',
      useIsomorphicLayoutEffect: 'useIsomorphicLayoutEffect',
      useMergedRefs: 'useMergedRefs',
      useOnEvent: 'useOnEvent',
      usePrevious: 'usePrevious',
      useSetTimeout: 'useSetTimeout',
    },
  },
];

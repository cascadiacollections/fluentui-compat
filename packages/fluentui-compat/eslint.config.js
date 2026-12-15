const js = require('@eslint/js');
const tsParser = require('@typescript-eslint/parser');
const tsPlugin = require('@typescript-eslint/eslint-plugin');
const reactHooks = require('eslint-plugin-react-hooks');
const globals = require('globals');
const oxlint = require('eslint-plugin-oxlint');

module.exports = [
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser: tsParser,
      ecmaVersion: 2020,
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.jest,
        // TypeScript DOM lib interfaces. `globals.browser` only lists runtime
        // values, so ESLint's no-undef treats these type names as undefined.
        // TypeScript already checks them via `lib: ["dom"]`.
        AddEventListenerOptions: 'readonly',
        DocumentEventMap: 'readonly',
        EventListener: 'readonly',
        HTMLElementEventMap: 'readonly',
        WindowEventMap: 'readonly',
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      'react-hooks': reactHooks,
    },
    rules: {
      ...js.configs.recommended.rules,

      // Performance-focused rules
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',

      // TypeScript specific
      '@typescript-eslint/no-unused-vars': 'error',
      'no-unused-vars': 'off',
    },
  },
  // Last, so ESLint skips every rule the Oxlint config already enforces.
  ...oxlint.buildFromOxlintConfigFile('./.oxlintrc.json'),
];

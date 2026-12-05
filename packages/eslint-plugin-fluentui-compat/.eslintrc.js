const oxlint = require('eslint-plugin-oxlint');

// Flat-config helper; fold its turned-off rules into this legacy eslintrc.
const oxlintRules = Object.assign(
  {},
  ...oxlint.buildFromOxlintConfigFile('./.oxlintrc.json').map((config) => config.rules || {})
);

module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  plugins: [
    '@typescript-eslint'
  ],
  extends: [
    'eslint:recommended'
  ],
  parserOptions: {
    ecmaVersion: 2020,
    sourceType: 'module'
  },
  rules: {
    '@typescript-eslint/no-unused-vars': 'error',
    'no-unused-vars': 'off',
    ...oxlintRules
  },
  env: {
    node: true,
    jest: true
  }
};

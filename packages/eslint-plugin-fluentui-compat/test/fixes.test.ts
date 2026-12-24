import { RuleTester } from 'eslint';
import { noDirectFluentuiUtilities } from '../src/rules/no-direct-fluentui-utilities';
import { preferBundleIcon } from '../src/rules/prefer-fluentui-compat-bundle-icon';
import { preferCompatHooks } from '../src/rules/prefer-fluentui-compat-hooks';
import { preferUseAsync } from '../src/rules/prefer-fluentui-compat-use-async';

// Autofix output must keep the code meaning the same thing: a default import
// stays a default import, an alias stays bound, `import type` stays type-only.
const ruleTester = new RuleTester({
  parser: require.resolve('@typescript-eslint/parser'),
  parserOptions: { ecmaVersion: 2020, sourceType: 'module' },
});

const COMPAT = `'@cascadiacollections/fluentui-compat'`;

ruleTester.run('prefer-fluentui-compat-hooks fixes', preferCompatHooks as any, {
  valid: [],
  invalid: [
    {
      code: `import Hooks, { useBoolean } from '@fluentui/react-hooks';`,
      errors: [{ messageId: 'preferCompatHook' }],
      output: `import Hooks from '@fluentui/react-hooks';\nimport { useBoolean } from ${COMPAT};`,
    },
    {
      code: `import Hooks, { useBoolean, useTarget } from "@fluentui/react-hooks";`,
      errors: [{ messageId: 'preferCompatHook' }],
      output: `import Hooks, { useTarget } from "@fluentui/react-hooks";\nimport { useBoolean } from ${COMPAT};`,
    },
    {
      code: `import { useConst as useC, useTarget } from '@fluentui/react-hooks';`,
      errors: [{ messageId: 'preferCompatHook' }],
      output: `import { useTarget } from '@fluentui/react-hooks';\nimport { useConst as useC } from ${COMPAT};`,
    },
    {
      code: `import type { useBoolean, useTarget } from '@fluentui/react-hooks';`,
      errors: [{ messageId: 'preferCompatHook' }],
      output: `import type { useTarget } from '@fluentui/react-hooks';\nimport type { useBoolean } from ${COMPAT};`,
    },
  ],
});

ruleTester.run(
  'prefer-fluentui-compat-bundle-icon fixes',
  preferBundleIcon as any,
  {
    valid: [],
    invalid: [
      {
        code: `import { bundleIcon as bundle } from '@fluentui/react-icons';`,
        errors: [{ messageId: 'preferBundleIcon' }],
        output: `import { bundleIcon as bundle } from ${COMPAT};`,
      },
      {
        code: `import Icons, { bundleIcon } from '@fluentui/react-icons';`,
        errors: [{ messageId: 'preferBundleIcon' }],
        output: `import Icons from '@fluentui/react-icons';\nimport { bundleIcon } from ${COMPAT};`,
      },
    ],
  },
);

ruleTester.run(
  'prefer-fluentui-compat-use-async fixes',
  preferUseAsync as any,
  {
    valid: [
      `import type { Async } from '@fluentui/utilities';`,
      `import { type Async } from '@fluentui/utilities';`,
    ],
    invalid: [
      {
        code: `import { Async as AsyncManager } from '@fluentui/utilities';`,
        errors: [{ messageId: 'preferUseAsync' }],
        output: `import { useAsync as AsyncManager } from ${COMPAT};`,
      },
      {
        code: `import Utils, { Async } from '@fluentui/utilities';`,
        errors: [{ messageId: 'preferUseAsync' }],
        output: `import Utils from '@fluentui/utilities';\nimport { useAsync } from ${COMPAT};`,
      },
    ],
  },
);

ruleTester.run(
  'no-direct-fluentui-utilities fixes',
  noDirectFluentuiUtilities as any,
  {
    valid: [],
    invalid: [
      {
        code: `import Utils, { EventGroup } from '@fluentui/utilities';`,
        errors: [{ messageId: 'useCompatAlternative' }],
        output: `import Utils from '@fluentui/utilities';\nimport { EventGroup } from ${COMPAT};`,
      },
      {
        code: `import type { Async } from '@fluentui/utilities';`,
        errors: [{ messageId: 'useCompatAlternative' }],
        output: `import type { Async } from ${COMPAT};`,
      },
      {
        code: `import { type Async, EventGroup } from '@fluentui/utilities';`,
        errors: [
          { messageId: 'useCompatAlternative' },
          { messageId: 'useCompatAlternative' },
        ],
        output: `import { type Async, EventGroup } from ${COMPAT};`,
      },
      {
        code: `import { type Async as AsyncType, css } from '@fluentui/utilities';`,
        errors: [{ messageId: 'useCompatAlternative' }],
        output: `import { css } from '@fluentui/utilities';\nimport { type Async as AsyncType } from ${COMPAT};`,
      },
    ],
  },
);

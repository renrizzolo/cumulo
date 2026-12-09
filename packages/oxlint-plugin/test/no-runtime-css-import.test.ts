import { RuleTester } from 'oxlint/plugins-dev';
import { describe, it } from 'vitest';

import { noRuntimeCssImportRule } from '../src/rules/no-runtime-css-import.js';

RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({
  languageOptions: {
    parserOptions: { lang: 'tsx' },
  },
});

ruleTester.run('no-runtime-css-import', noRuntimeCssImportRule, {
  valid: [
    {
      name: 'allows importing from @cumulo/css',
      code: `
        import { createThemeContract, cx, style } from '@cumulo/css';
        export { createThemeContract, cx, style };
      `,
    },
    {
      name: 'allows type-only imports from @cumulo/css/runtime',
      code: `
        import type { RuntimeStyleObject } from '@cumulo/css/runtime';
        export type S = RuntimeStyleObject;
      `,
    },
  ],
  invalid: [
    {
      name: 'flags value import from @cumulo/css/runtime',
      code: `
        import { createThemeContract } from '@cumulo/css/runtime';
        export const c = createThemeContract({ top: null }, 'c');
      `,
      errors: [{ messageId: 'noRuntimeImport' }],
    },
  ],
});

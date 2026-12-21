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
      name: 'flags and autofixes public helper imports from @cumulo/css/runtime',
      code: `
        import { createThemeContract, cx } from '@cumulo/css/runtime';
        export const c = createThemeContract({ top: null }, 'c');
        export const cls = cx('a', 'b');
      `,
      output: `
        import { createThemeContract, cx } from '@cumulo/css';
        export const c = createThemeContract({ top: null }, 'c');
        export const cls = cx('a', 'b');
      `,
      errors: [{ messageId: 'noRuntimeImport' }],
    },
    {
      name: 'flags internal runtime helper import without unsafe autofix',
      code: `
        import { runtimeStyle } from '@cumulo/css/runtime';
        export const s = runtimeStyle('btn-abc');
      `,
      errors: [{ messageId: 'noRuntimeImport' }],
    },
  ],
});

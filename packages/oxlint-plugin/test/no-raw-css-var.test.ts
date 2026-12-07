import { RuleTester } from 'oxlint/plugins-dev';
import { describe, it } from 'vitest';

import { noRawCssVarRule } from '../src/rules/no-raw-css-var.js';

RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({
  languageOptions: {
    parserOptions: { lang: 'tsx' },
  },
});

ruleTester.run('no-raw-css-var', noRawCssVarRule, {
  valid: [
    {
      name: 'uses theme contract tokens inside style()',
      code: `
        import { style } from '@cumulo/css';
        import { vars } from '@cumulo/core/contract';
        const box = style({
          color: vars.surface.fg,
          height: \`calc(100dvh - \${vars.size.xl})\`,
        });
      `,
    },
    {
      name: 'uses local createThemeContract inside recipe()',
      code: `
        import { createThemeContract, recipe } from '@cumulo/css';
        const internal = createThemeContract({ top: null }, 'sb');
        const sidebar = recipe({
          base: {
            ...internal.$set({ top: '0px' }),
            top: internal.top,
            height: \`calc(100dvh - \${internal.top})\`,
          },
        });
      `,
    },
    {
      name: 'ignores var(--...) outside Cumulo style calls',
      code: `
        const fallback = 'var(--custom-token)';
        function extractCssVarName(ref: string): string {
          return ref.startsWith('var(--') ? ref : '';
        }
      `,
    },
    {
      name: 'allows explicitly allowlisted variable names and prefixes',
      options: [{ allow: ['--external-offset', '--third-party-'] }],
      code: `
        import { style } from '@cumulo/css';
        const box = style({
          top: 'var(--external-offset)',
          color: 'var(--third-party-accent)',
        });
      `,
    },
  ],
  invalid: [
    {
      name: 'flags raw var(--...) string literal inside style()',
      code: `
        import { style } from '@cumulo/css';
        const box = style({
          top: 'var(--_sb-top)',
        });
      `,
      errors: [{ messageId: 'rawCssVar', data: { varName: '--_sb-top' } }],
    },
    {
      name: 'flags raw var(--...) inside template literal in recipe()',
      code: `
        import { recipe } from '@cumulo/css';
        import { vars } from '@cumulo/core/contract';
        const panel = recipe({
          base: {
            height: \`calc(\${vars.size.xl} - var(--_sp-top))\`,
          },
        });
      `,
      errors: [{ messageId: 'rawCssVar', data: { varName: '--_sp-top' } }],
    },
    {
      name: 'flags raw var(--...) via aliased or namespace @cumulo/css imports',
      code: `
        import * as css from '@cumulo/css';
        const box = css.style({
          marginTop: 'var(--parent-padding, 16px)',
        });
      `,
      errors: [{ messageId: 'rawCssVar', data: { varName: '--parent-padding' } }],
    },
    {
      name: 'flags raw var(--...) inside createTheme() and keyframes()',
      code: `
        import { keyframes } from '@cumulo/css';
        const fade = keyframes({
          from: { opacity: 'var(--start-opacity)' },
          to: { opacity: 1 },
        });
      `,
      errors: [{ messageId: 'rawCssVar', data: { varName: '--start-opacity' } }],
    },
  ],
});

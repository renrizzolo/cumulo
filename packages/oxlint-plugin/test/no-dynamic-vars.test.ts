import { RuleTester } from 'oxlint/plugins-dev';
import { describe, it } from 'vitest';

import { VARS_INLINING_FIXTURES } from '../../fixtures/test/vars-inlining-fixtures.js';
import { noDynamicVarsRule } from '../src/rules/no-dynamic-vars.js';

RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({
  languageOptions: {
    parserOptions: { lang: 'tsx' },
  },
});

const sharedValidCases = VARS_INLINING_FIXTURES.filter((f) => f.kind !== 'dynamic').map((f) => ({
  name: `[shared] ${f.name}`,
  code: f.code,
}));

const sharedInvalidCases = VARS_INLINING_FIXTURES.filter((f) => f.kind === 'dynamic').map((f) => ({
  name: `[shared] ${f.name}`,
  code: f.code,
  errors: [{ messageId: f.expectedMessageId ?? 'dynamicVarsAccess' }],
}));

ruleTester.run('no-dynamic-vars', noDynamicVarsRule, {
  valid: [
    ...sharedValidCases,
    {
      name: 'allows static lookup table of vars.breakpoint.* leaves',
      code: `
        import { vars } from '@cumulo/core/contract';
        const BREAKPOINTS = {
          sm: vars.breakpoint.sm,
          md: vars.breakpoint.md,
          lg: vars.breakpoint.lg,
          '2xl': vars.breakpoint['2xl'],
        };
        export function resolve(bp: keyof typeof BREAKPOINTS): string {
          return BREAKPOINTS[bp];
        }
      `,
    },
    {
      name: 'allows static member paths in runtime code and type annotations',
      code: `
        import { vars } from '@cumulo/core/contract';
        type Spacing = typeof vars.spacing;
        export const defaultGap = vars.spacing.md;
      `,
    },
    {
      name: 'allows assignVars imported from @cumulo/css/runtime',
      code: `
        import { assignVars } from '@cumulo/css/runtime';
        import { vars } from '@cumulo/core/contract';
        export const assigned = assignVars(vars, { spacing: { md: '16px' } });
      `,
    },
    {
      name: 'allows computed access inside top-level style()/recipe() evaluated at build time',
      code: `
        import { recipe } from '@cumulo/css';
        import { vars } from '@cumulo/core/contract';
        const keys = ['sm', 'md'] as const;
        const myRecipe = recipe({
          variants: {
            gap: Object.fromEntries(keys.map((k) => [k, { gap: vars.spacing[k] }])),
          },
        });
      `,
    },
    {
      name: 'ignores vars imported from unrelated modules not in contractSources',
      code: `
        import { vars } from './unrelated.js';
        export function read(bp: 'sm' | 'md'): string {
          return vars.breakpoint[bp];
        }
      `,
    },
    {
      name: 'ignores non-vars exports from @cumulo/core',
      code: `
        import { Button } from '@cumulo/core';
        import * as core from '@cumulo/core';
        export const a = Object.keys(Button);
        export function read(k: keyof typeof core.Button): unknown {
          return core.Button[k];
        }
      `,
    },
    {
      name: 'allows static access and $set on local createThemeContract',
      code: `
        import { createThemeContract } from '@cumulo/css';
        const localTheme = createThemeContract({ width: null }, 'local');
        export const styleObj = localTheme.$set({ width: '240px' });
        export const widthVar = localTheme.width;
      `,
    },
    {
      name: 'allows static access on default import from configured contractSources',
      options: [{ contractSources: [{ source: '^\\./my-theme\\.js$', names: ['default'] }] }],
      code: `
        import theme from './my-theme.js';
        export const gap = theme.spacing.md;
      `,
    },
    {
      name: 'ignores non-listed exports from configured contractSources',
      options: [{ contractSources: [{ source: '^\\./theme/vars\\.js$' }] }],
      code: `
        import { helper } from './theme/vars.js';
        export function read(key: 'a'): unknown {
          return helper[key];
        }
      `,
    },
  ],
  invalid: [
    ...sharedInvalidCases,
    {
      name: 'flags runtime dynamic indexing on aliased import matching contractSources',
      options: [{ contractSources: [{ source: '^\\./theme/vars\\.js$' }] }],
      code: `
        import { vars as tokens } from './theme/vars.js';
        export function resolveBreakpointPx(bp: 'sm' | 'md'): number {
          return Number.parseFloat(tokens.breakpoint[bp]);
        }
      `,
      errors: [{ messageId: 'dynamicVarsAccess', data: { name: 'tokens' } }],
    },
    {
      name: 'flags runtime dynamic indexing on default import matching contractSources',
      options: [{ contractSources: [{ source: '^\\./my-theme\\.js$', names: ['default'] }] }],
      code: `
        import theme from './my-theme.js';
        export function getVar(key: 'width'): string {
          return theme[key];
        }
      `,
      errors: [{ messageId: 'dynamicVarsAccess', data: { name: 'theme' } }],
    },
    {
      name: 'flags runtime dynamic indexing on namespace import from @cumulo/core',
      code: `
        import * as core from '@cumulo/core';
        export function getVar(key: 'sm'): string {
          return core.vars.breakpoint[key];
        }
      `,
      errors: [{ messageId: 'dynamicVarsAccess', data: { name: 'core.vars' } }],
    },
    {
      name: 'flags runtime dynamic indexing on local createThemeContract binding',
      code: `
        import { createThemeContract } from '@cumulo/css';
        const localTheme = createThemeContract({ width: null }, 'local');
        export function getVar(key: 'width'): string {
          return localTheme[key];
        }
      `,
      errors: [{ messageId: 'dynamicVarsAccess', data: { name: 'localTheme' } }],
    },
    {
      name: 'flags dynamic access in function declared above local createThemeContract',
      code: `
        import { createThemeContract } from '@cumulo/css';
        export function getVar(key: 'width'): string {
          return localTheme[key];
        }
        const localTheme = createThemeContract({ width: null }, 'local');
      `,
      errors: [{ messageId: 'dynamicVarsAccess', data: { name: 'localTheme' } }],
    },
  ],
});

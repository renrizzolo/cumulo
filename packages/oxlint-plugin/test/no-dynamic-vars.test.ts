import { RuleTester } from 'oxlint/plugins-dev';
import { describe, it } from 'vitest';

import { noDynamicVarsRule } from '../src/rules/no-dynamic-vars.js';

RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({
  languageOptions: {
    parserOptions: { lang: 'tsx' },
  },
});

ruleTester.run('no-dynamic-vars', noDynamicVarsRule, {
  valid: [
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
        import { vars } from '../contract.js';
        type Spacing = typeof vars.spacing;
        export const defaultGap = vars.spacing.md;
      `,
    },
    {
      name: 'allows contract.$set() and assignVars(contract, ...) calls',
      code: `
        import { assignVars } from '@cumulo/css';
        import { vars } from '../contract.js';
        const inlineStyle = vars.$set({ spacing: { md: '16px' } });
        const assigned = assignVars(vars, { spacing: { md: '16px' } });
      `,
    },
    {
      name: 'allows computed access inside top-level style()/recipe() evaluated at build time',
      code: `
        import { recipe } from '@cumulo/css';
        import { vars } from '../contract.js';
        const keys = ['sm', 'md'] as const;
        const myRecipe = recipe({
          variants: {
            gap: Object.fromEntries(keys.map((k) => [k, { gap: vars.spacing[k] }])),
          },
        });
      `,
    },
  ],
  invalid: [
    {
      name: 'flags runtime dynamic breakpoint indexing vars.breakpoint[bp]',
      code: `
        import { vars } from '../contract.js';
        export function resolveBreakpointPx(bp: 'sm' | 'md'): number {
          return Number.parseFloat(vars.breakpoint[bp]);
        }
      `,
      errors: [{ messageId: 'dynamicVarsAccess', data: { name: 'vars' } }],
    },
    {
      name: 'flags runtime dynamic top-level indexing vars[intent]',
      code: `
        import { vars } from '@cumulo/core/contract';
        export function getColor(intent: 'primary' | 'error'): string {
          return vars[intent].DEFAULT;
        }
      `,
      errors: [{ messageId: 'dynamicVarsAccess', data: { name: 'vars' } }],
    },
    {
      name: 'flags bare runtime reference (destructuring / Object.keys)',
      code: `
        import { vars } from '@cumulo/core/contract';
        export const keys = Object.keys(vars);
      `,
      errors: [{ messageId: 'nonMemberVarsRef', data: { name: 'vars' } }],
    },
    {
      name: 'flags local binding shadowing imported vars',
      code: `
        import { vars } from '@cumulo/core/contract';
        export function compute(vars: Record<string, string>): string {
          return vars.a;
        }
      `,
      errors: [{ messageId: 'shadowedVars', data: { name: 'vars' } }],
    },
  ],
});

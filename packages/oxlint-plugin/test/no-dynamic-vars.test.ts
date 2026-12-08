import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { RuleTester } from 'oxlint/plugins-dev';
import { afterAll, describe, it } from 'vitest';

import { noDynamicVarsRule } from '../src/rules/no-dynamic-vars.js';

RuleTester.describe = describe;
RuleTester.it = it;

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cumulo-oxlint-contracts-'));

// 1. Real Cumulo-generated contract with an arbitrary export name (`tokens`) marked via Symbol.for('__CUMULO_META__')
fs.writeFileSync(
  path.join(tempDir, 'custom-tokens.ts'),
  `export const tokens = { breakpoint: { sm: '640px', md: '768px' } } as const;
Object.defineProperty(tokens, Symbol.for('__CUMULO_META__'), {
  value: { kind: 'contract' },
  enumerable: false,
  configurable: true,
});
`,
);

// 2. Non-Cumulo module exporting `vars` WITHOUT Symbol.for('__CUMULO_META__')
fs.writeFileSync(
  path.join(tempDir, 'unrelated.ts'),
  `export const vars = { breakpoint: { sm: '640px', md: '768px' } };
`,
);

// 3. Real module exporting a `createThemeContract(...)` binding
fs.writeFileSync(
  path.join(tempDir, 'panel-contract.ts'),
  `import { createThemeContract } from '@cumulo/css';
export const panelLayout = createThemeContract({ width: null }, 'panel');
`,
);

const consumerFile = path.join(tempDir, 'consumer.ts');

afterAll(() => {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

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
        import { vars } from '@cumulo/core/contract';
        type Spacing = typeof vars.spacing;
        export const defaultGap = vars.spacing.md;
      `,
    },
    {
      name: 'allows contract.$set() and assignVars(contract, ...) calls',
      code: `
        import { assignVars } from '@cumulo/css';
        import { vars } from '@cumulo/core/contract';
        const inlineStyle = vars.$set({ spacing: { md: '16px' } });
        const assigned = assignVars(vars, { spacing: { md: '16px' } });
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
      name: 'ignores non-Cumulo `vars` export that lacks Symbol.for("__CUMULO_META__")',
      filename: consumerFile,
      code: `
        import { vars } from './unrelated.js';
        export function read(bp: 'sm' | 'md'): string {
          return vars.breakpoint[bp];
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
  ],
  invalid: [
    {
      name: 'flags runtime dynamic breakpoint indexing vars.breakpoint[bp]',
      code: `
        import { vars } from '@cumulo/core/contract';
        export function resolveBreakpointPx(bp: 'sm' | 'md'): number {
          return Number.parseFloat(vars.breakpoint[bp]);
        }
      `,
      errors: [{ messageId: 'dynamicVarsAccess', data: { name: 'vars' } }],
    },
    {
      name: 'flags runtime dynamic indexing on arbitrarily named contract verified via Symbol.for("__CUMULO_META__")',
      filename: consumerFile,
      code: `
        import { tokens } from './custom-tokens.js';
        export function resolveBreakpointPx(bp: 'sm' | 'md'): number {
          return Number.parseFloat(tokens.breakpoint[bp]);
        }
      `,
      errors: [{ messageId: 'dynamicVarsAccess', data: { name: 'tokens' } }],
    },
    {
      name: 'flags runtime dynamic indexing on imported createThemeContract binding',
      filename: consumerFile,
      code: `
        import { panelLayout } from './panel-contract.js';
        export function getVar(key: 'width'): string {
          return panelLayout[key];
        }
      `,
      errors: [{ messageId: 'dynamicVarsAccess', data: { name: 'panelLayout' } }],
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

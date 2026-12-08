export interface VarsInliningFixture {
  name: string;
  code: string;
  /**
   * - `'static'`: rewriter inlines the contract leaf and `no-dynamic-vars` allows it.
   * - `'dynamic'`: rewriter does not inline it and `no-dynamic-vars` reports it.
   * - `'exempt'`: runtime contract API (`$set(...)`, `assignVars(...)`) that the rewriter
   *   does not inline, but `no-dynamic-vars` intentionally allows.
   */
  kind: 'static' | 'dynamic' | 'exempt';
  /** Expected inlined string literal when `kind === 'static'`. */
  expectedInlined?: string;
  /** Expected `no-dynamic-vars` messageId when `kind === 'dynamic'`. */
  expectedMessageId?: 'dynamicVarsAccess' | 'nonMemberVarsRef' | 'shadowedVars';
}

export const VARS_INLINING_FIXTURES: readonly VarsInliningFixture[] = [
  // --- Static (inlined by rewriter, allowed by lint rule) ---
  {
    name: 'static dot access vars.spacing.md',
    kind: 'static',
    expectedInlined: '"var(--theme-spacing-md)"',
    code: `
      import { vars } from '@cumulo/core/contract';
      export const gap = vars.spacing.md;
    `,
  },
  {
    name: 'static computed string literal vars.spacing["2xs"]',
    kind: 'static',
    expectedInlined: '"var(--theme-spacing-2xs)"',
    code: `
      import { vars } from '@cumulo/core/contract';
      export const gap = vars.spacing['2xs'];
    `,
  },
  {
    name: 'static computed numeric literal vars.bg[0]',
    kind: 'static',
    expectedInlined: '"var(--theme-bg-0)"',
    code: `
      import { vars } from '@cumulo/core/contract';
      export const bg = vars.bg[0];
    `,
  },
  {
    name: 'static template literal key vars[`spacing`].md',
    kind: 'static',
    expectedInlined: '"var(--theme-spacing-md)"',
    code: `
      import { vars } from '@cumulo/core/contract';
      export const gap = vars[\`spacing\`].md;
    `,
  },
  {
    name: 'TS as-expression wrapper (vars as typeof vars).spacing.md',
    kind: 'static',
    expectedInlined: '"var(--theme-spacing-md)"',
    code: `
      import { vars } from '@cumulo/core/contract';
      export const gap = (vars as typeof vars).spacing.md;
    `,
  },
  {
    name: 'TS non-null wrapper vars!.spacing.md',
    kind: 'static',
    expectedInlined: '"var(--theme-spacing-md)"',
    code: `
      import { vars } from '@cumulo/core/contract';
      export const gap = vars!.spacing.md;
    `,
  },
  {
    name: 'TS satisfies wrapper (vars satisfies typeof vars).spacing.md',
    kind: 'static',
    expectedInlined: '"var(--theme-spacing-md)"',
    code: `
      import { vars } from '@cumulo/core/contract';
      export const gap = (vars satisfies typeof vars).spacing.md;
    `,
  },
  {
    name: 'aliased import tokens.spacing.md',
    kind: 'static',
    expectedInlined: '"var(--theme-spacing-md)"',
    code: `
      import { vars as tokens } from '@cumulo/core/contract';
      export const gap = tokens.spacing.md;
    `,
  },
  {
    name: 'namespace import theme.vars.spacing.md',
    kind: 'static',
    expectedInlined: '"var(--theme-spacing-md)"',
    code: `
      import * as theme from '@cumulo/core/contract';
      export const gap = theme.vars.spacing.md;
    `,
  },

  // --- Exempt runtime APIs (not inlined by rewriter, allowed by lint rule) ---
  {
    name: 'root $set(...) call',
    kind: 'exempt',
    code: `
      import { vars } from '@cumulo/core/contract';
      export function override() {
        return vars.$set({ spacing: { md: '16px' } });
      }
    `,
  },
  {
    name: 'nested static $set(...) call',
    kind: 'exempt',
    code: `
      import { vars } from '@cumulo/core/contract';
      export function override() {
        return vars.spacing.$set({ md: '16px' });
      }
    `,
  },
  {
    name: 'assignVars(vars, ...) call',
    kind: 'exempt',
    code: `
      import { assignVars } from '@cumulo/css';
      import { vars } from '@cumulo/core/contract';
      export const overrides = assignVars(vars, { spacing: { md: '16px' } });
    `,
  },

  // --- Dynamic / non-inlinable (not inlined by rewriter, flagged by lint rule) ---
  {
    name: 'dynamic computed index vars.breakpoint[bp]',
    kind: 'dynamic',
    expectedMessageId: 'dynamicVarsAccess',
    code: `
      import { vars } from '@cumulo/core/contract';
      export function read(bp: 'sm' | 'md'): string {
        return vars.breakpoint[bp];
      }
    `,
  },
  {
    name: 'dynamic root index vars[key]',
    kind: 'dynamic',
    expectedMessageId: 'dynamicVarsAccess',
    code: `
      import { vars } from '@cumulo/core/contract';
      export function read(key: 'spacing'): unknown {
        return vars[key];
      }
    `,
  },
  {
    name: 'dynamic namespace index theme.vars[key]',
    kind: 'dynamic',
    expectedMessageId: 'dynamicVarsAccess',
    code: `
      import * as theme from '@cumulo/core/contract';
      export function read(key: 'spacing'): unknown {
        return theme.vars[key];
      }
    `,
  },
  {
    name: 'bare reference passed to Object.keys(vars)',
    kind: 'dynamic',
    expectedMessageId: 'nonMemberVarsRef',
    code: `
      import { vars } from '@cumulo/core/contract';
      export const keys = Object.keys(vars);
    `,
  },
  {
    name: 'destructured contract const { spacing } = vars',
    kind: 'dynamic',
    expectedMessageId: 'nonMemberVarsRef',
    code: `
      import { vars } from '@cumulo/core/contract';
      export function read(): string {
        const { spacing } = vars;
        return spacing.md;
      }
    `,
  },
  {
    name: 'dynamic segment before $set(...) call',
    kind: 'dynamic',
    expectedMessageId: 'dynamicVarsAccess',
    code: `
      import { vars } from '@cumulo/core/contract';
      export function override(group: 'spacing'): Record<string, string> {
        return vars[group].$set({ md: '16px' });
      }
    `,
  },
  {
    name: 'uncalled $set property reference',
    kind: 'dynamic',
    expectedMessageId: 'nonMemberVarsRef',
    code: `
      import { vars } from '@cumulo/core/contract';
      export const setter = vars.spacing.$set;
    `,
  },
  {
    name: '$set accessed mid-chain without direct call',
    kind: 'dynamic',
    expectedMessageId: 'nonMemberVarsRef',
    code: `
      import { vars } from '@cumulo/core/contract';
      export function getBound() {
        return vars.$set.bind(null);
      }
    `,
  },
  {
    name: 'shadowed vars binding in local function parameter',
    kind: 'dynamic',
    expectedMessageId: 'shadowedVars',
    code: `
      import { vars } from '@cumulo/core/contract';
      export function read(vars: { spacing: { md: string } }): string {
        return vars.spacing.md;
      }
    `,
  },
];

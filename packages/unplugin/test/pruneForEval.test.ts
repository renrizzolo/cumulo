import { describe, expect, it } from 'vitest';

import { pruneSourceForEval } from '../src/core/pruneForEval.js';

describe('pruneSourceForEval', () => {
  it('prunes unused component functions and their runtime-only imports', () => {
    const source = `
      import React from 'react';
      import { format } from 'oxfmt';
      import { getSingletonHighlighter } from 'shiki';
      import { style } from '@cumulo/css';
      import { textBase } from '@cumulo/core/typography';

      const styles = style({
        selectors: { '& > p': textBase },
      });

      export async function CodeView({ code }: { code: string }) {
        const formatted = await format('a.ts', code);
        const hi = await getSingletonHighlighter({ langs: ['ts'], themes: [] });
        return <div className={styles.className}>{hi.codeToHtml(formatted.code, { lang: 'ts', theme: 'x' })}</div>;
      }
    `;

    const pruned = pruneSourceForEval(source, 'CodeView.tsx');
    expect(pruned).not.toBeNull();
    expect(pruned).toContain("import { style } from '@cumulo/css'");
    expect(pruned).toContain("import { textBase } from '@cumulo/core/typography'");
    expect(pruned).toContain('const styles = style(');
    expect(pruned).not.toContain('oxfmt');
    expect(pruned).not.toContain('shiki');
    expect(pruned).not.toContain('function CodeView');
  });

  it('retains helper functions and pure constants referenced by top-level style calls', () => {
    const source = `
      import { style } from '@cumulo/css';
      import { vars } from '@cumulo/core/contract';
      import { unusedHelper } from './unused';

      const BASE_GAP = vars.spacing.md;

      function makeCard(gap: string) {
        return style({ display: 'flex', gap });
      }

      export const cardStyle = makeCard(BASE_GAP);

      export function Card() {
        return unusedHelper(cardStyle.className);
      }
    `;

    const pruned = pruneSourceForEval(source, 'Card.tsx');
    expect(pruned).not.toBeNull();
    expect(pruned).toContain("import { style } from '@cumulo/css'");
    expect(pruned).toContain("import { vars } from '@cumulo/core/contract'");
    expect(pruned).toContain('const BASE_GAP = vars.spacing.md');
    expect(pruned).toContain('function makeCard');
    expect(pruned).toContain('export const cardStyle = makeCard(BASE_GAP)');
    expect(pruned).not.toContain('./unused');
    expect(pruned).not.toContain('function Card');
  });

  it('retains vars imports referenced by __cumuloRecord instrumentation blocks', () => {
    const source = `
      import React from 'react';
      import { vars } from '@cumulo/core/contract';

      export function Box() {
        return <div style={{ color: vars.surface.fg }} />;
      }
      try { globalThis.__cumuloRecord(0, vars); } catch {}
    `;

    const pruned = pruneSourceForEval(source, 'Box.tsx');
    expect(pruned).not.toBeNull();
    expect(pruned).toContain("import { vars } from '@cumulo/core/contract'");
    expect(pruned).toContain('globalThis.__cumuloRecord(0, vars)');
    expect(pruned).not.toContain("import React from 'react'");
    expect(pruned).not.toContain('function Box');
  });
});

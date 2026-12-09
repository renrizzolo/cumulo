import { RuleTester } from 'oxlint/plugins-dev';
import { describe, it } from 'vitest';

import { noNonTopLevelStylesRule } from '../src/rules/no-non-top-level-styles.js';

RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({
  languageOptions: {
    parserOptions: { lang: 'tsx' },
  },
});

ruleTester.run('no-non-top-level-styles', noNonTopLevelStylesRule, {
  valid: [
    {
      name: 'allows top-level style(), recipe(), keyframes(), and createGlobalStyles()',
      code: `
        import { createGlobalStyles, keyframes, recipe, style } from '@cumulo/css';
        const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });
        const box = style({ display: 'flex' });
        export const button = recipe({ base: { display: 'inline-flex' } });
        createGlobalStyles({ body: { margin: 0 } });
      `,
    },
    {
      name: 'allows style() nested inside top-level object and array literals',
      code: `
        import { style } from '@cumulo/css';
        export const styles = {
          header: style({ display: 'flex' }),
          items: [style({ gap: '8px' })],
        };
      `,
    },
    {
      name: 'allows non-rewritable runtime helpers like cx() inside components',
      code: `
        import { cx, style } from '@cumulo/css';
        const base = style({ display: 'flex' });
        export function Box({ className }: { className?: string }): string {
          return cx(base.className, className);
        }
      `,
    },
  ],
  invalid: [
    {
      name: 'flags style() called inside a component or function',
      code: `
        import { style } from '@cumulo/css';
        export function Box(): string {
          const box = style({ display: 'flex' });
          return box.className;
        }
      `,
      errors: [{ messageId: 'nonTopLevelStyle', data: { api: 'style' } }],
    },
    {
      name: 'flags recipe() called inside a factory function',
      code: `
        import { recipe } from '@cumulo/css';
        export function makeRecipe() {
          return recipe({ base: { display: 'block' } });
        }
      `,
      errors: [{ messageId: 'nonTopLevelStyle', data: { api: 'recipe' } }],
    },
    {
      name: 'flags style() called inside a conditional block at top level',
      code: `
        import * as css from '@cumulo/css';
        if (process.env.NODE_ENV === 'development') {
          css.style({ outline: '1px solid red' });
        }
      `,
      errors: [{ messageId: 'nonTopLevelStyle', data: { api: 'style' } }],
    },
  ],
});

import { recipe, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { textBase, wrapStyles } from '../typography.js';

const codeRecipe = recipe(
  {
    layer: 'components',
    extend: [wrapStyles],
    base: {
      ...textBase,
      fontWeight: vars.font.weight.medium,
      fontFamily: vars.font.mono,
      fontSize: '0.9em',
      borderRadius: vars.radius.md,
      borderWidth: 0,
      borderStyle: 'solid',
      lineHeight: vars.line.height.normal,
      verticalAlign: 'baseline',
      overflowWrap: 'break-word',
      wordBreak: 'break-word',
    },
    variants: {
      variant: {
        base: {
          color: vars.grey[700],
          backgroundColor: vars.beige.bg,
        },
        subtle: {
          backgroundColor: vars.surface.bg.next,
          borderColor: vars.surface.border,
          color: vars.surface.fg,
        },
        primary: {
          backgroundColor: vars.surface.primary.DEFAULT,
          borderColor: vars.surface.primary.DEFAULT,
          color: vars.surface.primary.fg,
        },
      },
      display: {
        'inline-block': {
          display: 'inline-block',
          padding: `5px ${vars.spacing['2xs']}`,
          maxWidth: '100%',
        },
        inline: {
          display: 'inline',
          padding: `${vars.spacing['3xs']} ${vars.spacing['2xs']}`,
          WebkitBoxDecorationBreak: 'clone',
          boxDecorationBreak: 'clone',
        },
      },
    },
    defaultVariants: {
      variant: 'subtle',
      wrap: 'wrap',
      display: 'inline',
    },
  },
  'code',
);

export type CodeVariants = RecipeVariants<typeof codeRecipe>;

export interface CodeProps extends ElementProps<HTMLElement> {
  /**
   * Visual style variant of the code snippet.
   * @default 'base'
   */
  variant?: CodeVariants['variant'];
  /**
   * Text wrapping behavior.
   * @default 'wrap'
   */
  wrap?: CodeVariants['wrap'];
  /**
   * Display mode for the code element. Defaults to `'inline'` so code flows naturally
   * with surrounding prose and clones its background, padding, and border radius across
   * wrapped line fragments (`box-decoration-break: clone`). Use `'inline-block'` for a
   * single atomic pill box.
   * @default 'inline'
   */
  display?: CodeVariants['display'];
  children?: React.ReactNode;
}

export function Code({
  variant = 'base',
  wrap = 'wrap',
  display = 'inline',
  className,
  children,
  ref,
  ...props
}: CodeProps): React.JSX.Element {
  const classes = codeRecipe({ variant, wrap, display });

  return (
    <code ref={ref} className={cx(classes, className)} {...props}>
      {children}
    </code>
  );
}

Code.displayName = 'Code';

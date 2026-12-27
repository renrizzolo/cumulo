import { recipe, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import type { LayoutTag } from '../layout.js';

const flowRecipe = recipe(
  {
    layer: 'components',
    base: {
      selectors: {
        '& > * + *': {
          marginBlockStart: 'var(--flow-space, 1em)',
        },
        '& > h2, & > h3, & > h4': {
          '--flow-space': vars.spacing['2xl'],
        },
      },
    },
    responsiveVariants: ['gap'],
    variants: {
      gap: {
        md: { '--flow-space': '1.25em' },
        lg: { '--flow-space': '1.5em' },
        xl: { '--flow-space': '1.75em' },
      },
    },
    defaultVariants: {
      gap: 'lg',
    },
  },
  'flow',
);

export type FlowVariants = RecipeVariants<typeof flowRecipe>;

export interface FlowProps extends ElementProps<HTMLElement> {
  /**
   * HTML element tag to render.
   * @default 'div'
   */
  as?: Extract<LayoutTag, 'div' | 'article' | 'section' | 'main' | 'aside' | 'form'>;
  /**
   * Vertical rhythm spacing between sibling elements. Supports responsive breakpoint objects.
   * @default 'lg'
   */
  gap?: FlowVariants['gap'];
  /** Flow contents. */
  children?: React.ReactNode;
}

export function Flow({
  as: Component = 'div',
  gap,
  className,
  children,
  ref,
  ...props
}: FlowProps): React.JSX.Element {
  const classes = flowRecipe({
    gap,
  });

  return React.createElement(
    Component,
    {
      ref,
      className: cx(classes, className),
      ...props,
    },
    children,
  );
}

Flow.displayName = 'Flow';

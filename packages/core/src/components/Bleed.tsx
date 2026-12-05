import { recipe, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';

const bleedRecipe = recipe(
  {
    layer: 'components',
    base: {
      boxSizing: 'border-box',
      width: 'var(--cumulo-bleed-width, 100cqi)',
      marginInline: 'calc((100% - var(--cumulo-bleed-width, 100cqi)) / 2)',
    },
    responsiveVariants: ['size', 'contain'],
    variants: {
      size: {
        full: { '--cumulo-bleed-width': '100cqi' },
        sm: { '--cumulo-bleed-width': `min(100cqi, ${vars.container.sm})` },
        md: { '--cumulo-bleed-width': `min(100cqi, ${vars.container.md})` },
        lg: { '--cumulo-bleed-width': `min(100cqi, ${vars.container.lg})` },
        xl: { '--cumulo-bleed-width': `min(100cqi, ${vars.container.xl})` },
        '2xl': { '--cumulo-bleed-width': `min(100cqi, ${vars.container['2xl']})` },
      },
      contain: {
        true: {
          paddingInline:
            'max(var(--cumulo-container-padding, 0px), calc((var(--cumulo-bleed-width, 100cqi) - var(--cumulo-container-max-width, 100cqi)) / 2 + var(--cumulo-container-padding, 0px)))',
        },
        false: {},
      },
    },
    defaultVariants: {
      size: 'full',
      contain: false,
    },
  },
  'bleed',
);

export type BleedVariants = RecipeVariants<typeof bleedRecipe>;

export type BleedTag = 'div' | 'section' | 'article' | 'header' | 'footer' | 'aside' | 'figure';

export interface BleedProps extends ElementProps<HTMLElement> {
  /** Semantic HTML element to render. Defaults to `'div'`. */
  as?: BleedTag;
  /** Target breakout width (`'full'` spans the enclosing `Container`'s full outer width). Supports responsive breakpoint objects. */
  size?: BleedVariants['size'];
  /** When true, re-applies inline padding so children stay aligned with the enclosing `Container`'s content column. Supports responsive breakpoint objects. */
  contain?: BleedVariants['contain'];
  children?: React.ReactNode;
}

export function Bleed({
  as: Component = 'div',
  size = 'full',
  contain = false,
  className,
  children,
  ref,
  ...props
}: BleedProps): React.JSX.Element {
  const classes = bleedRecipe({ size, contain });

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

Bleed.displayName = 'Bleed';

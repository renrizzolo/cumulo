import { createThemeContract, recipe, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { containerContract } from './Container.js';

export const bleedContract = createThemeContract(
  {
    width: null,
  },
  'bleed',
);

const bleedRecipe = recipe(
  {
    layer: 'components',
    base: {
      boxSizing: 'border-box',
      ...bleedContract.$set({
        width: '100cqi',
      }),
      width: bleedContract.width,
      marginInline: `calc((100% - ${bleedContract.width}) / 2)`,
    },
    responsiveVariants: ['size', 'contain'],
    variants: {
      size: {
        full: bleedContract.$set({ width: '100cqi' }),
        sm: bleedContract.$set({ width: `min(100cqi, ${vars.container.sm})` }),
        md: bleedContract.$set({ width: `min(100cqi, ${vars.container.md})` }),
        lg: bleedContract.$set({ width: `min(100cqi, ${vars.container.lg})` }),
        xl: bleedContract.$set({ width: `min(100cqi, ${vars.container.xl})` }),
        '2xl': bleedContract.$set({ width: `min(100cqi, ${vars.container['2xl']})` }),
        '3xl': bleedContract.$set({ width: `min(100cqi, ${vars.container['3xl']})` }),
      },
      contain: {
        true: {
          paddingInline: `max(${containerContract.padding}, calc((${bleedContract.width} - min(100cqi, ${containerContract.maxWidth})) / 2 + ${containerContract.padding}))`,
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

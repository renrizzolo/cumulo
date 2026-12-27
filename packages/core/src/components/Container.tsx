import { createThemeContract, recipe, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import type { LayoutTag } from '../layout.js';

export const containerContract = createThemeContract(
  {
    maxWidth: null,
    padding: null,
  },
  'container',
);

const fixedGridTemplateColumns = `[full-start] minmax(${containerContract.padding}, 1fr) [content-start] minmax(0, calc(${containerContract.maxWidth} - 2 * ${containerContract.padding})) [content-end] minmax(${containerContract.padding}, 1fr) [full-end]`;
const fullGridTemplateColumns = `[full-start] ${containerContract.padding} [content-start] minmax(0, 1fr) [content-end] ${containerContract.padding} [full-end]`;

const containerRecipe = recipe(
  {
    layer: 'components',
    base: {
      width: '100%',
      boxSizing: 'border-box',
      containerType: 'inline-size',
      containerName: 'cumulo-container',
      ...containerContract.$set({
        maxWidth: vars.container.lg,
        padding: '0px',
      }),
      display: 'grid',
      gridTemplateColumns: fixedGridTemplateColumns,
      selectors: {
        '& > *': {
          gridColumn: 'content',
        },
      },
    },
    responsiveVariants: ['size', 'padding'],
    variants: {
      size: {
        sm: {
          ...containerContract.$set({ maxWidth: vars.container.sm }),
          gridTemplateColumns: fixedGridTemplateColumns,
        },
        md: {
          ...containerContract.$set({ maxWidth: vars.container.md }),
          gridTemplateColumns: fixedGridTemplateColumns,
        },
        lg: {
          ...containerContract.$set({ maxWidth: vars.container.lg }),
          gridTemplateColumns: fixedGridTemplateColumns,
        },
        xl: {
          ...containerContract.$set({ maxWidth: vars.container.xl }),
          gridTemplateColumns: fixedGridTemplateColumns,
        },
        '2xl': {
          ...containerContract.$set({ maxWidth: vars.container['2xl'] }),
          gridTemplateColumns: fixedGridTemplateColumns,
        },
        '3xl': {
          ...containerContract.$set({ maxWidth: vars.container['3xl'] }),
          gridTemplateColumns: fixedGridTemplateColumns,
        },
        full: {
          ...containerContract.$set({ maxWidth: '100vw' }),
          gridTemplateColumns: fullGridTemplateColumns,
        },
      },
      padding: {
        none: containerContract.$set({ padding: '0px' }),
        xs: containerContract.$set({ padding: vars.spacing.xs }),
        sm: containerContract.$set({ padding: vars.spacing.sm }),
        md: containerContract.$set({ padding: vars.spacing.md }),
        lg: containerContract.$set({ padding: vars.spacing.lg }),
        xl: containerContract.$set({ padding: vars.spacing.xl }),
        '2xl': containerContract.$set({ padding: vars.spacing['2xl'] }),
      },
    },
    defaultVariants: {
      size: 'lg',
      padding: 'md',
    },
  },
  'container',
);

export type ContainerVariants = RecipeVariants<typeof containerRecipe>;

export interface ContainerProps extends ElementProps<HTMLElement> {
  /**
   * Semantic HTML element tag to render.
   * @default 'div'
   */
  as?: Exclude<LayoutTag, 'span' | 'form'>;
  /** Maximum width of the centered content column. Supports responsive breakpoint objects. */
  size?: ContainerVariants['size'];
  /** Minimum horizontal padding applied on each side. Supports responsive breakpoint objects. */
  padding?: ContainerVariants['padding'];
  children?: React.ReactNode;
}

export function Container({
  as: Component = 'div',
  size = 'lg',
  padding = 'md',
  className,
  children,
  ref,
  ...props
}: ContainerProps): React.JSX.Element {
  const classes = containerRecipe({ size, padding });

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

Container.displayName = 'Container';

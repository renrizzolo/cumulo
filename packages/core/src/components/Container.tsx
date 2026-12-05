import { recipe, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';

const containerRecipe = recipe(
  {
    layer: 'components',
    base: {
      width: '100%',
      boxSizing: 'border-box',
      containerType: 'inline-size',
      containerName: 'cumulo-container',
      display: 'grid',
      gridTemplateColumns:
        '[full-start] minmax(var(--cumulo-container-padding, 0px), 1fr) [content-start] minmax(0, calc(var(--cumulo-container-max-width, 100%) - 2 * var(--cumulo-container-padding, 0px))) [content-end] minmax(var(--cumulo-container-padding, 0px), 1fr) [full-end]',
      selectors: {
        '& > *': {
          gridColumn: 'content',
        },
      },
    },
    responsiveVariants: ['size', 'padding'],
    variants: {
      size: {
        sm: { '--cumulo-container-max-width': vars.container.sm },
        md: { '--cumulo-container-max-width': vars.container.md },
        lg: { '--cumulo-container-max-width': vars.container.lg },
        xl: { '--cumulo-container-max-width': vars.container.xl },
        '2xl': { '--cumulo-container-max-width': vars.container['2xl'] },
        full: { '--cumulo-container-max-width': 'initial' },
      },
      padding: {
        none: { '--cumulo-container-padding': '0px' },
        xs: { '--cumulo-container-padding': vars.spacing.xs },
        sm: { '--cumulo-container-padding': vars.spacing.sm },
        md: { '--cumulo-container-padding': vars.spacing.md },
        lg: { '--cumulo-container-padding': vars.spacing.lg },
        xl: { '--cumulo-container-padding': vars.spacing.xl },
        '2xl': { '--cumulo-container-padding': vars.spacing['2xl'] },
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

export interface ContainerProps extends ElementProps<HTMLDivElement> {
  /** Maximum width of the centered content column. Supports responsive breakpoint objects. */
  size?: ContainerVariants['size'];
  /** Minimum horizontal padding applied on each side. Supports responsive breakpoint objects. */
  padding?: ContainerVariants['padding'];
  children?: React.ReactNode;
}

export function Container({
  size = 'lg',
  padding = 'md',
  className,
  children,
  ref,
  ...props
}: ContainerProps): React.JSX.Element {
  const classes = containerRecipe({ size, padding });

  return (
    <div ref={ref} className={cx(classes, className)} {...props}>
      {children}
    </div>
  );
}

Container.displayName = 'Container';

import { recipe, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { textSharedRecipe, truncateStyle, type TextSharedVariants } from '../typography.js';

const headingRecipe = recipe(
  {
    layer: 'components',
    variants: {
      size: {
        xs: {
          fontSize: vars.font.size.xs,
          letterSpacing: '0.02em',
        },
        sm: {
          fontSize: vars.font.size.sm,
          letterSpacing: '0.01em',
        },
        md: {
          fontSize: vars.font.size.md,
          letterSpacing: '0',
        },
        lg: {
          fontSize: vars.font.size.lg,
          letterSpacing: '-0.01em',
        },
        xl: {
          fontSize: vars.font.size.xl,
          letterSpacing: '-0.015em',
        },
        '2xl': {
          fontSize: vars.font.size['2xl'],
          letterSpacing: '-0.02em',
        },
        '3xl': {
          fontSize: vars.font.size['3xl'],
          letterSpacing: '-0.025em',
        },
        '4xl': {
          fontSize: vars.font.size['4xl'],
          letterSpacing: '-0.03em',
        },
      },
    },
    defaultVariants: {
      size: 'xl',
    },
  },
  'heading',
);

export type HeadingVariants = RecipeVariants<typeof headingRecipe>;

export type HeadingLevel = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'div' | 'span';

export interface HeadingProps extends ElementProps<HTMLElement> {
  /**
   * Semantic heading tag or element override (`h1`–`h6`, `div`, `span`).
   * @default 'h2'
   */
  as?: HeadingLevel;
  /** Visual font size scale (`xs`–`4xl`). Defaults based on the `as` heading level. */
  size?: HeadingVariants['size'];
  /**
   * Font weight token (`normal`, `medium`, `semibold`, `bold`).
   * @default 'bold'
   */
  weight?: TextSharedVariants['weight'];
  /**
   * Text color token (`default`, `muted`, `subtle`, `contrast`, etc.).
   * @default 'default'
   */
  color?: TextSharedVariants['color'];
  /** Horizontal text alignment (`left`, `center`, `right`, `justify`). */
  align?: TextSharedVariants['align'];
  /** Text wrapping behavior (`wrap`, `nowrap`, `balance`, `pretty`). */
  wrap?: TextSharedVariants['wrap'];
  /** CSS text-transform (`uppercase`, `lowercase`, `capitalize`, `none`). */
  transform?: TextSharedVariants['transform'];
  /** Heading contents. */
  children?: React.ReactNode;
  /** Truncates overflowing text on a single line with an ellipsis. */
  truncate?: boolean;
}

const defaultSizeForLevel: Record<HeadingLevel, HeadingProps['size']> = {
  h1: '2xl',
  h2: 'xl',
  h3: 'lg',
  h4: 'md',
  h5: 'sm',
  h6: 'sm',
  div: 'xl',
  span: 'xl',
};

export function Heading({
  as: Component = 'h2',
  size,
  weight = 'bold',
  color = 'default',
  align,
  wrap,
  transform,
  className,
  children,
  truncate,
  ref,
  ...props
}: HeadingProps): React.JSX.Element {
  const resolvedSize = size ?? defaultSizeForLevel[Component] ?? 'xl';
  const classes = headingRecipe({ size: resolvedSize });
  const textClasses = textSharedRecipe({ weight, color, align, wrap, transform });

  return React.createElement(
    Component,
    {
      ref,
      className: cx(classes, textClasses, truncate ? truncateStyle : null, className),
      ...props,
    },
    children,
  );
}

Heading.displayName = 'Heading';

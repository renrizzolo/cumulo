import { recipe, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import { overflowStyles, paddingStyles, radiusStyles, type LayoutTag } from '../layout.js';
import { Stack, type StackProps } from './Stack.js';

const surfaceRecipe = recipe(
  {
    layer: 'components',
    extend: [overflowStyles, paddingStyles, radiusStyles],
    responsiveVariants: ['padding'],
    base: {
      backgroundColor: vars.surface.bg.DEFAULT,
      backgroundImage: vars.surface.bg.image,
      color: vars.surface.fg,
      transition: `background-color ${vars.duration.fast} ${vars.ease.default}, border-color ${vars.duration.fast} ${vars.ease.default}`,
      selectors: {
        '& > *': {
          '--parent-padding': '0px',
        },
      },
    },
    variants: {
      level: {
        0: {},
        1: {},
        2: {},
      },
      bordered: {
        true: {
          borderWidth: vars.surface.stroke.width,
          borderStyle: 'solid',
          borderColor: vars.surface.border,
          boxShadow: vars.surface.shadow,
        },
        false: {
          borderWidth: 0,
        },
      },
      variant: {
        default: {},
        primary: {
          backgroundColor: vars.surface.primary.DEFAULT,
          color: vars.surface.primary.fg,
          borderColor: vars.surface.primary.border,
        },
      },
    },
    defaultVariants: {
      level: 1,
      bordered: true,
      variant: 'default',
      radius: 'xl',
    },
  },
  'surface',
);

export type SurfaceVariants = RecipeVariants<typeof surfaceRecipe>;
export type SurfaceLevel = NonNullable<SurfaceVariants['level']>;

export type SurfaceTag = Exclude<LayoutTag, 'span' | 'form'>;

export interface SurfaceProps extends Omit<StackProps, 'as'> {
  /**
   * Semantic HTML element tag to render.
   * @default 'div'
   */
  as?: SurfaceTag;
  /**
   * Whether to render a 1px surface border. Sometimes it's desired to have the background colour only.
   * @default true
   */
  bordered?: SurfaceVariants['bordered'];
  /**
   * Surface elevation level controlling background token depth.
   * @default 1
   */
  level?: SurfaceVariants['level'];
  /**
   * Surface visual variant.
   * @default 'default'
   */
  variant?: SurfaceVariants['variant'];
  /** Inner padding token. Supports responsive breakpoint objects. */
  padding?: SurfaceVariants['padding'];
  /**
   * Border radius token.
   * @default 'xl'
   */
  radius?: SurfaceVariants['radius'];
  /** Overflow behavior. */
  overflow?: SurfaceVariants['overflow'];
  /** Surface contents. */
  children?: React.ReactNode;
}

export function Surface({
  as = 'div',
  level = 1,
  variant,
  padding,
  radius,
  bordered,
  overflow,
  className,
  children,
  ref,
  ...props
}: SurfaceProps): React.JSX.Element {
  const recipeClasses = surfaceRecipe({
    level,
    variant,
    padding,
    bordered,
    radius,
    overflow,
  });

  return (
    <Stack
      as={as}
      ref={ref}
      className={cx(
        variant === 'primary' && 'surface-primary',
        `surface-${level}`,
        recipeClasses,
        className,
      )}
      {...props}
    >
      {children}
    </Stack>
  );
}

Surface.displayName = 'Surface';

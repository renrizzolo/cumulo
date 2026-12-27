import { keyframes, recipe, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';

const shimmerSweepKeyframes = keyframes({
  '0%': {
    transform: 'translateX(-100%)',
  },
  '100%': {
    transform: 'translateX(100%)',
  },
});

const shimmerRecipe = recipe(
  {
    layer: 'components',
    base: {
      position: 'absolute',
      inset: 0,
      zIndex: vars.z.base,
      overflow: 'hidden',
      pointerEvents: 'none',
      borderRadius: 'inherit',
      selectors: {
        '&::after': {
          content: '""',
          position: 'absolute',
          inset: 0,
          transform: 'translateX(-100%)',
        },
      },
    },
    variants: {
      intensity: {
        subtle: {
          backgroundColor: `color-mix(in oklch, ${vars.surface.bg.DEFAULT} 20%, transparent)`,
          selectors: {
            '&::after': {
              backgroundImage: `linear-gradient(105deg, transparent 20%, color-mix(in oklch, ${vars.surface.fg} 1%, transparent) 42%, color-mix(in oklch, ${vars.surface.fg} 2%, transparent) 50%, color-mix(in oklch, ${vars.surface.fg} 3%, transparent) 58%, transparent 80%)`,
            },
          },
        },
        medium: {
          backgroundColor: `color-mix(in oklch, ${vars.surface.bg.DEFAULT} 35%, transparent)`,
          selectors: {
            '&::after': {
              backgroundImage: `linear-gradient(105deg, transparent 15%, color-mix(in oklch, ${vars.surface.fg} 3%, transparent) 40%, color-mix(in oklch, ${vars.surface.fg} 6%, transparent) 50%, color-mix(in oklch, ${vars.surface.fg} 9%, transparent) 60%, transparent 85%)`,
            },
          },
        },
        strong: {
          backgroundColor: `color-mix(in oklch, ${vars.surface.bg.DEFAULT} 50%, transparent)`,
          selectors: {
            '&::after': {
              backgroundImage: `linear-gradient(105deg, transparent 10%, color-mix(in oklch, ${vars.surface.fg} 12%, transparent) 38%, color-mix(in oklch, ${vars.surface.fg} 15%, transparent) 50%, color-mix(in oklch, ${vars.surface.fg} 18%, transparent) 62%, transparent 90%)`,
            },
          },
        },
      },
      animated: {
        true: {
          selectors: {
            '&::after': {
              animation: `${shimmerSweepKeyframes.name} 1.15s ${vars.ease.default} infinite`,
              willChange: 'transform',
              '@media': {
                '(prefers-reduced-motion: reduce)': {
                  animation: 'none',
                  willChange: 'auto',
                  display: 'none',
                },
              },
            },
          },
        },
        false: {
          selectors: {
            '&::after': {
              animation: 'none',
              display: 'none',
            },
          },
        },
      },
    },
    defaultVariants: {
      intensity: 'medium',
      animated: true,
    },
  },
  'shimmer',
);

export type ShimmerVariants = RecipeVariants<typeof shimmerRecipe>;

export interface ShimmerProps extends Omit<
  ElementProps<HTMLDivElement>,
  'aria-hidden' | 'children'
> {
  /** Controls whether the shimmer overlay is rendered. @default true */
  active?: boolean;
  /** Visual intensity of the backdrop scrim and sweeping gradient highlight. @default 'medium' */
  intensity?: ShimmerVariants['intensity'];
  /** Enables the sweeping gradient animation. @default true */
  animated?: boolean;
}

export function Shimmer({
  active = true,
  intensity = 'medium',
  animated = true,
  className,
  ref,
  ...props
}: ShimmerProps): React.JSX.Element | null {
  if (!active) {
    return null;
  }

  const classes = shimmerRecipe({
    intensity,
    animated,
  });

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-shimmer=""
      className={cx(classes, className)}
      {...props}
    />
  );
}

Shimmer.displayName = 'Shimmer';

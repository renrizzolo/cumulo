import { keyframes, recipe, style, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { radiusStyles } from '../layout.js';
import { VStack } from './Stack.js';

const skeletonPulseKeyframes = keyframes({
  '0%, 100%': {
    opacity: 1,
  },
  '50%': {
    opacity: 0.45,
  },
});

const skeletonRecipe = recipe(
  {
    layer: 'components',
    extend: [radiusStyles],
    base: {
      display: 'block',
      flexShrink: 0,
      backgroundColor: vars.surface.secondary.DEFAULT,
    },
    variants: {
      variant: {
        rect: {
          width: '100%',
        },
        text: {
          width: '100%',
        },
        circle: {},
      },
      size: {
        xs: {
          height: vars.size.xs,
        },
        sm: {
          height: vars.size.sm,
        },
        md: {
          height: vars.size.md,
        },
        lg: {
          height: vars.size.lg,
        },
        xl: {
          height: vars.size.xl,
        },
      },
      animated: {
        true: {
          animation: `${skeletonPulseKeyframes.name} 1.6s ${vars.ease.default} infinite`,
          '@media': {
            '(prefers-reduced-motion: reduce)': {
              animation: 'none',
            },
          },
        },
        false: {},
      },
    },
    compoundVariants: [
      {
        variants: { variant: 'circle', size: 'xs' },
        style: { width: vars.size.xs },
      },
      {
        variants: { variant: 'circle', size: 'sm' },
        style: { width: vars.size.sm },
      },
      {
        variants: { variant: 'circle', size: 'md' },
        style: { width: vars.size.md },
      },
      {
        variants: { variant: 'circle', size: 'lg' },
        style: { width: vars.size.lg },
      },
      {
        variants: { variant: 'circle', size: 'xl' },
        style: { width: vars.size.xl },
      },
      {
        variants: { variant: 'text', size: 'xs' },
        style: { height: vars.font.size.xs },
      },
      {
        variants: { variant: 'text', size: 'sm' },
        style: { height: vars.font.size.sm },
      },
      {
        variants: { variant: 'text', size: 'md' },
        style: { height: vars.font.size.base },
      },
      {
        variants: { variant: 'text', size: 'lg' },
        style: { height: vars.font.size.lg },
      },
      {
        variants: { variant: 'text', size: 'xl' },
        style: { height: vars.font.size.xl },
      },
    ],
    defaultVariants: {
      variant: 'rect',
      size: 'md',
      animated: true,
    },
  },
  'skeleton',
);

const multilineSkeletonStyle = style(
  {
    selectors: {
      '& > :last-child': {
        width: '75%',
      },
    },
  },
  { prefix: 'skeleton-multiline', layer: 'components' },
);

export type SkeletonVariants = RecipeVariants<typeof skeletonRecipe>;

export interface SkeletonProps extends Omit<ElementProps<HTMLDivElement>, 'aria-hidden'> {
  /** Visual placeholder geometry. @default 'rect' */
  variant?: SkeletonVariants['variant'];
  /** Preset scale for circle diameters, block heights, or text line heights. @default 'md' */
  size?: SkeletonVariants['size'];
  /** Border radius token (ignored when `variant="circle"`). */
  radius?: SkeletonVariants['radius'];
  /** Renders stacked text placeholder lines (with a shorter final line) when `variant="text"`. @default 1 */
  lines?: number;
  /** Enables subtle loading pulse animation. @default true */
  animated?: boolean;
  /** Optional explicit width (e.g. `'100%'`, `'12rem'`, `160`). */
  width?: string | number;
  /** Optional explicit height (e.g. `'8rem'`, `120`). */
  height?: string | number;
}

export function Skeleton({
  variant = 'rect',
  size = 'md',
  radius,
  lines = 1,
  animated = true,
  width,
  height,
  className,
  style: styleProp,
  ref,
  ...props
}: SkeletonProps): React.JSX.Element {
  const classes = skeletonRecipe({
    variant,
    size,
    radius: variant === 'circle' ? 'full' : (radius ?? 'md'),
    animated,
  });

  const lineCount = Number.isFinite(lines) ? Math.max(1, Math.floor(lines)) : 1;

  if (variant === 'text' && lineCount > 1) {
    const containerStyle: React.CSSProperties | undefined =
      width !== undefined || styleProp !== undefined
        ? {
            ...styleProp,
            ...(width !== undefined ? { width } : undefined),
          }
        : undefined;
    const lineStyle: React.CSSProperties | undefined =
      height !== undefined ? { height } : undefined;

    return (
      <VStack
        ref={ref}
        gap="sm"
        width={width === undefined ? 'full' : undefined}
        aria-hidden="true"
        className={cx(multilineSkeletonStyle.className, className)}
        style={containerStyle}
        {...props}
      >
        {Array.from({ length: lineCount }, (_, index) => (
          <div key={index} className={classes} style={lineStyle} />
        ))}
      </VStack>
    );
  }

  const mergedStyle: React.CSSProperties | undefined =
    width !== undefined || height !== undefined || styleProp !== undefined
      ? {
          ...styleProp,
          ...(width !== undefined ? { width } : undefined),
          ...(height !== undefined ? { height } : undefined),
        }
      : undefined;

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cx(classes, className)}
      style={mergedStyle}
      {...props}
    />
  );
}

Skeleton.displayName = 'Skeleton';

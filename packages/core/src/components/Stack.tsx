import { recipe, cx, type RecipeVariants, type ResponsiveValue } from '@cumulo/css';
import React from 'react';

import type { ElementProps } from '../ElementProps.js';
import { flexStyles, gapStyles } from '../layout.js';

const stackRecipe = recipe(
  {
    layer: 'components',
    extend: [flexStyles, gapStyles],
    base: {
      display: 'flex',
    },
    responsiveVariants: ['direction', 'gap', 'align', 'justify', 'wrap'],
    variants: {
      direction: {
        row: { flexDirection: 'row' },
        column: { flexDirection: 'column' },
        'row-reverse': { flexDirection: 'row-reverse' },
        'column-reverse': { flexDirection: 'column-reverse' },
      },
      align: {
        start: { alignItems: 'flex-start' },
        center: { alignItems: 'center' },
        end: { alignItems: 'flex-end' },
        stretch: { alignItems: 'stretch' },
        baseline: { alignItems: 'baseline' },
      },
      justify: {
        start: { justifyContent: 'flex-start' },
        center: { justifyContent: 'center' },
        end: { justifyContent: 'flex-end' },
        between: { justifyContent: 'space-between' },
        around: { justifyContent: 'space-around' },
        evenly: { justifyContent: 'space-evenly' },
      },
      wrap: {
        nowrap: { flexWrap: 'nowrap' },
        wrap: { flexWrap: 'wrap' },
        'wrap-reverse': { flexWrap: 'wrap-reverse' },
      },
      inline: {
        true: { display: 'inline-flex' },
        false: { display: 'flex' },
      },
      width: {
        full: { width: '100%' },
      },
    },
    defaultVariants: {
      direction: 'column',
      gap: 'none',
      align: 'stretch',
      justify: 'start',
      wrap: 'nowrap',
      inline: false,
    },
  },
  'stack',
);

export type StackVariants = RecipeVariants<typeof stackRecipe>;

export type StackTag =
  | 'div'
  | 'section'
  | 'article'
  | 'header'
  | 'footer'
  | 'nav'
  | 'aside'
  | 'main'
  | 'form'
  | 'ul'
  | 'ol'
  | 'span';

export interface StackProps extends ElementProps<HTMLElement> {
  /**
   * HTML element tag to render.
   * @default 'div'
   */
  as?: StackTag;
  /**
   * Flex direction (`row`, `column`, `row-reverse`, `column-reverse`). Supports responsive breakpoint objects.
   * @default 'column'
   */
  direction?: StackVariants['direction'];
  /**
   * Spacing between child elements using layout spacing tokens. Supports responsive breakpoint objects.
   * @default 'none'
   */
  gap?: StackVariants['gap'];
  /**
   * Cross-axis alignment (`align-items`). Supports responsive breakpoint objects.
   * @default 'stretch'
   */
  align?: StackVariants['align'];
  /**
   * Main-axis alignment (`justify-content`). Supports responsive breakpoint objects.
   * @default 'start'
   */
  justify?: StackVariants['justify'];
  /**
   * Flex wrapping behavior (`nowrap`, `wrap`, `wrap-reverse`). Supports responsive breakpoint objects.
   * @default 'nowrap'
   */
  wrap?: StackVariants['wrap'];
  /**
   * Renders as `inline-flex` instead of `flex` when true.
   * @default false
   */
  inline?: StackVariants['inline'];
  /** Flex item growth/shrink shorthand (`none`, `auto`, `1`, etc.). */
  flex?: StackVariants['flex'];
  /** Container width preset (`auto`, `full`, `fit`, etc.). */
  width?: StackVariants['width'];
  /** Stack contents. */
  children?: React.ReactNode;
}

function withInitialDefault<V extends string>(
  value: ResponsiveValue<V> | undefined,
  fallback: NoInfer<V>,
): ResponsiveValue<V> {
  if (value === undefined) {
    return fallback;
  }
  if (typeof value === 'object' && value !== null && value.initial === undefined) {
    return { ...value, initial: fallback };
  }
  return value;
}

export function Stack({
  as: Component = 'div',
  direction = 'column',
  gap = 'none',
  align = 'stretch',
  justify = 'start',
  wrap = 'nowrap',
  inline = false,
  flex,
  width,
  className,
  children,
  ref,
  ...props
}: StackProps): React.JSX.Element {
  const classes = stackRecipe({ direction, gap, align, justify, wrap, inline, flex, width });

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

export function HStack({ direction, align, ...props }: StackProps): React.JSX.Element {
  return (
    <Stack
      direction={withInitialDefault(direction, 'row')}
      align={withInitialDefault(align, 'center')}
      {...props}
    />
  );
}

export function VStack({ direction, ...props }: StackProps): React.JSX.Element {
  return <Stack direction={withInitialDefault(direction, 'column')} {...props} />;
}

Stack.displayName = 'Stack';
HStack.displayName = 'HStack';
VStack.displayName = 'VStack';

import { recipe, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { textSharedRecipe, truncateStyle } from '../typography.js';

const textRecipe = recipe(
  {
    layer: 'components',
    extend: [textSharedRecipe],
    variants: {
      type: {
        body: {
          fontSize: vars.font.size.base,
          lineHeight: vars.line.height.normal,
          fontWeight: vars.font.weight.normal,
        },
        label: {
          fontSize: vars.font.size.sm,
          lineHeight: vars.line.height.tight,
          fontWeight: vars.font.weight.medium,
        },
        display: {
          fontSize: vars.font.size['3xl'],
          lineHeight: vars.line.height.tight,
          fontWeight: vars.font.weight.bold,
          letterSpacing: '-0.025em',
        },
        lead: {
          fontSize: vars.font.size.lg,
          lineHeight: vars.line.height.relaxed,
          fontWeight: vars.font.weight.normal,
          color: vars.surface.muted,
        },
        caption: {
          fontSize: vars.font.size.xs,
          lineHeight: vars.line.height.normal,
          fontWeight: vars.font.weight.normal,
          color: vars.surface.muted,
        },
        code: {
          fontFamily: vars.font.mono,
          fontSize: vars.font.size.sm,
          lineHeight: vars.line.height.normal,
          fontWeight: vars.font.weight.normal,
        },
      },
      size: {
        '2xs': { fontSize: vars.font.size['2xs'] },
        xs: { fontSize: vars.font.size.xs },
        sm: { fontSize: vars.font.size.sm },
        base: { fontSize: vars.font.size.base },
        md: { fontSize: vars.font.size.md },
        lg: { fontSize: vars.font.size.lg },
        xl: { fontSize: vars.font.size.xl },
        '2xl': { fontSize: vars.font.size['2xl'] },
        '3xl': { fontSize: vars.font.size['3xl'] },
      },
      weight: {
        normal: { fontWeight: vars.font.weight.normal },
        medium: { fontWeight: vars.font.weight.medium },
        semibold: { fontWeight: vars.font.weight.semibold },
        bold: { fontWeight: vars.font.weight.bold },
      },
    },
    defaultVariants: {
      color: 'default',
    },
  },
  'text',
);

export type TextVariants = RecipeVariants<typeof textRecipe>;

export type TextSemanticType = NonNullable<TextVariants['type']>;
export type TextElement =
  | 'p'
  | 'span'
  | 'div'
  | 'label'
  | 'code'
  | 'small'
  | 'strong'
  | 'em'
  | 'dt'
  | 'dd';

export interface TextProps extends ElementProps<HTMLElement> {
  /** Semantic type that contextually sets size, line-height, and font weight */
  type?: TextVariants['type'];
  /** Explicit element override */
  as?: TextElement;
  /** Font size token override (`2xs`–`4xl`). */
  size?: TextVariants['size'];
  /** Font weight token override (`normal`, `medium`, `semibold`, `bold`). */
  weight?: TextVariants['weight'];
  /** Line height token override (`none`, `tight`, `snug`, `normal`, `relaxed`, `loose`). */
  lineHeight?: TextVariants['lineHeight'];
  /**
   * Text color token (`default`, `muted`, `subtle`, `contrast`, etc.).
   * @default 'default'
   */
  color?: TextVariants['color'];
  /** Horizontal text alignment (`left`, `center`, `right`, `justify`). */
  align?: TextVariants['align'];
  /** Text wrapping behavior (`wrap`, `nowrap`, `balance`, `pretty`). */
  wrap?: TextVariants['wrap'];
  /** CSS text-transform (`uppercase`, `lowercase`, `capitalize`, `none`). */
  transform?: TextVariants['transform'];
  /** Truncates overflowing text on a single line with an ellipsis. */
  truncate?: boolean;
  /** Text contents. */
  children?: React.ReactNode;
}

// note: these are block elements so that the Flow margin applies
const defaultElementForType: Record<TextSemanticType, TextElement> = {
  body: 'p',
  label: 'div',
  display: 'div',
  lead: 'p',
  caption: 'div',
  code: 'code',
};

export function Text({
  type,
  as,
  size,
  weight,
  lineHeight,
  color = 'default',
  align,
  wrap,
  transform,
  truncate,
  className,
  children,
  ref,
  ...props
}: TextProps): React.JSX.Element {
  const Component = as ?? (type ? defaultElementForType[type] : undefined) ?? 'p';
  const resolvedType = type ?? (as ? undefined : 'body');
  const classes = textRecipe({
    type: resolvedType,
    size,
    weight,
    lineHeight,
    color,
    align,
    wrap,
    transform,
  });

  return React.createElement(
    Component,
    {
      ref,
      className: cx(classes, truncate ? truncateStyle : null, className),
      ...props,
    },
    children,
  );
}

Text.displayName = 'Text';

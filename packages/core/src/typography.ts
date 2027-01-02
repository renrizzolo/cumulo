import { recipe, style, type RecipeVariants } from '@cumulo/css';

import { vars } from './contract.js';

export const weightStyles = recipe(
  {
    layer: 'components',
    variants: {
      weight: {
        normal: { fontWeight: vars.font.weight.normal },
        medium: { fontWeight: vars.font.weight.medium },
        semibold: { fontWeight: vars.font.weight.semibold },
        bold: { fontWeight: vars.font.weight.bold },
      },
    },
  },
  'type-weight',
);

export const lineHeightStyles = recipe(
  {
    layer: 'components',
    variants: {
      lineHeight: {
        none: { lineHeight: vars.line.height.none },
        tight: { lineHeight: vars.line.height.tight },
        normal: { lineHeight: vars.line.height.normal },
        relaxed: { lineHeight: vars.line.height.relaxed },
      },
    },
  },
  'type-line-height',
);

export const textColorStyles = recipe(
  {
    layer: 'components',
    variants: {
      color: {
        default: { color: vars.surface.fg },
        muted: { color: vars.surface.muted },
        subtle: { color: vars.surface.subtle },
        primary: { color: vars.primary['600'] },
        error: { color: vars.error.secondary.fg },
        success: { color: vars.success.secondary.fg },
        warning: { color: vars.warning.secondary.fg },
        info: { color: vars.info.secondary.fg },
        inherit: { color: 'inherit' },
      },
    },
  },
  'type-color',
);

export const alignStyles = recipe(
  {
    layer: 'components',
    variants: {
      align: {
        left: { textAlign: 'left' },
        center: { textAlign: 'center' },
        right: { textAlign: 'right' },
        start: { textAlign: 'start' },
        end: { textAlign: 'end' },
        justify: { textAlign: 'justify' },
      },
    },
  },
  'type-align',
);

export const wrapStyles = recipe(
  {
    layer: 'components',
    variants: {
      wrap: {
        wrap: { overflowWrap: 'break-word' },
        nowrap: { whiteSpace: 'nowrap' },
        balance: { textWrap: 'balance' },
        pretty: { textWrap: 'pretty' },
      },
    },
  },
  'type-wrap',
);

export const transformStyles = recipe(
  {
    layer: 'components',
    variants: {
      transform: {
        uppercase: { textTransform: 'uppercase' },
        lowercase: { textTransform: 'lowercase' },
        capitalize: { textTransform: 'capitalize' },
        none: { textTransform: 'none' },
      },
    },
  },
  'type-transform',
);

export const truncateStyle = style(
  {
    minWidth: 0,
    overflowX: 'clip',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  { prefix: 'type-truncate', layer: 'components' },
);

export const textBase = {
  textBox: 'trim-both cap alphabetic',
  WebkitFontSmoothing: 'antialiased',
  MozOsxFontSmoothing: 'grayscale',
};

export const textBaseStyles = style(textBase, { layer: 'components' });

export const textSharedRecipe = recipe(
  {
    layer: 'components',
    extend: [
      weightStyles,
      lineHeightStyles,
      textColorStyles,
      alignStyles,
      wrapStyles,
      transformStyles,
    ],
    base: {
      fontFamily: vars.font.sans,
      color: vars.surface.fg,
      ...textBase,
    },
  },
  'text-shared',
);

export type TextSharedVariants = RecipeVariants<typeof textSharedRecipe>;

'use client';

import { recipe, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { fieldIntentStyles } from '../intents.js';

const textareaRecipe = recipe(
  {
    layer: 'components',
    extend: [fieldIntentStyles],
    base: {
      display: 'flex',
      width: '100%',
      fontFamily: vars.font.sans,
      color: vars.surface.fg,
      borderWidth: vars.field.border.width,
      borderStyle: 'solid',
      borderRadius: `min(${vars.radius.control}, ${vars.spacing.md})`,
      boxSizing: 'border-box',
      transition: `border-color ${vars.duration.fast} ${vars.ease.default}, box-shadow ${vars.duration.fast} ${vars.ease.default}, background-color ${vars.duration.fast} ${vars.ease.default}`,
      minHeight: '5rem',
      '::placeholder': {
        color: vars.surface.subtle,
      },
      ':disabled': {
        opacity: 0.5,
        cursor: 'not-allowed',
      },
    },
    variants: {
      size: {
        xs: {
          padding: `${vars.spacing['2xs']} ${vars.spacing.xs}`,
          fontSize: vars.font.size.xs,
        },
        sm: {
          padding: `${vars.spacing.xs} ${vars.spacing.sm}`,
          fontSize: vars.font.size.sm,
        },
        md: {
          padding: `${vars.spacing.sm} ${vars.spacing.md}`,
          fontSize: vars.font.size.sm,
        },
        lg: {
          padding: `${vars.spacing.md} ${vars.spacing.lg}`,
          fontSize: vars.font.size.base,
        },
        xl: {
          padding: `${vars.spacing.lg} ${vars.spacing.xl}`,
          fontSize: vars.font.size.lg,
        },
        inherit: {
          padding: vars.spacing.sm,
        },
      },
      resize: {
        none: { resize: 'none' },
        vertical: { resize: 'vertical' },
        horizontal: { resize: 'horizontal' },
        both: { resize: 'both' },
      },
    },
    defaultVariants: {
      variant: 'field',
      intent: 'default',
      size: 'md',
      resize: 'vertical',
    },
  },
  'textarea',
);

export type TextareaVariants = RecipeVariants<typeof textareaRecipe>;

export interface TextareaProps extends ElementProps<HTMLTextAreaElement> {
  /**
   * Control size scale (`xs`, `sm`, `md`, `lg`, `xl`, `inherit`).
   * @default 'md'
   */
  size?: TextareaVariants['size'];
  /**
   * CSS resize handle behavior (`none`, `vertical`, `horizontal`, `both`).
   * @default 'vertical'
   */
  resize?: TextareaVariants['resize'];
  /**
   * Validation/visual intent (`default`, `error`, `success`, `warning`).
   * @default 'default'
   */
  intent?: TextareaVariants['intent'];
  /** Callback fired with the updated string value whenever the textarea changes. */
  onValueChange?: (value: string) => void;
}

export function Textarea({
  size = 'md',
  resize = 'vertical',
  intent = 'default',
  className,
  id,
  onChange,
  onValueChange,
  ref,
  ...props
}: TextareaProps): React.JSX.Element {
  const classes = textareaRecipe({
    variant: 'field',
    intent,
    size,
    resize,
  });

  const handleChange: React.ChangeEventHandler<HTMLTextAreaElement> | undefined = onValueChange
    ? (event) => {
        onChange?.(event);
        onValueChange(event.target.value);
      }
    : onChange;

  return (
    <textarea
      ref={ref}
      id={id}
      onChange={handleChange}
      className={cx(classes, className)}
      {...props}
    />
  );
}

Textarea.displayName = 'Textarea';

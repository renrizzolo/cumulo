'use client';

import { recipe, style, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import { ElementProps } from '../ElementProps.js';
import { useOptionalFieldItem } from '../hooks/useField.js';
import { fieldIntentStyles, sizes } from '../intents.js';

const inputRecipe = recipe(
  {
    layer: 'components',
    extend: [fieldIntentStyles, sizes],
    base: {
      display: 'flex',
      alignItems: 'center',
      gap: vars.spacing.xs,
      width: '100%',
      fontFamily: vars.font.sans,
      color: vars.surface.fg,
      borderWidth: vars.field.border.width,
      borderStyle: 'solid',
      borderColor: vars.surface.control.border,
      borderRadius: vars.radius.control,
      boxSizing: 'border-box',
      transition: `all ${vars.duration.fast} ${vars.ease.default}`,
      '::placeholder': {
        color: vars.surface.subtle,
      },
      ':disabled': {
        opacity: vars.disabled.opacity,
        cursor: 'not-allowed',
      },
      selectors: {
        '&:has(> input:disabled)': {
          opacity: vars.disabled.opacity,
          cursor: 'not-allowed',
        },
      },
    },
    variants: {
      size: {
        inherit: {
          height: 'auto',
        },
      },
    },
    defaultVariants: {
      variant: 'field',
      intent: 'default',
      size: 'md',
    },
  },
  'input',
);

const innerInputStyle = style(
  {
    flex: 1,
    minWidth: 0,
    width: '100%',
    height: '100%',
    padding: 0,
    margin: 0,
    border: 'none',
    outline: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    '::placeholder': {
      color: vars.surface.subtle,
    },
    ':disabled': {
      cursor: 'not-allowed',
    },
  },
  { prefix: 'input-inner', layer: 'components' },
);

const adornmentSlotStyle = style(
  {
    display: 'inline-flex',
    userSelect: 'none',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    color: vars.surface.subtle,
    transition: `color ${vars.duration.fast} ${vars.ease.default}`,
    selectors: {
      '[data-input-wrapper="true"]:focus-within &': {
        color: vars.surface.fg,
      },
    },
  },
  { prefix: 'input-adornment', layer: 'components' },
);

export type InputVariants = RecipeVariants<typeof inputRecipe>;

export interface InputProps extends ElementProps<HTMLInputElement> {
  /**
   * Validation/visual intent.
   * @default 'default'
   */
  intent?: InputVariants['intent'];
  /**
   * Control height and font size scale.
   * @default 'md'
   */
  size?: InputVariants['size'];
  /**
   * Optional icon or adornment rendered at the start of the input.
   */
  leading?: React.ReactNode;
  /**
   * Optional icon, badge, or action button rendered at the end of the input.
   */
  trailing?: React.ReactNode;
  /** Callback fired with the updated string value whenever the input changes. */
  onValueChange?: (value: string) => void;
}

export function Input({
  intent,
  size = 'md',
  disabled,
  required,
  leading,
  trailing,
  className,
  id: providedId,
  'aria-labelledby': ariaLabelledby,
  'aria-describedby': ariaDescribedby,
  type = 'text',
  value,
  onChange,
  onValueChange,
  placeholder,
  ref,
  ...props
}: InputProps): React.JSX.Element {
  const field = useOptionalFieldItem({
    part: 'input',
    id: providedId,
    disabled,
    required,
    'aria-labelledby': ariaLabelledby,
    'aria-describedby': ariaDescribedby,
    intent,
  });

  const classes = inputRecipe({
    variant: 'field',
    intent: field.resolvedIntent,
    size: size === 'inherit' ? 'inherit' : size,
  });

  const handleChange: React.ChangeEventHandler<HTMLInputElement> | undefined = onValueChange
    ? (event) => {
        onChange?.(event);
        onValueChange(event.target.value);
      }
    : onChange;

  const ariaInvalid = props['aria-invalid'] ?? (field.hasError ? true : undefined);

  if (!leading && !trailing) {
    return (
      <input
        {...props}
        ref={ref}
        id={field.id}
        disabled={field.disabled}
        required={field.required}
        aria-labelledby={field.labelledBy}
        aria-describedby={field.describedBy}
        aria-invalid={ariaInvalid}
        type={type}
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        className={cx(classes, className)}
      />
    );
  }

  return (
    <div data-input-wrapper="true" className={cx(classes, className)}>
      {leading ? <span className={adornmentSlotStyle.className}>{leading}</span> : null}
      <input
        {...props}
        ref={ref}
        id={field.id}
        disabled={field.disabled}
        required={field.required}
        aria-labelledby={field.labelledBy}
        aria-describedby={field.describedBy}
        aria-invalid={ariaInvalid}
        type={type}
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        className={innerInputStyle.className}
      />
      {trailing ? <span className={adornmentSlotStyle.className}>{trailing}</span> : null}
    </div>
  );
}

Input.displayName = 'Input';

'use client';

import {
  recipe,
  style,
  cx,
  type RecipeVariants,
  createThemeContract,
  createTheme,
} from '@cumulo/css';
import React, { createContext, use, useCallback, useState, useRef } from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { FORCED_COLORS_MEDIA, forcedColorsPresets } from '../forcedColors.js';
import { useOptionalFieldItem } from '../hooks/useField.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import type { ValueGroupContextBase } from '../hooks/useValueGroup.js';
import { focusRing, controlIntent, controlInput } from '../intents.js';

export type RadioGroupOrientation = 'horizontal' | 'vertical';

const radioContract = createThemeContract({
  size: null,
});

const radioTheme = createTheme(
  radioContract,
  {
    size: vars.size['2xs'],
  },
  { layer: 'components' },
);

export const radioRecipe = recipe(
  {
    layer: 'components',
    extend: [focusRing, controlIntent],
    base: {
      justifyContent: 'center',
      width: radioContract.size,
      height: radioContract.size,
      borderRadius: vars.radius.full,
      borderWidth: vars.control.border.width,
      backgroundColor: vars.surface.bg.DEFAULT,
      transition: `all ${vars.duration.fast} ${vars.ease.default}`,
      '@media': {
        '(prefers-reduced-motion: reduce)': {
          transition: 'none',
        },
      },
      selectors: {
        '&:has(input:hover)': {
          borderColor: vars.primary['600'],
          backgroundColor: vars.surface.bg.x1,
        },
      },
    },
    variants: {
      size: {
        sm: radioContract.$set({ size: vars.size['3xs'] }),
        md: radioContract.$set({ size: vars.size['2xs'] }),
        lg: radioContract.$set({ size: vars.size.xs }),
      },
    },
    defaultVariants: {
      size: 'md',
    },
  },
  'radio',
);

export type RadioVariants = RecipeVariants<typeof radioRecipe>;

export interface RadioGroupContextValue<
  T extends string = string,
> extends ValueGroupContextBase<T> {
  name: string;
  disabled?: boolean;
  orientation?: RadioGroupOrientation;
  intent?: 'default' | 'error';
  size?: RadioVariants['size'];
}

export const RadioGroupContext = createContext<RadioGroupContextValue | null>(null);

const dotStyle = style(
  {
    width: `calc(${radioContract.size} / 2.5)`,
    height: `calc(${radioContract.size} / 2.5)`,
    borderRadius: vars.radius.full,
    backgroundColor: vars.primary.fg,
    display: 'block',
    pointerEvents: 'none',
    transition: `transform ${vars.duration.fast} ${vars.ease.default}`,
    '@media': {
      '(prefers-reduced-motion: reduce)': {
        transition: 'none',
      },
      [FORCED_COLORS_MEDIA]: forcedColorsPresets.highlightDot,
    },
  },
  { prefix: 'radio-dot', layer: 'components' },
);

export interface RadioProps<T extends string = string> extends Omit<
  ElementProps<HTMLInputElement>,
  'value' | 'defaultValue'
> {
  /** Option value matched against the parent `RadioGroup` selection. */
  value?: T;
  /** Controlled checked state for standalone usage. */
  checked?: boolean;
  /**
   * Initial checked state for standalone uncontrolled usage.
   * @default false
   */
  defaultChecked?: boolean;
  /**
   * Validation/visual intent.
   * @default 'default'
   */
  intent?: RadioVariants['intent'];
  /**
   * Radio indicator size scale.
   * @default 'md'
   */
  size?: RadioVariants['size'];
  /** Callback fired with the new checked boolean when selected. */
  onCheckedChange?: (checked: boolean) => void;
}

export function Radio<T extends string = string>({
  value,
  name: providedName,
  checked: controlledChecked,
  defaultChecked = false,
  intent: providedIntent,
  size: itemSize,
  disabled: itemDisabled,
  required,
  className,
  id: providedId,
  'aria-labelledby': ariaLabelledby,
  'aria-describedby': ariaDescribedby,
  onChange,
  onCheckedChange,
  ref,
  ...props
}: RadioProps<T>): React.JSX.Element {
  const context = use(RadioGroupContext);
  const field = useOptionalFieldItem({
    part: 'input',
    id: providedId,
    disabled: itemDisabled,
    required,
    'aria-labelledby': ariaLabelledby,
    'aria-describedby': ariaDescribedby,
    intent: providedIntent ?? context?.intent,
    skipWhenGrouped: context !== null,
  });
  const [uncontrolledChecked, setUncontrolledChecked] = useState(defaultChecked);

  const isGrouped = context !== null;
  const isCheckedControlled = controlledChecked !== undefined;
  const isChecked = isGrouped
    ? context.value === value
    : isCheckedControlled
      ? controlledChecked
      : uncontrolledChecked;

  const isDisabled = field.disabled ?? context?.disabled ?? false;
  const name = providedName ?? context?.name;
  const resolvedIntent = field.resolvedIntent;
  const resolvedSize = itemSize ?? context?.size ?? 'md';

  const inputRef = useRef<HTMLInputElement>(null);
  const mergedRef = useMergeRefs(ref, inputRef);

  const handleChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>): void => {
      const nextChecked = event.target.checked;
      if (!isGrouped && !isCheckedControlled) {
        setUncontrolledChecked(nextChecked);
      }
      if (isGrouped && value !== undefined) {
        context.setValue(value);
      }
      onChange?.(event);
      onCheckedChange?.(nextChecked);
    },
    [isGrouped, isCheckedControlled, value, context, onChange, onCheckedChange],
  );

  const classes = radioRecipe({
    checked: isChecked,
    disabled: isDisabled,
    intent: resolvedIntent,
    size: resolvedSize,
  });

  return (
    <span className={cx(classes, radioTheme.className, className)}>
      <input
        {...props}
        ref={mergedRef}
        type="radio"
        name={name}
        value={value}
        id={field.id}
        checked={isChecked}
        disabled={isDisabled}
        required={field.required}
        onChange={handleChange}
        className={controlInput.className}
        aria-labelledby={field.labelledBy}
        aria-describedby={field.describedBy}
        data-invalid={field.hasError ? 'true' : undefined}
      />
      {isChecked ? <span className={dotStyle.className} /> : null}
    </span>
  );
}

Radio.displayName = 'Radio';

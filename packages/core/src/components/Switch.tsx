'use client';

import { recipe, cx, type RecipeVariants, createThemeContract, createTheme } from '@cumulo/css';
import React, { useCallback } from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { FORCED_COLORS_MEDIA, forcedColors, forcedColorsPresets } from '../forcedColors.js';
import { useControllableState } from '../hooks/useControllableState.js';
import { useOptionalFieldItem } from '../hooks/useField.js';
import { focusRing, controlIntent, controlInput } from '../intents.js';

const switchContract = createThemeContract({
  track: {
    width: null,
    height: null,
    padding: null,
    borderWidth: null,
  },
  thumb: {
    size: null,
  },
});

const switchTheme = createTheme(
  switchContract,
  {
    track: {
      width: vars.size.sm,
      height: `calc(${switchContract.track.padding} * 2 + ${switchContract.thumb.size} + ${switchContract.track.borderWidth} * 2)`,
      padding: vars.spacing['3xs'],
      borderWidth: vars.control.border.width,
    },
    thumb: {
      size: vars.size['4xs'],
    },
  },
  { layer: 'components' },
);

export const switchRecipe = recipe(
  {
    layer: 'components',
    extend: [focusRing, controlIntent],
    base: {
      width: switchContract.track.width,
      height: switchContract.track.height,
      borderRadius: vars.radius.full,
      backgroundColor: vars.surface.secondary.DEFAULT,
      borderWidth: switchContract.track.borderWidth,
      transition: `background-color ${vars.duration.fast} ${vars.ease.default}, border-color ${vars.duration.fast} ${vars.ease.default}`,
      padding: switchContract.track.padding,
      '@media': {
        '(prefers-reduced-motion: reduce)': {
          transition: 'none',
        },
        [FORCED_COLORS_MEDIA]: {
          borderColor: 'ButtonText',
        },
      },
      selectors: {
        '&:has(input:hover)': {
          backgroundColor: vars.surface.secondary.hover,
        },
        '&:has(input:checked)': forcedColors(forcedColorsPresets.checkedSurface),
      },
    },
    variants: {
      size: {
        sm: switchContract.$set({
          track: {
            width: vars.size.xs,
            height: `calc(${switchContract.track.padding} * 2 + ${switchContract.thumb.size} + ${switchContract.track.borderWidth} * 2)`,
            padding: vars.spacing['3xs'],
          },
          thumb: {
            size: `calc(${vars.size['4xs']} - 2px)`,
          },
        }),
        md: switchContract.$set({
          track: {
            width: vars.size.sm,
            height: `calc(${switchContract.track.padding} * 2 + ${switchContract.thumb.size} + ${switchContract.track.borderWidth} * 2)`,
            padding: vars.spacing['3xs'],
          },
          thumb: {
            size: vars.size['4xs'],
          },
        }),
        lg: switchContract.$set({
          track: {
            width: vars.size.md,
            height: `calc(${switchContract.track.padding} * 2 + ${switchContract.thumb.size} + ${switchContract.track.borderWidth} * 2)`,
            padding: vars.spacing['3xs'],
          },
          thumb: {
            size: vars.size['3xs'],
          },
        }),
      },
    },
    defaultVariants: {
      size: 'md',
    },
  },
  'switch',
);

const switchThumbRecipe = recipe(
  {
    layer: 'components',
    base: {
      display: 'block',
      width: switchContract.thumb.size,
      height: switchContract.thumb.size,
      borderRadius: vars.radius.full,
      transition: `transform ${vars.duration.fast} ${vars.ease.default}, background-color ${vars.duration.fast} ${vars.ease.default}`,
      pointerEvents: 'none',
      flexShrink: 0,
      '@media': {
        '(prefers-reduced-motion: reduce)': {
          transition: 'none',
        },
        [FORCED_COLORS_MEDIA]: forcedColorsPresets.solidThumb,
      },
    },
    variants: {
      checked: {
        true: {
          backgroundColor: vars.primary.fg,
          transform: `translateX(calc(${switchContract.track.width} - (${switchContract.track.padding} * 2) - (${switchContract.thumb.size}) - (${switchContract.track.borderWidth} * 2)))`,
          ...forcedColors(forcedColorsPresets.checkedThumb),
          selectors: {
            '&:dir(rtl)': {
              transform: `translateX(calc(-1 * (${switchContract.track.width} - (${switchContract.track.padding} * 2) - (${switchContract.thumb.size}) - (${switchContract.track.borderWidth} * 2))))`,
            },
          },
        },
        false: {
          backgroundColor: vars.surface.fg,
          transform: 'translateX(0)',
        },
      },
    },
    defaultVariants: {
      checked: false,
    },
  },
  'switch-thumb',
);

export type SwitchVariants = RecipeVariants<typeof switchRecipe>;

export interface SwitchProps extends ElementProps<HTMLInputElement> {
  /** Controlled checked state. */
  checked?: boolean;
  /**
   * Initial checked state for uncontrolled usage.
   * @default false
   */
  defaultChecked?: boolean;
  /**
   * Validation/visual intent.
   * @default 'default'
   */
  intent?: SwitchVariants['intent'];
  /**
   * Switch size scale.
   * @default 'md'
   */
  size?: SwitchVariants['size'];
  /** Callback fired with the new checked boolean when toggled. */
  onCheckedChange?: (checked: boolean) => void;
}

export function Switch({
  checked: controlledChecked,
  defaultChecked = false,
  intent,
  size = 'md',
  disabled,
  required,
  className,
  id: providedId,
  'aria-labelledby': ariaLabelledby,
  'aria-describedby': ariaDescribedby,
  onChange,
  onCheckedChange,
  ref,
  ...props
}: SwitchProps): React.JSX.Element {
  const field = useOptionalFieldItem({
    part: 'input',
    id: providedId,
    disabled,
    required,
    'aria-labelledby': ariaLabelledby,
    'aria-describedby': ariaDescribedby,
    intent,
  });

  const [isChecked, setIsChecked] = useControllableState({
    value: controlledChecked,
    defaultValue: defaultChecked,
    onChange: onCheckedChange,
  });

  const handleChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      onChange?.(event);
      setIsChecked(event.target.checked);
    },
    [onChange, setIsChecked],
  );

  const resolvedDisabled = field.disabled ?? false;

  const classes = switchRecipe({
    checked: isChecked,
    disabled: resolvedDisabled,
    intent: field.resolvedIntent,
    size,
  });

  const thumbClasses = switchThumbRecipe({
    checked: isChecked,
  });

  return (
    <span className={cx(switchTheme.className, classes, className)}>
      <input
        {...props}
        ref={ref}
        type="checkbox"
        role="switch"
        id={field.id}
        checked={isChecked}
        disabled={resolvedDisabled}
        required={field.required}
        onChange={handleChange}
        className={controlInput.className}
        aria-checked={isChecked}
        aria-labelledby={field.labelledBy}
        aria-describedby={field.describedBy}
        aria-invalid={props['aria-invalid'] ?? (field.hasError ? true : undefined)}
      />
      <span className={thumbClasses} aria-hidden="true" />
    </span>
  );
}

Switch.displayName = 'Switch';

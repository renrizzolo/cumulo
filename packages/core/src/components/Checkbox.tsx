'use client';

import { recipe, style, cx, type RecipeVariants } from '@cumulo/css';
import React, { useCallback, useState, useRef, useEffect } from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { useOptionalFieldItem } from '../hooks/useField.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { iconSlotStyle, renderIcon } from '../icons.js';
import { focusRing, controlIntent, controlInput } from '../intents.js';

export const checkboxRecipe = recipe(
  {
    layer: 'components',
    extend: [focusRing, controlIntent],
    base: {
      justifyContent: 'center',
      width: vars.size['2xs'],
      height: vars.size['2xs'],
      borderRadius: `min(${vars.radius.md}, 30%)`,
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
      checked: {
        true: {
          color: vars.primary.fg,
        },
        false: {
          // shows the indeterminate icon in the primary colour
          color: vars.primary['600'],
        },
      },
      size: {
        sm: {
          width: vars.size['3xs'],
          height: vars.size['3xs'],
        },
        md: {
          width: vars.size['2xs'],
          height: vars.size['2xs'],
        },
        lg: {
          width: vars.size.xs,
          height: vars.size.xs,
        },
      },
    },
    defaultVariants: {
      size: 'md',
    },
  },
  'checkbox',
);

export type CheckboxVariants = RecipeVariants<typeof checkboxRecipe>;

const iconStyle = style(
  {
    width: '75%',
    height: '75%',
    pointerEvents: 'none',
  },
  { prefix: 'checkbox-icon', layer: 'components' },
);

function DefaultCheckIcon(): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function DefaultIndeterminateIcon(): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

export interface CheckboxProps extends ElementProps<HTMLInputElement> {
  /** Controlled checked state. */
  checked?: boolean;
  /**
   * Initial checked state for uncontrolled usage.
   * @default false
   */
  defaultChecked?: boolean;
  /** Controlled indeterminate (mixed) visual state. */
  indeterminate?: boolean;
  /**
   * Initial indeterminate state for uncontrolled usage.
   * @default false
   */
  defaultIndeterminate?: boolean;
  /**
   * Validation/visual intent.
   * @default 'default'
   */
  intent?: CheckboxVariants['intent'];
  /**
   * Checkbox size scale.
   * @default 'md'
   */
  size?: CheckboxVariants['size'];
  /** Callback fired with the new checked boolean when toggled. */
  onCheckedChange?: (checked: boolean) => void;
  /** Callback fired when the indeterminate state changes. */
  onIndeterminateChange?: (indeterminate: boolean) => void;
}

export function Checkbox({
  checked: controlledChecked,
  defaultChecked = false,
  indeterminate: controlledIndeterminate,
  defaultIndeterminate = false,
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
  onIndeterminateChange,
  ref,
  ...props
}: CheckboxProps): React.JSX.Element {
  const field = useOptionalFieldItem({
    part: 'input',
    id: providedId,
    disabled,
    required,
    'aria-labelledby': ariaLabelledby,
    'aria-describedby': ariaDescribedby,
    intent,
  });

  const [uncontrolledChecked, setUncontrolledChecked] = useState(defaultChecked);
  const [uncontrolledIndeterminate, setUncontrolledIndeterminate] = useState(
    controlledIndeterminate !== undefined ? controlledIndeterminate : defaultIndeterminate,
  );

  const isCheckedControlled = controlledChecked !== undefined;
  const isChecked = isCheckedControlled ? controlledChecked : uncontrolledChecked;

  const isIndeterminateControlled = controlledIndeterminate !== undefined;
  const isIndeterminate = isIndeterminateControlled
    ? controlledIndeterminate
    : uncontrolledIndeterminate;

  const inputRef = useRef<HTMLInputElement>(null);
  const mergedRef = useMergeRefs(ref, inputRef);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = isIndeterminate;
    }
  }, [isIndeterminate]);

  const handleChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const nextChecked = event.target.checked;
      if (!isCheckedControlled) {
        setUncontrolledChecked(nextChecked);
      }
      if (!isIndeterminateControlled) {
        setUncontrolledIndeterminate(false);
      }
      onIndeterminateChange?.(false);
      onChange?.(event);
      onCheckedChange?.(nextChecked);
    },
    [
      isCheckedControlled,
      isIndeterminateControlled,
      onChange,
      onCheckedChange,
      onIndeterminateChange,
    ],
  );

  const resolvedDisabled = field.disabled ?? false;

  const classes = checkboxRecipe({
    checked: isChecked,
    disabled: resolvedDisabled,
    intent: field.resolvedIntent,
    size,
  });

  return (
    <span className={cx(classes, className)}>
      <input
        {...props}
        ref={mergedRef}
        type="checkbox"
        id={field.id}
        checked={isChecked}
        disabled={resolvedDisabled}
        required={field.required}
        onChange={handleChange}
        className={controlInput.className}
        aria-checked={isIndeterminate ? 'mixed' : isChecked}
        aria-labelledby={field.labelledBy}
        aria-describedby={field.describedBy}
        aria-invalid={props['aria-invalid'] ?? (field.hasError ? true : undefined)}
      />
      {isIndeterminate ? (
        <span aria-hidden="true" className={cx(iconSlotStyle, iconStyle)}>
          {renderIcon('indeterminate', DefaultIndeterminateIcon)}
        </span>
      ) : isChecked ? (
        <span aria-hidden="true" className={cx(iconSlotStyle, iconStyle)}>
          {renderIcon('check', DefaultCheckIcon)}
        </span>
      ) : null}
    </span>
  );
}

Checkbox.displayName = 'Checkbox';

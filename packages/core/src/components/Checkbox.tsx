'use client';

import { recipe, style, cx, type RecipeVariants } from '@cumulo/css';
import React, { useCallback, useState, useRef, useEffect } from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { renderIcon } from '../icons.js';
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
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '75%',
    height: '75%',
    flexShrink: 0,
    pointerEvents: 'none',
    selectors: {
      '& > svg': {
        width: '100%',
        height: '100%',
        display: 'block',
      },
    },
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
  intent = 'default',
  size = 'md',
  disabled = false,
  className,
  id,
  onChange,
  onCheckedChange,
  onIndeterminateChange,
  ref,
  ...props
}: CheckboxProps): React.JSX.Element {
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

  const classes = checkboxRecipe({
    checked: isChecked,
    disabled,
    intent,
    size,
  });

  return (
    <span className={cx(classes, className)}>
      <input
        ref={mergedRef}
        type="checkbox"
        id={id}
        checked={isChecked}
        disabled={disabled}
        onChange={handleChange}
        className={controlInput.className}
        aria-checked={isIndeterminate ? 'mixed' : isChecked}
        aria-invalid={intent === 'error' ? true : undefined}
        {...props}
      />
      {isIndeterminate ? (
        <span aria-hidden="true" className={iconStyle.className}>
          {renderIcon('indeterminate', DefaultIndeterminateIcon)}
        </span>
      ) : isChecked ? (
        <span aria-hidden="true" className={iconStyle.className}>
          {renderIcon('check', DefaultCheckIcon)}
        </span>
      ) : null}
    </span>
  );
}

Checkbox.displayName = 'Checkbox';

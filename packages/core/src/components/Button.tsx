import { recipe, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import { type ElementProps } from '../ElementProps.js';
import { allIntentStyles, sizes, focusRing } from '../intents.js';
import { Spinner } from './Spinner.js';

export const buttonTiming = `${vars.duration.fast} ${vars.ease.default}`;

export const buttonRecipe = recipe(
  {
    layer: 'components',
    extend: [allIntentStyles, sizes, focusRing],
    base: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: vars.spacing.xs,
      fontFamily: vars.font.sans,
      fontWeight: vars.font.weight.medium,
      borderRadius: vars.radius.control,
      whiteSpace: 'nowrap',
      borderWidth: vars.control.border.width,
      borderStyle: 'solid',
      borderColor: 'transparent',
      userSelect: 'none',
      transition: [
        `background-color ${buttonTiming}`,
        `color ${buttonTiming}`,
        `border-color ${buttonTiming}`,
        `box-shadow ${buttonTiming}`,
        `opacity ${buttonTiming}`,
        `transform ${buttonTiming}`,
      ].join(', '),
      willChange: 'transform',
      ':disabled': {
        opacity: 0.5,
        cursor: 'not-allowed',
        transform: 'none',
      },
      ':active': {
        transform: vars.control.active.transform,
      },
    },
    variants: {
      width: {
        auto: { width: 'auto' },
        full: { width: '100%' },
        square: {
          aspectRatio: '1 / 1',
        },
      },
      shape: {
        default: {},
        round: { borderRadius: vars.radius.full },
      },
    },
    compoundVariants: [
      {
        variants: { width: 'square', size: 'xs' },
        style: {
          width: vars.size.xs,
          paddingLeft: 0,
          paddingRight: 0,
        },
      },
      {
        variants: { width: 'square', size: 'sm' },
        style: {
          width: vars.size.sm,
          paddingLeft: 0,
          paddingRight: 0,
        },
      },
      {
        variants: { width: 'square', size: 'md' },
        style: {
          width: vars.size.md,
          paddingLeft: 0,
          paddingRight: 0,
        },
      },
      {
        variants: { width: 'square', size: 'lg' },
        style: {
          width: vars.size.lg,
          paddingLeft: 0,
          paddingRight: 0,
        },
      },
      {
        variants: { width: 'square', size: 'xl' },
        style: {
          width: vars.size.xl,
          paddingLeft: 0,
          paddingRight: 0,
        },
      },
    ],
    defaultVariants: {
      variant: 'primary',
      intent: 'primary',
      size: 'md',
      width: 'auto',
      shape: 'default',
    },
  },
  'btn',
);

export type ButtonVariants = RecipeVariants<typeof buttonRecipe>;

export interface ButtonProps extends ElementProps<HTMLButtonElement> {
  /**
   * Visual style variant.
   * @default 'primary'
   */
  variant?: ButtonVariants['variant'];
  /**
   * Semantic color intent.
   * @default 'primary'
   */
  intent?: ButtonVariants['intent'];
  /**
   * Control size scale.
   * @default 'md'
   */
  size?: ButtonVariants['size'];
  /**
   * Button width behavior.
   * @default 'auto'
   */
  width?: ButtonVariants['width'];
  /**
   * Corner shape.
   * @default 'default'
   */
  shape?: ButtonVariants['shape'];
  /**
   * Disables user interaction and applies disabled styling.
   * @default false
   */
  disabled?: boolean;
  /**
   * Displays an inline loading spinner and disables user interaction while setting `aria-busy="true"`.
   * @default false
   */
  loading?: boolean;
  /** Optional icon element rendered alongside the button label. */
  icon?: React.ReactNode;
  /**
   * Placement of the `icon` relative to `children`.
   * @default 'start'
   */
  iconPosition?: 'start' | 'end';
  /** Button label or contents. */
  children?: React.ReactNode;
}

export function Button({
  variant = 'primary',
  intent = 'primary',
  size = 'md',
  width = 'auto',
  shape = 'default',
  disabled,
  loading = false,
  icon,
  iconPosition = 'start',
  className,
  children,
  ref,
  ...props
}: ButtonProps): React.JSX.Element {
  const classes = buttonRecipe({ variant, intent, size, width, shape });
  const isDisabled = disabled || loading;
  const resolvedIcon = loading ? <Spinner size="inherit" aria-hidden="true" /> : icon;

  return (
    <button
      ref={ref}
      disabled={isDisabled}
      aria-busy={loading ? true : undefined}
      className={cx(classes, className)}
      {...props}
    >
      {resolvedIcon && iconPosition === 'start' ? resolvedIcon : null}
      {children}
      {resolvedIcon && iconPosition === 'end' ? resolvedIcon : null}
    </button>
  );
}

Button.displayName = 'Button';

'use client';

import { cx } from '@cumulo/css';
import React, { useCallback } from 'react';

import { type ElementProps } from '../ElementProps.js';
import { buttonRecipe, type ButtonBaseProps, type ButtonVariants } from './button/buttonRecipe.js';
import { Spinner } from './Spinner.js';

export { buttonRecipe, type ButtonBaseProps, type ButtonVariants };

export interface ButtonProps extends ElementProps<HTMLButtonElement>, ButtonBaseProps {}

export function Button({
  variant,
  intent,
  size,
  width,
  shape,
  disabled,
  loading = false,
  icon,
  iconPosition = 'start',
  className,
  children,
  onClick,
  onKeyDown,
  onAuxClick,
  ref,
  ...props
}: ButtonProps): React.JSX.Element {
  const classes = buttonRecipe({ variant, intent, size, width, shape });
  const resolvedIcon = loading ? <Spinner size="inherit" aria-hidden="true" /> : icon;

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>): void => {
      if (loading) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onClick?.(event);
    },
    [loading, onClick],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>): void => {
      if (loading && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onKeyDown?.(event);
    },
    [loading, onKeyDown],
  );

  const handleAuxClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>): void => {
      if (loading) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onAuxClick?.(event);
    },
    [loading, onAuxClick],
  );

  return (
    <button
      ref={ref}
      {...props}
      className={cx(classes, className)}
      disabled={disabled}
      aria-disabled={loading && !disabled ? true : props['aria-disabled']}
      aria-busy={loading ? true : props['aria-busy']}
      onClick={loading || onClick ? handleClick : undefined}
      onKeyDown={loading || onKeyDown ? handleKeyDown : undefined}
      onAuxClick={loading || onAuxClick ? handleAuxClick : undefined}
    >
      {resolvedIcon && iconPosition === 'start' ? resolvedIcon : null}
      {children}
      {resolvedIcon && iconPosition === 'end' ? resolvedIcon : null}
    </button>
  );
}

Button.displayName = 'Button';

/**
 * Returns `{ type: 'button' }` when a trigger's `render` is a `<button>` element or `<Button />`,
 * so custom button renders never default to `type="submit"` inside forms. An explicit `type` on
 * the render element still wins because element props override base props.
 */
export function buttonTypeProps(render: unknown): { type?: 'button' } {
  if (render === 'button') return { type: 'button' };
  if (React.isValidElement(render) && (render.type === 'button' || render.type === Button)) {
    return { type: 'button' };
  }
  return {};
}

/**
 * Computes native `type` / `disabled` and link-stripping (`href` / `download`) attributes
 * for polymorphic `render` buttons and menu items.
 */
export function buttonRenderAttrs(
  render: unknown,
  disabled: boolean,
): {
  type?: 'button';
  disabled?: boolean;
  href?: undefined;
  download?: undefined;
} {
  const resolvedButtonType = buttonTypeProps(render);
  const buttonAttrs: { type?: 'button'; disabled?: boolean } =
    render === undefined
      ? { type: 'button', disabled }
      : resolvedButtonType.type === 'button'
        ? { ...resolvedButtonType, disabled: disabled || undefined }
        : resolvedButtonType;
  return disabled ? { ...buttonAttrs, href: undefined, download: undefined } : buttonAttrs;
}

export {
  ButtonAnchor,
  buttonAnchorRecipe,
  type ButtonAnchorProps,
  type ButtonAnchorRenderProps,
} from './ButtonAnchor.js';

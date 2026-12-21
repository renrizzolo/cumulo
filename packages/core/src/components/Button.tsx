import { cx } from '@cumulo/css';
import React from 'react';

import { type ElementProps } from '../ElementProps.js';
import { ButtonLoading } from './button/ButtonLoading.js';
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
  loading,
  icon,
  iconPosition = 'start',
  className,
  children,
  ref,
  ...props
}: ButtonProps): React.JSX.Element {
  const classes = buttonRecipe({ variant, intent, size, width, shape });
  const resolvedIcon = loading ? <Spinner size="inherit" aria-hidden="true" /> : icon;

  const content = (
    <>
      {resolvedIcon && iconPosition === 'start' ? resolvedIcon : null}
      {children}
      {resolvedIcon && iconPosition === 'end' ? resolvedIcon : null}
    </>
  );

  if (loading !== undefined) {
    return (
      <ButtonLoading
        ref={ref}
        loading={loading}
        disabled={disabled}
        className={cx(classes, className)}
        {...props}
      >
        {content}
      </ButtonLoading>
    );
  }

  return (
    <button ref={ref} className={cx(classes, className)} disabled={disabled} {...props}>
      {content}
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

export {
  ButtonAnchor,
  buttonAnchorRecipe,
  type ButtonAnchorProps,
  type ButtonAnchorRenderProps,
} from './ButtonAnchor.js';

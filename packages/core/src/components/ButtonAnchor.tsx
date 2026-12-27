'use client';

import { recipe, cx } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import { type ElementProps } from '../ElementProps.js';
import { useRender, type RenderProp } from '../hooks/useRender.js';
import { buttonRecipe, type ButtonBaseProps } from './button/buttonRecipe.js';
import { Spinner } from './Spinner.js';

export const buttonAnchorRecipe = recipe(
  {
    layer: 'components',
    extend: [buttonRecipe],
    base: {
      textDecoration: 'none',
      selectors: {
        '&[aria-disabled="true"]': {
          opacity: vars.disabled.opacity,
          cursor: 'not-allowed',
          transform: 'none',
        },
      },
    },
  },
  'btn-anchor',
);

export interface ButtonAnchorRenderProps extends ElementProps<HTMLAnchorElement> {
  /** Anchor `rel` attribute (e.g. `'noopener noreferrer'`). */
  rel?: string;
}

export interface ButtonAnchorProps extends ElementProps<HTMLAnchorElement>, ButtonBaseProps {
  /**
   * Custom render prop for polymorphic anchor buttons (e.g. router links):
   * an intrinsic HTML tag name, a React element to clone with merged props,
   * or a function `(props) => ReactElement`.
   */
  render?: RenderProp<ButtonAnchorRenderProps>;
  /**
   * Opens the link in a new tab with `target="_blank"` and `rel="noopener noreferrer"`.
   * @default false
   */
  external?: boolean;
  rel?: ButtonAnchorRenderProps['rel'];
}

const DISABLED_ANCHOR_BASE_WINS: readonly string[] = [
  'role',
  'href',
  'download',
  'aria-disabled',
  'tabIndex',
  'onAuxClick',
];

function blockAuxClick(event: React.MouseEvent<HTMLAnchorElement>): void {
  event.preventDefault();
  event.stopPropagation();
}

// Disabled state is authoritative: it overrides user props and render-element props.
const DISABLED_ANCHOR_OVERRIDES: ButtonAnchorRenderProps = {
  role: 'link',
  href: undefined,
  download: undefined,
  onAuxClick: blockAuxClick,
};

function defaultAnchorRender(props: ButtonAnchorRenderProps): React.JSX.Element {
  return <a {...props}>{props.children}</a>;
}

export function ButtonAnchor({
  render,
  variant,
  intent,
  size,
  width,
  shape,
  disabled,
  loading = false,
  icon,
  iconPosition = 'start',
  external = false,
  href,
  target,
  rel,
  download,
  className,
  children,
  ref,
  onClick,
  tabIndex,
  ...props
}: ButtonAnchorProps): React.JSX.Element {
  const classes = buttonAnchorRecipe({ variant, intent, size, width, shape });
  const isDisabled = disabled || loading;
  const resolvedIcon = loading ? <Spinner size="inherit" aria-hidden="true" /> : icon;
  const resolvedTarget = target ?? (external ? '_blank' : undefined);
  const resolvedRel = rel ?? (external ? 'noopener noreferrer' : undefined);

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>): void => {
    if (isDisabled) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onClick?.(event);
  };

  const content = resolvedIcon ? (
    <>
      {iconPosition === 'start' ? resolvedIcon : null}
      {children}
      {iconPosition === 'end' ? resolvedIcon : null}
    </>
  ) : (
    children
  );

  const resolvedHref = isDisabled ? undefined : href;
  const renderProps: ButtonAnchorRenderProps = {
    ...props,
    ref,
    ...(resolvedHref !== undefined ? { href: resolvedHref } : undefined),
    ...(resolvedTarget !== undefined ? { target: resolvedTarget } : undefined),
    ...(resolvedRel !== undefined ? { rel: resolvedRel } : undefined),
    ...(!isDisabled && download !== undefined ? { download } : undefined),
    'aria-disabled': isDisabled || undefined,
    'aria-busy': loading ? true : undefined,
    tabIndex: isDisabled ? -1 : tabIndex,
    className: cx(classes, className),
    onClick: isDisabled || onClick ? handleClick : undefined,
    children: content,
    ...(isDisabled ? DISABLED_ANCHOR_OVERRIDES : undefined),
  };

  return useRender({
    render,
    props: renderProps,
    defaultRender: defaultAnchorRender,
    eventHandlerOrder: isDisabled ? 'base-first' : 'element-first',
    baseWins: isDisabled ? DISABLED_ANCHOR_BASE_WINS : undefined,
  });
}

ButtonAnchor.displayName = 'ButtonAnchor';

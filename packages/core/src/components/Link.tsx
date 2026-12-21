'use client';

import { recipe, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { useRender, type RenderProp } from '../hooks/useRender.js';
import { focusRing } from '../intents.js';
import { textSharedRecipe } from '../typography.js';
import { VisuallyHidden } from './VisuallyHidden.js';

const linkRecipe = recipe(
  {
    layer: 'components',
    extend: [focusRing, textSharedRecipe],
    base: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: vars.spacing['3xs'],
      cursor: 'pointer',
      borderRadius: vars.radius.md,
      transition: `color ${vars.duration.fast} ${vars.ease.default}, text-decoration-color ${vars.duration.fast} ${vars.ease.default}`,
    },
    variants: {
      variant: {
        default: {
          color: vars.primary['600'],
          textDecoration: 'underline',
          textUnderlineOffset: '0.2em',
          ':hover': {
            color: vars.primary['700'],
          },
        },
        subtle: {
          color: vars.surface.muted,
          textDecoration: 'none',
          ':hover': {
            color: vars.surface.fg,
            textDecoration: 'underline',
            textUnderlineOffset: '0.2em',
          },
        },
        plain: {
          color: 'inherit',
          textDecoration: 'none',
          ':hover': {
            color: vars.primary['600'],
          },
        },
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
  'link',
);

export type LinkVariants = RecipeVariants<typeof linkRecipe>;

export type LinkRenderProps = ElementProps<HTMLAnchorElement>;

export interface LinkProps extends ElementProps<HTMLAnchorElement> {
  /**
   * Visual underline and color variant.
   * @default 'default'
   */
  variant?: LinkVariants['variant'];
  /** Font weight token. */
  weight?: LinkVariants['weight'];
  /**
   * Opens the link in a new tab with `target="_blank"` and `rel="noopener noreferrer"`.
   * @default false
   */
  external?: boolean;
  /**
   * Custom render prop for polymorphic links (e.g. router links):
   * an intrinsic HTML tag name, a React element to clone with merged props,
   * or a function `(props) => ReactElement`.
   */
  render?: RenderProp<LinkRenderProps>;
}

function defaultLinkRender(props: LinkRenderProps): React.JSX.Element {
  return <a {...props}>{props.children}</a>;
}

export function Link({
  render,
  variant = 'default',
  weight,
  external = false,
  target,
  rel,
  className,
  children,
  ref,
  ...props
}: LinkProps): React.JSX.Element {
  const classes = linkRecipe({ variant, weight });
  const resolvedTarget = target ?? (external ? '_blank' : undefined);
  const resolvedRel = rel ?? (external ? 'noopener noreferrer' : undefined);

  const resolvedChildren = external ? (
    <>
      {children} <VisuallyHidden>(opens in new tab)</VisuallyHidden>
    </>
  ) : (
    children
  );

  const renderProps: LinkRenderProps = {
    ...props,
    ref,
    target: resolvedTarget,
    rel: resolvedRel,
    className: cx(classes, className),
    children: resolvedChildren,
  };

  return useRender({
    render,
    props: renderProps,
    defaultRender: defaultLinkRender,
  });
}

Link.displayName = 'Link';

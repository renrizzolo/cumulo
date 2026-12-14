import { cx, recipe, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { renderIcon, type IconComponent, type IconName } from '../icons.js';

const iconRecipe = recipe(
  {
    layer: 'components',
    base: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      lineHeight: vars.line.height.none,
      verticalAlign: 'middle',
      selectors: {
        '& > svg': {
          width: '100%',
          height: '100%',
          display: 'block',
          flexShrink: 0,
        },
      },
    },
    variants: {
      size: {
        inherit: {
          width: '1em',
          height: '1em',
        },
        '2xs': {
          width: vars.size['4xs'],
          height: vars.size['4xs'],
        },
        xs: {
          width: vars.size['3xs'],
          height: vars.size['3xs'],
        },
        sm: {
          width: vars.size['2xs'],
          height: vars.size['2xs'],
        },
        md: {
          width: vars.size.xs,
          height: vars.size.xs,
        },
        lg: {
          width: vars.size.sm,
          height: vars.size.sm,
        },
        xl: {
          width: vars.size.md,
          height: vars.size.md,
        },
      },
      color: {
        inherit: { color: 'currentColor' },
        default: { color: vars.surface.fg },
        muted: { color: vars.surface.muted },
        subtle: { color: vars.surface.subtle },
        primary: { color: vars.primary['600'] },
        success: { color: vars.success['600'] },
        warning: { color: vars.warning['600'] },
        error: { color: vars.error['600'] },
        info: { color: vars.info['600'] },
      },
    },
    defaultVariants: {
      size: 'inherit',
      color: 'inherit',
    },
  },
  'icon',
);

export type IconVariants = RecipeVariants<typeof iconRecipe>;

export interface IconBaseProps extends Omit<ElementProps<HTMLSpanElement>, 'children'> {
  /**
   * Size scale of the icon. Use `'inherit'` to match the surrounding `1em` font size.
   * @default 'inherit'
   */
  size?: IconVariants['size'];
  /**
   * Semantic foreground color token.
   * @default 'inherit'
   */
  color?: IconVariants['color'];
  /**
   * Accessible label for standalone meaningful icons. Sets `role="img"` and `aria-label`.
   * When omitted, the icon is treated as decorative (`aria-hidden="true"`).
   */
  label?: string;
}

export interface IconNamedProps {
  /**
   * Semantic icon name registered via `registerIcons()`.
   */
  name: IconName;
  /**
   * Optional fallback component rendered when `name` is not registered.
   */
  fallback?: IconComponent;
  children?: never;
}

export interface IconWrapperProps {
  /**
   * Custom icon element (e.g. from Heroicons, Lucide, Phosphor, or inline `<svg>`).
   */
  children: React.ReactNode;
  name?: never;
  fallback?: never;
}

export type IconProps = IconBaseProps & (IconNamedProps | IconWrapperProps);

/**
 * Lightweight, library-agnostic icon wrapper supporting both registered semantic icon names
 * (`<Icon name="close" />`) and arbitrary icon children (`<Icon size="xs"><MySvg /></Icon>`).
 */
export function Icon({
  size = 'inherit',
  color = 'inherit',
  label,
  name,
  fallback,
  children,
  className,
  role,
  'aria-hidden': ariaHidden,
  'aria-label': ariaLabel,
  ref,
  ...props
}: IconProps): React.JSX.Element | null {
  let content: React.ReactNode = children;

  if (name !== undefined) {
    const rendered = renderIcon(name, fallback);
    if (!rendered) {
      return null;
    }
    content = rendered;
  }

  const resolvedLabel = label ?? ariaLabel;
  const isDecorative = resolvedLabel === undefined;

  return (
    <span
      ref={ref}
      role={isDecorative ? role : (role ?? 'img')}
      aria-label={resolvedLabel}
      aria-hidden={isDecorative ? (ariaHidden ?? true) : ariaHidden}
      className={cx(iconRecipe({ size, color }), className)}
      {...props}
    >
      {content}
    </span>
  );
}

Icon.displayName = 'Icon';

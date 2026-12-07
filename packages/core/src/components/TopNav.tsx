'use client';

import { createThemeContract, cx, recipe, style, type RecipeVariants } from '@cumulo/css';
import React, { useCallback, useId, useMemo } from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import {
  appFrameContract,
  useOptionalAppFrame,
  useRegisterSkipLink,
  useSyncSlotHeight,
} from '../hooks/useAppFrame.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { focusRing } from '../intents.js';
import { borderBottomStyles, translucentStyles } from '../layout.js';
import { Divider, type DividerProps } from './Divider.js';

export const topNavContract = createThemeContract(
  {
    height: null,
    paddingInline: null,
    gap: null,
  },
  'top-nav',
);

const topNavRecipe = recipe(
  {
    layer: 'components',
    extend: [borderBottomStyles, translucentStyles],
    base: {
      display: 'grid',
      gridTemplateAreas: '"start middle end"',
      gridTemplateColumns: 'auto minmax(0, 1fr) auto',
      alignItems: 'center',
      width: '100%',
      boxSizing: 'border-box',
      backgroundColor: vars.surface.bg.DEFAULT,
      color: vars.surface.fg,
      zIndex: 25,
      containerType: 'inline-size',
      ...topNavContract.$set({
        height: vars.size.xl,
        paddingInline: vars.spacing.sm,
        gap: vars.spacing.sm,
      }),
      minHeight: topNavContract.height,
      paddingInline: topNavContract.paddingInline,
      columnGap: topNavContract.gap,
      ':focus': {
        outline: 'none',
      },
      selectors: {
        '[data-app-frame="true"] > &': {
          gridArea: 'top-nav',
        },
        '[data-app-frame="true"]:not([data-height="auto"]) > &': {
          position: 'relative',
          top: 'auto',
        },
      },
    },
    variants: {
      sticky: {
        true: {
          position: 'sticky',
          top: appFrameContract.bannerHeight,
        },
        false: {
          position: 'relative',
        },
      },
    },
    defaultVariants: {
      bordered: true,
      sticky: false,
      translucent: false,
    },
  },
  'top-nav',
);

type TopNavRootVariants = RecipeVariants<typeof topNavRecipe>;
type TopNavLevel = 0 | 1 | 2;
type TopNavTag = 'header' | 'div' | 'nav';

interface TopNavRootProps extends ElementProps<HTMLElement> {
  /**
   * Semantic HTML tag for the top navigation landmark.
   * @default 'header'
   */
  as?: TopNavTag;
  /**
   * Explicit height override in pixels or CSS length (defaults to `vars.size.xl` / `56px`).
   */
  height?: number | string;
  /**
   * Draws a 1px bottom divider border.
   * @default true
   */
  bordered?: TopNavRootVariants['bordered'];
  /**
   * Pins the top navigation to the top edge (below any `AppFrame.Banner`).
   * Defaults to `true` when rendered inside `AppFrame.Root`, `false` standalone.
   */
  sticky?: TopNavRootVariants['sticky'];
  /**
   * Applies a translucent frosted-glass surface behind scrolling content.
   * @default false
   */
  translucent?: TopNavRootVariants['translucent'];
  /**
   * Surface elevation level (`0 | 1 | 2`).
   */
  level?: TopNavLevel;
  /**
   * Accessible label used by `AppFrame.Root`'s skip links bar.
   * @default 'Top navigation'
   */
  skipLinkLabel?: string;
  children?: React.ReactNode;
}

/**
 * Top-level horizontal navigation bar. When rendered as a direct child of `AppFrame.Root`,
 * slots into the `top-nav` grid area, sticks below any `AppFrame.Banner`, and automatically
 * coordinates its height with `Sidebar`, `SidePanel`, and `AppFrame.StickyHeader`.
 */
function TopNavRoot({
  as: Component = 'header',
  height,
  bordered = true,
  sticky: stickyProp,
  translucent = false,
  level,
  skipLinkLabel = 'Top navigation',
  id: providedId,
  className,
  style: styleProp,
  children,
  ref,
  ...props
}: TopNavRootProps): React.JSX.Element {
  const appFrame = useOptionalAppFrame();
  const generatedId = useId();
  const id = providedId ?? `top-nav-${generatedId}`;
  const isSticky =
    stickyProp !== undefined ? stickyProp === true || stickyProp === 'true' : appFrame !== null;
  const heightRef = useSyncSlotHeight<HTMLElement>(appFrameContract.topNavHeight, height, isSticky);
  const mergedRef = useMergeRefs(ref, heightRef);

  const isSkipTarget = useRegisterSkipLink({
    id,
    label: skipLinkLabel,
    order: 1,
    enabled: Boolean(skipLinkLabel),
  });

  const heightCss = typeof height === 'number' ? `${height}px` : height;

  const customStyle = useMemo((): React.CSSProperties | undefined => {
    if (!heightCss && !styleProp) return undefined;
    return {
      ...(heightCss ? topNavContract.$set({ height: heightCss }) : {}),
      ...styleProp,
    };
  }, [heightCss, styleProp]);

  const classes = cx(
    level !== undefined && `surface-${level}`,
    topNavRecipe({ bordered, sticky: isSticky, translucent }),
    className,
  );

  return React.createElement(
    Component,
    {
      ref: mergedRef,
      id,
      tabIndex: props.tabIndex ?? (isSkipTarget ? -1 : undefined),
      'data-part': 'top-nav',
      'data-sticky': isSticky ? 'true' : 'false',
      style: customStyle,
      className: classes,
      ...props,
    },
    children,
  );
}

TopNavRoot.displayName = 'TopNav.Root';

/* -------------------------------------------------------------------------------------------------
 * TopNav.Start
 * -----------------------------------------------------------------------------------------------*/

const topNavStartStyle = style(
  {
    gridArea: 'start',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: vars.spacing.xs,
    minWidth: 0,
  },
  { prefix: 'top-nav-start', layer: 'components' },
);

interface TopNavStartProps extends ElementProps<HTMLDivElement> {
  /**
   * Dedicated leading slot for `<Sidebar.Toggle />` or a mobile drawer trigger.
   */
  sideNavToggle?: React.ReactNode;
  children?: React.ReactNode;
}

/**
 * Leading (inline-start) zone of `TopNav.Root`. Typically holds a sidebar toggle, brand mark,
 * and primary navigation items.
 */
function TopNavStart({
  sideNavToggle,
  className,
  children,
  ref,
  ...props
}: TopNavStartProps): React.JSX.Element {
  return (
    <div
      ref={ref}
      data-part="top-nav-start"
      className={cx(topNavStartStyle.className, className)}
      {...props}
    >
      {sideNavToggle}
      {children}
    </div>
  );
}

TopNavStart.displayName = 'TopNav.Start';

/* -------------------------------------------------------------------------------------------------
 * TopNav.Middle
 * -----------------------------------------------------------------------------------------------*/

const topNavMiddleRecipe = recipe(
  {
    layer: 'components',
    base: {
      gridArea: 'middle',
      display: 'flex',
      alignItems: 'center',
      gap: vars.spacing.xs,
      minWidth: 0,
      width: '100%',
      justifySelf: 'center',
    },
    variants: {
      align: {
        start: { justifyContent: 'flex-start' },
        center: { justifyContent: 'center' },
        end: { justifyContent: 'flex-end' },
      },
    },
    defaultVariants: {
      align: 'center',
    },
  },
  'top-nav-middle',
);

type TopNavMiddleVariants = RecipeVariants<typeof topNavMiddleRecipe>;

interface TopNavMiddleProps extends ElementProps<HTMLDivElement> {
  /**
   * Horizontal alignment of children inside the middle zone.
   * @default 'center'
   */
  align?: TopNavMiddleVariants['align'];
  /**
   * Optional maximum width for the middle zone (e.g. `'560px'` for a centered search bar).
   */
  maxWidth?: string;
  children?: React.ReactNode;
}

/**
 * Center zone of `TopNav.Root`. Commonly holds global search inputs, breadcrumbs, or quick-create actions.
 */
function TopNavMiddle({
  align = 'center',
  maxWidth,
  className,
  style: styleProp,
  children,
  ref,
  ...props
}: TopNavMiddleProps): React.JSX.Element {
  const customStyle = useMemo((): React.CSSProperties | undefined => {
    if (!maxWidth && !styleProp) return undefined;
    return {
      ...(maxWidth ? { maxWidth } : {}),
      ...styleProp,
    };
  }, [maxWidth, styleProp]);

  return (
    <div
      ref={ref}
      data-part="top-nav-middle"
      style={customStyle}
      className={cx(topNavMiddleRecipe({ align }), className)}
      {...props}
    >
      {children}
    </div>
  );
}

TopNavMiddle.displayName = 'TopNav.Middle';

/* -------------------------------------------------------------------------------------------------
 * TopNav.End
 * -----------------------------------------------------------------------------------------------*/

const topNavEndStyle = style(
  {
    gridArea: 'end',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: vars.spacing['2xs'],
    flexShrink: 0,
  },
  { prefix: 'top-nav-end', layer: 'components' },
);

interface TopNavEndProps extends ElementProps<HTMLDivElement> {
  children?: React.ReactNode;
}

/**
 * Trailing (inline-end) zone of `TopNav.Root`. Commonly holds notifications, panel toggles,
 * theme switchers, and user profile menus.
 */
function TopNavEnd({ className, children, ref, ...props }: TopNavEndProps): React.JSX.Element {
  return (
    <div
      ref={ref}
      data-part="top-nav-end"
      className={cx(topNavEndStyle.className, className)}
      {...props}
    >
      {children}
    </div>
  );
}

TopNavEnd.displayName = 'TopNav.End';

/* -------------------------------------------------------------------------------------------------
 * TopNav.Brand
 * -----------------------------------------------------------------------------------------------*/

const topNavBrandStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    gap: vars.spacing.xs,
    color: vars.surface.fg,
    fontFamily: vars.font.sans,
    fontSize: vars.font.size.sm,
    fontWeight: vars.font.weight.semibold,
    textDecoration: 'none',
    whiteSpace: 'nowrap',
    flexShrink: 0,
    borderRadius: vars.radius.md,
    paddingInline: vars.spacing['2xs'],
    minHeight: vars.size.sm,
  },
  { prefix: 'top-nav-brand', layer: 'components' },
);

interface TopNavBrandProps extends ElementProps<HTMLElement> {
  /** Optional leading icon or logo mark. */
  icon?: React.ReactNode;
  /** Renders an anchor element when provided. */
  href?: string;
  /** Route destination when using a router link via `as`. */
  to?: string;
  /** Custom element or router Link component. */
  as?: React.ElementType;
  children?: React.ReactNode;
}

/**
 * Brand logo and product title slot inside `TopNav.Start`.
 */
function TopNavBrand({
  icon,
  href,
  to,
  as: CustomComponent,
  className,
  children,
  ref,
  ...props
}: TopNavBrandProps): React.JSX.Element {
  const Component = CustomComponent ?? (href || to ? 'a' : 'div');
  const isInteractive = Component === 'a' || CustomComponent !== undefined;
  const resolvedHref = CustomComponent ? href : (href ?? to);
  const resolvedTo = CustomComponent ? to : undefined;

  return React.createElement(
    Component,
    {
      ref,
      href: resolvedHref,
      to: resolvedTo,
      'data-part': 'top-nav-brand',
      className: cx(topNavBrandStyle.className, isInteractive && focusRing(), className),
      ...props,
    },
    <>
      {icon}
      {children}
    </>,
  );
}

TopNavBrand.displayName = 'TopNav.Brand';

/* -------------------------------------------------------------------------------------------------
 * TopNav.Nav
 * -----------------------------------------------------------------------------------------------*/

const topNavNavStyle = style(
  {
    display: 'flex',
    alignItems: 'center',
    gap: vars.spacing['2xs'],
    minWidth: 0,
  },
  { prefix: 'top-nav-nav', layer: 'components' },
);

interface TopNavNavProps extends ElementProps<HTMLElement> {
  /**
   * Accessible label for the navigation landmark.
   * @default 'Primary navigation'
   */
  'aria-label'?: string;
  children?: React.ReactNode;
}

/**
 * Horizontal `<nav>` container for `TopNav.Item` links and buttons.
 */
function TopNavNav({
  'aria-label': ariaLabel = 'Primary navigation',
  className,
  children,
  ref,
  ...props
}: TopNavNavProps): React.JSX.Element {
  return (
    <nav
      ref={ref}
      aria-label={ariaLabel}
      data-part="top-nav-nav"
      className={cx(topNavNavStyle.className, className)}
      {...props}
    >
      {children}
    </nav>
  );
}

TopNavNav.displayName = 'TopNav.Nav';

/* -------------------------------------------------------------------------------------------------
 * TopNav.Item
 * -----------------------------------------------------------------------------------------------*/

const topNavItemRecipe = recipe(
  {
    layer: 'components',
    extend: [focusRing],
    base: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: vars.spacing.xs,
      height: vars.size.sm,
      paddingInline: vars.spacing.sm,
      boxSizing: 'border-box',
      borderRadius: vars.radius.md,
      border: 'none',
      backgroundColor: 'transparent',
      color: vars.surface.fg,
      fontFamily: vars.font.sans,
      fontSize: vars.font.size.sm,
      fontWeight: vars.font.weight.medium,
      textDecoration: 'none',
      whiteSpace: 'nowrap',
      cursor: 'pointer',
      position: 'relative',
      flexShrink: 0,
      transition: `background-color ${vars.duration.fast} ${vars.ease.default}, color ${vars.duration.fast} ${vars.ease.default}`,
      ':hover': {
        backgroundColor: vars.surface.bg.x1,
      },
      selectors: {
        '&[data-active="true"]': {
          backgroundColor: vars.surface.bg.x1,
          color: vars.primary['600'],
          fontWeight: vars.font.weight.semibold,
        },
        '&[data-disabled="true"]': {
          opacity: 0.5,
          cursor: 'not-allowed',
          pointerEvents: 'none',
        },
      },
    },
  },
  'top-nav-item',
);

interface TopNavItemProps extends ElementProps<HTMLElement> {
  /** Leading icon element. */
  icon?: React.ReactNode;
  /** Visible item label (alternative to passing `children`). */
  label?: React.ReactNode;
  /** Optional trailing badge or counter. */
  badge?: React.ReactNode;
  /** Marks this item as the currently active route (`aria-current="page"`). */
  active?: boolean;
  /** Disables interaction on this item. */
  disabled?: boolean;
  /** Renders an anchor element when provided. */
  href?: string;
  /** Route destination when using a router link via `as`. */
  to?: string;
  /** Custom element or router Link component. */
  as?: React.ElementType;
  children?: React.ReactNode;
}

/**
 * Interactive horizontal navigation link or action button for `TopNav.Nav`.
 */
function TopNavItem({
  icon,
  label,
  badge,
  active = false,
  disabled = false,
  href,
  to,
  as: CustomComponent,
  onClick,
  tabIndex,
  className,
  children,
  ref,
  ...props
}: TopNavItemProps): React.JSX.Element {
  const Component = CustomComponent ?? (href || to ? 'a' : 'button');
  const isButton = Component === 'button';
  const resolvedHref = disabled ? undefined : CustomComponent ? href : (href ?? to);
  const resolvedTo = !disabled && CustomComponent ? to : undefined;

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLElement>): void => {
      if (disabled) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onClick?.(event);
    },
    [disabled, onClick],
  );

  const content = children ?? (
    <>
      {icon}
      {label}
      {badge}
    </>
  );

  return React.createElement(
    Component,
    {
      ref,
      href: resolvedHref,
      to: resolvedTo,
      type: isButton ? 'button' : undefined,
      disabled: isButton ? disabled : undefined,
      tabIndex: disabled && !isButton ? -1 : tabIndex,
      onClick: disabled || onClick ? handleClick : undefined,
      'data-part': 'top-nav-item',
      'data-active': active ? 'true' : 'false',
      'data-disabled': disabled ? 'true' : undefined,
      'aria-current': active ? 'page' : undefined,
      'aria-disabled': disabled || undefined,
      className: cx(topNavItemRecipe(), className),
      ...props,
    },
    content,
  );
}

TopNavItem.displayName = 'TopNav.Item';

/* -------------------------------------------------------------------------------------------------
 * TopNav.Divider
 * -----------------------------------------------------------------------------------------------*/

const topNavDividerStyle = style(
  {
    flexShrink: 0,
    selectors: {
      '&&': {
        height: vars.size['2xs'],
        alignSelf: 'center',
        marginInline: vars.spacing['2xs'],
      },
    },
  },
  { prefix: 'top-nav-divider', layer: 'components' },
);

interface TopNavDividerProps extends Omit<DividerProps, 'orientation' | 'aria-orientation'> {}

/**
 * Subtle vertical divider separating logical groups of items inside `TopNav`.
 */
function TopNavDivider({ className, ref, ...props }: TopNavDividerProps): React.JSX.Element {
  return (
    <Divider
      ref={ref}
      orientation="vertical"
      data-part="top-nav-divider"
      className={cx(topNavDividerStyle.className, className)}
      {...props}
    />
  );
}

TopNavDivider.displayName = 'TopNav.Divider';

export {
  TopNavRoot as Root,
  TopNavStart as Start,
  TopNavMiddle as Middle,
  TopNavEnd as End,
  TopNavBrand as Brand,
  TopNavNav as Nav,
  TopNavItem as Item,
  TopNavDivider as Divider,
};

export type {
  TopNavRootProps as RootProps,
  TopNavRootVariants as RootVariants,
  TopNavLevel,
  TopNavTag,
  TopNavStartProps as StartProps,
  TopNavMiddleProps as MiddleProps,
  TopNavMiddleVariants as MiddleVariants,
  TopNavEndProps as EndProps,
  TopNavBrandProps as BrandProps,
  TopNavNavProps as NavProps,
  TopNavItemProps as ItemProps,
  TopNavDividerProps as DividerProps,
};

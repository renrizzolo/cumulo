'use client';

import { createThemeContract, cx, recipe, style, type RecipeVariants } from '@cumulo/css';
import React, { useCallback, useId } from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { forcedColors, forcedColorsPresets } from '../forcedColors.js';
import {
  appFrameContract,
  SKIP_LINK_ORDER,
  useOptionalAppFrame,
  useRegisterSkipLink,
  useSyncSlotHeight,
  type SkipLinkTargetProps,
} from '../hooks/useAppFrame.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { useRender, type RenderProp } from '../hooks/useRender.js';
import { focusRing, focusRingStyles } from '../intents.js';
import { borderBottomStyles, translucentStyles } from '../layout.js';
import { buttonTypeProps } from './Button.js';
import { Divider, type DividerProps } from './Divider.js';
import { HStack } from './Stack.js';
import type { SurfaceLevel } from './Surface.js';

export const topNavContract = createThemeContract(
  {
    height: null,
    paddingInline: null,
    gap: null,
    middleMaxWidth: null,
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
      zIndex: vars.z.nav,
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
        '[data-app-frame="true"][data-contained="true"] > &': {
          position: 'relative',
          top: 'auto',
        },
      },
    },
    variants: {
      height: {
        sm: { minHeight: vars.size.sm },
        md: { minHeight: vars.size.md },
        lg: { minHeight: vars.size.lg },
        xl: { minHeight: vars.size.xl },
      },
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
type TopNavLevel = SurfaceLevel;
type TopNavTag = 'header' | 'div' | 'nav';

interface TopNavRootProps extends ElementProps<HTMLElement>, SkipLinkTargetProps {
  /**
   * Semantic HTML tag for the top navigation landmark.
   * @default 'header'
   */
  as?: TopNavTag;
  /**
   * Token height preset (`vars.size.*`). When omitted, uses `topNavContract.height` (default `vars.size.xl` / `56px`),
   * which can be customized via `style(topNavContract.$set({ height: '...' }))` or CSS variables.
   */
  height?: TopNavRootVariants['height'];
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
   * Surface elevation level.
   */
  level?: TopNavLevel;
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
  children,
  ref,
  ...props
}: TopNavRootProps): React.JSX.Element {
  const appFrame = useOptionalAppFrame();
  const generatedId = useId();
  const id = providedId ?? `top-nav-${generatedId}`;
  const isSticky =
    stickyProp !== undefined ? stickyProp === true || stickyProp === 'true' : appFrame !== null;
  const heightRef = useSyncSlotHeight<HTMLElement>(appFrameContract.topNavHeight, isSticky);
  const mergedRef = useMergeRefs(ref, heightRef);

  const isSkipTarget = useRegisterSkipLink({
    id,
    label: skipLinkLabel,
    order: SKIP_LINK_ORDER.topNav,
  });

  const classes = cx(
    level !== undefined && `surface-${level}`,
    topNavRecipe({ bordered, height, sticky: isSticky, translucent }),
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
    <HStack
      ref={ref}
      align="center"
      gap="xs"
      data-part="top-nav-start"
      className={cx(topNavStartStyle.className, className)}
      {...props}
    >
      {sideNavToggle}
      {children}
    </HStack>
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
      minWidth: 0,
      maxWidth: topNavContract.middleMaxWidth,
      justifySelf: 'center',
    },
    variants: {
      maxWidth: {
        xs: { maxWidth: '240px' },
        sm: { maxWidth: '320px' },
        md: { maxWidth: '480px' },
        lg: { maxWidth: vars.container.sm },
        full: { maxWidth: '100%' },
      },
    },
  },
  'top-nav-middle',
);

type TopNavMiddleAlign = 'start' | 'center' | 'end';
type TopNavMiddleVariants = RecipeVariants<typeof topNavMiddleRecipe> & {
  align?: TopNavMiddleAlign;
};

interface TopNavMiddleProps extends ElementProps<HTMLDivElement> {
  /**
   * Horizontal alignment of children inside the middle zone.
   * @default 'center'
   */
  align?: TopNavMiddleAlign;
  /**
   * Maximum width preset for the middle zone (e.g. `'sm'` for a compact search bar).
   * For custom lengths, override `topNavContract.middleMaxWidth` via CSS variables.
   */
  maxWidth?: TopNavMiddleVariants['maxWidth'];
  children?: React.ReactNode;
}

/**
 * Center zone of `TopNav.Root`. Commonly holds global search inputs, breadcrumbs, or quick-create actions.
 */
function TopNavMiddle({
  align = 'center',
  maxWidth,
  className,
  children,
  ref,
  ...props
}: TopNavMiddleProps): React.JSX.Element {
  return (
    <HStack
      ref={ref}
      align="center"
      justify={align}
      gap="xs"
      width="full"
      data-part="top-nav-middle"
      className={cx(topNavMiddleRecipe({ maxWidth }), className)}
      {...props}
    >
      {children}
    </HStack>
  );
}

TopNavMiddle.displayName = 'TopNav.Middle';

/* -------------------------------------------------------------------------------------------------
 * TopNav.End
 * -----------------------------------------------------------------------------------------------*/

const topNavEndStyle = style(
  {
    gridArea: 'end',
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
    <HStack
      ref={ref}
      align="center"
      justify="end"
      gap="2xs"
      flex="none"
      data-part="top-nav-end"
      className={cx(topNavEndStyle.className, className)}
      {...props}
    >
      {children}
    </HStack>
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

export interface TopNavBrandRenderProps extends Omit<ElementProps<HTMLElement>, 'ref'> {
  ref?: React.RefCallback<HTMLElement>;
  href?: string;
  'data-part'?: string;
}

function defaultTopNavBrandAnchorRender({
  ref,
  children,
  ...rest
}: TopNavBrandRenderProps): React.JSX.Element {
  return (
    <a ref={ref} {...rest}>
      {children}
    </a>
  );
}

function defaultTopNavBrandDivRender({
  ref,
  children,
  ...rest
}: TopNavBrandRenderProps): React.JSX.Element {
  return (
    <div ref={ref} {...rest}>
      {children}
    </div>
  );
}

interface TopNavBrandProps extends Omit<ElementProps<HTMLElement>, 'ref'> {
  /** Renders an anchor element when provided. */
  href?: string;
  /**
   * Custom render prop for polymorphic brand links (e.g. router links):
   * an intrinsic HTML tag name, a React element to clone with merged props,
   * or a function `(props) => ReactElement`.
   */
  render?: RenderProp<TopNavBrandRenderProps>;
  /** Optional leading icon or logo mark. */
  icon?: React.ReactNode;
  children?: React.ReactNode;
  ref?: React.Ref<HTMLElement>;
}

/**
 * Brand logo and product title slot inside `TopNav.Start`.
 */
function TopNavBrand({
  icon,
  href,
  render,
  className,
  children,
  ref,
  ...props
}: TopNavBrandProps): React.JSX.Element {
  const mergedRef = useMergeRefs<HTMLElement>(ref);
  const isInteractive = href !== undefined || render !== undefined;
  const hrefAttrs: { href?: string } = href !== undefined ? { href } : {};
  const renderProps: TopNavBrandRenderProps = {
    ...props,
    ref: mergedRef,
    ...hrefAttrs,
    'data-part': 'top-nav-brand',
    className: cx(topNavBrandStyle.className, isInteractive && focusRing(), className),
    children: (
      <>
        {icon}
        {children}
      </>
    ),
  };

  return useRender({
    render,
    props: renderProps,
    defaultRender:
      href !== undefined ? defaultTopNavBrandAnchorRender : defaultTopNavBrandDivRender,
  });
}

TopNavBrand.displayName = 'TopNav.Brand';

/* -------------------------------------------------------------------------------------------------
 * TopNav.Nav
 * -----------------------------------------------------------------------------------------------*/

const topNavNavStyle = style(
  {
    minWidth: 0,
  },
  { prefix: 'top-nav-nav', layer: 'components' },
);

interface TopNavNavProps extends ElementProps<HTMLElement> {
  /**
   * Accessible label for the navigation landmark.
   * @default 'Primary'
   */
  'aria-label'?: string;
  children?: React.ReactNode;
}

/**
 * Horizontal `<nav>` container for `TopNav.Item` links and buttons.
 */
function TopNavNav({
  'aria-label': ariaLabel = 'Primary',
  className,
  children,
  ref,
  ...props
}: TopNavNavProps): React.JSX.Element {
  return (
    <HStack
      as="nav"
      ref={ref}
      align="center"
      gap="2xs"
      aria-label={ariaLabel}
      data-part="top-nav-nav"
      className={cx(topNavNavStyle.className, className)}
      {...props}
    >
      {children}
    </HStack>
  );
}

TopNavNav.displayName = 'TopNav.Nav';

/* -------------------------------------------------------------------------------------------------
 * TopNav.Item
 * -----------------------------------------------------------------------------------------------*/

const topNavItemStyle = style(
  {
    ...focusRingStyles,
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
        ...forcedColors(forcedColorsPresets.highlightOutline),
      },
      '&[data-disabled="true"]': {
        opacity: vars.disabled.opacity,
        cursor: 'not-allowed',
        pointerEvents: 'none',
      },
    },
  },
  { prefix: 'top-nav-item', layer: 'components' },
);

export interface TopNavItemRenderProps extends Omit<ElementProps<HTMLElement>, 'ref'> {
  ref?: React.RefCallback<HTMLElement>;
  href?: string;
  type?: 'button';
  disabled?: boolean;
  'data-part'?: string;
  'data-active'?: string;
  'data-disabled'?: string;
}

function defaultTopNavItemAnchorRender({
  ref,
  children,
  ...rest
}: TopNavItemRenderProps): React.JSX.Element {
  return (
    <a ref={ref} {...rest}>
      {children}
    </a>
  );
}

function defaultTopNavItemButtonRender({
  ref,
  children,
  ...rest
}: TopNavItemRenderProps): React.JSX.Element {
  return (
    <button ref={ref} {...rest}>
      {children}
    </button>
  );
}

interface TopNavItemProps extends Omit<ElementProps<HTMLElement>, 'ref'> {
  /** Renders an anchor element when provided. */
  href?: string;
  /**
   * Custom render prop for polymorphic navigation items (e.g. router links):
   * an intrinsic HTML tag name, a React element to clone with merged props,
   * or a function `(props) => ReactElement`.
   */
  render?: RenderProp<TopNavItemRenderProps>;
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
  children?: React.ReactNode;
  ref?: React.Ref<HTMLElement>;
}

const TOPNAV_ITEM_BASE_WINS: readonly string[] = [
  'aria-current',
  'aria-disabled',
  'data-active',
  'data-disabled',
  'tabIndex',
  'disabled',
  'href',
];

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
  render,
  onClick,
  tabIndex,
  className,
  children,
  ref,
  ...props
}: TopNavItemProps): React.JSX.Element {
  const mergedRef = useMergeRefs<HTMLElement>(ref);
  const isDefaultAnchor = render === undefined && href !== undefined;
  const isDefaultButton = render === undefined && href === undefined;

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

  const hrefAttrs: { href?: string } = disabled
    ? { href: undefined }
    : href !== undefined
      ? { href }
      : {};
  const buttonAttrs: { type?: 'button'; disabled?: boolean } = isDefaultButton
    ? { type: 'button', disabled }
    : buttonTypeProps(render);
  const renderProps: TopNavItemRenderProps = {
    ...props,
    ref: mergedRef,
    ...hrefAttrs,
    ...buttonAttrs,
    tabIndex: disabled && !isDefaultButton ? -1 : tabIndex,
    onClick: disabled || onClick ? handleClick : undefined,
    'data-part': 'top-nav-item',
    'data-active': active ? 'true' : 'false',
    'data-disabled': disabled ? 'true' : undefined,
    'aria-current': active ? 'page' : undefined,
    'aria-disabled': disabled || undefined,
    className: cx(topNavItemStyle.className, className),
    children: content,
  };

  return useRender({
    render,
    props: renderProps,
    eventHandlerOrder: disabled ? 'base-first' : 'element-first',
    baseWins: disabled ? TOPNAV_ITEM_BASE_WINS : ['aria-current', 'data-active'],
    defaultRender: isDefaultAnchor ? defaultTopNavItemAnchorRender : defaultTopNavItemButtonRender,
  });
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

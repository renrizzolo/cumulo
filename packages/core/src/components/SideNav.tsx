'use client';

import { recipe, style, cx, createThemeContract, createTheme } from '@cumulo/css';
import React, { use, useEffect } from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { useRender, type RenderProp } from '../hooks/useRender.js';
import { focusRing, focusRingStyles } from '../intents.js';
import { buttonTypeProps } from './Button.js';
import * as Collapsible from './Collapsible.js';
import { useCollapsible } from './Collapsible.js';
import { Icon } from './Icon.js';
import { SidebarContext } from './Sidebar.js';
import * as Tooltip from './Tooltip.js';

export const sideNavContract = createThemeContract(
  {
    itemPadding: null,
    itemRadius: null,
    itemSize: null,
  },
  'sidenav',
);

const sideNavTheme = createTheme(
  sideNavContract,
  {
    itemPadding: vars.spacing.xs,
    itemRadius: vars.radius.md,
    itemSize: vars.size.sm,
  },
  { layer: 'components' },
);

const sideNavStyle = style(
  {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    gap: vars.spacing['2xs'],
    // clip with margin so that box shadow focus rings aren't hidden.
    // we clip this so that when width transitions below the minimum width of the side nav items,
    // it doesn't introduce a horizontal scrollbar
    overflow: 'clip',
    overflowClipMargin: '6px',
    selectors: {
      '&, & *': {
        '@media': {
          '(prefers-reduced-motion: reduce)': {
            transition: 'none',
          },
        },
      },
    },
  },
  { layer: 'components' },
);

interface SideNavProps extends ElementProps<HTMLElement> {
  'aria-label'?: string;
  children?: React.ReactNode;
}

function SideNavRoot({
  'aria-label': ariaLabel = 'Sidebar',
  className,
  children,
  ref,
  ...props
}: SideNavProps): React.JSX.Element {
  return (
    <nav
      ref={ref}
      aria-label={ariaLabel}
      className={cx(sideNavStyle.className, sideNavTheme.className, className)}
      {...props}
    >
      {children}
    </nav>
  );
}

SideNavRoot.displayName = 'SideNav.Root';

/* -------------------------------------------------------------------------------------------------
 * SideNavItem
 * -----------------------------------------------------------------------------------------------*/

const collapsedSelector = '[data-visually-collapsed="true"] &';

const sideNavItemRecipe = recipe(
  {
    layer: 'components',
    extend: [focusRing],
    base: {
      display: 'flex',
      alignItems: 'center',
      gap: vars.spacing.xs,
      width: '100%',
      height: sideNavContract.itemSize,
      minWidth: sideNavContract.itemSize,
      boxSizing: 'border-box',
      paddingInline: sideNavContract.itemPadding,
      borderRadius: sideNavContract.itemRadius,
      fontSize: vars.font.size.sm,
      fontWeight: vars.font.weight.normal,
      fontFamily: vars.font.sans,
      color: vars.surface.fg,
      backgroundColor: 'transparent',
      border: 'none',
      cursor: 'pointer',
      textAlign: 'left',
      textDecoration: 'none',
      transition: `background-color ${vars.duration.fast} ${vars.ease.default}, color ${vars.duration.fast} ${vars.ease.default}`,
      position: 'relative',
      ':hover': {
        backgroundColor: vars.surface.secondary.DEFAULT,
      },
      selectors: {
        '&[data-active="true"]': {
          backgroundColor: vars.surface.secondary.DEFAULT,
          color: vars.primary['600'],
          fontWeight: vars.font.weight.semibold,
        },
        '&[data-disabled="true"]': {
          opacity: vars.disabled.opacity,
          cursor: 'not-allowed',
          pointerEvents: 'none',
        },
      },
    },
  },
  'sidenav-item',
);

const itemIconStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: sideNavContract.itemSize,
    height: sideNavContract.itemSize,
    marginInlineStart: `calc(-1 * ${sideNavContract.itemPadding})`,
    flexShrink: 0,
    opacity: 1,
    transition: `opacity ${vars.duration.fast} ${vars.ease.default}`,
    selectors: {
      [`[data-visually-collapsed="true"][data-zero-collapsed-width="true"] &`]: {
        opacity: 0,
        pointerEvents: 'none',
      },
    },
  },
  { layer: 'components' },
);

const itemContentStyle = style(
  {
    display: 'flex',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    gap: vars.spacing.xs,
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    opacity: 1,
    // Fade in on expand
    transition: `opacity ${vars.duration.fast} ${vars.ease.default}`,
    selectors: {
      [collapsedSelector]: {
        opacity: 0,
        pointerEvents: 'none',
        width: 0,
        flex: '0 0 0px',
        // Fade out quickly (fast), then collapse width/flex
        transition: `opacity ${vars.duration.fast} ${vars.ease.default}, width 0s linear ${vars.duration.fast}, flex 0s linear ${vars.duration.fast}`,
      },
    },
  },
  { layer: 'components' },
);

const itemLabelStyle = style(
  {
    flex: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    minWidth: 0,
    selectors: {
      [collapsedSelector]: {
        textOverflow: 'clip',
      },
    },
  },
  { layer: 'components' },
);

const itemBadgeStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    flexShrink: 0,
  },
  { layer: 'components' },
);

const itemFallbackDotStyle = style(
  {
    width: '6px',
    height: '6px',
    borderRadius: vars.radius.full,
    backgroundColor: 'currentColor',
    opacity: 0.6,
    flexShrink: 0,
  },
  { layer: 'components' },
);

const itemFallbackContainerStyle = style(
  {
    position: 'absolute',
    left: `calc(${sideNavContract.itemSize} / 2)`,
    top: '50%',
    transform: 'translate(-50%, -50%)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
    opacity: 0,
    transition: `opacity ${vars.duration.fast} ${vars.ease.default}`,
    selectors: {
      [`[data-visually-collapsed="true"]:not([data-zero-collapsed-width="true"]) &`]: {
        opacity: 1,
        transitionDelay: vars.duration.fast,
      },
    },
  },
  { layer: 'components' },
);

export interface SideNavItemRenderProps extends Omit<ElementProps<HTMLElement>, 'ref'> {
  ref?: React.RefCallback<HTMLElement>;
  href?: string;
  type?: 'button';
  disabled?: boolean;
  'data-active'?: string;
  'data-disabled'?: string;
}

function defaultSideNavAnchorRender({
  ref,
  children,
  ...rest
}: SideNavItemRenderProps): React.JSX.Element {
  return (
    <a ref={ref} {...rest}>
      {children}
    </a>
  );
}

function defaultSideNavButtonRender({
  ref,
  children,
  ...rest
}: SideNavItemRenderProps): React.JSX.Element {
  return (
    <button ref={ref} {...rest}>
      {children}
    </button>
  );
}

interface SideNavItemProps extends Omit<ElementProps<HTMLElement>, 'ref'> {
  /** Leading icon element rendered before the item label. */
  icon?: React.ReactNode;
  /** Primary navigation item label. */
  label?: React.ReactNode;
  /** Native tooltip / fallback text when `label` is omitted or collapsed. */
  title?: string;
  /** Trailing badge or count indicator. */
  badge?: React.ReactNode;
  /**
   * Marks the navigation item as the currently active route (`aria-current="page"`).
   * @default false
   */
  active?: boolean;
  /**
   * Disables interaction on the navigation item.
   * @default false
   */
  disabled?: boolean;
  /** Destination URL when rendering as a native anchor (`a`). */
  href?: string;
  /**
   * Custom render prop for polymorphic navigation items (e.g. router links):
   * an intrinsic HTML tag name, a React element to clone with merged props,
   * or a function `(props) => ReactElement`.
   * Defaults to `'a'` when `href` is set, `'button'` otherwise.
   */
  render?: RenderProp<SideNavItemRenderProps>;
  /**
   * Tooltip display when the sidebar is collapsed:
   * - `true`: displays the item's label (or title) as a floating tooltip when collapsed.
   * - `false`: suppresses tooltip when collapsed.
   * - `React.ReactNode`: custom tooltip content.
   * If not specified, tooltips are automatically displayed when the sidebar has `hoverBehavior="tooltip"`.
   */
  tooltip?: React.ReactNode;
  /** Custom item contents when `label` is not used. */
  children?: React.ReactNode;
  ref?: React.Ref<HTMLElement>;
}

const SIDENAV_ITEM_BASE_WINS: readonly string[] = [
  'aria-current',
  'aria-disabled',
  'data-active',
  'data-disabled',
  'tabIndex',
  'disabled',
  'href',
];

function SideNavItem({
  icon,
  label,
  badge,
  active = false,
  disabled = false,
  href,
  render,
  className,
  children,
  title,
  tooltip,
  onClick,
  ref,
  ...props
}: SideNavItemProps): React.JSX.Element {
  const mergedRef = useMergeRefs<HTMLElement>(ref);
  const sidebar = use(SidebarContext);
  const collapsed = sidebar?.collapsed ?? false;
  const hoverBehavior = sidebar?.hoverBehavior ?? 'none';
  const position = sidebar?.position ?? 'left';

  const showTooltip =
    tooltip !== undefined ? Boolean(tooltip) : hoverBehavior === 'tooltip' && collapsed;

  const tooltipContent =
    typeof tooltip === 'boolean' || tooltip === undefined ? label || title : tooltip;

  const resolvedTitle = showTooltip
    ? undefined
    : title || (collapsed && typeof label === 'string' ? label : undefined);

  const content = children || (
    <>
      {icon ? (
        <span aria-hidden="true" className={itemIconStyle.className}>
          {icon}
        </span>
      ) : (
        <span aria-hidden="true" className={itemFallbackContainerStyle.className}>
          <span className={itemFallbackDotStyle.className} />
        </span>
      )}
      {(label || badge) && (
        <span className={itemContentStyle.className}>
          {label && <span className={itemLabelStyle.className}>{label}</span>}
          {badge && <span className={itemBadgeStyle.className}>{badge}</span>}
        </span>
      )}
    </>
  );

  const isDefaultAnchor = render === undefined && href !== undefined;
  const isDefaultButton = render === undefined && href === undefined;

  const handleClick = (event: React.MouseEvent<HTMLElement>): void => {
    if (disabled) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onClick?.(event);
  };

  const hrefAttrs: { href?: string } = disabled
    ? { href: undefined }
    : href !== undefined
      ? { href }
      : {};
  const buttonAttrs: { type?: 'button'; disabled?: boolean } = isDefaultButton
    ? { type: 'button', disabled }
    : buttonTypeProps(render);
  const renderProps: SideNavItemRenderProps = {
    ...props,
    ref: mergedRef,
    ...hrefAttrs,
    ...buttonAttrs,
    tabIndex: disabled && !isDefaultButton ? -1 : props.tabIndex,
    'data-active': active ? 'true' : 'false',
    'data-disabled': disabled ? 'true' : undefined,
    'aria-current': active ? 'page' : undefined,
    'aria-disabled': disabled || undefined,
    title: resolvedTitle,
    onClick: handleClick,
    className: cx(sideNavItemRecipe(), className),
    children: content,
  };

  const itemElement = useRender({
    render,
    props: renderProps,
    eventHandlerOrder: disabled ? 'base-first' : 'element-first',
    baseWins: disabled ? SIDENAV_ITEM_BASE_WINS : ['aria-current', 'data-active'],
    defaultRender: isDefaultAnchor ? defaultSideNavAnchorRender : defaultSideNavButtonRender,
  });

  if (showTooltip && tooltipContent) {
    return (
      <Tooltip.Root>
        <Tooltip.Trigger render={itemElement} />
        <Tooltip.Content placement={position === 'right' ? 'left' : 'right'}>
          {tooltipContent}
        </Tooltip.Content>
      </Tooltip.Root>
    );
  }

  return itemElement;
}

SideNavItem.displayName = 'SideNav.Item';

/* -------------------------------------------------------------------------------------------------
 * SideNavGroup
 * -----------------------------------------------------------------------------------------------*/

const groupRootStyle = style(
  {
    display: 'flex',
    flexDirection: 'column',
    gap: vars.spacing['3xs'],
    width: '100%',
  },
  { layer: 'components' },
);

const groupHeaderStyle = style(
  {
    fontSize: vars.font.size['2xs'],
    fontWeight: vars.font.weight.semibold,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    color: vars.surface.subtle,
    paddingInline: vars.spacing.xs,
    margin: 0,
    whiteSpace: 'nowrap',
    width: '100%',
    minWidth: sideNavContract.itemSize,
    minHeight: vars.size['2xs'],
    height: vars.size['2xs'],
    display: 'flex',
    alignItems: 'center',
    boxSizing: 'border-box',
    position: 'relative',
    transition: `opacity ${vars.duration.fast} ${vars.ease.default}, color ${vars.duration.fast} ${vars.ease.default}`,
    marginTop: vars.spacing.sm,
    // represents group headers as a thin line when collapsed
    '::after': {
      content: '""',
      display: 'block',
      width: '20px',
      height: '1px',
      backgroundColor: vars.surface.border,
      position: 'absolute',
      left: `calc(${sideNavContract.itemSize} / 2)`,
      top: '50%',
      transform: 'translate(-50%, -50%)',
      opacity: 0,
      pointerEvents: 'none',
      transition: `opacity ${vars.duration.fast} ${vars.ease.default}`,
    },
    selectors: {
      ':first-child > &': {
        marginTop: 0,
      },
      [collapsedSelector]: {
        color: 'transparent',
        userSelect: 'none',
      },
      [`[data-visually-collapsed="true"]:not([data-zero-collapsed-width="true"]) &::after`]: {
        opacity: 1,
        transitionDelay: vars.duration.fast,
      },
    },
  },
  { layer: 'components' },
);

const groupTriggerStyle = style(
  {
    ...focusRingStyles,
    display: 'flex',
    alignItems: 'center',
    width: '100%',
    minWidth: sideNavContract.itemSize,
    height: sideNavContract.itemSize,
    paddingInline: sideNavContract.itemPadding,
    borderRadius: sideNavContract.itemRadius,
    fontSize: vars.font.size.sm,
    fontWeight: vars.font.weight.semibold,
    fontFamily: vars.font.sans,
    color: vars.surface.fg,
    backgroundColor: 'transparent',
    border: 'none',
    cursor: 'pointer',
    textAlign: 'left',
    whiteSpace: 'nowrap',
    boxSizing: 'border-box',
    willChange: 'transform',
    transition: `background-color ${vars.duration.fast} ${vars.ease.default}, color ${vars.duration.fast} ${vars.ease.default}, transform ${vars.duration.fast} ${vars.ease.default}`,
    ':hover': {
      backgroundColor: vars.surface.secondary.DEFAULT,
    },
    ':active': {
      transform: 'scale(0.99)',
    },
  },
  { layer: 'components' },
);

const chevronStyle = style(
  {
    width: '14px',
    height: '14px',
    transition: `transform ${vars.duration.fast} ${vars.ease.default}`,
    selectors: {
      '[data-state="open"] &': {
        transform: 'rotate(90deg)',
      },
    },
  },
  { layer: 'components' },
);

function DefaultChevronRightIcon(): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

const groupChevronContainerStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: `calc(${sideNavContract.itemSize} - 2 * ${sideNavContract.itemPadding})`,
    height: `calc(${sideNavContract.itemSize} - 2 * ${sideNavContract.itemPadding})`,
    opacity: 1,
    transition: `opacity ${vars.duration.fast} ${vars.ease.default}`,
    selectors: {
      [`[data-visually-collapsed="true"][data-zero-collapsed-width="true"] &`]: {
        opacity: 0,
        pointerEvents: 'none',
      },
    },
  },
  { layer: 'components' },
);

const groupTriggerTitleStyle = style(
  {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    opacity: 1,
    minWidth: 0,
    flex: 1,
    transition: `opacity ${vars.duration.fast} ${vars.ease.default}`,
    selectors: {
      [collapsedSelector]: {
        opacity: 0,
        pointerEvents: 'none',
      },
    },
  },
  { layer: 'components' },
);

const groupTriggerTrailingStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    gap: vars.spacing.xs,
    flexShrink: 0,
    transition: `gap ${vars.duration.normal} ${vars.ease.default}`,
    selectors: {
      [collapsedSelector]: {
        gap: 0,
      },
    },
  },
  { layer: 'components' },
);

const groupTriggerBadgeStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    flexShrink: 0,
    opacity: 1,
    maxWidth: '80px',
    overflow: 'hidden',
    transition: `opacity ${vars.duration.fast} ${vars.ease.default}, max-width ${vars.duration.normal} ${vars.ease.default}`,
    selectors: {
      [collapsedSelector]: {
        opacity: 0,
        maxWidth: 0,
        pointerEvents: 'none',
      },
    },
  },
  { layer: 'components' },
);

const groupInnerStyle = style(
  {
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    boxSizing: 'border-box',
    gap: vars.spacing['3xs'],
  },
  { layer: 'components' },
);

const groupCollapsibleInnerStyle = style(
  {
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
    width: `calc(100% - ${sideNavContract.itemPadding})`,
    boxSizing: 'border-box',
    marginLeft: sideNavContract.itemPadding,
    gap: vars.spacing['3xs'],
    paddingLeft: sideNavContract.itemPadding,
    overflow: 'clip',
    overflowClipMargin: '6px',
    boxShadow: `inset 1px 0 0 0 ${vars.surface.border}`,
    transition: `width ${vars.duration.normal} ${vars.ease.default}, padding-left ${vars.duration.normal} ${vars.ease.default}, margin-left ${vars.duration.normal} ${vars.ease.default}, box-shadow ${vars.duration.normal} ${vars.ease.default}`,
    selectors: {
      [collapsedSelector]: {
        width: '100%',
        paddingLeft: 0,
        marginLeft: 0,
        boxShadow: 'inset 1px 0 0 0 transparent',
      },
    },
  },
  { layer: 'components' },
);

interface SideNavGroupTriggerProps extends ElementProps<HTMLButtonElement> {
  /** Optional trailing badge rendered beside the group title. */
  badge?: React.ReactNode;
  /** Group trigger label. */
  children?: React.ReactNode;
}

function SideNavGroupTrigger({
  id: providedId,
  badge,
  className,
  children,
  onClick,
  ref,
  ...props
}: SideNavGroupTriggerProps): React.JSX.Element {
  const { open, onOpenToggle, disabled, contentId, triggerId, registerPart } = useCollapsible();
  const sidebar = use(SidebarContext);
  const collapsed = sidebar?.collapsed ?? false;
  const hoverBehavior = sidebar?.hoverBehavior ?? 'none';
  const position = sidebar?.position ?? 'left';
  const id = providedId || triggerId;

  useEffect(() => {
    if (providedId) {
      return registerPart('trigger', providedId);
    }
  }, [providedId, registerPart]);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (!e.defaultPrevented) {
      onOpenToggle();
    }
  };

  const showTooltip = hoverBehavior === 'tooltip' && collapsed;

  const triggerContent = (
    <>
      <span className={groupTriggerTitleStyle.className}>{children}</span>
      <span className={groupTriggerTrailingStyle.className}>
        {badge && <span className={groupTriggerBadgeStyle.className}>{badge}</span>}
        <span className={groupChevronContainerStyle.className}>
          <Icon
            name="chevronRight"
            fallback={DefaultChevronRightIcon}
            className={chevronStyle.className}
          />
        </span>
      </span>
    </>
  );

  const triggerButton = (
    <button
      ref={ref}
      id={id}
      type="button"
      aria-expanded={open}
      aria-controls={contentId}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      data-state={open ? 'open' : 'closed'}
      onClick={handleClick}
      className={cx(groupTriggerStyle.className, className)}
      {...props}
    >
      {triggerContent}
    </button>
  );

  if (showTooltip && typeof children === 'string') {
    return (
      <Tooltip.Root>
        <Tooltip.Trigger render={triggerButton} />
        <Tooltip.Content placement={position === 'right' ? 'left' : 'right'}>
          {children}
        </Tooltip.Content>
      </Tooltip.Root>
    );
  }

  return triggerButton;
}

SideNavGroupTrigger.displayName = 'SideNav.GroupTrigger';

interface SideNavGroupContentProps extends ElementProps<HTMLDivElement> {
  children?: React.ReactNode;
}

function SideNavGroupContent({
  className,
  children,
  ref,
  ...props
}: SideNavGroupContentProps): React.JSX.Element {
  return (
    <Collapsible.Content
      ref={ref}
      className={className}
      innerClassName={groupCollapsibleInnerStyle.className}
      {...props}
    >
      {children}
    </Collapsible.Content>
  );
}

SideNavGroupContent.displayName = 'SideNav.GroupContent';

interface SideNavGroupProps extends Omit<ElementProps<HTMLDivElement>, 'title'> {
  /** Section heading label for the navigation group. */
  title?: React.ReactNode;
  /**
   * Enables collapsible expand/collapse behavior for the group.
   * @default false
   */
  collapsible?: boolean;
  /**
   * Initial expanded state when `collapsible` is true.
   * @default true
   */
  defaultOpen?: boolean;
  /** Controlled expanded state when `collapsible` is true. */
  open?: boolean;
  /** Callback fired when the collapsible group expands or collapses. */
  onOpenChange?: (open: boolean) => void;
  /** Disables toggling when `collapsible` is true. */
  disabled?: boolean;
  /** Optional trailing badge rendered on the group header. */
  badge?: React.ReactNode;
  /** Group navigation items. */
  children?: React.ReactNode;
}

function SideNavGroup({
  title,
  collapsible = false,
  defaultOpen = true,
  open,
  onOpenChange,
  disabled,
  badge,
  className,
  children,
  ref,
  ...props
}: SideNavGroupProps): React.JSX.Element {
  if (!collapsible) {
    return (
      <div ref={ref} className={cx(groupRootStyle.className, className)} {...props}>
        {title && <div className={groupHeaderStyle.className}>{title}</div>}
        <div className={groupInnerStyle.className}>{children}</div>
      </div>
    );
  }

  return (
    <Collapsible.Root
      ref={ref}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      disabled={disabled}
      className={cx(groupRootStyle.className, className)}
      {...props}
    >
      {title ? (
        <>
          <SideNavGroupTrigger badge={badge}>{title}</SideNavGroupTrigger>
          <SideNavGroupContent>{children}</SideNavGroupContent>
        </>
      ) : (
        children
      )}
    </Collapsible.Root>
  );
}

SideNavGroup.displayName = 'SideNav.Group';

export {
  SideNavRoot as Root,
  SideNavItem as Item,
  SideNavGroup as Group,
  SideNavGroupTrigger as GroupTrigger,
  SideNavGroupContent as GroupContent,
};

export type {
  SideNavProps as RootProps,
  SideNavItemProps as ItemProps,
  SideNavGroupProps as GroupProps,
  SideNavGroupTriggerProps as GroupTriggerProps,
  SideNavGroupContentProps as GroupContentProps,
};

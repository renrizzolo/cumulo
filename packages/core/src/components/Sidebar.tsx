'use client';

import { cx } from '@cumulo/css';
import React, { use, useCallback, useEffect, useId, useMemo, useRef } from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import {
  SKIP_LINK_ORDER,
  useOptionalAppFrame,
  useRegisterSkipLink,
  type SkipLinkTargetProps,
} from '../hooks/useAppFrame.js';
import { useDismissible } from '../hooks/useDismissible.js';
import { useFocus } from '../hooks/useFocus.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { iconSlotStyle, renderIcon, type BuiltInIconName } from '../icons.js';
import type { LandmarkTag } from '../layout.js';
import { Button, type ButtonProps } from './Button.js';
import { Panel, type PanelBodyProps } from './Panel.js';
import { PanelSplitterContext, usePanelResize, type PanelResizeProps } from './PanelSplitter.js';
import {
  SidebarContext,
  SidebarInternalContext,
  SidebarProvider,
  useHasScopedSidebarProvider,
  useSidebar,
  type SidebarAppearanceProps,
  type SidebarContextValue,
  type SidebarHoverTargetProps,
  type SidebarProviderProps,
} from './sidebar/SidebarContext.js';
import {
  defaultFloatingMargin,
  overlaySpacerStyle,
  sidebarContentRecipe,
  sidebarContract,
  sidebarFooterContentStyle,
  sidebarFooterRecipe,
  sidebarHeaderActionsStyle,
  sidebarHeaderRecipe,
  sidebarHeaderTitleCollapsedStyle,
  sidebarHeaderTitleStyle,
  sidebarHoverZoneRecipe,
  sidebarRecipe,
  toggleIconStyle,
  type SidebarContentVariants,
  type SidebarFooterVariants,
  type SidebarHeaderVariants,
  type SidebarHoverBehavior,
  type SidebarHoverZoneVariants,
  type SidebarLevel,
  type SidebarPosition,
  type SidebarType,
  type SidebarVariant,
  type SidebarVariants,
} from './sidebar/SidebarStyles.js';
import { HStack } from './Stack.js';

const DEFAULT_SIDEBAR_WIDTH_PX = 270;

function parsePixelWidth(value: number | string | undefined, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && /^\d+(\.\d+)?px$/.test(value.trim())) {
    return Number.parseFloat(value);
  }
  return fallback;
}

export type SidebarTag = 'div' | Extract<LandmarkTag, 'aside' | 'section'>;

interface SidebarRootProps
  extends
    Omit<ElementProps<HTMLElement>, 'ref'>,
    SidebarAppearanceProps,
    Omit<PanelResizeProps, 'width'>,
    SkipLinkTargetProps {
  /**
   * Semantic HTML element tag to render.
   * @default 'div'
   */
  as?: SidebarTag;
  /**
   * Whether the sidebar displays border divider along its inner edge.
   * @default true
   */
  bordered?: SidebarVariants['bordered'];
  /**
   * Custom margin used for the outer margin of the floating sidebar, and included in the collapsed content spacer for the `overlay` type.
   * @default var(--theme-spacing-sm)
   */
  floatingMargin?: string;
  /**
   * Expanded width override (CSS length such as `'280px'` or numeric pixels such as `280`).
   * Pair with `onWidthChange` for controlled resizing with `PanelSplitter`.
   */
  width?: number | string;
  /**
   * Custom collapsed width override.
   * @default var(--theme-size-xl)
   */
  collapsedWidth?: '0px' | (string & {});
  children?: React.ReactNode;
  ref?: React.Ref<HTMLElement>;
}

function SidebarRoot({
  as: Component = 'div',
  type: typeProp,
  variant: variantProp,
  position: positionProp,
  bordered = true,
  width,
  defaultWidth,
  minWidth = 180,
  maxWidth = 480,
  onWidthChange,
  collapsedWidth: collapsedWidthProp,
  level: levelProp,
  floatingMargin,
  skipLinkLabel = 'Sidebar navigation',
  id: providedId,
  className,
  children,
  ref,
  style: styleProp,
  ...props
}: SidebarRootProps): React.JSX.Element {
  const {
    type: typeContext,
    variant: variantContext,
    position: positionContext,
    level: levelContext,
    collapsed,
    visuallyCollapsed,
    setCollapsed,
    hoverBehavior,
  } = useSidebar();
  const internalContext = use(SidebarInternalContext);
  const generatedId = useId();
  const id = providedId ?? `sidebar-${generatedId}`;

  const setFocused = internalContext?.setFocused;
  const setHoverSuppressed = internalContext?.setHoverSuppressed;
  const setHovered = internalContext?.setHovered;
  const registerSidebarId = internalContext?.registerSidebarId;
  const isResponsiveOverlay = internalContext?.isResponsiveOverlay ?? false;

  useEffect(() => {
    if (!registerSidebarId) return;
    return registerSidebarId(id);
  }, [registerSidebarId, id]);

  const type = isResponsiveOverlay ? 'overlay' : (typeProp ?? typeContext ?? 'push');
  const variant = variantProp ?? variantContext ?? 'docked';
  const position = positionProp ?? positionContext ?? 'left';
  const level = levelProp ?? levelContext ?? (variant === 'inset' ? 0 : undefined);
  const collapsedWidth = collapsedWidthProp ?? (isResponsiveOverlay ? '0px' : undefined);

  const rootRef = useRef<HTMLElement>(null);

  const initialNumericWidth = defaultWidth ?? parsePixelWidth(width, DEFAULT_SIDEBAR_WIDTH_PX);
  const controlledNumericWidth =
    typeof width === 'number' && onWidthChange !== undefined ? width : undefined;

  const {
    width: resizedNumericWidth,
    hasResized,
    hasSplitter,
    isResizing,
    splitterContextValue,
  } = usePanelResize({
    edge: position === 'right' ? 'start' : 'end',
    slot: position === 'left' ? 'sidebar' : undefined,
    width: controlledNumericWidth,
    defaultWidth: initialNumericWidth,
    minWidth,
    maxWidth,
    onWidthChange,
    isOverlay: type === 'overlay',
    hidden: visuallyCollapsed,
    panelId: id,
    panelRef: rootRef,
    widthContractVar: sidebarContract.width,
  });

  const resolvedWidthCss = hasResized
    ? `${resizedNumericWidth}px`
    : typeof width === 'number'
      ? `${width}px`
      : (width ?? (defaultWidth !== undefined ? `${defaultWidth}px` : undefined));

  const dismissOverlay = useCallback((): void => {
    setCollapsed(true);
  }, [setCollapsed]);

  const isOverlayOpen = isResponsiveOverlay && !visuallyCollapsed;
  const overlayIgnoreRefs = useMemo(
    (): ReadonlyArray<React.RefObject<HTMLElement | null>> =>
      internalContext ? [internalContext.toggleRef] : [],
    [internalContext],
  );

  const dismissRef = useDismissible<HTMLElement>({
    open: isOverlayOpen,
    onDismiss: dismissOverlay,
    dismissOnClickOutside: true,
    ignoreRefs: overlayIgnoreRefs,
  });

  const overlayFocusRef = useFocus({
    type: 'modality',
    trap: true,
    focusOnMount: true,
    restoreFocusOnUnmount: true,
    open: isOverlayOpen,
    ignoreRefs: overlayIgnoreRefs,
  });

  const mergedRef = useMergeRefs(ref, rootRef, dismissRef, overlayFocusRef);

  const classes = sidebarRecipe({
    type,
    variant,
    position,
    bordered,
  });

  const customWidths =
    resolvedWidthCss || collapsedWidth || floatingMargin
      ? sidebarContract.$set({
          ...(resolvedWidthCss ? { width: resolvedWidthCss } : {}),
          ...(collapsedWidth ? { collapsedWidth } : {}),
          ...(floatingMargin ? { floatingMargin } : {}),
        })
      : undefined;

  const isZeroCollapsedWidth = collapsedWidth !== undefined && parseFloat(collapsedWidth) === 0;
  const isHiddenZeroCollapsed = isZeroCollapsedWidth && visuallyCollapsed;
  const isInertCollapsed = isHiddenZeroCollapsed && hoverBehavior !== 'expand';

  const isSkipTarget = useRegisterSkipLink({
    id,
    label: skipLinkLabel,
    order: SKIP_LINK_ORDER.sidebar,
    enabled: !isHiddenZeroCollapsed,
  });

  return (
    <>
      <PanelSplitterContext value={splitterContextValue}>
        {React.createElement(
          Component,
          {
            ...props,
            ref: mergedRef,
            id,
            tabIndex: props.tabIndex ?? (isSkipTarget ? -1 : undefined),
            'aria-hidden': isInertCollapsed ? true : undefined,
            inert: isInertCollapsed ? true : undefined,
            'data-part': 'sidebar',
            'data-type': type,
            'data-variant': variant,
            'data-collapsed': collapsed ? 'true' : 'false',
            'data-visually-collapsed': visuallyCollapsed ? 'true' : 'false',
            'data-zero-collapsed-width': isZeroCollapsedWidth ? 'true' : undefined,
            'data-hover-behavior': hoverBehavior,
            'data-resizable': hasSplitter ? 'true' : undefined,
            'data-resizing': isResizing ? 'true' : undefined,
            style: {
              ...customWidths,
              ...styleProp,
            },
            className: cx(level !== undefined && `surface-${level}`, classes, className),
            onPointerEnter: (e: React.PointerEvent<HTMLElement>) => {
              setHovered?.(true);
              props.onPointerEnter?.(e);
            },
            onPointerLeave: (e: React.PointerEvent<HTMLElement>) => {
              setHovered?.(false);
              setFocused?.(false);
              props.onPointerLeave?.(e);
            },
            onFocus: (e: React.FocusEvent<HTMLElement>) => {
              setHoverSuppressed?.(false);
              if (e.target instanceof HTMLElement && e.target.hasAttribute('data-sidebar-toggle')) {
                setFocused?.(false);
              } else {
                setFocused?.(true);
              }
              props.onFocus?.(e);
            },
            onBlur: (e: React.FocusEvent<HTMLElement>) => {
              const nextTarget = e.relatedTarget;
              if (!(nextTarget instanceof Node) || !e.currentTarget.contains(nextTarget)) {
                setFocused?.(false);
              } else if (
                nextTarget instanceof HTMLElement &&
                nextTarget.hasAttribute('data-sidebar-toggle')
              ) {
                setFocused?.(false);
              }
              props.onBlur?.(e);
            },
          },
          children,
        )}
      </PanelSplitterContext>
      {/* push the main content so that the collapsed overlay isn't covering it */}
      {type === 'overlay' && !isZeroCollapsedWidth ? (
        <div
          aria-hidden="true"
          data-part="sidebar-spacer"
          className={overlaySpacerStyle.className}
          style={{
            width: `calc(${collapsedWidth || vars.size.xl} + ${
              variant === 'floating' ? `(${floatingMargin || defaultFloatingMargin} * 2)` : '0px'
            })`,
          }}
        />
      ) : null}
    </>
  );
}

SidebarRoot.displayName = 'Sidebar.Root';

type SidebarProps = SidebarProviderProps & SidebarRootProps;

function resolveSidebarToggleIconName(
  position: 'left' | 'right',
  collapsed: boolean,
): BuiltInIconName {
  if (position === 'right') {
    return collapsed ? 'sidebarExpandRight' : 'sidebarCollapseRight';
  }
  return collapsed ? 'sidebarExpandLeft' : 'sidebarCollapseLeft';
}

interface SidebarToggleProps extends ButtonProps {
  /**
   * Accessible label used when clicking the toggle will collapse the sidebar.
   * @default 'Collapse sidebar'
   */
  collapseLabel?: string;
  /**
   * Accessible label used when clicking the toggle will expand the sidebar.
   * @default 'Expand sidebar'
   */
  expandLabel?: string;
  /**
   * When `true` and `hoverBehavior="expand"` is enabled on the sidebar, hovering this toggle
   * button while collapsed triggers the sidebar hover flyout.
   * @default false
   */
  expandOnHover?: boolean;
  children?: React.ReactNode;
}

function SidebarToggle({
  collapseLabel = 'Collapse sidebar',
  expandLabel = 'Expand sidebar',
  expandOnHover = false,
  className,
  children,
  onClick,
  onPointerEnter,
  onPointerLeave,
  ref,
  ...props
}: SidebarToggleProps): React.JSX.Element {
  const { collapsed, toggleCollapsed, position, hoverBehavior, hoverTargetProps, sidebarId } =
    useSidebar();
  const internalContext = use(SidebarInternalContext);
  const mergedToggleRef = useMergeRefs(ref, internalContext?.toggleRef);

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(e);
      if (!e.defaultPrevented) {
        toggleCollapsed();
      }
    },
    [onClick, toggleCollapsed],
  );

  const handlePointerEnter = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (expandOnHover && hoverBehavior === 'expand' && collapsed) {
        hoverTargetProps.onPointerEnter(e);
      }
      onPointerEnter?.(e);
    },
    [collapsed, expandOnHover, hoverBehavior, hoverTargetProps, onPointerEnter],
  );

  const handlePointerLeave = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (expandOnHover && hoverBehavior === 'expand') {
        hoverTargetProps.onPointerLeave(e);
      }
      onPointerLeave?.(e);
    },
    [expandOnHover, hoverBehavior, hoverTargetProps, onPointerLeave],
  );

  const chevronPath = position === 'right' ? 'm10 15-3-3 3-3' : 'm14 9 3 3-3 3';
  const filledPanePath =
    position === 'right'
      ? 'M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4V3Z'
      : 'M5 3h4v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z';
  const registeredToggleIcon = renderIcon(resolveSidebarToggleIconName(position, collapsed));

  return (
    <Button
      ref={mergedToggleRef}
      data-sidebar-toggle="true"
      type="button"
      variant="ghost"
      aria-expanded={!collapsed}
      aria-controls={props['aria-controls'] ?? sidebarId}
      aria-label={collapsed ? expandLabel : collapseLabel}
      onClick={handleClick}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      size="sm"
      width="square"
      className={className}
      icon={
        children || (
          <span aria-hidden="true" className={cx(iconSlotStyle, toggleIconStyle)}>
            {registeredToggleIcon ?? (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect width="18" height="18" x="3" y="3" rx="2" />
                <path d={position === 'right' ? 'M15 3v18' : 'M9 3v18'} />
                {collapsed ? (
                  <path d={chevronPath} />
                ) : (
                  <path d={filledPanePath} fill="currentColor" stroke="none" />
                )}
              </svg>
            )}
          </span>
        )
      }
      {...props}
    />
  );
}

SidebarToggle.displayName = 'Sidebar.Toggle';

interface SidebarHeaderProps extends Omit<ElementProps<HTMLDivElement>, 'title'> {
  /**
   * Title content displayed when the sidebar is expanded.
   */
  title?: React.ReactNode;
  /**
   * Title content displayed when the sidebar is collapsed.
   */
  titleCollapsed?: React.ReactNode;
  /**
   * Draws a 1px bottom border separating the header from the sidebar body.
   * @default false
   */
  bordered?: SidebarHeaderVariants['bordered'];
  /**
   * Optional padding scale for standalone usage without an outer `<Panel>`.
   */
  padding?: SidebarHeaderVariants['padding'];
  /**
   * Minimum height preset for the sidebar header:
   * - `'auto'`: Uses `sidebarContract.headerHeight` (default `vars.size.sm`).
   * - `'top-nav'`: Matches `TopNav.Root` height (`appFrameContract.topNavHeight`, or `vars.size.xl` standalone) so bottom borders align flush.
   * - `'sm' | 'md' | 'lg' | 'xl'`: Fixed `vars.size.*` token height.
   * Defaults to `'top-nav'` inside `AppFrame.Root layout="sidebar"` and `'auto'` otherwise.
   * For custom lengths, override `sidebarContract.headerHeight` via CSS variables.
   */
  height?: SidebarHeaderVariants['height'];
  /**
   * Action items or toggle buttons rendered on the trailing side of the header.
   */
  children?: React.ReactNode;
}

function SidebarHeader({
  title,
  titleCollapsed,
  bordered = false,
  padding,
  height,
  className,
  children,
  ref,
  ...props
}: SidebarHeaderProps): React.JSX.Element {
  const appFrame = useOptionalAppFrame();
  const visuallyCollapsed = use(SidebarContext)?.visuallyCollapsed ?? false;
  const resolvedHeight = height ?? (appFrame?.layout === 'sidebar' ? 'top-nav' : 'auto');

  return (
    <HStack
      ref={ref}
      align="center"
      justify="between"
      width="full"
      flex="none"
      data-part="sidebar-header"
      data-height={resolvedHeight}
      className={cx(sidebarHeaderRecipe({ bordered, padding, height: resolvedHeight }), className)}
      {...props}
    >
      {title && (
        <span className={sidebarHeaderTitleStyle.className} inert={visuallyCollapsed || undefined}>
          {title}
        </span>
      )}
      {titleCollapsed && (
        <span className={sidebarHeaderTitleCollapsedStyle.className}>{titleCollapsed}</span>
      )}
      {children && (
        <HStack
          inline
          align="center"
          gap="xs"
          flex="none"
          className={sidebarHeaderActionsStyle.className}
        >
          {children}
        </HStack>
      )}
    </HStack>
  );
}

SidebarHeader.displayName = 'Sidebar.Header';

type SidebarBodyProps = PanelBodyProps;

/**
 * Scrollable middle region of `Sidebar.Root`. Grows (`flex: 1`) to fill remaining vertical
 * space and push `Sidebar.Footer` to the bottom.
 */
function SidebarBody({
  scrollbar = 'thin',
  padding = 'sm',
  className,
  children,
  ref,
  ...props
}: SidebarBodyProps): React.JSX.Element {
  return (
    <Panel
      ref={ref}
      flex={1}
      scrollbar={scrollbar}
      padding={padding}
      data-part="sidebar-body"
      className={className}
      {...props}
    >
      {children}
    </Panel>
  );
}

SidebarBody.displayName = 'Sidebar.Body';

interface SidebarFooterProps extends ElementProps<HTMLDivElement> {
  /**
   * Draws a 1px top border separating the footer from the sidebar body.
   * @default false
   */
  bordered?: SidebarFooterVariants['bordered'];
  /**
   * Optional padding scale for standalone usage without an outer `<Panel>`.
   */
  padding?: SidebarFooterVariants['padding'];
  children?: React.ReactNode;
}

function SidebarFooter({
  bordered = false,
  padding,
  className,
  children,
  ref,
  ...props
}: SidebarFooterProps): React.JSX.Element {
  const visuallyCollapsed = use(SidebarContext)?.visuallyCollapsed ?? false;

  return (
    <HStack
      ref={ref}
      align="center"
      width="full"
      flex="none"
      data-part="sidebar-footer"
      inert={visuallyCollapsed || undefined}
      className={cx(sidebarFooterRecipe({ bordered, padding }), className)}
      {...props}
    >
      {children && <div className={sidebarFooterContentStyle.className}>{children}</div>}
    </HStack>
  );
}

SidebarFooter.displayName = 'Sidebar.Footer';

interface SidebarContentProps extends ElementProps<HTMLDivElement> {
  /**
   * Flex distribution variant matching `Stack` and `Panel`.
   */
  flex?: SidebarContentVariants['flex'];
  /**
   * Strategy for handling content when the sidebar is visually collapsed:
   * - `'clip'`: Content maintains its natural layout width without wrapping or shrinking, clipped cleanly by the sidebar boundary.
   * - `'fade'`: Content smoothly fades out when the sidebar collapses.
   * - `'collapse'`: Content smoothly fades out and collapses its height when the sidebar collapses.
   * - `'none'`: Default layout flow without collapse constraints.
   * @default 'clip'
   */
  collapseBehavior?: SidebarContentVariants['collapseBehavior'];
  children?: React.ReactNode;
}

function SidebarContent({
  flex,
  collapseBehavior = 'clip',
  className,
  children,
  ref,
  ...props
}: SidebarContentProps): React.JSX.Element {
  const visuallyCollapsed = use(SidebarContext)?.visuallyCollapsed ?? false;
  const isInert =
    visuallyCollapsed && (collapseBehavior === 'fade' || collapseBehavior === 'collapse');
  const classes = sidebarContentRecipe({ flex, collapseBehavior });
  return (
    <div ref={ref} inert={isInert || undefined} className={cx(classes, className)} {...props}>
      {children}
    </div>
  );
}

SidebarContent.displayName = 'Sidebar.Content';

export interface SidebarHoverZoneProps
  extends ElementProps<HTMLDivElement>, Pick<SidebarAppearanceProps, 'position'> {
  /**
   * Layout presentation variant:
   * - `'edge'`: Fixed to the screen or frame edge matching position.
   * - `'gutter'`: Normal block element that fills height.
   * - `'inline'`: Zero-styling trigger wrapper.
   * @default 'edge'
   */
  variant?: SidebarHoverZoneVariants['variant'];
  /**
   * Custom width override (e.g. `'16px'`, `'240px'`).
   */
  width?: string;
  children?: React.ReactNode;
}

/**
 * A hover zone for expanding the sidebar on hover.
 */
function SidebarHoverZone({
  variant = 'edge',
  position: positionProp,
  width,
  className,
  style: styleProp,
  children,
  ref,
  onPointerEnter,
  onPointerLeave,
  ...props
}: SidebarHoverZoneProps): React.JSX.Element {
  const {
    position: positionContext,
    hoverBehavior,
    visuallyCollapsed,
    hoverTargetProps,
  } = useSidebar();
  const position = positionProp ?? positionContext ?? 'left';

  const classes = sidebarHoverZoneRecipe({
    variant,
    position,
  });

  const customStyle = width ? { width, ...styleProp } : styleProp;

  const isEnabled = hoverBehavior === 'expand';

  return (
    <div
      ref={ref}
      data-sidebar-hover-zone="true"
      data-visually-collapsed={visuallyCollapsed ? 'true' : 'false'}
      style={customStyle}
      className={cx(classes, className)}
      {...props}
      onPointerEnter={(e) => {
        if (isEnabled) {
          hoverTargetProps.onPointerEnter(e);
        }
        onPointerEnter?.(e);
      }}
      onPointerLeave={(e) => {
        if (isEnabled) {
          hoverTargetProps.onPointerLeave(e);
        }
        onPointerLeave?.(e);
      }}
    >
      {children}
    </div>
  );
}

SidebarHoverZone.displayName = 'Sidebar.HoverZone';

function SidebarCombined({
  type,
  collapsed,
  defaultCollapsed,
  onCollapsedChange,
  collapseBelow,
  position,
  hoverBehavior,
  variant,
  bordered,
  width,
  defaultWidth,
  minWidth,
  maxWidth,
  onWidthChange,
  collapsedWidth,
  floatingMargin,
  level,
  hoverLeaveDelay,
  skipLinkLabel,
  children,
  ...props
}: SidebarProps): React.JSX.Element {
  return (
    <SidebarProvider
      type={type}
      collapsed={collapsed}
      defaultCollapsed={defaultCollapsed}
      onCollapsedChange={onCollapsedChange}
      collapseBelow={collapseBelow}
      position={position}
      hoverBehavior={hoverBehavior}
      variant={variant}
      level={level}
      hoverLeaveDelay={hoverLeaveDelay}
    >
      <SidebarRoot
        type={type}
        variant={variant}
        position={position}
        bordered={bordered}
        width={width}
        defaultWidth={defaultWidth}
        minWidth={minWidth}
        maxWidth={maxWidth}
        onWidthChange={onWidthChange}
        collapsedWidth={collapsedWidth}
        floatingMargin={floatingMargin}
        level={level}
        skipLinkLabel={skipLinkLabel}
        {...props}
      >
        {children}
      </SidebarRoot>
    </SidebarProvider>
  );
}

SidebarCombined.displayName = 'Sidebar';

function SidebarSmartRoot(props: SidebarProps): React.JSX.Element {
  const hasSameScopeProvider = useHasScopedSidebarProvider();
  const hasProviderProps =
    props.collapsed !== undefined ||
    props.defaultCollapsed !== undefined ||
    props.onCollapsedChange !== undefined ||
    props.collapseBelow !== undefined ||
    props.hoverBehavior !== undefined ||
    props.hoverLeaveDelay !== undefined;

  if (hasSameScopeProvider && !hasProviderProps) {
    return <SidebarRoot {...props} />;
  }
  return <SidebarCombined {...props} />;
}
SidebarSmartRoot.displayName = 'Sidebar.Root';

export {
  sidebarContract,
  SidebarContext,
  SidebarInternalContext,
  useSidebar,
  useHasScopedSidebarProvider,
  SidebarSmartRoot as Root,
  SidebarProvider as Provider,
  SidebarToggle as Toggle,
  SidebarHeader as Header,
  SidebarBody as Body,
  SidebarContent as Content,
  SidebarFooter as Footer,
  SidebarHoverZone as HoverZone,
};

export type {
  SidebarHoverTargetProps,
  SidebarContextValue,
  SidebarProps as RootProps,
  SidebarProviderProps as ProviderProps,
  SidebarToggleProps as ToggleProps,
  SidebarHeaderProps as HeaderProps,
  SidebarBodyProps as BodyProps,
  SidebarContentProps as ContentProps,
  SidebarFooterProps as FooterProps,
  SidebarHoverZoneProps as HoverZoneProps,
  SidebarHoverZoneVariants as HoverZoneVariants,
  SidebarContentVariants,
  SidebarVariants as RootVariants,
  SidebarType,
  SidebarVariant,
  SidebarPosition,
  SidebarHoverBehavior,
  SidebarLevel,
};

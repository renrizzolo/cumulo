'use client';

import { createThemeContract, cx, recipe, style, type RecipeVariants } from '@cumulo/css';
import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import {
  appFrameContract,
  AppFrameMainScopeContext,
  SKIP_LINK_ORDER,
  useBelowBreakpoint,
  useOptionalAppFrame,
  useRegisterSkipLink,
  type AppFrameBreakpoint,
} from '../hooks/useAppFrame.js';
import { useDismissible } from '../hooks/useDismissible.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import {
  borderBottomStyles,
  borderTopStyles,
  paddingStyles,
  type PaddingVariant,
} from '../layout.js';
import { Button, type ButtonProps } from './Button.js';
import { Panel } from './Panel.js';
import { PanelSplitterContext, usePanelResize } from './PanelSplitter.js';
import { HStack } from './Stack.js';

export const sidebarContract = createThemeContract(
  {
    width: null,
    collapsedWidth: null,
    floatingMargin: null,
    headerHeight: null,
  },
  'sidebar',
);

const defaultFloatingMargin = vars.spacing.sm;
// `occupied` tracks the live rendered width (expanded or collapsed) and `gap` the floating
// margin, so overlay offsets need a single rule instead of one per variant/state combination.
const sidebarInternalContract = createThemeContract({ top: null, occupied: null, gap: null }, 'sb');

const sidebarRecipe = recipe(
  {
    layer: 'components',
    base: {
      display: 'flex',
      flexDirection: 'column',
      boxSizing: 'border-box',
      flexShrink: 0,
      zIndex: 10,
      backgroundColor: vars.surface.bg.DEFAULT,
      color: vars.surface.fg,
      ...sidebarContract.$set({
        width: '270px',
        collapsedWidth: vars.size.xl,
        floatingMargin: defaultFloatingMargin,
        headerHeight: vars.size.sm,
      }),
      ...sidebarInternalContract.$set({
        occupied: sidebarContract.width,
        gap: '0px',
      }),
      width: sidebarInternalContract.occupied,
      overflowX: 'hidden',
      overflowY: 'auto',
      transition: `width ${vars.duration.normal} ${vars.ease.snap}, margin ${vars.duration.normal} ${vars.ease.snap}, box-shadow ${vars.duration.normal} ${vars.ease.snap}`,
      ':focus': {
        outline: 'none',
      },
      '@media': {
        '(prefers-reduced-motion: reduce)': {
          transition: 'none',
        },
      },
      selectors: {
        '&[data-resizing="true"]': {
          transition: 'none',
        },
        '&[data-visually-collapsed="true"]': {
          ...sidebarInternalContract.$set({
            occupied: sidebarContract.collapsedWidth,
          }),
        },
        '&[data-collapsed="true"]:not([data-visually-collapsed="true"])': {
          zIndex: 40,
        },
        '&[data-visually-collapsed="true"][data-zero-collapsed-width="true"]': {
          borderRightColor: 'transparent',
          borderLeftColor: 'transparent',
        },
        '&[data-zero-collapsed-width="true"][data-visually-collapsed="true"][data-hover-behavior="expand"]::before':
          {
            content: '""',
            position: 'absolute',
            top: 0,
            bottom: 0,
            width: '16px',
            left: 0,
            cursor: 'pointer',
            zIndex: 50,
          },
        '[data-app-frame="true"] > &': {
          ...sidebarInternalContract.$set({
            top: appFrameContract.topOffset,
          }),
          gridArea: 'sidebar',
          alignSelf: 'start',
          position: 'sticky',
          top: sidebarInternalContract.top,
          bottom: 'auto',
          left: 'auto',
          right: 'auto',
          height: `calc(${appFrameContract.viewportHeight} - ${sidebarInternalContract.top})`,
        },
        '[data-app-frame="true"][data-layout="sidebar"] > &': {
          ...sidebarInternalContract.$set({
            top: appFrameContract.bannerHeight,
          }),
        },
        '[data-app-frame="true"] > &[data-variant="floating"]': {
          top: `calc(${sidebarInternalContract.top} + ${sidebarContract.floatingMargin})`,
          height: `calc(${appFrameContract.viewportHeight} - ${sidebarInternalContract.top} - (${sidebarContract.floatingMargin} * 2))`,
        },
        '[data-app-frame="true"][data-contained="true"] > &': {
          position: 'relative',
          top: 'auto',
          alignSelf: 'stretch',
          height: 'auto',
          minHeight: 0,
        },
        '[data-app-frame="true"][data-contained="true"] > &[data-variant="floating"]': {
          top: 'auto',
          height: `calc(100% - (${sidebarContract.floatingMargin} * 2))`,
        },
        '[data-app-frame="true"] > &[data-type="overlay"]': {
          minWidth: 0,
          marginInlineEnd: `calc(-1 * (${sidebarInternalContract.occupied} + ${sidebarInternalContract.gap}))`,
        },
      },
    },
    variants: {
      type: {
        push: {
          position: 'relative',
        },
        overlay: {
          position: 'absolute',
          top: 0,
          bottom: 0,
          zIndex: 40,
          boxShadow: vars.shadow['2'],
        },
      },
      variant: {
        docked: {},
        inset: {
          selectors: {
            '& [data-part="panel"], & [data-part="sidebar-body"], & [data-part="sidebar-header"], & [data-part="sidebar-footer"]':
              {
                paddingInline: 0,
              },
          },
        },
        floating: {
          ...sidebarInternalContract.$set({ gap: sidebarContract.floatingMargin }),
          height: `calc(100% - (${sidebarContract.floatingMargin} * 2))`,
          margin: sidebarContract.floatingMargin,
          borderRadius: vars.radius.xl,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: vars.surface.border,
          boxShadow: vars.surface.shadow,
        },
      },
      position: {
        left: {},
        right: {
          selectors: {
            '&[data-zero-collapsed-width="true"][data-visually-collapsed="true"][data-hover-behavior="expand"]::before':
              {
                left: 'auto',
                right: 0,
              },
          },
        },
      },
      bordered: {
        true: {},
        false: {},
      },
    },
    compoundVariants: [
      {
        variants: { type: 'overlay', position: 'left' },
        style: {
          left: 0,
        },
      },
      {
        variants: { type: 'overlay', position: 'right' },
        style: {
          right: 0,
        },
      },
      {
        variants: { variant: 'docked', position: 'left', bordered: true },
        style: {
          borderRightWidth: 1,
          borderRightStyle: 'solid',
          borderRightColor: vars.surface.border,
        },
      },
      {
        variants: { variant: 'docked', position: 'right', bordered: true },
        style: {
          borderLeftWidth: 1,
          borderLeftStyle: 'solid',
          borderLeftColor: vars.surface.border,
        },
      },
      {
        variants: { variant: 'inset', position: 'left', bordered: true },
        style: {
          borderRightWidth: 1,
          borderRightStyle: 'solid',
          borderRightColor: 'transparent',
        },
      },
      {
        variants: { variant: 'inset', position: 'right', bordered: true },
        style: {
          borderLeftWidth: 1,
          borderLeftStyle: 'solid',
          borderLeftColor: 'transparent',
        },
      },
    ],
    defaultVariants: {
      type: 'push',
      variant: 'docked',
      position: 'left',
      bordered: true,
    },
  },
  'sidebar',
);

type SidebarVariants = RecipeVariants<typeof sidebarRecipe>;
type SidebarType = NonNullable<SidebarVariants['type']>;
type SidebarVariant = NonNullable<SidebarVariants['variant']>;
type SidebarPosition = NonNullable<SidebarVariants['position']>;
type SidebarHoverBehavior = 'expand' | 'tooltip' | 'none';
type SidebarLevel = 0 | 1 | 2;

export interface SidebarHoverTargetProps {
  onPointerEnter: (e: React.PointerEvent) => void;
  onPointerLeave: (e: React.PointerEvent) => void;
}

export interface SidebarContextValue {
  /**
   * Visual layout variant of the sidebar:
   * - `'docked'`: Standard pinned sidebar with outer border.
   * - `'inset'`: Inset sidebar flush with adjacent canvas, zero inline padding on header/menu/footer.
   * - `'floating'`: Floating sidebar elevated with rounded corners and margin.
   */
  variant: SidebarVariant;
  /**
   * Expansion type of the sidebar:
   * - `'push'`: Expands within document flow, pushing adjacent content.
   * - `'overlay'`: Expands over adjacent content without shifting the layout.
   */
  type: SidebarType;
  /**
   * Whether the sidebar is currently explicitly toggled to collapsed mode.
   */
  collapsed: boolean;
  /**
   * Whether the sidebar is currently visually collapsed (accounting for hover and focus expansion).
   */
  visuallyCollapsed: boolean;
  /**
   * Sets the collapsed state of the sidebar.
   */
  setCollapsed: (collapsed: boolean) => void;
  /**
   * Toggles the collapsed state between expanded and icon-only.
   */
  toggleCollapsed: () => void;
  /**
   * Sidebar dock position.
   */
  position: SidebarPosition;
  /**
   * Strategy for showing items on hover when collapsed:
   * - `'expand'`: Expand the sidebar to full width on hover.
   * - `'tooltip'`: Keeps sidebar collapsed and displays floating tooltips adjacent to items.
   * - `'none'`: No hover tooltips.
   */
  hoverBehaviour: SidebarHoverBehavior;
  /**
   * Surface elevation level of the sidebar.
   */
  level?: SidebarLevel;
  /**
   * Delay in milliseconds before visually collapsing the sidebar after pointer leaves.
   */
  hoverLeaveDelay?: number;
  /**
   * Event handlers to attach to any element that should participate in triggering sidebar hover expansion.
   */
  hoverTargetProps: SidebarHoverTargetProps;
}

interface SidebarInternalContextValue {
  setHoverSuppressed: (suppressed: boolean) => void;
  setHovered: (hovered: boolean) => void;
  setFocused: (focused: boolean) => void;
  isResponsiveOverlay: boolean;
  mainScopeId: string | null;
}

export const SidebarContext = createContext<SidebarContextValue | null>(null);
export const SidebarInternalContext = createContext<SidebarInternalContextValue | null>(null);

/**
 * Accesses the active sidebar state and controls.
 */
export function useSidebar(): SidebarContextValue {
  const contextValue = use(SidebarContext);
  if (!contextValue) {
    throw new Error('useSidebar must be used within a SidebarProvider or Sidebar');
  }
  return contextValue;
}

interface SidebarProviderProps {
  /**
   * Expansion type of the sidebar:
   * - `'push'`: Expands within document flow, pushing adjacent content.
   * - `'overlay'`: Expands over adjacent content without shifting layout.
   * @default 'push'
   */
  type?: SidebarVariants['type'];
  /**
   * Controlled collapsed state.
   */
  collapsed?: boolean;
  /**
   * Uncontrolled initial collapsed state.
   * @default false
   */
  defaultCollapsed?: boolean;
  /**
   * Callback fired when collapsed state changes.
   */
  onCollapsedChange?: (collapsed: boolean) => void;
  /**
   * Breakpoint token or pixel width below which
   * the sidebar automatically collapses and switches to `'overlay'` mode.
   */
  collapseBelow?: AppFrameBreakpoint;
  /**
   * Sidebar dock position.
   * @default 'left'
   */
  position?: SidebarVariants['position'];
  /**
   * Strategy for showing items on hover when collapsed:
   * - `'expand'`: Expand the sidebar to full width on hover.
   * - `'tooltip'`: Keeps sidebar collapsed and displays floating tooltips adjacent to items.
   * - `'none'`: No hover tooltips.
   * @default 'none'
   */
  hoverBehaviour?: SidebarHoverBehavior;
  /**
   * Visual layout variant of the sidebar:
   * - `'docked'`: Standard pinned sidebar with outer border.
   * - `'inset'`: Inset sidebar flush with adjacent canvas, zero inline padding on header/menu/footer.
   * - `'floating'`: Floating sidebar elevated with rounded corners and margin.
   * @default 'docked'
   */
  variant?: SidebarVariants['variant'];
  /**
   * Surface elevation level of the sidebar.
   * When set, scopes `--surface-bg` and `--surface-bg-x1` so the sidebar and
   * child nav items use the corresponding surface background and hover/active colors.
   */
  level?: SidebarLevel;
  /**
   * Delay in milliseconds before visually collapsing the sidebar after pointer leaves
   * the sidebar and any registered hover targets. Useful for multi-element hover targets
   * and bridging borders/gutters.
   * @default 0
   */
  hoverLeaveDelay?: number;
  children?: React.ReactNode;
}

function SidebarProvider({
  type = 'push',
  collapsed: controlledCollapsed,
  defaultCollapsed = false,
  onCollapsedChange,
  collapseBelow,
  position = 'left',
  hoverBehaviour = 'none',
  variant = 'docked',
  level,
  hoverLeaveDelay = 0,
  children,
}: SidebarProviderProps): React.JSX.Element {
  const [uncontrolledCollapsed, setUncontrolledCollapsed] = useState(defaultCollapsed);
  const [mobileCollapsed, setMobileCollapsed] = useState(true);
  const [hoverSuppressed, setHoverSuppressed] = useState(false);
  const isHoveredRef = useRef(false);
  const [isHovered, setHoveredState] = useState(false);
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isResponsiveOverlay = useBelowBreakpoint(collapseBelow);

  const clearHoverTimeout = useCallback(() => {
    if (hoverTimeoutRef.current !== null) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
  }, []);

  const setHovered = useCallback(
    (hovered: boolean) => {
      clearHoverTimeout();

      if (hovered) {
        isHoveredRef.current = true;
        setHoveredState(true);
        return;
      }

      const commitLeave = (): void => {
        isHoveredRef.current = false;
        setHoveredState(false);
        setHoverSuppressed(false);
      };

      if (hoverLeaveDelay <= 0) {
        commitLeave();
      } else {
        hoverTimeoutRef.current = setTimeout(() => {
          hoverTimeoutRef.current = null;
          commitLeave();
        }, hoverLeaveDelay);
      }
    },
    [clearHoverTimeout, hoverLeaveDelay],
  );

  useEffect(() => clearHoverTimeout, [clearHoverTimeout]);

  const isFocusedRef = useRef(false);
  const [isFocused, setFocusedState] = useState(false);
  const setFocused = useCallback((focused: boolean) => {
    isFocusedRef.current = focused;
    setFocusedState(focused);
  }, []);

  const isControlled = controlledCollapsed !== undefined;
  const isCollapsed = isControlled
    ? controlledCollapsed
    : isResponsiveOverlay
      ? mobileCollapsed
      : uncontrolledCollapsed;

  const isVisuallyExpanded =
    !isCollapsed || (hoverBehaviour === 'expand' && !hoverSuppressed && (isHovered || isFocused));
  const visuallyCollapsed = !isVisuallyExpanded;

  const setCollapsed = useCallback(
    (collapsed: boolean) => {
      if (!isControlled) {
        if (isResponsiveOverlay) {
          setMobileCollapsed(collapsed);
        } else {
          setUncontrolledCollapsed(collapsed);
        }
      }
      clearHoverTimeout();
      setHoverSuppressed(collapsed && (isHoveredRef.current || isFocusedRef.current));
      onCollapsedChange?.(collapsed);
    },
    [isControlled, isResponsiveOverlay, onCollapsedChange, clearHoverTimeout],
  );

  const toggleCollapsed = useCallback(() => {
    setCollapsed(!isCollapsed);
  }, [setCollapsed, isCollapsed]);

  const hoverTargetProps = useMemo(
    (): SidebarHoverTargetProps => ({
      onPointerEnter: () => {
        setHovered(true);
      },
      onPointerLeave: () => {
        setHovered(false);
      },
    }),
    [setHovered],
  );

  const effectiveType: SidebarType = isResponsiveOverlay ? 'overlay' : type;

  const contextValue = useMemo(
    (): SidebarContextValue => ({
      type: effectiveType,
      collapsed: isCollapsed,
      visuallyCollapsed,
      setCollapsed,
      toggleCollapsed,
      position,
      hoverBehaviour,
      level,
      variant,
      hoverLeaveDelay,
      hoverTargetProps,
    }),
    [
      effectiveType,
      isCollapsed,
      visuallyCollapsed,
      setCollapsed,
      toggleCollapsed,
      position,
      hoverBehaviour,
      level,
      variant,
      hoverLeaveDelay,
      hoverTargetProps,
    ],
  );

  const mainScopeId = use(AppFrameMainScopeContext);

  const internalContextValue = useMemo(
    (): SidebarInternalContextValue => ({
      setHoverSuppressed,
      setHovered,
      setFocused,
      isResponsiveOverlay,
      mainScopeId,
    }),
    [isResponsiveOverlay, mainScopeId, setHovered, setFocused],
  );

  return (
    <SidebarContext value={contextValue}>
      <SidebarInternalContext value={internalContextValue}>{children}</SidebarInternalContext>
    </SidebarContext>
  );
}

SidebarProvider.displayName = 'Sidebar.Provider';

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

interface SidebarRootProps extends ElementProps<HTMLDivElement> {
  /**
   * Override expansion type. If omitted, uses type from SidebarProvider.
   * @default 'push'
   */
  type?: SidebarVariants['type'];
  /**
   * Whether the sidebar displays border divider along its inner edge.
   * @default true
   */
  bordered?: SidebarVariants['bordered'];
  /**
   * Layout presentation variant:
   * - `'docked'`: Standard flush sidebar docked to the edge.
   * - `'inset'`: Sits cleanly inset below a top header or inside frame canvas.
   * - `'floating'`: Floating elevated card with rounded corners and shadow.
   * If omitted, uses variant from SidebarProvider.
   * @default 'docked'
   */
  variant?: SidebarVariants['variant'];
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
   * Initial uncontrolled expanded width in pixels (used when resizing with `PanelSplitter`).
   * @default 270
   */
  defaultWidth?: number;
  /**
   * Minimum width in pixels allowed when resizing with `PanelSplitter`.
   * @default 180
   */
  minWidth?: number;
  /**
   * Maximum width in pixels allowed when resizing with `PanelSplitter`.
   * @default 480
   */
  maxWidth?: number;
  /**
   * Called whenever the sidebar width changes via `PanelSplitter`.
   */
  onWidthChange?: (width: number) => void;
  /**
   * Custom collapsed width override.
   * @default var(--theme-size-xl)
   */
  collapsedWidth?: '0px' | (string & {});
  /**
   * Override dock position. If omitted, uses position from SidebarProvider.
   * @default 'left'
   */
  position?: SidebarVariants['position'];
  /**
   * Surface elevation level of the sidebar.
   * Defaults to `0` when `variant="inset"`.
   * If omitted, uses level from SidebarProvider.
   */
  level?: SidebarLevel;
  /**
   * Accessible label used by `AppFrame.Root`'s skip links bar.
   * @default 'Sidebar navigation'
   */
  skipLinkLabel?: string;
  children?: React.ReactNode;
}

const overlaySpacerStyle = style(
  {
    flexShrink: 0,
    selectors: {
      '[data-app-frame="true"] > &': {
        gridArea: 'sidebar',
      },
    },
  },
  { layer: 'components' },
);

function SidebarRoot({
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
    hoverBehaviour,
  } = useSidebar();
  const internalContext = use(SidebarInternalContext);
  const generatedId = useId();
  const id = providedId ?? `sidebar-${generatedId}`;

  const setFocused = internalContext?.setFocused;
  const setHoverSuppressed = internalContext?.setHoverSuppressed;
  const setHovered = internalContext?.setHovered;
  const isResponsiveOverlay = internalContext?.isResponsiveOverlay ?? false;

  const type = isResponsiveOverlay ? 'overlay' : (typeProp ?? typeContext ?? 'push');
  const variant = variantProp ?? variantContext ?? 'docked';
  const position = positionProp ?? positionContext ?? 'left';
  const level = levelProp ?? levelContext ?? (variant === 'inset' ? 0 : undefined);
  const collapsedWidth = collapsedWidthProp ?? (isResponsiveOverlay ? '0px' : undefined);

  const rootRef = useRef<HTMLDivElement>(null);

  const initialNumericWidth = defaultWidth ?? parsePixelWidth(width, DEFAULT_SIDEBAR_WIDTH_PX);
  const controlledNumericWidth =
    typeof width === 'number' && onWidthChange !== undefined ? width : undefined;

  const {
    width: resizedNumericWidth,
    hasResized,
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

  const dismissRef = useDismissible({
    open: isResponsiveOverlay && !collapsed,
    onDismiss: dismissOverlay,
    dismissOnClickOutside: false,
  });

  const mergedRef = useMergeRefs(ref, rootRef, dismissRef);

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
  const isInertCollapsed = isHiddenZeroCollapsed && hoverBehaviour !== 'expand';

  const isSkipTarget = useRegisterSkipLink({
    id,
    label: skipLinkLabel,
    order: SKIP_LINK_ORDER.sidebar,
    enabled: !isHiddenZeroCollapsed,
  });

  return (
    <>
      <PanelSplitterContext value={splitterContextValue}>
        <div
          ref={mergedRef}
          id={id}
          tabIndex={props.tabIndex ?? (isSkipTarget ? -1 : undefined)}
          aria-hidden={isInertCollapsed ? true : undefined}
          inert={isInertCollapsed ? true : undefined}
          data-part="sidebar"
          data-type={type}
          data-variant={variant}
          data-collapsed={collapsed ? 'true' : 'false'}
          data-visually-collapsed={visuallyCollapsed ? 'true' : 'false'}
          data-zero-collapsed-width={isZeroCollapsedWidth ? 'true' : undefined}
          data-hover-behavior={hoverBehaviour}
          data-resizing={isResizing ? 'true' : undefined}
          style={{
            ...customWidths,
            ...styleProp,
          }}
          className={cx(level !== undefined && `surface-${level}`, classes, className)}
          {...props}
          onPointerEnter={(e) => {
            setHovered?.(true);
            props.onPointerEnter?.(e);
          }}
          onPointerLeave={(e) => {
            setHovered?.(false);
            setFocused?.(false);
            props.onPointerLeave?.(e);
          }}
          onFocus={(e) => {
            setHoverSuppressed?.(false);
            if (e.target instanceof HTMLElement && e.target.hasAttribute('data-sidebar-toggle')) {
              setFocused?.(false);
            } else {
              setFocused?.(true);
            }
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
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
          }}
        >
          {children}
        </div>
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

const toggleIconStyle = style(
  {
    width: '18px',
    height: '18px',
    flexShrink: 0,
  },
  { layer: 'components' },
);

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
   * When `true` and `hoverBehaviour="expand"` is enabled on the sidebar, hovering this toggle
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
  const { collapsed, toggleCollapsed, position, hoverBehaviour, hoverTargetProps } = useSidebar();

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
      if (expandOnHover && hoverBehaviour === 'expand' && collapsed) {
        hoverTargetProps.onPointerEnter(e);
      }
      onPointerEnter?.(e);
    },
    [collapsed, expandOnHover, hoverBehaviour, hoverTargetProps, onPointerEnter],
  );

  const handlePointerLeave = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (expandOnHover && hoverBehaviour === 'expand') {
        hoverTargetProps.onPointerLeave(e);
      }
      onPointerLeave?.(e);
    },
    [expandOnHover, hoverBehaviour, hoverTargetProps, onPointerLeave],
  );

  const chevronPath = position === 'right' ? 'm10 15-3-3 3-3' : 'm14 9 3 3-3 3';
  const filledPanePath =
    position === 'right'
      ? 'M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4V3Z'
      : 'M5 3h4v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z';

  return (
    <Button
      ref={ref}
      data-sidebar-toggle="true"
      type="button"
      variant="ghost"
      aria-expanded={!collapsed}
      aria-label={collapsed ? expandLabel : collapseLabel}
      onClick={handleClick}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      size="sm"
      width="square"
      className={className}
      icon={
        children || (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={toggleIconStyle.className}
          >
            <rect width="18" height="18" x="3" y="3" rx="2" />
            <path d={position === 'right' ? 'M15 3v18' : 'M9 3v18'} />
            {collapsed ? (
              <path d={chevronPath} />
            ) : (
              <path d={filledPanePath} fill="currentColor" stroke="none" />
            )}
          </svg>
        )
      }
      {...props}
    />
  );
}

SidebarToggle.displayName = 'Sidebar.Toggle';

const collapsedHeaderSelector = '[data-visually-collapsed="true"] &';

const sidebarHeaderRecipe = recipe(
  {
    layer: 'components',
    extend: [paddingStyles, borderBottomStyles],
    base: {
      boxSizing: 'border-box',
      minHeight: sidebarContract.headerHeight,
    },
    variants: {
      height: {
        auto: {},
        'top-nav': {
          minHeight: vars.size.xl,
          paddingBlock: vars.spacing['2xs'],
          selectors: {
            '[data-app-frame="true"] &': {
              minHeight: `max(${vars.size.sm}, ${appFrameContract.topNavHeight})`,
            },
          },
        },
        custom: {
          paddingBlock: vars.spacing['2xs'],
        },
      },
    },
    compoundVariants: [
      {
        variants: { height: 'top-nav', padding: 'none' },
        style: { paddingBlock: 0 },
      },
      {
        variants: { height: 'custom', padding: 'none' },
        style: { paddingBlock: 0 },
      },
    ],
    defaultVariants: {
      bordered: false,
      height: 'auto',
    },
  },
  'sidebar-header',
);

type SidebarHeaderVariants = RecipeVariants<typeof sidebarHeaderRecipe>;

const sidebarHeaderTitleStyle = style(
  {
    display: 'flex',
    alignItems: 'center',
    opacity: 1,
    flex: 1,
    minWidth: 0,
    marginRight: vars.spacing.xs,
    whiteSpace: 'nowrap',
    transition: `opacity ${vars.duration.fast} ${vars.ease.default}, margin-right ${vars.duration.normal} ${vars.ease.default}`,
    selectors: {
      '& > *': {
        flexShrink: 0,
        whiteSpace: 'nowrap',
      },
      [collapsedHeaderSelector]: {
        opacity: 0,
        width: 0,
        flex: 0,
        marginRight: 0,
        pointerEvents: 'none',
        textOverflow: 'clip',
        // Delay layout collapse until after opacity fade completes
        transition: `opacity ${vars.duration.fast} ${vars.ease.default}, width 0s linear ${vars.duration.fast}, flex 0s linear ${vars.duration.fast}, margin-right 0s linear ${vars.duration.fast}`,
      },
    },
  },
  { layer: 'components' },
);

const sidebarHeaderTitleCollapsedStyle = style(
  {
    display: 'none',
    alignItems: 'center',
    minWidth: 0,
    selectors: {
      [collapsedHeaderSelector]: {
        display: 'inline-flex',
      },
    },
  },
  { layer: 'components' },
);

const sidebarHeaderActionsStyle = style(
  {
    marginLeft: 'auto',
  },
  { layer: 'components' },
);

interface SidebarHeaderProps extends ElementProps<HTMLDivElement> {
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
   * Minimum height of the sidebar header:
   * - `'auto'`: Standard compact sidebar header (`sidebarContract.headerHeight`, default `vars.size.sm`).
   * - `'top-nav'`: Matches `TopNav.Root` height (`appFrameContract.topNavHeight`, or `vars.size.xl` standalone) so bottom borders align flush.
   * - `number | string`: Explicit CSS length applied via `sidebarContract.headerHeight` (e.g. `56` or `'3.5rem'`).
   * Defaults to `'top-nav'` inside `AppFrame.Root layout="sidebar"` and `'auto'` otherwise.
   */
  height?: 'auto' | 'top-nav' | number | (string & {});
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
  style: styleProp,
  children,
  ref,
  ...props
}: SidebarHeaderProps): React.JSX.Element {
  const appFrame = useOptionalAppFrame();
  const resolvedHeight = height ?? (appFrame?.layout === 'sidebar' ? 'top-nav' : 'auto');
  const heightVariant: NonNullable<SidebarHeaderVariants['height']> =
    resolvedHeight === 'auto' ? 'auto' : resolvedHeight === 'top-nav' ? 'top-nav' : 'custom';
  const customHeight =
    heightVariant === 'custom'
      ? typeof resolvedHeight === 'number'
        ? `${resolvedHeight}px`
        : resolvedHeight
      : undefined;
  const contractStyle = customHeight
    ? { ...sidebarContract.$set({ headerHeight: customHeight }), ...styleProp }
    : styleProp;

  return (
    <HStack
      ref={ref}
      align="center"
      justify="between"
      width="full"
      flex="none"
      data-part="sidebar-header"
      data-height={heightVariant}
      style={contractStyle}
      className={cx(sidebarHeaderRecipe({ bordered, padding, height: heightVariant }), className)}
      {...props}
    >
      {title && <span className={sidebarHeaderTitleStyle.className}>{title}</span>}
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

type SidebarBodyScrollbar = 'thin' | 'default';

interface SidebarBodyProps extends ElementProps<HTMLDivElement> {
  /**
   * Scrollbar style.
   * @default 'thin'
   */
  scrollbar?: SidebarBodyScrollbar;
  /**
   * Padding scale for the scrollable sidebar body.
   * @default 'sm'
   */
  padding?: PaddingVariant;
  children?: React.ReactNode;
}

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

const sidebarFooterRecipe = recipe(
  {
    layer: 'components',
    extend: [paddingStyles, borderTopStyles],
    base: {
      minWidth: 0,
      boxSizing: 'border-box',
      overflow: 'hidden',
      whiteSpace: 'nowrap',
      transition: `opacity ${vars.duration.fast} ${vars.ease.default}, max-height ${vars.duration.normal} ${vars.ease.default}`,
      selectors: {
        [collapsedHeaderSelector]: {
          opacity: 0,
          maxHeight: 0,
          paddingBlock: 0,
          borderTopWidth: 0,
          pointerEvents: 'none',
          transition: `opacity ${vars.duration.fast} ${vars.ease.default}, max-height 0s linear ${vars.duration.fast}`,
        },
      },
    },
    defaultVariants: {
      bordered: false,
    },
  },
  'sidebar-footer',
);

type SidebarFooterVariants = RecipeVariants<typeof sidebarFooterRecipe>;

const sidebarFooterContentStyle = style(
  {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'inherit',
    width: '100%',
    flex: 1,
    minWidth: 0,
    gap: vars.spacing.xs,
    selectors: {
      '& > *': {
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      },
    },
  },
  { layer: 'components' },
);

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
  return (
    <HStack
      ref={ref}
      align="center"
      width="full"
      flex="none"
      data-part="sidebar-footer"
      className={cx(sidebarFooterRecipe({ bordered, padding }), className)}
      {...props}
    >
      {children && <div className={sidebarFooterContentStyle.className}>{children}</div>}
    </HStack>
  );
}

SidebarFooter.displayName = 'Sidebar.Footer';

const noShrinkNoWrap: { flexShrink: number; whiteSpace: 'nowrap' } = {
  flexShrink: 0,
  whiteSpace: 'nowrap',
};

const sidebarContentRecipe = recipe(
  {
    layer: 'components',
    base: {
      display: 'flex',
      flexDirection: 'column',
      boxSizing: 'border-box',
      minWidth: 0,
    },
    variants: {
      flex: {
        true: {
          flex: 1,
          minHeight: 0,
        },
      },
      collapseBehavior: {
        none: {},
        clip: {
          whiteSpace: 'nowrap',
          selectors: {
            '& > *': noShrinkNoWrap,
          },
        },
        fade: {
          whiteSpace: 'nowrap',
          transition: `opacity ${vars.duration.fast} ${vars.ease.default}`,
          selectors: {
            '& > *': noShrinkNoWrap,
            [collapsedHeaderSelector]: {
              opacity: 0,
              pointerEvents: 'none',
            },
          },
        },
        collapse: {
          whiteSpace: 'nowrap',
          transition: `opacity ${vars.duration.fast} ${vars.ease.default}`,
          selectors: {
            '& > *': noShrinkNoWrap,
            [collapsedHeaderSelector]: {
              opacity: 0,
              pointerEvents: 'none',
              maxHeight: 0,
              transition: `opacity ${vars.duration.fast} ${vars.ease.default}, max-height 0s linear ${vars.duration.fast}`,
            },
          },
        },
      },
    },
    defaultVariants: {
      collapseBehavior: 'clip',
    },
  },
  'sidebar-content',
);

type SidebarContentVariants = RecipeVariants<typeof sidebarContentRecipe>;

interface SidebarContentProps extends ElementProps<HTMLDivElement> {
  /**
   * Whether the content wrapper expands to fill available vertical space (`flex: 1`).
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
  const classes = sidebarContentRecipe({ flex, collapseBehavior });
  return (
    <div ref={ref} className={cx(classes, className)} {...props}>
      {children}
    </div>
  );
}

SidebarContent.displayName = 'Sidebar.Content';

const sidebarHoverZoneRecipe = recipe(
  {
    layer: 'components',
    base: {
      boxSizing: 'border-box',
      zIndex: 35,
    },
    variants: {
      variant: {
        edge: {
          position: 'fixed',
          top: 0,
          bottom: 0,
        },
        gutter: {
          height: '100%',
        },
        inline: {},
      },
      position: {
        left: {
          left: 0,
        },
        right: {
          right: 0,
        },
      },
    },
    defaultVariants: {
      variant: 'edge',
      position: 'left',
    },
  },
  'sidebar-hover-zone',
);

type SidebarHoverZoneVariants = RecipeVariants<typeof sidebarHoverZoneRecipe>;

export interface SidebarHoverZoneProps extends ElementProps<HTMLDivElement> {
  /**
   * Layout presentation variant:
   * - `'edge'`: Fixed to the screen or frame edge matching position.
   * - `'gutter'`: Normal block element that fills height.
   * - `'inline'`: Zero-styling trigger wrapper.
   * @default 'edge'
   */
  variant?: SidebarHoverZoneVariants['variant'];
  /**
   * Dock position override.
   * If omitted, inherits from SidebarProvider.
   * @default 'left'
   */
  position?: SidebarVariants['position'];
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
    hoverBehaviour,
    visuallyCollapsed,
    hoverTargetProps,
  } = useSidebar();
  const position = positionProp ?? positionContext ?? 'left';

  const classes = sidebarHoverZoneRecipe({
    variant,
    position,
  });

  const customStyle = width ? { width, ...styleProp } : styleProp;

  const isEnabled = hoverBehaviour === 'expand';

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
  hoverBehaviour,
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
      hoverBehaviour={hoverBehaviour}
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

/**
 * Returns `true` when an enclosing `Sidebar.Provider` exists in the current `AppFrame.Main` scope.
 */
export function useHasScopedSidebarProvider(): boolean {
  const context = use(SidebarContext);
  const internalContext = use(SidebarInternalContext);
  const mainScopeId = use(AppFrameMainScopeContext);
  return context !== null && (internalContext?.mainScopeId ?? null) === mainScopeId;
}

function SidebarSmartRoot(props: SidebarProps): React.JSX.Element {
  const hasSameScopeProvider = useHasScopedSidebarProvider();
  const hasProviderProps =
    props.collapsed !== undefined ||
    props.defaultCollapsed !== undefined ||
    props.onCollapsedChange !== undefined ||
    props.collapseBelow !== undefined ||
    props.hoverBehaviour !== undefined ||
    props.hoverLeaveDelay !== undefined;

  if (hasSameScopeProvider && !hasProviderProps) {
    return <SidebarRoot {...props} />;
  }
  return <SidebarCombined {...props} />;
}
SidebarSmartRoot.displayName = 'Sidebar.Root';

export {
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

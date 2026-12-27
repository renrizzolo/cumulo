'use client';

import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  AppFrameMainScopeContext,
  useBelowBreakpoint,
  type AppFrameBreakpoint,
} from '../../hooks/useAppFrame.js';
import type {
  SidebarHoverBehavior,
  SidebarLevel,
  SidebarPosition,
  SidebarType,
  SidebarVariant,
} from './SidebarStyles.js';

export interface SidebarAppearanceProps {
  /**
   * Expansion type of the sidebar:
   * - `'push'`: Expands within document flow, pushing adjacent content.
   * - `'overlay'`: Expands over adjacent content without shifting layout.
   * @default 'push'
   */
  type?: SidebarType;
  /**
   * Visual layout variant of the sidebar:
   * - `'docked'`: Standard pinned sidebar with outer border.
   * - `'inset'`: Inset sidebar flush with adjacent canvas, zero inline padding on header/menu/footer.
   * - `'floating'`: Floating sidebar elevated with rounded corners and margin.
   * @default 'docked'
   */
  variant?: SidebarVariant;
  /**
   * Sidebar dock position.
   * @default 'left'
   */
  position?: SidebarPosition;
  /**
   * Surface elevation level of the sidebar.
   * When set, scopes `--surface-bg` and `--surface-bg-x1` so the sidebar and
   * child nav items use the corresponding surface background and hover/active colors.
   * Defaults to `0` when `variant="inset"`.
   */
  level?: SidebarLevel;
}

export interface SidebarHoverOptions {
  /**
   * Strategy for showing items on hover when collapsed:
   * - `'expand'`: Expand the sidebar to full width on hover.
   * - `'tooltip'`: Keeps sidebar collapsed and displays floating tooltips adjacent to items.
   * - `'none'`: No hover tooltips.
   * @default 'none'
   */
  hoverBehavior?: SidebarHoverBehavior;
  /**
   * Delay in milliseconds before visually collapsing the sidebar after pointer leaves
   * the sidebar and any registered hover targets. Useful for multi-element hover targets
   * and bridging borders/gutters.
   * @default 0
   */
  hoverLeaveDelay?: number;
}

export interface SidebarHoverTargetProps {
  onPointerEnter: (e: React.PointerEvent) => void;
  onPointerLeave: (e: React.PointerEvent) => void;
}

export interface SidebarContextValue
  extends
    Required<Pick<SidebarAppearanceProps, 'type' | 'variant' | 'position'>>,
    Pick<SidebarAppearanceProps, 'level'>,
    Required<Pick<SidebarHoverOptions, 'hoverBehavior'>>,
    Pick<SidebarHoverOptions, 'hoverLeaveDelay'> {
  /** Whether the sidebar is currently explicitly toggled to collapsed mode. */
  collapsed: boolean;
  /** Whether the sidebar is currently visually collapsed (accounting for hover and focus expansion). */
  visuallyCollapsed: boolean;
  /** Sets the collapsed state of the sidebar. */
  setCollapsed: (collapsed: boolean) => void;
  /** Toggles the collapsed state between expanded and icon-only. */
  toggleCollapsed: () => void;
  /** Event handlers to attach to any element that should participate in triggering sidebar hover expansion. */
  hoverTargetProps: SidebarHoverTargetProps;
  /** ID of the rendered sidebar element for `aria-controls` on `Sidebar.Toggle`. */
  sidebarId?: string;
}

export interface SidebarInternalContextValue {
  setHoverSuppressed: (suppressed: boolean) => void;
  setHovered: (hovered: boolean) => void;
  setFocused: (focused: boolean) => void;
  registerSidebarId: (id: string) => () => void;
  toggleRef: React.RefObject<HTMLButtonElement | null>;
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
    throw new Error('useSidebar must be used within a Sidebar.Provider or Sidebar.Root');
  }
  return contextValue;
}

export interface SidebarProviderProps extends SidebarAppearanceProps, SidebarHoverOptions {
  /** Controlled collapsed state. */
  collapsed?: boolean;
  /**
   * Uncontrolled initial collapsed state.
   * @default false
   */
  defaultCollapsed?: boolean;
  /** Callback fired when collapsed state changes. */
  onCollapsedChange?: (collapsed: boolean) => void;
  /**
   * Breakpoint token or pixel width below which
   * the sidebar automatically collapses and switches to `'overlay'` mode.
   */
  collapseBelow?: AppFrameBreakpoint;
  children?: React.ReactNode;
}

export function SidebarProvider({
  type = 'push',
  collapsed: controlledCollapsed,
  defaultCollapsed = false,
  onCollapsedChange,
  collapseBelow,
  position = 'left',
  hoverBehavior = 'none',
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
    !isCollapsed || (hoverBehavior === 'expand' && !hoverSuppressed && (isHovered || isFocused));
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

  const [sidebarId, setSidebarId] = useState<string | undefined>(undefined);
  const registerSidebarId = useCallback((id: string): (() => void) => {
    setSidebarId(id);
    return () => {
      setSidebarId((prev) => (prev === id ? undefined : prev));
    };
  }, []);

  const contextValue = useMemo(
    (): SidebarContextValue => ({
      type: effectiveType,
      collapsed: isCollapsed,
      visuallyCollapsed,
      setCollapsed,
      toggleCollapsed,
      position,
      hoverBehavior,
      level,
      variant,
      hoverLeaveDelay,
      hoverTargetProps,
      sidebarId,
    }),
    [
      effectiveType,
      isCollapsed,
      visuallyCollapsed,
      setCollapsed,
      toggleCollapsed,
      position,
      hoverBehavior,
      level,
      variant,
      hoverLeaveDelay,
      hoverTargetProps,
      sidebarId,
    ],
  );

  const mainScopeId = use(AppFrameMainScopeContext);
  const toggleRef = useRef<HTMLButtonElement | null>(null);

  const internalContextValue = useMemo(
    (): SidebarInternalContextValue => ({
      setHoverSuppressed,
      setHovered,
      setFocused,
      registerSidebarId,
      toggleRef,
      isResponsiveOverlay,
      mainScopeId,
    }),
    [isResponsiveOverlay, mainScopeId, registerSidebarId, setHovered, setFocused],
  );

  return (
    <SidebarContext value={contextValue}>
      <SidebarInternalContext value={internalContextValue}>{children}</SidebarInternalContext>
    </SidebarContext>
  );
}

SidebarProvider.displayName = 'Sidebar.Provider';

/**
 * Returns `true` when an enclosing `Sidebar.Provider` exists in the current `AppFrame.Main` scope.
 */
export function useHasScopedSidebarProvider(): boolean {
  const context = use(SidebarContext);
  const internalContext = use(SidebarInternalContext);
  const mainScopeId = use(AppFrameMainScopeContext);
  return context !== null && (internalContext?.mainScopeId ?? null) === mainScopeId;
}

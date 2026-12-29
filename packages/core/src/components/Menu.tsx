'use client';

import { recipe, style, cx, type RecipeVariants } from '@cumulo/css';
import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type MouseEvent,
} from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { useControllableState } from '../hooks/useControllableState.js';
import {
  useDismissible,
  handlePopoverToggleEvent,
  safeHidePopover,
  safeShowPopover,
  togglePopoverFromTrigger,
} from '../hooks/useDismissible.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { usePartsRegistry } from '../hooks/usePartsRegistry.js';
import { mergeAnchorNames, useRender, type RenderProp } from '../hooks/useRender.js';
import { useRovingList, type RovingListItem } from '../hooks/useRovingList.js';
import { iconSlotStyle, renderIcon } from '../icons.js';
import { focusRing } from '../intents.js';
import { anchorPlacementVariants } from '../placements.js';
import { popoverTransition } from '../transitions.js';
import { Button, buttonTypeProps } from './Button.js';
import { Divider, type DividerProps } from './Divider.js';
import type { SurfaceLevel } from './Surface.js';

export type MenuLevel = SurfaceLevel | 'inherit';

export interface MenuContextValue {
  id: string;
  triggerId: string;
  registerTriggerId: (id: string) => () => void;
  open: boolean;
  level?: MenuLevel;
  setOpen: (open: boolean) => void;
  toggle: () => void;
  close: () => void;
  /** Closes this menu and every ancestor menu up to the root menu. */
  closeAll: () => void;
  menuRef: React.RefObject<HTMLDivElement | null>;
  triggerRef: React.RefObject<HTMLElement | null>;
  openFocusTarget: 'first' | 'last';
  setOpenFocusTarget: (target: 'first' | 'last') => void;
  /** Whether this menu context represents a nested submenu. */
  isSubmenu: boolean;
}

interface SubmenuNode {
  id: string;
  depth: number;
  triggerRef: React.RefObject<HTMLElement | null>;
  menuRef: React.RefObject<HTMLDivElement | null>;
  onPathOpenChange: (open: boolean) => void;
}

interface MenuTreeContextValue {
  rootOpen: boolean;
  submenuPath: readonly string[];
  /** Path of submenu IDs from root to the current menu level (`[]` for `Menu.Root`). */
  currentPath: readonly string[];
  /** Depth of the current menu level (`0` for `Menu.Root`, `1` for first-level `Menu.Sub`, etc.). */
  depth: number;
  shouldFocusSubmenuOnOpen: boolean;
  registerSubmenuNode: (node: SubmenuNode) => () => void;
  seedSubmenuPath: (path: readonly string[]) => void;
  syncControlledSubmenu: (path: readonly string[], open: boolean) => void;
  openSubmenuPath: (nextPath: readonly string[], focusOnOpen: boolean) => void;
  closeSubmenu: (depth: number, subId: string, restoreFocusToTrigger?: boolean) => void;
  promoteSubmenuOpen: () => void;
  truncateSubmenuPath: (length: number, restoreFocusToTrigger?: boolean) => void;
  dismissOneLevel: () => void;
  closeAll: (restoreFocus?: boolean) => void;
  scheduleSubmenuPath: (targetPath: readonly string[], delayMs: number) => void;
  cancelHoverTimer: () => void;
}

interface MenuListContextValue {
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  registerItem: (entry: RovingListItem) => () => void;
}

interface MenuSubInternalContextValue {
  path: readonly string[];
  parentPath: readonly string[];
  focusFirstItemRef: React.RefObject<(() => boolean) | null>;
  prepareOpen: () => void;
}

const EMPTY_PATH: readonly string[] = [];
const HOVER_OPEN_DELAY_MS = 120;
const HOVER_CLOSE_DELAY_MS = 150;

function canHoverOpen(event: React.PointerEvent<HTMLElement>): boolean {
  if (event.pointerType === 'touch') return false;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(hover: hover)').matches;
  }
  return event.pointerType === 'mouse' || event.pointerType === 'pen';
}

function pathsEqual(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((entry, index) => entry === b[index]);
}

const MenuContext = createContext<MenuContextValue | null>(null);
const MenuTreeContext = createContext<MenuTreeContextValue | null>(null);
const MenuListContext = createContext<MenuListContextValue | null>(null);
const MenuSubInternalContext = createContext<MenuSubInternalContextValue | null>(null);

function useMenuListItem(
  disabled: boolean,
  ref: React.Ref<HTMLButtonElement> | undefined,
  onFocus?: React.FocusEventHandler<HTMLButtonElement>,
) {
  const list = use(MenuListContext);
  const itemId = useId();
  const registerItem = list?.registerItem;
  const setActiveId = list?.setActiveId;

  const registerRef = useCallback(
    (element: HTMLButtonElement | null): (() => void) | void => {
      if (!element || !registerItem) return;
      return registerItem({ id: itemId, element, disabled });
    },
    [disabled, itemId, registerItem],
  );

  const mergedRef = useMergeRefs<HTMLButtonElement>(registerRef, ref);
  const tabIndex = disabled ? -1 : list ? (list.activeId === itemId ? 0 : -1) : undefined;

  const handleFocus = useCallback(
    (event: React.FocusEvent<HTMLButtonElement>) => {
      if (!disabled) {
        setActiveId?.(itemId);
      }
      onFocus?.(event);
    },
    [disabled, itemId, onFocus, setActiveId],
  );

  return { mergedRef, tabIndex, handleFocus };
}

export const useMenu = (): MenuContextValue => {
  const context = use(MenuContext);
  if (!context) {
    throw new Error('useMenu must be used within a Menu.Root');
  }
  return context;
};

/* -------------------------------------------------------------------------------------------------
 * MenuRoot
 * -----------------------------------------------------------------------------------------------*/

export interface MenuRootProps {
  /** Controlled open state of the menu. */
  open?: boolean;
  /**
   * Initial open state for uncontrolled usage.
   * @default false
   */
  defaultOpen?: boolean;
  /** Callback fired when the menu opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Optional base ID used to derive CSS anchor names and ARIA attributes. */
  id?: string;
  /**
   * Surface elevation level for the menu content.
   * Can be 0, 1, 2, or 'inherit' to inherit the surface level from the parent context.
   * @default 0
   */
  level?: MenuLevel;
  /** Menu subcomponents (`Menu.Trigger`, `Menu.Content`, etc.). */
  children?: ReactNode;
}

function MenuRoot({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  id: providedId,
  level = 0,
  children,
}: MenuRootProps): React.JSX.Element {
  const [open, setOpen] = useControllableState({
    value: controlledOpen,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });

  const generatedId = useId();
  const id = providedId || generatedId;
  const defaultTriggerId = `${id}-trigger`;
  const { registerPart: registerTriggerPart, getPartId: getTriggerPartId } =
    usePartsRegistry<'trigger'>();
  const triggerId = getTriggerPartId('trigger') ?? defaultTriggerId;
  const registerTriggerId = useCallback(
    (customId: string) => registerTriggerPart('trigger', customId),
    [registerTriggerPart],
  );
  const menuRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const [openFocusTarget, setOpenFocusTarget] = useState<'first' | 'last'>('first');

  const [submenuPath, setSubmenuPath] = useState<readonly string[]>(EMPTY_PATH);
  const submenuPathRef = useRef<readonly string[]>(EMPTY_PATH);
  const [shouldFocusSubmenuOnOpen, setShouldFocusSubmenuOnOpen] = useState(true);
  const submenuNodesRef = useRef(new Map<string, SubmenuNode>());
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelHoverTimer = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  useEffect(() => cancelHoverTimer, [cancelHoverTimer]);

  const registerSubmenuNode = useCallback((node: SubmenuNode): (() => void) => {
    submenuNodesRef.current.set(node.id, node);
    return () => {
      if (submenuNodesRef.current.get(node.id) === node) {
        submenuNodesRef.current.delete(node.id);
      }
    };
  }, []);

  const applySubmenuPath = useCallback(
    (
      nextPath: readonly string[],
      options?: {
        focusOnOpen?: boolean;
        notify?: boolean;
        restoreFocusToClosedTrigger?: boolean;
      },
    ) => {
      const prevPath = submenuPathRef.current;
      if (pathsEqual(prevPath, nextPath)) return;
      if (options?.focusOnOpen !== undefined) {
        setShouldFocusSubmenuOnOpen(options.focusOnOpen);
      }

      const notify = options?.notify ?? true;
      const droppedIds = prevPath.filter((entry) => !nextPath.includes(entry));
      const addedIds = nextPath.filter((entry) => !prevPath.includes(entry));

      let triggerToFocus: HTMLElement | null = null;
      if (options?.restoreFocusToClosedTrigger && droppedIds.length > 0) {
        const active = document.activeElement;
        const wasFocusedInDropped = droppedIds.some((droppedId) => {
          const node = submenuNodesRef.current.get(droppedId);
          return node?.menuRef.current?.contains(active) ?? false;
        });
        if (wasFocusedInDropped) {
          const shallowestId = droppedIds[0];
          triggerToFocus =
            (shallowestId ? submenuNodesRef.current.get(shallowestId)?.triggerRef.current : null) ??
            null;
        }
      }

      // Update live path ref before calling hidePopover so any synchronous/queued toggle
      // events from dropped popovers see the new path and do not clobber a newly opened sibling.
      submenuPathRef.current = nextPath;

      // Close dropped submenus from innermost to outermost.
      for (let i = droppedIds.length - 1; i >= 0; i -= 1) {
        const droppedId = droppedIds[i];
        const node = droppedId ? submenuNodesRef.current.get(droppedId) : undefined;
        if (node) {
          safeHidePopover(node.menuRef.current);
          if (notify) {
            node.onPathOpenChange(false);
          }
        }
      }

      if (notify) {
        for (const addedId of addedIds) {
          submenuNodesRef.current.get(addedId)?.onPathOpenChange(true);
        }
      }

      setSubmenuPath(nextPath);
      triggerToFocus?.focus();
    },
    [],
  );

  const seedSubmenuPath = useCallback((path: readonly string[]) => {
    const prev = submenuPathRef.current;
    // If a deeper child already seeded a path that includes this prefix, keep it intact.
    if (prev.length >= path.length && path.every((entry, idx) => prev[idx] === entry)) {
      return;
    }
    submenuPathRef.current = path;
    setSubmenuPath(path);
  }, []);

  const syncControlledSubmenu = useCallback(
    (path: readonly string[], isOpen: boolean) => {
      const prev = submenuPathRef.current;
      const depth = path.length - 1;
      const subId = path[depth];
      if (!subId) return;

      if (isOpen) {
        if (prev[depth] === subId) return;
        applySubmenuPath(path, { notify: false, restoreFocusToClosedTrigger: false });
      } else if (prev[depth] === subId) {
        applySubmenuPath(prev.slice(0, depth), {
          notify: false,
          restoreFocusToClosedTrigger: false,
        });
      }
    },
    [applySubmenuPath],
  );

  const openSubmenuPath = useCallback(
    (nextPath: readonly string[], focusOnOpen: boolean) => {
      cancelHoverTimer();
      applySubmenuPath(nextPath, { focusOnOpen, notify: true });
    },
    [applySubmenuPath, cancelHoverTimer],
  );

  const closeSubmenu = useCallback(
    (depth: number, subId: string, restoreFocusToTrigger = false) => {
      cancelHoverTimer();
      const prev = submenuPathRef.current;
      if (prev[depth] !== subId) return;
      applySubmenuPath(prev.slice(0, depth), {
        notify: true,
        restoreFocusToClosedTrigger: restoreFocusToTrigger,
      });
    },
    [applySubmenuPath, cancelHoverTimer],
  );

  const promoteSubmenuOpen = useCallback(() => {
    cancelHoverTimer();
    setShouldFocusSubmenuOnOpen(true);
  }, [cancelHoverTimer]);

  const truncateSubmenuPath = useCallback(
    (length: number, restoreFocusToTrigger = false) => {
      cancelHoverTimer();
      const prev = submenuPathRef.current;
      if (prev.length <= length) return;
      applySubmenuPath(prev.slice(0, length), {
        notify: true,
        restoreFocusToClosedTrigger: restoreFocusToTrigger,
      });
    },
    [applySubmenuPath, cancelHoverTimer],
  );

  const scheduleSubmenuPath = useCallback(
    (targetPath: readonly string[], delayMs: number) => {
      cancelHoverTimer();
      hoverTimerRef.current = setTimeout(() => {
        hoverTimerRef.current = null;
        applySubmenuPath(targetPath, { focusOnOpen: false, notify: true });
      }, delayMs);
    },
    [applySubmenuPath, cancelHoverTimer],
  );

  useEffect(() => {
    if (!open) {
      cancelHoverTimer();
      if (submenuPathRef.current.length > 0) {
        applySubmenuPath(EMPTY_PATH, { notify: true, restoreFocusToClosedTrigger: false });
      }
    }
  }, [applySubmenuPath, cancelHoverTimer, open]);

  const closeAll = useCallback(
    (restoreFocus = true) => {
      cancelHoverTimer();
      const wasFocusedInside = menuRef.current?.contains(document.activeElement) ?? false;
      if (submenuPathRef.current.length > 0) {
        applySubmenuPath(EMPTY_PATH, { notify: true, restoreFocusToClosedTrigger: false });
      }
      setOpen(false);
      safeHidePopover(menuRef.current);
      if (restoreFocus && wasFocusedInside) {
        triggerRef.current?.focus();
      }
    },
    [applySubmenuPath, cancelHoverTimer, setOpen],
  );

  const close = useCallback(() => {
    closeAll(true);
  }, [closeAll]);

  const dismissOneLevel = useCallback(() => {
    cancelHoverTimer();
    const prev = submenuPathRef.current;
    if (prev.length > 0) {
      applySubmenuPath(prev.slice(0, -1), {
        notify: true,
        restoreFocusToClosedTrigger: true,
      });
      return;
    }
    closeAll(true);
  }, [applySubmenuPath, cancelHoverTimer, closeAll]);

  const toggle = useCallback(() => {
    setOpen(!open);
  }, [open, setOpen]);

  const treeValue = useMemo(
    (): MenuTreeContextValue => ({
      rootOpen: open,
      submenuPath,
      currentPath: EMPTY_PATH,
      depth: 0,
      shouldFocusSubmenuOnOpen,
      registerSubmenuNode,
      seedSubmenuPath,
      syncControlledSubmenu,
      openSubmenuPath,
      closeSubmenu,
      promoteSubmenuOpen,
      truncateSubmenuPath,
      dismissOneLevel,
      closeAll,
      scheduleSubmenuPath,
      cancelHoverTimer,
    }),
    [
      open,
      submenuPath,
      shouldFocusSubmenuOnOpen,
      registerSubmenuNode,
      seedSubmenuPath,
      syncControlledSubmenu,
      openSubmenuPath,
      closeSubmenu,
      promoteSubmenuOpen,
      truncateSubmenuPath,
      dismissOneLevel,
      closeAll,
      scheduleSubmenuPath,
      cancelHoverTimer,
    ],
  );

  const contextValue = useMemo(
    (): MenuContextValue => ({
      id,
      triggerId,
      registerTriggerId,
      open,
      level,
      setOpen,
      toggle,
      close,
      closeAll: close,
      menuRef,
      triggerRef,
      openFocusTarget,
      setOpenFocusTarget,
      isSubmenu: false,
    }),
    [id, triggerId, registerTriggerId, open, level, setOpen, toggle, close, openFocusTarget],
  );

  return (
    <MenuTreeContext value={treeValue}>
      <MenuContext value={contextValue}>{children}</MenuContext>
    </MenuTreeContext>
  );
}

/* -------------------------------------------------------------------------------------------------
 * MenuTrigger
 * -----------------------------------------------------------------------------------------------*/

export interface MenuTriggerRenderProps extends Omit<ElementProps<HTMLElement>, 'ref'> {
  ref: React.RefCallback<HTMLElement>;
}

export interface MenuTriggerProps extends Omit<ElementProps<HTMLElement>, 'aria-haspopup'> {
  /**
   * Custom render prop for polymorphic triggers: an intrinsic HTML tag name,
   * a React element to clone with merged trigger props, or a function `(props) => ReactElement`.
   *
   * When omitted, renders a default `<Button type="button">`. To customize button appearance,
   * pass `render={<Button variant="secondary" size="sm" />}`.
   */
  render?: RenderProp<MenuTriggerRenderProps>;
}

const MENU_TRIGGER_BASE_WINS: readonly string[] = [
  'aria-haspopup',
  'aria-expanded',
  'aria-controls',
  'popoverTarget',
  'popoverTargetAction',
];

function MenuTrigger({
  render,
  children,
  onClick,
  onKeyDown,
  style: styleProp,
  popoverTarget: _popoverTarget,
  popoverTargetAction: _popoverTargetAction,
  ref,
  ...props
}: MenuTriggerProps): React.JSX.Element {
  const {
    id,
    triggerId,
    registerTriggerId,
    open,
    setOpen,
    toggle,
    menuRef,
    triggerRef,
    setOpenFocusTarget,
  } = useMenu();
  const mergedRef = useMergeRefs<HTMLElement>(triggerRef, ref);
  const customId = props.id;

  useEffect(() => {
    if (!customId) return;
    return registerTriggerId(customId);
  }, [customId, registerTriggerId]);

  const anchorStyle = useMemo(
    (): React.CSSProperties => ({
      ...styleProp,
      anchorName: mergeAnchorNames(`--menu-${id}`, styleProp?.anchorName),
    }),
    [id, styleProp],
  );

  const handleClick = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      onClick?.(event);
      if (event.defaultPrevented) return;
      setOpenFocusTarget('first');
      togglePopoverFromTrigger(menuRef.current, event.currentTarget, toggle);
    },
    [menuRef, onClick, setOpenFocusTarget, toggle],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented) return;

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setOpenFocusTarget('first');
        setOpen(true);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setOpenFocusTarget('last');
        setOpen(true);
      }
    },
    [onKeyDown, setOpenFocusTarget, setOpen],
  );

  const renderProps: MenuTriggerRenderProps = {
    ...props,
    ...buttonTypeProps(render),
    id: props.id ?? triggerId,
    ref: mergedRef,
    popoverTarget: id,
    popoverTargetAction: 'toggle',
    'aria-haspopup': 'menu',
    'aria-expanded': open,
    'aria-controls': id,
    onClick: handleClick,
    onKeyDown: handleKeyDown,
    style: anchorStyle,
    children,
  };

  return useRender({
    render,
    props: renderProps,
    baseWins: MENU_TRIGGER_BASE_WINS,
    defaultRender: (defaultProps) => <Button type="button" {...defaultProps} />,
  });
}

/* -------------------------------------------------------------------------------------------------
 * MenuContent
 * -----------------------------------------------------------------------------------------------*/

export const menuContentRecipe = recipe(
  {
    layer: 'components',
    base: [
      popoverTransition,
      {
        position: 'fixed',
        positionArea: 'block-end span-inline-end',
        positionTryFallbacks: 'flip-block, flip-inline',
        margin: 0,
        inset: 'auto',
        boxSizing: 'border-box',
        outline: 'none',
        flexDirection: 'column',
        gap: '2px',
        minWidth: '180px',
        maxWidth: 'min(90vw, 320px)',
        padding: vars.spacing['2xs'],
        borderWidth: vars.surface.stroke.width,
        borderStyle: 'solid',
        borderColor: vars.surface.border,
        borderRadius: vars.radius.lg,
        backgroundColor: vars.surface.bg.DEFAULT,
        color: vars.surface.fg,
        boxShadow: vars.shadow['2'],
        zIndex: vars.z.popover,
        selectors: {
          '&:popover-open': {
            display: 'flex',
          },
          '&:not(:popover-open):not([data-state="open"])': {
            display: 'none',
          },
          '&::backdrop': {
            backgroundColor: 'transparent',
          },
        },
        '@supports': {
          'not (position-anchor: --a)': {
            inset: 0,
            margin: 'auto',
          },
        },
      },
    ],
    variants: {
      placement: anchorPlacementVariants({ offset: vars.spacing['2xs'] }),
    },
    defaultVariants: {
      placement: 'bottom-start',
    },
  },
  'menu-content',
);

export type MenuContentVariants = RecipeVariants<typeof menuContentRecipe>;

export interface MenuContentProps extends Omit<ElementProps<HTMLDivElement>, 'role' | 'popover'> {
  /**
   * Anchor placement relative to the menu trigger.
   * @default 'bottom-start'
   */
  placement?: MenuContentVariants['placement'];
  /**
   * Surface elevation level for the menu content.
   * Overrides the level defined on Menu.Root.
   * @default 0
   */
  level?: MenuLevel;
  children?: ReactNode;
}

function MenuContent({
  id: providedId,
  placement = 'bottom-start',
  level: levelProp,
  tabIndex,
  className,
  style: styleProp,
  onToggle,
  onKeyDown,
  children,
  ref,
  ...props
}: MenuContentProps): React.JSX.Element {
  const {
    id: rootId,
    triggerId,
    open,
    level: contextLevel,
    setOpen,
    menuRef,
    triggerRef,
    openFocusTarget,
  } = useMenu();
  const tree = use(MenuTreeContext);
  if (!tree) {
    throw new Error('Menu.Content must be used within a Menu.Root');
  }
  const { dismissOneLevel, closeAll } = tree;
  const id = providedId || rootId;

  const resolvedLevel = levelProp ?? contextLevel ?? 0;
  const surfaceClass = resolvedLevel !== 'inherit' ? `surface-${resolvedLevel}` : undefined;

  const {
    activeId,
    setActiveId,
    registerItem,
    focusFirst,
    focusLast,
    handleKeyDown: handleListKeyDown,
  } = useRovingList({
    orientation: 'vertical',
    loop: true,
    typeahead: true,
  });

  const listValue = useMemo(
    (): MenuListContextValue => ({
      activeId,
      setActiveId,
      registerItem,
    }),
    [activeId, setActiveId, registerItem],
  );

  // Focus first/last item on open, and restore focus to trigger if closed while focused inside.
  const wasOpenRef = useRef(false);
  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;

    if (open && !wasOpen) {
      const rafId = requestAnimationFrame(() => {
        const container = menuRef.current;
        if (!container || !container.isConnected || container.contains(document.activeElement)) {
          return;
        }
        const focused = openFocusTarget === 'last' ? focusLast() : focusFirst();
        if (!focused) {
          container.focus();
        }
      });
      return () => cancelAnimationFrame(rafId);
    }

    if (!open && wasOpen && menuRef.current?.contains(document.activeElement)) {
      triggerRef.current?.focus();
    }
  }, [focusFirst, focusLast, menuRef, open, openFocusTarget, triggerRef]);

  // Close the menu tree when focus moves completely outside the root menu and root trigger.
  useEffect(() => {
    if (!open) return;
    const handleDocumentFocusIn = (event: FocusEvent): void => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) {
        return;
      }
      closeAll(false);
    };
    document.addEventListener('focusin', handleDocumentFocusIn);
    return () => {
      document.removeEventListener('focusin', handleDocumentFocusIn);
    };
  }, [closeAll, menuRef, open, triggerRef]);

  const anchorStyle = useMemo(
    (): React.CSSProperties => ({
      positionAnchor: `--menu-${rootId}`,
      ...styleProp,
    }),
    [rootId, styleProp],
  );

  const handleToggle = useCallback(
    (e: React.ToggleEvent<HTMLDivElement>) => handlePopoverToggleEvent(e, setOpen, onToggle),
    [onToggle, setOpen],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        dismissOneLevel();
        return;
      }
      if (event.key === 'Tab') {
        closeAll(false);
        return;
      }

      handleListKeyDown(event);
    },
    [closeAll, dismissOneLevel, handleListKeyDown, onKeyDown],
  );

  const ignoreRefs = useMemo(
    (): ReadonlyArray<React.RefObject<HTMLElement | null>> => [triggerRef],
    [triggerRef],
  );

  const dismissibleRef = useDismissible({
    onDismiss: dismissOneLevel,
    onDismissOutside: closeAll,
    dismissOnClickOutside: true,
    ignoreRefs,
    open,
  });

  const classes = menuContentRecipe({ placement });
  const mergedRef = useMergeRefs(menuRef, dismissibleRef, ref);

  return (
    <MenuListContext value={listValue}>
      <div
        {...props}
        ref={mergedRef}
        id={id}
        role="menu"
        aria-labelledby={props['aria-labelledby'] ?? (props['aria-label'] ? undefined : triggerId)}
        tabIndex={tabIndex ?? -1}
        popover="auto"
        data-state={open ? 'open' : 'closed'}
        data-level={resolvedLevel}
        onToggle={handleToggle}
        onKeyDown={handleKeyDown}
        style={anchorStyle}
        className={cx(classes, surfaceClass, className)}
      >
        {children}
      </div>
    </MenuListContext>
  );
}

/* -------------------------------------------------------------------------------------------------
 * MenuItem
 * -----------------------------------------------------------------------------------------------*/

export const menuItemRecipe = recipe(
  {
    layer: 'components',
    extend: [focusRing],
    base: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: vars.spacing.sm,
      width: '100%',
      minHeight: vars.size.sm,
      paddingInline: vars.spacing.xs,
      paddingBlock: vars.spacing['2xs'],
      borderRadius: vars.radius.md,
      border: 'none',
      backgroundColor: 'transparent',
      fontFamily: vars.font.sans,
      fontSize: vars.font.size.sm,
      fontWeight: vars.font.weight.normal,
      color: vars.surface.fg,
      textAlign: 'start',
      cursor: 'pointer',
      userSelect: 'none',
      boxSizing: 'border-box',
      transition: `background-color ${vars.duration.fast} ${vars.ease.default}, color ${vars.duration.fast} ${vars.ease.default}`,
      ':hover': {
        backgroundColor: vars.surface.secondary.DEFAULT,
      },
      ':focus-visible': {
        backgroundColor: vars.surface.secondary.DEFAULT,
      },
      ':disabled': {
        opacity: vars.disabled.opacity,
        cursor: 'not-allowed',
        pointerEvents: 'none',
      },
      selectors: {
        '&[data-state="open"]': {
          backgroundColor: vars.surface.secondary.DEFAULT,
        },
        '&[data-disabled], &[aria-disabled="true"]': {
          opacity: vars.disabled.opacity,
          cursor: 'not-allowed',
        },
      },
    },
    variants: {
      intent: {
        default: {},
        error: {
          color: vars.error.secondary.fg,
          ':hover': {
            backgroundColor: vars.error.secondary.bg.DEFAULT,
            color: vars.error.secondary.fg,
          },
          ':focus-visible': {
            backgroundColor: vars.error.secondary.bg.DEFAULT,
            color: vars.error.secondary.fg,
          },
        },
      },
    },
    defaultVariants: {
      intent: 'default',
    },
  },
  'menu-item',
);

const itemMainStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    gap: vars.spacing.xs,
    minWidth: 0,
    flex: 1,
  },
  { layer: 'components' },
);

const itemIconStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: vars.size['3xs'],
    height: vars.size['3xs'],
    color: 'currentColor',
  },
  { layer: 'components' },
);

const itemShortcutStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    flexShrink: 0,
    marginInlineStart: 'auto',
    fontSize: vars.font.size.xs,
    color: vars.surface.subtle,
    fontFamily: vars.font.mono,
  },
  { layer: 'components' },
);

export type MenuItemVariants = RecipeVariants<typeof menuItemRecipe>;

export interface MenuItemRenderProps extends Omit<ElementProps<HTMLButtonElement>, 'role'> {
  role: 'menuitem';
}

export interface MenuItemProps extends Omit<ElementProps<HTMLButtonElement>, 'role'> {
  /**
   * Semantic visual intent. Use `error` for destructive actions.
   * @default 'default'
   */
  intent?: MenuItemVariants['intent'];
  /** Optional leading icon rendered before the item label. */
  icon?: ReactNode;
  /** Optional keyboard shortcut hint rendered at the trailing edge. */
  shortcut?: ReactNode;
  /** Disables interaction on this menu item. */
  disabled?: boolean;
  /**
   * Whether clicking the item automatically closes the menu.
   * @default true
   */
  closeOnSelect?: boolean;
  /** Callback fired when the menu item is activated via click or keyboard. */
  onSelect?: () => void;
  /**
   * Custom render prop for polymorphic menu items (e.g. router links):
   * an intrinsic HTML tag name, a React element to clone with merged props,
   * or a function `(props) => ReactElement`.
   */
  render?: RenderProp<MenuItemRenderProps>;
  /** Menu item label. */
  children?: ReactNode;
}

const MENU_ITEM_BASE_WINS: readonly string[] = ['role', 'disabled', 'aria-disabled'];
const MENU_ITEM_DISABLED_BASE_WINS: readonly string[] = [
  'role',
  'disabled',
  'aria-disabled',
  'href',
  'download',
  'onAuxClick',
];

function defaultMenuItemRender(props: MenuItemRenderProps): React.JSX.Element {
  return <button {...props} />;
}

function MenuItem({
  intent = 'default',
  icon,
  shortcut,
  closeOnSelect = true,
  disabled = false,
  render,
  onClick,
  onAuxClick,
  onFocus,
  onSelect,
  tabIndex: tabIndexProp,
  className,
  children,
  ref,
  ...props
}: MenuItemProps): React.JSX.Element {
  const { closeAll } = useMenu();
  const tree = use(MenuTreeContext);
  const { mergedRef, tabIndex, handleFocus } = useMenuListItem(disabled, ref, onFocus);
  const classes = menuItemRecipe({ intent });

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (disabled) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onClick?.(event);
      if (event.defaultPrevented) return;
      onSelect?.();
      if (closeOnSelect) {
        closeAll();
      } else {
        tree?.truncateSubmenuPath(tree.depth);
      }
    },
    [closeAll, closeOnSelect, disabled, onClick, onSelect, tree],
  );

  const handleAuxClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (disabled) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onAuxClick?.(event);
    },
    [disabled, onAuxClick],
  );

  const content = (
    <>
      <span className={itemMainStyle.className}>
        {icon ? (
          <span aria-hidden="true" className={itemIconStyle.className}>
            {icon}
          </span>
        ) : null}
        <span>{children}</span>
      </span>
      {shortcut ? (
        <span aria-hidden="true" className={itemShortcutStyle.className}>
          {shortcut}
        </span>
      ) : null}
    </>
  );

  const resolvedButtonType = buttonTypeProps(render);
  const buttonAttrs: { type?: 'button'; disabled?: boolean } =
    render === undefined
      ? { type: 'button', disabled }
      : resolvedButtonType.type === 'button'
        ? { ...resolvedButtonType, disabled: disabled || undefined }
        : resolvedButtonType;
  const disabledLinkAttrs: { href?: undefined; download?: undefined } = disabled
    ? { href: undefined, download: undefined }
    : {};
  const renderProps: MenuItemRenderProps = {
    ...props,
    ref: mergedRef,
    ...buttonAttrs,
    ...disabledLinkAttrs,
    tabIndex: tabIndexProp ?? tabIndex,
    'aria-disabled': disabled || undefined,
    role: 'menuitem',
    onClick: handleClick,
    onAuxClick: disabled || onAuxClick ? handleAuxClick : undefined,
    onFocus: handleFocus,
    className: cx(classes, className),
    children: content,
  };

  return useRender({
    render,
    props: renderProps,
    eventHandlerOrder: disabled ? 'base-first' : 'element-first',
    baseWins: disabled ? MENU_ITEM_DISABLED_BASE_WINS : MENU_ITEM_BASE_WINS,
    defaultRender: defaultMenuItemRender,
  });
}

/* -------------------------------------------------------------------------------------------------
 * MenuCheckboxItem, MenuRadioGroup, MenuRadioItem
 * -----------------------------------------------------------------------------------------------*/

export interface MenuCheckboxItemProps extends Omit<
  ElementProps<HTMLButtonElement>,
  'role' | 'aria-checked'
> {
  /** Controlled checked state. */
  checked?: boolean;
  /**
   * Initial checked state when uncontrolled.
   * @default false
   */
  defaultChecked?: boolean;
  /** Callback fired when checked state toggles. */
  onCheckedChange?: (checked: boolean) => void;
  /**
   * Whether the menu closes when toggling this item.
   * @default false
   */
  closeOnSelect?: boolean;
  /** Optional keyboard shortcut hint rendered at the trailing edge. */
  shortcut?: ReactNode;
  children?: ReactNode;
}

function MenuCheckboxItem({
  checked: controlledChecked,
  defaultChecked = false,
  onCheckedChange,
  closeOnSelect = false,
  shortcut,
  disabled = false,
  onClick,
  onFocus,
  tabIndex: tabIndexProp,
  className,
  children,
  ref,
  ...props
}: MenuCheckboxItemProps): React.JSX.Element {
  const { closeAll } = useMenu();
  const tree = use(MenuTreeContext);
  const { mergedRef, tabIndex, handleFocus } = useMenuListItem(disabled, ref, onFocus);
  const [checked, setChecked] = useControllableState({
    value: controlledChecked,
    defaultValue: defaultChecked,
    onChange: onCheckedChange,
  });

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (disabled) return;
      onClick?.(event);
      if (event.defaultPrevented) return;
      setChecked(!checked);
      if (closeOnSelect) {
        closeAll();
      } else {
        tree?.truncateSubmenuPath(tree.depth);
      }
    },
    [checked, closeAll, closeOnSelect, disabled, onClick, setChecked, tree],
  );

  return (
    <button
      ref={mergedRef}
      type="button"
      disabled={disabled}
      tabIndex={tabIndexProp ?? tabIndex}
      onClick={handleClick}
      onFocus={handleFocus}
      className={cx(menuItemRecipe({ intent: 'default' }), className)}
      {...props}
      role="menuitemcheckbox"
      aria-checked={checked}
    >
      <span className={itemMainStyle.className}>
        <span aria-hidden="true" className={itemIconStyle.className}>
          {checked ? '✓' : null}
        </span>
        <span>{children}</span>
      </span>
      {shortcut ? (
        <span aria-hidden="true" className={itemShortcutStyle.className}>
          {shortcut}
        </span>
      ) : null}
    </button>
  );
}

interface MenuRadioGroupContextValue {
  value: string;
  setValue: (value: string) => void;
}

const MenuRadioGroupContext = createContext<MenuRadioGroupContextValue | null>(null);

export interface MenuRadioGroupProps extends Omit<ElementProps<HTMLDivElement>, 'role'> {
  /** Controlled selected value. */
  value?: string;
  /**
   * Initial selected value when uncontrolled.
   * @default ''
   */
  defaultValue?: string;
  /** Callback fired when selected radio item changes. */
  onValueChange?: (value: string) => void;
  children?: ReactNode;
}

function MenuRadioGroup({
  value: controlledValue,
  defaultValue = '',
  onValueChange,
  className,
  children,
  ref,
  ...props
}: MenuRadioGroupProps): React.JSX.Element {
  const [value, setValue] = useControllableState({
    value: controlledValue,
    defaultValue,
    onChange: onValueChange,
  });
  const contextValue = useMemo(
    (): MenuRadioGroupContextValue => ({ value, setValue }),
    [value, setValue],
  );

  return (
    <MenuRadioGroupContext value={contextValue}>
      <div
        ref={ref}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="group"
        className={cx(menuGroupStyle, className)}
        {...props}
      >
        {children}
      </div>
    </MenuRadioGroupContext>
  );
}

export interface MenuRadioItemProps extends Omit<
  ElementProps<HTMLButtonElement>,
  'role' | 'aria-checked' | 'value'
> {
  /** Value identifying this radio option within `Menu.RadioGroup`. */
  value: string;
  /**
   * Whether the menu closes when selecting this item.
   * @default false
   */
  closeOnSelect?: boolean;
  /** Optional keyboard shortcut hint rendered at the trailing edge. */
  shortcut?: ReactNode;
  children?: ReactNode;
}

function MenuRadioItem({
  value,
  closeOnSelect = false,
  shortcut,
  disabled = false,
  onClick,
  onFocus,
  tabIndex: tabIndexProp,
  className,
  children,
  ref,
  ...props
}: MenuRadioItemProps): React.JSX.Element {
  const { closeAll } = useMenu();
  const tree = use(MenuTreeContext);
  const { mergedRef, tabIndex, handleFocus } = useMenuListItem(disabled, ref, onFocus);
  const group = use(MenuRadioGroupContext);
  if (!group) {
    throw new Error('Menu.RadioItem must be used within a Menu.RadioGroup');
  }
  const checked = group.value === value;

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (disabled) return;
      onClick?.(event);
      if (event.defaultPrevented) return;
      group.setValue(value);
      if (closeOnSelect) {
        closeAll();
      } else {
        tree?.truncateSubmenuPath(tree.depth);
      }
    },
    [closeAll, closeOnSelect, disabled, group, onClick, tree, value],
  );

  return (
    <button
      ref={mergedRef}
      type="button"
      disabled={disabled}
      tabIndex={tabIndexProp ?? tabIndex}
      onClick={handleClick}
      onFocus={handleFocus}
      className={cx(menuItemRecipe({ intent: 'default' }), className)}
      {...props}
      role="menuitemradio"
      aria-checked={checked}
    >
      <span className={itemMainStyle.className}>
        <span aria-hidden="true" className={itemIconStyle.className}>
          {checked ? '•' : null}
        </span>
        <span>{children}</span>
      </span>
      {shortcut ? (
        <span aria-hidden="true" className={itemShortcutStyle.className}>
          {shortcut}
        </span>
      ) : null}
    </button>
  );
}

/* -------------------------------------------------------------------------------------------------
 * MenuGroup, MenuLabel, MenuSeparator
 * -----------------------------------------------------------------------------------------------*/

interface MenuGroupContextValue {
  labelId: string;
  registerLabel: (id: string) => () => void;
}

const MenuGroupContext = createContext<MenuGroupContextValue | null>(null);

const menuGroupStyle = style(
  {
    display: 'flex',
    flexDirection: 'column',
    gap: vars.spacing['3xs'],
  },
  { layer: 'components' },
);

const menuLabelStyle = style(
  {
    paddingInline: vars.spacing.xs,
    paddingBlock: vars.spacing['3xs'],
    fontSize: vars.font.size['2xs'],
    fontWeight: vars.font.weight.semibold,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    color: vars.surface.subtle,
    fontFamily: vars.font.sans,
    userSelect: 'none',
  },
  { layer: 'components' },
);

export interface MenuGroupProps extends Omit<ElementProps<HTMLDivElement>, 'role'> {
  children?: ReactNode;
}

function MenuGroup({ className, children, ref, ...props }: MenuGroupProps): React.JSX.Element {
  const labelId = useId();
  const { registerPart: registerLabelPart, getPartId: getLabelPartId } =
    usePartsRegistry<'label'>();
  const registerLabel = useCallback(
    (id: string) => registerLabelPart('label', id),
    [registerLabelPart],
  );
  const groupCtx = useMemo(
    (): MenuGroupContextValue => ({ labelId, registerLabel }),
    [labelId, registerLabel],
  );
  const registeredLabelId = getLabelPartId('label');

  return (
    <MenuGroupContext value={groupCtx}>
      <div
        {...props}
        ref={ref}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="group"
        aria-labelledby={
          props['aria-labelledby'] ?? (props['aria-label'] ? undefined : registeredLabelId)
        }
        className={cx(menuGroupStyle, className)}
      >
        {children}
      </div>
    </MenuGroupContext>
  );
}

export interface MenuLabelProps extends ElementProps<HTMLDivElement> {
  children?: ReactNode;
}

function MenuLabel({ id, className, children, ref, ...props }: MenuLabelProps): React.JSX.Element {
  const groupCtx = use(MenuGroupContext);
  const resolvedId = id ?? groupCtx?.labelId;
  const registerLabel = groupCtx?.registerLabel;

  useEffect(() => {
    if (!registerLabel || !resolvedId) return;
    return registerLabel(resolvedId);
  }, [registerLabel, resolvedId]);
  return (
    <div ref={ref} id={resolvedId} className={cx(menuLabelStyle, className)} {...props}>
      {children}
    </div>
  );
}

export type MenuSeparatorProps = Omit<DividerProps, 'orientation'>;

function MenuSeparator({ spacing = 'xs', ...props }: MenuSeparatorProps): React.JSX.Element {
  return <Divider orientation="horizontal" spacing={spacing} {...props} />;
}

/* -------------------------------------------------------------------------------------------------
 * MenuSub, MenuSubTrigger, MenuSubContent
 * -----------------------------------------------------------------------------------------------*/

const subTriggerChevronStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: vars.size['3xs'],
    height: vars.size['3xs'],
    marginInlineStart: 'auto',
    color: vars.surface.subtle,
    selectors: {
      ':dir(rtl) &': {
        transform: 'scaleX(-1)',
      },
    },
  },
  { layer: 'components' },
);

function DefaultChevronRightIcon(): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

export interface MenuSubProps {
  /** Controlled open state of the submenu. */
  open?: boolean;
  /**
   * Initial open state for uncontrolled usage.
   * @default false
   */
  defaultOpen?: boolean;
  /** Callback fired when the submenu opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Optional base ID used to derive CSS anchor names and ARIA attributes. */
  id?: string;
  /**
   * Surface elevation level for the submenu content.
   * Inherits the parent menu's level when omitted.
   */
  level?: MenuLevel;
  /** Submenu subcomponents (`Menu.SubTrigger` and `Menu.SubContent`). */
  children?: ReactNode;
}

function MenuSub({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  id: providedId,
  level: providedLevel,
  children,
}: MenuSubProps): React.JSX.Element {
  const parentMenu = useMenu();
  const tree = use(MenuTreeContext);
  if (!tree) {
    throw new Error('Menu.Sub must be used within a Menu.Root');
  }

  const generatedId = useId();
  const id = providedId || generatedId;
  const defaultTriggerId = `${id}-trigger`;
  const { registerPart: registerTriggerPart, getPartId: getTriggerPartId } =
    usePartsRegistry<'trigger'>();
  const triggerId = getTriggerPartId('trigger') ?? defaultTriggerId;
  const registerTriggerId = useCallback(
    (customId: string) => registerTriggerPart('trigger', customId),
    [registerTriggerPart],
  );

  const depth = tree.depth;
  const parentPath = tree.currentPath;
  const path = useMemo((): readonly string[] => [...parentPath, id], [parentPath, id]);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const focusFirstItemRef = useRef<(() => boolean) | null>(null);
  const [openFocusTarget, setOpenFocusTarget] = useState<'first' | 'last'>('first');

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : tree.rootOpen && tree.submenuPath[depth] === id;

  const onOpenChangeRef = useRef(onOpenChange);
  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  const {
    registerSubmenuNode,
    seedSubmenuPath,
    syncControlledSubmenu,
    openSubmenuPath,
    closeSubmenu,
    closeAll: treeCloseAll,
    cancelHoverTimer,
  } = tree;

  // Register this submenu node with Menu.Root (ref-only, no extra renders).
  useEffect(() => {
    const node: SubmenuNode = {
      id,
      depth,
      triggerRef,
      menuRef,
      onPathOpenChange: (nextOpen) => {
        onOpenChangeRef.current?.(nextOpen);
      },
    };
    return registerSubmenuNode(node);
  }, [depth, id, registerSubmenuNode]);

  // Seed uncontrolled defaultOpen into Menu.Root's submenuPath once the parent menu is open.
  const hasSeededRef = useRef(false);
  useEffect(() => {
    if (isControlled || hasSeededRef.current || !defaultOpen || !parentMenu.open) return;
    hasSeededRef.current = true;
    seedSubmenuPath(path);
  }, [defaultOpen, isControlled, parentMenu.open, path, seedSubmenuPath]);

  // Sync controlled open prop into Menu.Root's submenuPath.
  useEffect(() => {
    if (!isControlled) return;
    syncControlledSubmenu(path, controlledOpen);
  }, [controlledOpen, isControlled, path, syncControlledSubmenu]);

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        openSubmenuPath(path, true);
      } else {
        closeSubmenu(depth, id, false);
      }
    },
    [closeSubmenu, depth, id, openSubmenuPath, path],
  );

  const prepareOpen = useCallback(() => {
    cancelHoverTimer();
    setOpenFocusTarget('first');
  }, [cancelHoverTimer]);

  const toggle = useCallback(() => {
    cancelHoverTimer();
    if (open) {
      closeSubmenu(depth, id, false);
    } else {
      setOpenFocusTarget('first');
      openSubmenuPath(path, true);
    }
  }, [cancelHoverTimer, closeSubmenu, depth, id, open, openSubmenuPath, path]);

  const close = useCallback(() => {
    closeSubmenu(depth, id, true);
  }, [closeSubmenu, depth, id]);

  const closeAll = useCallback(() => {
    treeCloseAll(true);
  }, [treeCloseAll]);

  const level = providedLevel ?? parentMenu.level ?? 0;

  const childTreeValue = useMemo(
    (): MenuTreeContextValue => ({
      ...tree,
      currentPath: path,
      depth: depth + 1,
    }),
    [depth, path, tree],
  );

  const contextValue = useMemo(
    (): MenuContextValue => ({
      id,
      triggerId,
      registerTriggerId,
      open,
      level,
      setOpen,
      toggle,
      close,
      closeAll,
      menuRef,
      triggerRef,
      openFocusTarget,
      setOpenFocusTarget,
      isSubmenu: true,
    }),
    [
      id,
      triggerId,
      registerTriggerId,
      open,
      level,
      setOpen,
      toggle,
      close,
      closeAll,
      openFocusTarget,
    ],
  );

  const subInternalValue = useMemo(
    (): MenuSubInternalContextValue => ({
      path,
      parentPath,
      focusFirstItemRef,
      prepareOpen,
    }),
    [parentPath, path, prepareOpen],
  );

  return (
    <MenuTreeContext value={childTreeValue}>
      <MenuSubInternalContext value={subInternalValue}>
        <MenuContext value={contextValue}>{children}</MenuContext>
      </MenuSubInternalContext>
    </MenuTreeContext>
  );
}

export interface MenuSubTriggerRenderProps extends Omit<
  ElementProps<HTMLButtonElement>,
  'role' | 'aria-haspopup' | 'aria-expanded'
> {
  role: 'menuitem';
  'aria-haspopup': 'menu';
  'aria-expanded': boolean;
  'data-state': 'open' | 'closed';
  'data-disabled'?: true;
}

export interface MenuSubTriggerProps extends Omit<
  ElementProps<HTMLButtonElement>,
  'role' | 'aria-haspopup' | 'aria-expanded'
> {
  /** Optional leading icon rendered before the trigger label. */
  icon?: ReactNode;
  /** Disables interaction on this submenu trigger. */
  disabled?: boolean;
  /**
   * Custom render prop for polymorphic submenu triggers:
   * an intrinsic HTML tag name, a React element to clone with merged props,
   * or a function `(props) => ReactElement`.
   */
  render?: RenderProp<MenuSubTriggerRenderProps>;
  /** Submenu trigger label. */
  children?: ReactNode;
}

const MENU_SUB_TRIGGER_BASE_WINS: readonly string[] = [
  'role',
  'aria-haspopup',
  'aria-expanded',
  'aria-controls',
  'popoverTarget',
  'popoverTargetAction',
  'disabled',
  'aria-disabled',
];
const MENU_SUB_TRIGGER_DISABLED_BASE_WINS: readonly string[] = [
  'role',
  'aria-haspopup',
  'aria-expanded',
  'aria-controls',
  'popoverTarget',
  'popoverTargetAction',
  'disabled',
  'aria-disabled',
  'href',
  'download',
  'onAuxClick',
];

function defaultMenuSubTriggerRender(props: MenuSubTriggerRenderProps): React.JSX.Element {
  return <button {...props} />;
}

function MenuSubTrigger({
  icon,
  disabled = false,
  render,
  onClick,
  onAuxClick,
  onFocus,
  onKeyDown,
  onPointerDown,
  onPointerEnter,
  onPointerLeave,
  tabIndex: tabIndexProp,
  popoverTarget: _popoverTarget,
  popoverTargetAction: _popoverTargetAction,
  className,
  style: styleProp,
  children,
  ref,
  ...props
}: MenuSubTriggerProps): React.JSX.Element {
  const { id, triggerId, registerTriggerId, open, toggle, menuRef, triggerRef, isSubmenu } =
    useMenu();
  const tree = use(MenuTreeContext);
  const sub = use(MenuSubInternalContext);
  if (!isSubmenu || !sub || !tree) {
    throw new Error('Menu.SubTrigger must be used within a Menu.Sub');
  }

  const { path, parentPath, focusFirstItemRef, prepareOpen } = sub;
  const {
    submenuPath,
    shouldFocusSubmenuOnOpen,
    openSubmenuPath,
    promoteSubmenuOpen,
    scheduleSubmenuPath,
    cancelHoverTimer,
  } = tree;

  const isHoverOpened = open && !shouldFocusSubmenuOnOpen;

  // Register into the PARENT menu's MenuListContext (Menu.Sub wraps MenuContext, not MenuListContext).
  const { mergedRef: listItemRef, tabIndex, handleFocus } = useMenuListItem(disabled, ref, onFocus);

  const setTriggerRef = useCallback(
    (node: HTMLButtonElement | null) => {
      triggerRef.current = node;
    },
    [triggerRef],
  );
  const mergedRef = useMergeRefs<HTMLButtonElement>(setTriggerRef, listItemRef);
  const customId = props.id;

  useEffect(() => {
    if (!customId) return;
    return registerTriggerId(customId);
  }, [customId, registerTriggerId]);

  const anchorStyle = useMemo(
    (): React.CSSProperties => ({
      ...styleProp,
      anchorName: mergeAnchorNames(`--menu-${id}`, styleProp?.anchorName),
    }),
    [id, styleProp],
  );

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      onPointerDown?.(event);
      if (disabled || event.defaultPrevented) return;
      // Cancel any pending hover-open timer before click so it cannot fire between
      // pointerdown and click and cause the click to toggle the submenu back closed.
      if (!open) {
        cancelHoverTimer();
      }
    },
    [cancelHoverTimer, disabled, onPointerDown, open],
  );

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (disabled) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onClick?.(event);
      if (event.defaultPrevented) return;
      cancelHoverTimer();
      if (isHoverOpened) {
        promoteSubmenuOpen();
        return;
      }
      if (!open) {
        prepareOpen();
      }
      togglePopoverFromTrigger(menuRef.current, event.currentTarget, toggle);
    },
    [
      cancelHoverTimer,
      disabled,
      isHoverOpened,
      menuRef,
      onClick,
      open,
      prepareOpen,
      promoteSubmenuOpen,
      toggle,
    ],
  );

  const handleAuxClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (disabled) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onAuxClick?.(event);
    },
    [disabled, onAuxClick],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (disabled) {
        onKeyDown?.(event);
        return;
      }
      onKeyDown?.(event);
      if (event.defaultPrevented) return;

      const isRtl = window.getComputedStyle(event.currentTarget).direction === 'rtl';
      const openKey = isRtl ? 'ArrowLeft' : 'ArrowRight';

      if (event.key === openKey || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        if (open) {
          cancelHoverTimer();
          focusFirstItemRef.current?.();
        } else {
          prepareOpen();
          openSubmenuPath(path, true);
        }
      }
    },
    [
      cancelHoverTimer,
      disabled,
      focusFirstItemRef,
      onKeyDown,
      open,
      openSubmenuPath,
      path,
      prepareOpen,
    ],
  );

  const handlePointerEnter = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      onPointerEnter?.(event);
      if (disabled || event.defaultPrevented) return;
      if (!canHoverOpen(event)) return;
      cancelHoverTimer();
      if (!open) {
        scheduleSubmenuPath(path, HOVER_OPEN_DELAY_MS);
      }
    },
    [cancelHoverTimer, disabled, onPointerEnter, open, path, scheduleSubmenuPath],
  );

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      onPointerLeave?.(event);
      if (!canHoverOpen(event)) return;
      const related = event.relatedTarget;
      if (open && related instanceof Node && menuRef.current?.contains(related)) {
        return;
      }
      if (open || submenuPath.length > parentPath.length) {
        scheduleSubmenuPath(parentPath, HOVER_CLOSE_DELAY_MS);
      } else {
        cancelHoverTimer();
      }
    },
    [
      cancelHoverTimer,
      menuRef,
      onPointerLeave,
      open,
      parentPath,
      scheduleSubmenuPath,
      submenuPath.length,
    ],
  );

  const content = (
    <>
      <span className={itemMainStyle.className}>
        {icon ? (
          <span aria-hidden="true" className={itemIconStyle.className}>
            {icon}
          </span>
        ) : null}
        <span>{children}</span>
      </span>
      <span aria-hidden="true" className={cx(iconSlotStyle, subTriggerChevronStyle)}>
        {renderIcon('chevronRight', DefaultChevronRightIcon)}
      </span>
    </>
  );

  const resolvedButtonType = buttonTypeProps(render);
  const buttonAttrs: { type?: 'button'; disabled?: boolean } =
    render === undefined
      ? { type: 'button', disabled }
      : resolvedButtonType.type === 'button'
        ? { ...resolvedButtonType, disabled: disabled || undefined }
        : resolvedButtonType;
  const disabledLinkAttrs: { href?: undefined; download?: undefined } = disabled
    ? { href: undefined, download: undefined }
    : {};

  const renderProps: MenuSubTriggerRenderProps = {
    ...props,
    id: props.id ?? triggerId,
    ref: mergedRef,
    ...buttonAttrs,
    ...disabledLinkAttrs,
    tabIndex: tabIndexProp ?? tabIndex,
    popoverTarget: disabled ? undefined : id,
    popoverTargetAction: disabled ? undefined : isHoverOpened ? 'show' : 'toggle',
    role: 'menuitem',
    'aria-haspopup': 'menu',
    'aria-expanded': open,
    'aria-controls': id,
    'aria-disabled': disabled || undefined,
    'data-state': open ? 'open' : 'closed',
    'data-disabled': disabled || undefined,
    onClick: handleClick,
    onAuxClick: disabled || onAuxClick ? handleAuxClick : undefined,
    onFocus: handleFocus,
    onKeyDown: handleKeyDown,
    onPointerDown: handlePointerDown,
    onPointerEnter: handlePointerEnter,
    onPointerLeave: handlePointerLeave,
    style: anchorStyle,
    className: cx(menuItemRecipe({ intent: 'default' }), className),
    children: content,
  };

  return useRender({
    render,
    props: renderProps,
    eventHandlerOrder: disabled ? 'base-first' : 'element-first',
    baseWins: disabled ? MENU_SUB_TRIGGER_DISABLED_BASE_WINS : MENU_SUB_TRIGGER_BASE_WINS,
    defaultRender: defaultMenuSubTriggerRender,
  });
}

export interface MenuSubContentProps extends Omit<
  ElementProps<HTMLDivElement>,
  'role' | 'popover'
> {
  /**
   * Anchor placement relative to the submenu trigger.
   * @default 'right-start'
   */
  placement?: MenuContentVariants['placement'];
  /**
   * Surface elevation level for the submenu content.
   * Overrides the level defined on `Menu.Sub`.
   */
  level?: MenuLevel;
  children?: ReactNode;
}

function MenuSubContent({
  id: providedId,
  placement = 'right-start',
  level: levelProp,
  tabIndex,
  className,
  style: styleProp,
  onToggle,
  onKeyDown,
  onPointerEnter,
  onPointerLeave,
  children,
  ref,
  ...props
}: MenuSubContentProps): React.JSX.Element {
  const {
    id: rootId,
    triggerId,
    open,
    level: contextLevel,
    setOpen,
    close,
    menuRef,
    triggerRef,
    isSubmenu,
  } = useMenu();
  const tree = use(MenuTreeContext);
  const sub = use(MenuSubInternalContext);
  if (!isSubmenu || !sub || !tree) {
    throw new Error('Menu.SubContent must be used within a Menu.Sub');
  }

  const { parentPath, focusFirstItemRef } = sub;
  const {
    shouldFocusSubmenuOnOpen,
    dismissOneLevel,
    closeAll,
    scheduleSubmenuPath,
    cancelHoverTimer,
  } = tree;

  const id = providedId || rootId;
  const resolvedLevel = levelProp ?? contextLevel ?? 0;
  const surfaceClass = resolvedLevel !== 'inherit' ? `surface-${resolvedLevel}` : undefined;

  const {
    activeId,
    setActiveId,
    registerItem,
    focusFirst,
    handleKeyDown: handleListKeyDown,
  } = useRovingList({
    orientation: 'vertical',
    loop: true,
    typeahead: true,
  });

  useEffect(() => {
    focusFirstItemRef.current = focusFirst;
    return () => {
      if (focusFirstItemRef.current === focusFirst) {
        focusFirstItemRef.current = null;
      }
    };
  }, [focusFirst, focusFirstItemRef]);

  const listValue = useMemo(
    (): MenuListContextValue => ({
      activeId,
      setActiveId,
      registerItem,
    }),
    [activeId, setActiveId, registerItem],
  );

  // Sync native HTML popover API show/hide when open changes.
  useEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    if (open) {
      safeShowPopover(el);
    } else {
      safeHidePopover(el);
    }
  }, [menuRef, open]);

  // Focus the first enabled item when opened via keyboard or click.
  const wasOpenRef = useRef(false);
  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;

    if (open && !wasOpen && shouldFocusSubmenuOnOpen) {
      const rafId = requestAnimationFrame(() => {
        const container = menuRef.current;
        if (!container || !container.isConnected || container.contains(document.activeElement)) {
          return;
        }
        if (!focusFirst()) {
          container.focus();
        }
      });
      return () => cancelAnimationFrame(rafId);
    }
  }, [focusFirst, menuRef, open, shouldFocusSubmenuOnOpen]);

  const anchorStyle = useMemo(
    (): React.CSSProperties => ({
      positionAnchor: `--menu-${rootId}`,
      ...styleProp,
    }),
    [rootId, styleProp],
  );

  const handleToggle = useCallback(
    (e: React.ToggleEvent<HTMLDivElement>) => handlePopoverToggleEvent(e, setOpen, onToggle),
    [onToggle, setOpen],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented) return;

      const isRtl = window.getComputedStyle(event.currentTarget).direction === 'rtl';
      const closeKey = isRtl ? 'ArrowRight' : 'ArrowLeft';

      if (event.key === closeKey) {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        dismissOneLevel();
        return;
      }
      if (event.key === 'Tab') {
        closeAll(false);
        return;
      }

      handleListKeyDown(event);
    },
    [close, closeAll, dismissOneLevel, handleListKeyDown, onKeyDown],
  );

  const handlePointerEnter = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      onPointerEnter?.(event);
      cancelHoverTimer();
    },
    [cancelHoverTimer, onPointerEnter],
  );

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      onPointerLeave?.(event);
      if (!canHoverOpen(event)) return;
      const related = event.relatedTarget;
      if (
        related instanceof Node &&
        (triggerRef.current?.contains(related) || menuRef.current?.contains(related))
      ) {
        return;
      }
      scheduleSubmenuPath(parentPath, HOVER_CLOSE_DELAY_MS);
    },
    [menuRef, onPointerLeave, parentPath, scheduleSubmenuPath, triggerRef],
  );

  const classes = menuContentRecipe({ placement });
  const mergedRef = useMergeRefs(menuRef, ref);

  return (
    <MenuListContext value={listValue}>
      <div
        {...props}
        ref={mergedRef}
        id={id}
        role="menu"
        aria-labelledby={props['aria-labelledby'] ?? (props['aria-label'] ? undefined : triggerId)}
        tabIndex={tabIndex ?? -1}
        popover="auto"
        data-state={open ? 'open' : 'closed'}
        data-level={resolvedLevel}
        onToggle={handleToggle}
        onKeyDown={handleKeyDown}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        style={anchorStyle}
        className={cx(classes, surfaceClass, className)}
      >
        {children}
      </div>
    </MenuListContext>
  );
}

MenuRoot.displayName = 'Menu.Root';
MenuTrigger.displayName = 'Menu.Trigger';
MenuContent.displayName = 'Menu.Content';
MenuItem.displayName = 'Menu.Item';
MenuCheckboxItem.displayName = 'Menu.CheckboxItem';
MenuRadioGroup.displayName = 'Menu.RadioGroup';
MenuRadioItem.displayName = 'Menu.RadioItem';
MenuGroup.displayName = 'Menu.Group';
MenuLabel.displayName = 'Menu.Label';
MenuSeparator.displayName = 'Menu.Separator';
MenuSub.displayName = 'Menu.Sub';
MenuSubTrigger.displayName = 'Menu.SubTrigger';
MenuSubContent.displayName = 'Menu.SubContent';

export {
  MenuRoot as Root,
  MenuTrigger as Trigger,
  MenuContent as Content,
  MenuItem as Item,
  MenuCheckboxItem as CheckboxItem,
  MenuRadioGroup as RadioGroup,
  MenuRadioItem as RadioItem,
  MenuGroup as Group,
  MenuLabel as Label,
  MenuSeparator as Separator,
  MenuSub as Sub,
  MenuSubTrigger as SubTrigger,
  MenuSubContent as SubContent,
};

export type {
  MenuRootProps as RootProps,
  MenuTriggerProps as TriggerProps,
  MenuContentProps as ContentProps,
  MenuItemProps as ItemProps,
  MenuCheckboxItemProps as CheckboxItemProps,
  MenuRadioGroupProps as RadioGroupProps,
  MenuRadioItemProps as RadioItemProps,
  MenuGroupProps as GroupProps,
  MenuLabelProps as LabelProps,
  MenuSeparatorProps as SeparatorProps,
  MenuSubProps as SubProps,
  MenuSubTriggerProps as SubTriggerProps,
  MenuSubTriggerRenderProps as SubTriggerRenderProps,
  MenuSubContentProps as SubContentProps,
  MenuContentVariants as ContentVariants,
  MenuItemVariants as ItemVariants,
  MenuLevel as Level,
};

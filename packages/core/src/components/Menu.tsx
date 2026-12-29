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
  togglePopoverFromTrigger,
} from '../hooks/useDismissible.js';
import { useFocus } from '../hooks/useFocus.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { usePartsRegistry } from '../hooks/usePartsRegistry.js';
import { mergeAnchorNames, useRender, type RenderProp } from '../hooks/useRender.js';
import { iconSlotStyle, renderIcon } from '../icons.js';
import { focusRing } from '../intents.js';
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
  /** Whether any direct child submenu is currently open. */
  hasOpenSubmenu: boolean;
  /** Closes any open child submenu except the optionally provided ID. */
  closeActiveSubmenu: (exceptId?: string) => void;
  /** Registers an open child submenu so opening a sibling closes it. */
  registerOpenSubmenu: (subId: string, closeFn: () => void) => () => void;
  /** Registers a child submenu content ref so parent focus/dismiss logic ignores it. */
  registerSubmenuRef: (ref: React.RefObject<HTMLDivElement | null>) => () => void;
  /** Mounted child submenu content refs (including nested descendants). */
  submenuRefs: ReadonlyArray<React.RefObject<HTMLDivElement | null>>;
}

interface MenuTreeInternalContextValue {
  closeAllFromChild: (restoreFocus: boolean) => void;
  rootTriggerRef: React.RefObject<HTMLElement | null>;
  ancestorMenuRefs: ReadonlyArray<React.RefObject<HTMLDivElement | null>>;
}

interface MenuSubInternalContextValue {
  scheduleOpen: () => void;
  cancelOpen: () => void;
  scheduleClose: () => void;
  cancelClose: () => void;
  cancelAllTimers: () => void;
  cancelAncestorCloseTimers: () => void;
  closeWithoutFocus: () => void;
  prepareOpen: () => void;
  shouldFocusOnOpen: boolean;
  setShouldFocusOnOpen: (value: boolean) => void;
}

const MENU_ITEM_SELECTOR =
  '[role="menuitem"]:not([disabled]):not([aria-disabled="true"]), [role="menuitemcheckbox"]:not([disabled]):not([aria-disabled="true"]), [role="menuitemradio"]:not([disabled]):not([aria-disabled="true"])';

const HOVER_OPEN_DELAY_MS = 120;
const HOVER_CLOSE_DELAY_MS = 150;

function filterOwnMenuItems(item: HTMLElement, container: HTMLElement): boolean {
  return item.closest('[role="menu"]') === container;
}

function focusFirstMenuItem(container: HTMLElement | null): void {
  if (!container) return;
  const items = Array.from(container.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR));
  const first = items.find((item) => {
    if (!filterOwnMenuItems(item, container)) return false;
    if (item.getAttribute('aria-disabled') === 'true') return false;
    if (item.hasAttribute('disabled')) return false;
    const computed = window.getComputedStyle(item);
    return computed.display !== 'none' && computed.visibility !== 'hidden';
  });
  first?.focus();
}

function canHoverOpen(event: React.PointerEvent<HTMLElement>): boolean {
  if (event.pointerType === 'touch') return false;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(hover: hover)').matches;
  }
  return event.pointerType === 'mouse' || event.pointerType === 'pen';
}

function isFocusedInsideMenuTree(
  menuRef: React.RefObject<HTMLDivElement | null>,
  submenuRefs: ReadonlyArray<React.RefObject<HTMLDivElement | null>>,
): boolean {
  const active = document.activeElement;
  if (!active) return false;
  return (
    (menuRef.current?.contains(active) ?? false) ||
    submenuRefs.some((subRef) => subRef.current?.contains(active))
  );
}

function useSubmenuManager(
  parentRegisterSubmenuRef?: (ref: React.RefObject<HTMLDivElement | null>) => () => void,
) {
  const openSubmenusRef = useRef(new Map<string, () => void>());
  const [hasOpenSubmenu, setHasOpenSubmenu] = useState(false);
  const [submenuRefs, setSubmenuRefs] = useState<
    ReadonlyArray<React.RefObject<HTMLDivElement | null>>
  >([]);

  const registerOpenSubmenu = useCallback((subId: string, closeFn: () => void) => {
    openSubmenusRef.current.set(subId, closeFn);
    setHasOpenSubmenu(openSubmenusRef.current.size > 0);
    return () => {
      if (openSubmenusRef.current.get(subId) === closeFn) {
        openSubmenusRef.current.delete(subId);
        setHasOpenSubmenu(openSubmenusRef.current.size > 0);
      }
    };
  }, []);

  const closeActiveSubmenu = useCallback((exceptId?: string) => {
    for (const [subId, closeFn] of Array.from(openSubmenusRef.current.entries())) {
      if (subId !== exceptId) {
        openSubmenusRef.current.delete(subId);
        closeFn();
      }
    }
    setHasOpenSubmenu(openSubmenusRef.current.size > 0);
  }, []);

  const registerSubmenuRef = useCallback(
    (subRef: React.RefObject<HTMLDivElement | null>) => {
      setSubmenuRefs((prev) => (prev.includes(subRef) ? prev : [...prev, subRef]));
      const unregisterParent = parentRegisterSubmenuRef?.(subRef);
      return () => {
        setSubmenuRefs((prev) => prev.filter((item) => item !== subRef));
        unregisterParent?.();
      };
    },
    [parentRegisterSubmenuRef],
  );

  return {
    hasOpenSubmenu,
    registerOpenSubmenu,
    closeActiveSubmenu,
    registerSubmenuRef,
    submenuRefs,
  };
}

const MenuContext = createContext<MenuContextValue | null>(null);
const MenuTreeInternalContext = createContext<MenuTreeInternalContextValue | null>(null);
const MenuSubInternalContext = createContext<MenuSubInternalContextValue | null>(null);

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

  const {
    hasOpenSubmenu,
    registerOpenSubmenu,
    closeActiveSubmenu,
    registerSubmenuRef,
    submenuRefs,
  } = useSubmenuManager();

  useEffect(() => {
    if (!open) {
      closeActiveSubmenu();
    }
  }, [open, closeActiveSubmenu]);

  const closeAllFromChild = useCallback(
    (restoreFocusFromChild: boolean) => {
      const wasFocusedInside =
        restoreFocusFromChild || isFocusedInsideMenuTree(menuRef, submenuRefs);
      closeActiveSubmenu();
      setOpen(false);
      safeHidePopover(menuRef.current);
      if (wasFocusedInside) {
        triggerRef.current?.focus();
      }
    },
    [closeActiveSubmenu, setOpen, submenuRefs],
  );

  const close = useCallback(() => {
    closeAllFromChild(false);
  }, [closeAllFromChild]);

  const closeAll = useCallback(() => {
    closeAllFromChild(false);
  }, [closeAllFromChild]);

  const toggle = useCallback(() => {
    setOpen(!open);
  }, [open, setOpen]);

  const ancestorMenuRefs = useMemo(
    (): ReadonlyArray<React.RefObject<HTMLDivElement | null>> => [menuRef],
    [],
  );

  const treeInternalValue = useMemo(
    (): MenuTreeInternalContextValue => ({
      closeAllFromChild,
      rootTriggerRef: triggerRef,
      ancestorMenuRefs,
    }),
    [closeAllFromChild, ancestorMenuRefs],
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
      isSubmenu: false,
      hasOpenSubmenu,
      closeActiveSubmenu,
      registerOpenSubmenu,
      registerSubmenuRef,
      submenuRefs,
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
      hasOpenSubmenu,
      closeActiveSubmenu,
      registerOpenSubmenu,
      registerSubmenuRef,
      submenuRefs,
    ],
  );

  return (
    <MenuTreeInternalContext value={treeInternalValue}>
      <MenuContext value={contextValue}>{children}</MenuContext>
    </MenuTreeInternalContext>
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
      placement: {
        'bottom-start': {
          positionArea: 'block-end span-inline-end',
          marginBlockStart: vars.spacing['2xs'],
        },
        bottom: {
          positionArea: 'block-end center',
          marginBlockStart: vars.spacing['2xs'],
        },
        'bottom-end': {
          positionArea: 'block-end span-inline-start',
          marginBlockStart: vars.spacing['2xs'],
        },
        'top-start': {
          positionArea: 'block-start span-inline-end',
          marginBlockEnd: vars.spacing['2xs'],
        },
        top: {
          positionArea: 'block-start center',
          marginBlockEnd: vars.spacing['2xs'],
        },
        'top-end': {
          positionArea: 'block-start span-inline-start',
          marginBlockEnd: vars.spacing['2xs'],
        },
        left: {
          positionArea: 'inline-start center',
          marginInlineEnd: vars.spacing['2xs'],
        },
        right: {
          positionArea: 'inline-end center',
          marginInlineStart: vars.spacing['2xs'],
        },
        'right-start': {
          positionArea: 'inline-end span-block-end',
          positionTryFallbacks: 'flip-inline, flip-block',
          marginInlineStart: vars.spacing['2xs'],
        },
        'left-start': {
          positionArea: 'inline-start span-block-end',
          positionTryFallbacks: 'flip-inline, flip-block',
          marginInlineEnd: vars.spacing['2xs'],
        },
      },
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
    close,
    menuRef,
    triggerRef,
    openFocusTarget,
    hasOpenSubmenu,
    submenuRefs,
  } = useMenu();
  const id = providedId || rootId;

  const resolvedLevel = levelProp ?? contextLevel ?? 0;
  const surfaceClass = resolvedLevel !== 'inherit' ? `surface-${resolvedLevel}` : undefined;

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

  const ignoreRefs = useMemo(
    (): ReadonlyArray<React.RefObject<HTMLElement | null>> => [triggerRef, ...submenuRefs],
    [triggerRef, submenuRefs],
  );

  const focusRef = useFocus<HTMLDivElement>({
    type: 'navigation',
    navigation: 'vertical',
    itemSelector: MENU_ITEM_SELECTOR,
    itemFilter: filterOwnMenuItems,
    rovingTabIndex: true,
    typeahead: true,
    focusOnMount: true,
    initialFocus: openFocusTarget,
    restoreFocusOnUnmount: true,
    open,
    onEscape: hasOpenSubmenu ? undefined : close,
    onTabOut: close,
    ignoreRefs,
  });

  const dismissibleRef = useDismissible({
    onDismiss: close,
    dismissOnClickOutside: true,
    ignoreRefs,
    open,
  });

  const classes = menuContentRecipe({ placement });
  const mergedRef = useMergeRefs(menuRef, focusRef, dismissibleRef, ref);

  return (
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
      style={anchorStyle}
      className={cx(classes, surfaceClass, className)}
    >
      {children}
    </div>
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
  onSelect,
  className,
  children,
  ref,
  ...props
}: MenuItemProps): React.JSX.Element {
  const { closeAll, closeActiveSubmenu } = useMenu();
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
        closeActiveSubmenu();
      }
    },
    [closeActiveSubmenu, closeAll, closeOnSelect, disabled, onClick, onSelect],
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

  const buttonAttrs: { type?: 'button'; disabled?: boolean } =
    render === undefined ? { type: 'button', disabled } : buttonTypeProps(render);
  const disabledLinkAttrs: { href?: undefined; download?: undefined } = disabled
    ? { href: undefined, download: undefined }
    : {};
  const renderProps: MenuItemRenderProps = {
    ...props,
    ref,
    ...buttonAttrs,
    ...disabledLinkAttrs,
    'aria-disabled': disabled || undefined,
    role: 'menuitem',
    onClick: handleClick,
    onAuxClick: disabled || onAuxClick ? handleAuxClick : undefined,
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
  className,
  children,
  ref,
  ...props
}: MenuCheckboxItemProps): React.JSX.Element {
  const { closeAll, closeActiveSubmenu } = useMenu();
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
        closeActiveSubmenu();
      }
    },
    [checked, closeActiveSubmenu, closeAll, closeOnSelect, disabled, onClick, setChecked],
  );

  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled}
      onClick={handleClick}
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
  className,
  children,
  ref,
  ...props
}: MenuRadioItemProps): React.JSX.Element {
  const { closeAll, closeActiveSubmenu } = useMenu();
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
        closeActiveSubmenu();
      }
    },
    [closeActiveSubmenu, closeAll, closeOnSelect, disabled, group, onClick, value],
  );

  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled}
      onClick={handleClick}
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
  const parentSub = use(MenuSubInternalContext);
  const treeInternal = use(MenuTreeInternalContext);

  const {
    open: parentOpen,
    level: parentLevel,
    closeAll: parentCloseAll,
    closeActiveSubmenu: parentCloseActiveSubmenu,
    registerOpenSubmenu: parentRegisterOpenSubmenu,
    registerSubmenuRef: parentRegisterSubmenuRef,
  } = parentMenu;
  const parentCancelAncestorCloseTimers = parentSub?.cancelAncestorCloseTimers;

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
  const [shouldFocusOnOpen, setShouldFocusOnOpen] = useState(true);

  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    hasOpenSubmenu,
    registerOpenSubmenu,
    closeActiveSubmenu,
    registerSubmenuRef,
    submenuRefs,
  } = useSubmenuManager(parentRegisterSubmenuRef);

  const cancelOpen = useCallback(() => {
    if (openTimerRef.current !== null) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
  }, []);

  const cancelClose = useCallback(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const cancelAllTimers = useCallback(() => {
    cancelOpen();
    cancelClose();
  }, [cancelOpen, cancelClose]);

  const cancelAncestorCloseTimers = useCallback(() => {
    cancelClose();
    parentCancelAncestorCloseTimers?.();
  }, [cancelClose, parentCancelAncestorCloseTimers]);

  useEffect(() => cancelAllTimers, [cancelAllTimers]);

  const closeWithoutFocus = useCallback(() => {
    cancelAllTimers();
    closeActiveSubmenu();
    setOpen(false);
    safeHidePopover(menuRef.current);
  }, [cancelAllTimers, closeActiveSubmenu, setOpen]);

  const scheduleOpen = useCallback(() => {
    cancelClose();
    cancelOpen();
    openTimerRef.current = setTimeout(() => {
      openTimerRef.current = null;
      parentCloseActiveSubmenu(id);
      setShouldFocusOnOpen(false);
      setOpen(true);
    }, HOVER_OPEN_DELAY_MS);
  }, [cancelClose, cancelOpen, id, parentCloseActiveSubmenu, setOpen]);

  const scheduleClose = useCallback(() => {
    cancelOpen();
    cancelClose();
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      closeActiveSubmenu();
      setOpen(false);
      safeHidePopover(menuRef.current);
    }, HOVER_CLOSE_DELAY_MS);
  }, [cancelOpen, cancelClose, closeActiveSubmenu, setOpen]);

  // Register this submenu content ref with parent menus.
  useEffect(() => parentRegisterSubmenuRef(menuRef), [parentRegisterSubmenuRef]);

  // Close child submenus whenever this submenu closes.
  useEffect(() => {
    if (!open) {
      closeActiveSubmenu();
    }
  }, [open, closeActiveSubmenu]);

  // Register with parent while open so opening a sibling submenu closes this one.
  useEffect(() => {
    if (!open) return;
    parentCloseActiveSubmenu(id);
    return parentRegisterOpenSubmenu(id, closeWithoutFocus);
  }, [open, id, parentCloseActiveSubmenu, parentRegisterOpenSubmenu, closeWithoutFocus]);

  // Automatically close when the parent menu closes.
  useEffect(() => {
    if (!parentOpen) {
      cancelAllTimers();
      if (open) {
        closeActiveSubmenu();
        setOpen(false);
        safeHidePopover(menuRef.current);
      }
    }
  }, [parentOpen, open, cancelAllTimers, closeActiveSubmenu, setOpen]);

  const close = useCallback(() => {
    const wasFocusedInside = isFocusedInsideMenuTree(menuRef, submenuRefs);
    closeWithoutFocus();
    if (wasFocusedInside) {
      triggerRef.current?.focus();
    }
  }, [closeWithoutFocus, submenuRefs]);

  const closeAll = useCallback(() => {
    const wasFocusedInside = isFocusedInsideMenuTree(menuRef, submenuRefs);
    closeWithoutFocus();
    if (treeInternal) {
      treeInternal.closeAllFromChild(wasFocusedInside);
    } else {
      parentCloseAll();
    }
  }, [closeWithoutFocus, parentCloseAll, submenuRefs, treeInternal]);

  const prepareOpen = useCallback(() => {
    cancelAllTimers();
    parentCloseActiveSubmenu(id);
    setShouldFocusOnOpen(true);
    setOpenFocusTarget('first');
  }, [cancelAllTimers, id, parentCloseActiveSubmenu]);

  const toggle = useCallback(() => {
    cancelAllTimers();
    if (open) {
      closeWithoutFocus();
    } else {
      prepareOpen();
      setOpen(true);
    }
  }, [cancelAllTimers, closeWithoutFocus, open, prepareOpen, setOpen]);

  const level = providedLevel ?? parentLevel ?? 0;

  const childAncestorMenuRefs = useMemo(
    (): ReadonlyArray<React.RefObject<HTMLDivElement | null>> => [
      ...(treeInternal?.ancestorMenuRefs ?? []),
      menuRef,
    ],
    [treeInternal],
  );

  const childTreeInternalValue = useMemo(
    (): MenuTreeInternalContextValue | null =>
      treeInternal
        ? {
            closeAllFromChild: treeInternal.closeAllFromChild,
            rootTriggerRef: treeInternal.rootTriggerRef,
            ancestorMenuRefs: childAncestorMenuRefs,
          }
        : null,
    [treeInternal, childAncestorMenuRefs],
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
      hasOpenSubmenu,
      closeActiveSubmenu,
      registerOpenSubmenu,
      registerSubmenuRef,
      submenuRefs,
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
      hasOpenSubmenu,
      closeActiveSubmenu,
      registerOpenSubmenu,
      registerSubmenuRef,
      submenuRefs,
    ],
  );

  const subInternalValue = useMemo(
    (): MenuSubInternalContextValue => ({
      scheduleOpen,
      cancelOpen,
      scheduleClose,
      cancelClose,
      cancelAllTimers,
      cancelAncestorCloseTimers,
      closeWithoutFocus,
      prepareOpen,
      shouldFocusOnOpen,
      setShouldFocusOnOpen,
    }),
    [
      scheduleOpen,
      cancelOpen,
      scheduleClose,
      cancelClose,
      cancelAllTimers,
      cancelAncestorCloseTimers,
      closeWithoutFocus,
      prepareOpen,
      shouldFocusOnOpen,
    ],
  );

  return (
    <MenuTreeInternalContext value={childTreeInternalValue}>
      <MenuSubInternalContext value={subInternalValue}>
        <MenuContext value={contextValue}>{children}</MenuContext>
      </MenuSubInternalContext>
    </MenuTreeInternalContext>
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
  onKeyDown,
  onPointerEnter,
  onPointerLeave,
  popoverTarget: _popoverTarget,
  popoverTargetAction: _popoverTargetAction,
  className,
  style: styleProp,
  children,
  ref,
  ...props
}: MenuSubTriggerProps): React.JSX.Element {
  const {
    id,
    triggerId,
    registerTriggerId,
    open,
    setOpen,
    toggle,
    menuRef,
    triggerRef,
    isSubmenu,
  } = useMenu();
  const sub = use(MenuSubInternalContext);
  if (!isSubmenu || !sub) {
    throw new Error('Menu.SubTrigger must be used within a Menu.Sub');
  }

  const { scheduleOpen, cancelOpen, scheduleClose, cancelClose, cancelAllTimers, prepareOpen } =
    sub;

  const setTriggerRef = useCallback(
    (node: HTMLButtonElement | null) => {
      triggerRef.current = node;
    },
    [triggerRef],
  );
  const mergedRef = useMergeRefs<HTMLButtonElement>(setTriggerRef, ref);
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
    (event: MouseEvent<HTMLButtonElement>) => {
      if (disabled) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onClick?.(event);
      if (event.defaultPrevented) return;
      cancelAllTimers();
      if (!open) {
        prepareOpen();
      }
      togglePopoverFromTrigger(menuRef.current, event.currentTarget, toggle);
    },
    [cancelAllTimers, disabled, menuRef, onClick, open, prepareOpen, toggle],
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
          cancelAllTimers();
          focusFirstMenuItem(menuRef.current);
        } else {
          prepareOpen();
          setOpen(true);
        }
      }
    },
    [cancelAllTimers, disabled, menuRef, onKeyDown, open, prepareOpen, setOpen],
  );

  const handlePointerEnter = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      onPointerEnter?.(event);
      if (disabled || event.defaultPrevented) return;
      if (!canHoverOpen(event)) return;
      cancelClose();
      if (!open) {
        scheduleOpen();
      }
    },
    [cancelClose, disabled, onPointerEnter, open, scheduleOpen],
  );

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      onPointerLeave?.(event);
      cancelOpen();
      if (!open || !canHoverOpen(event)) return;
      const related = event.relatedTarget;
      if (related instanceof Node && menuRef.current?.contains(related)) {
        return;
      }
      scheduleClose();
    },
    [cancelOpen, menuRef, onPointerLeave, open, scheduleClose],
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
    popoverTarget: disabled ? undefined : id,
    popoverTargetAction: disabled ? undefined : 'toggle',
    role: 'menuitem',
    'aria-haspopup': 'menu',
    'aria-expanded': open,
    'aria-controls': id,
    'aria-disabled': disabled || undefined,
    'data-state': open ? 'open' : 'closed',
    'data-disabled': disabled || undefined,
    onClick: handleClick,
    onAuxClick: disabled || onAuxClick ? handleAuxClick : undefined,
    onKeyDown: handleKeyDown,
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
    closeAll,
    menuRef,
    triggerRef,
    openFocusTarget,
    isSubmenu,
    hasOpenSubmenu,
    submenuRefs,
  } = useMenu();
  const sub = use(MenuSubInternalContext);
  const treeInternal = use(MenuTreeInternalContext);
  if (!isSubmenu || !sub) {
    throw new Error('Menu.SubContent must be used within a Menu.Sub');
  }

  const { cancelAncestorCloseTimers, scheduleClose, closeWithoutFocus, shouldFocusOnOpen } = sub;

  const id = providedId || rootId;
  const resolvedLevel = levelProp ?? contextLevel ?? 0;
  const surfaceClass = resolvedLevel !== 'inherit' ? `surface-${resolvedLevel}` : undefined;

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
      } else if (event.key === 'Tab') {
        closeAll();
      }
    },
    [close, closeAll, onKeyDown],
  );

  const handlePointerEnter = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      onPointerEnter?.(event);
      cancelAncestorCloseTimers();
    },
    [cancelAncestorCloseTimers, onPointerEnter],
  );

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      onPointerLeave?.(event);
      if (!canHoverOpen(event)) return;
      const related = event.relatedTarget;
      if (
        related instanceof Node &&
        (triggerRef.current?.contains(related) ||
          submenuRefs.some((subRef) => subRef.current?.contains(related)))
      ) {
        return;
      }
      scheduleClose();
    },
    [onPointerLeave, scheduleClose, submenuRefs, triggerRef],
  );

  const focusIgnoreRefs = useMemo(
    (): ReadonlyArray<React.RefObject<HTMLElement | null>> => [triggerRef, ...submenuRefs],
    [triggerRef, submenuRefs],
  );

  const dismissIgnoreRefs = useMemo(
    (): ReadonlyArray<React.RefObject<HTMLElement | null>> => [
      triggerRef,
      ...submenuRefs,
      ...(treeInternal?.ancestorMenuRefs ?? []),
      ...(treeInternal ? [treeInternal.rootTriggerRef] : []),
    ],
    [triggerRef, submenuRefs, treeInternal],
  );

  const focusRef = useFocus<HTMLDivElement>({
    type: 'navigation',
    navigation: 'vertical',
    itemSelector: MENU_ITEM_SELECTOR,
    itemFilter: filterOwnMenuItems,
    rovingTabIndex: true,
    typeahead: true,
    focusOnMount: shouldFocusOnOpen,
    initialFocus: openFocusTarget,
    restoreFocusOnUnmount: false,
    open,
    onEscape: hasOpenSubmenu ? undefined : close,
    onTabOut: closeWithoutFocus,
    ignoreRefs: focusIgnoreRefs,
  });

  const dismissibleRef = useDismissible({
    onDismiss: close,
    onDismissOutside: closeAll,
    dismissOnClickOutside: true,
    ignoreRefs: dismissIgnoreRefs,
    open,
  });

  const classes = menuContentRecipe({ placement });
  const mergedRef = useMergeRefs(menuRef, focusRef, dismissibleRef, ref);

  return (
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

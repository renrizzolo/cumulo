'use client';

import { recipe, style, cx, type RecipeVariants } from '@cumulo/css';
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useId,
  useMemo,
  useRef,
  type ReactNode,
  type MouseEvent,
} from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import {
  useDismissible,
  handlePopoverToggleEvent,
  safeHidePopover,
  togglePopoverFromTrigger,
} from '../hooks/useDismissible.js';
import { useFocus } from '../hooks/useFocus.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import {
  isPlainIntrinsicTag,
  mergeAnchorNames,
  useRender,
  type RenderProp,
} from '../hooks/useRender.js';
import { focusRing } from '../intents.js';
import { popoverTransition } from '../transitions.js';
import { Button } from './Button.js';
import { Divider, type DividerProps } from './Divider.js';
import type { SurfaceLevel } from './Surface.js';

export type MenuLevel = SurfaceLevel | 'inherit';

export interface MenuContextValue {
  id: string;
  open: boolean;
  level?: MenuLevel;
  setOpen: (open: boolean) => void;
  toggle: () => void;
  close: () => void;
  menuRef: React.RefObject<HTMLDivElement | null>;
  triggerRef: React.RefObject<HTMLElement | null>;
}

const MenuContext = createContext<MenuContextValue | null>(null);

export const useMenu = (): MenuContextValue => {
  const context = useContext(MenuContext);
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
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  const generatedId = useId();
  const id = providedId || generatedId;
  const menuRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
    },
    [isControlled, onOpenChange],
  );

  const close = useCallback(() => {
    const wasFocusedInside = menuRef.current?.contains(document.activeElement);
    setOpen(false);
    safeHidePopover(menuRef.current);
    if (wasFocusedInside) {
      triggerRef.current?.focus();
    }
  }, [setOpen]);

  const toggle = useCallback(() => {
    setOpen(!open);
  }, [open, setOpen]);

  const contextValue = useMemo(
    (): MenuContextValue => ({
      id,
      open,
      level,
      setOpen,
      toggle,
      close,
      menuRef,
      triggerRef,
    }),
    [id, open, level, setOpen, toggle, close],
  );

  return <MenuContext.Provider value={contextValue}>{children}</MenuContext.Provider>;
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

function MenuTrigger({
  render,
  children,
  onClick,
  onKeyDown,
  style: styleProp,
  role,
  tabIndex,
  popoverTarget: _popoverTarget,
  popoverTargetAction: _popoverTargetAction,
  ref,
  ...props
}: MenuTriggerProps): React.JSX.Element {
  const { id, open, setOpen, toggle, menuRef, triggerRef } = useMenu();
  const mergedRef = useMergeRefs<HTMLElement>(triggerRef, ref);
  const isPlainButtonTrigger = isPlainIntrinsicTag(render);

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
      togglePopoverFromTrigger(menuRef.current, event.currentTarget, toggle);
    },
    [menuRef, onClick, toggle],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented) return;

      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setOpen(true);
        return;
      }

      if (isPlainButtonTrigger && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        togglePopoverFromTrigger(menuRef.current, event.currentTarget, toggle);
      }
    },
    [isPlainButtonTrigger, menuRef, onKeyDown, setOpen, toggle],
  );

  const renderProps: MenuTriggerRenderProps = {
    ...props,
    ref: mergedRef,
    role: role ?? (isPlainButtonTrigger ? 'button' : undefined),
    tabIndex: tabIndex ?? (isPlainButtonTrigger ? 0 : undefined),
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
        zIndex: 50,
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
  const { id: rootId, open, level: contextLevel, setOpen, close, menuRef, triggerRef } = useMenu();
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

  const ignoreRefs = useMemo(() => [triggerRef], [triggerRef]);

  const focusRef = useFocus<HTMLDivElement>({
    type: 'navigation',
    navigation: 'vertical',
    itemSelector: '[role="menuitem"]:not([disabled])',
    rovingTabIndex: true,
    focusOnMount: true,
    restoreFocusOnUnmount: true,
    open,
    onEscape: close,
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
      ref={mergedRef}
      id={id}
      role="menu"
      tabIndex={tabIndex ?? -1}
      popover="auto"
      data-state={open ? 'open' : 'closed'}
      data-level={resolvedLevel}
      onToggle={handleToggle}
      style={anchorStyle}
      className={cx(classes, surfaceClass, className)}
      {...props}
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
      textAlign: 'left',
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
        opacity: 0.5,
        cursor: 'not-allowed',
        pointerEvents: 'none',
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
    marginLeft: 'auto',
    fontSize: vars.font.size.xs,
    color: vars.surface.subtle,
    fontFamily: vars.font.mono,
  },
  { layer: 'components' },
);

export type MenuItemVariants = RecipeVariants<typeof menuItemRecipe>;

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
  /**
   * Whether clicking the item automatically closes the menu.
   * @default true
   */
  closeOnSelect?: boolean;
  /** Callback fired when the menu item is activated via click or keyboard. */
  onSelect?: () => void;
  /** Menu item label. */
  children?: ReactNode;
}

function MenuItem({
  intent = 'default',
  icon,
  shortcut,
  closeOnSelect = true,
  disabled = false,
  onClick,
  onSelect,
  className,
  children,
  ref,
  ...props
}: MenuItemProps): React.JSX.Element {
  const { close } = useMenu();
  const classes = menuItemRecipe({ intent });

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (disabled) return;
      onClick?.(event);
      onSelect?.();
      if (!event.defaultPrevented && closeOnSelect) {
        close();
      }
    },
    [close, closeOnSelect, disabled, onClick, onSelect],
  );

  return (
    <button
      ref={ref}
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={handleClick}
      className={cx(classes, className)}
      {...props}
    >
      <span className={itemMainStyle.className}>
        {icon ? (
          <span aria-hidden="true" className={itemIconStyle.className}>
            {icon}
          </span>
        ) : null}
        <span>{children}</span>
      </span>
      {shortcut ? <span className={itemShortcutStyle.className}>{shortcut}</span> : null}
    </button>
  );
}

/* -------------------------------------------------------------------------------------------------
 * MenuGroup, MenuLabel, MenuSeparator
 * -----------------------------------------------------------------------------------------------*/

const menuGroupStyle = style(
  {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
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
  return (
    <div
      ref={ref}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      className={cx(menuGroupStyle, className)}
      {...props}
    >
      {children}
    </div>
  );
}

export interface MenuLabelProps extends ElementProps<HTMLDivElement> {
  children?: ReactNode;
}

function MenuLabel({ className, children, ref, ...props }: MenuLabelProps): React.JSX.Element {
  return (
    <div ref={ref} className={cx(menuLabelStyle, className)} {...props}>
      {children}
    </div>
  );
}

export type MenuSeparatorProps = Omit<DividerProps, 'orientation'>;

function MenuSeparator({ spacing = 'xs', ...props }: MenuSeparatorProps): React.JSX.Element {
  return <Divider orientation="horizontal" spacing={spacing} {...props} />;
}

MenuRoot.displayName = 'Menu.Root';
MenuTrigger.displayName = 'Menu.Trigger';
MenuContent.displayName = 'Menu.Content';
MenuItem.displayName = 'Menu.Item';
MenuGroup.displayName = 'Menu.Group';
MenuLabel.displayName = 'Menu.Label';
MenuSeparator.displayName = 'Menu.Separator';

export {
  MenuRoot as Root,
  MenuTrigger as Trigger,
  MenuContent as Content,
  MenuItem as Item,
  MenuGroup as Group,
  MenuLabel as Label,
  MenuSeparator as Separator,
};

export type {
  MenuRootProps as RootProps,
  MenuTriggerProps as TriggerProps,
  MenuContentProps as ContentProps,
  MenuItemProps as ItemProps,
  MenuGroupProps as GroupProps,
  MenuLabelProps as LabelProps,
  MenuSeparatorProps as SeparatorProps,
  MenuContentVariants as ContentVariants,
  MenuItemVariants as ItemVariants,
  MenuLevel as Level,
};

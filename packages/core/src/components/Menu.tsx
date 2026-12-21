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
  menuRef: React.RefObject<HTMLDivElement | null>;
  triggerRef: React.RefObject<HTMLElement | null>;
  openFocusTarget: 'first' | 'last';
  setOpenFocusTarget: (target: 'first' | 'last') => void;
}

const MenuContext = createContext<MenuContextValue | null>(null);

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
      triggerId,
      registerTriggerId,
      open,
      level,
      setOpen,
      toggle,
      close,
      menuRef,
      triggerRef,
      openFocusTarget,
      setOpenFocusTarget,
    }),
    [id, triggerId, registerTriggerId, open, level, setOpen, toggle, close, openFocusTarget],
  );

  return <MenuContext value={contextValue}>{children}</MenuContext>;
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

  const ignoreRefs = useMemo(() => [triggerRef], [triggerRef]);

  const focusRef = useFocus<HTMLDivElement>({
    type: 'navigation',
    navigation: 'vertical',
    itemSelector:
      '[role="menuitem"]:not([disabled]), [role="menuitemcheckbox"]:not([disabled]), [role="menuitemradio"]:not([disabled])',
    rovingTabIndex: true,
    typeahead: true,
    focusOnMount: true,
    initialFocus: openFocusTarget,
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
  const { close } = useMenu();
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
        close();
      }
    },
    [close, closeOnSelect, disabled, onClick, onSelect],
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
  const { close } = useMenu();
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
        close();
      }
    },
    [checked, close, closeOnSelect, disabled, onClick, setChecked],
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
  const { close } = useMenu();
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
        close();
      }
    },
    [close, closeOnSelect, disabled, group, onClick, value],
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
  MenuContentVariants as ContentVariants,
  MenuItemVariants as ItemVariants,
  MenuLevel as Level,
};

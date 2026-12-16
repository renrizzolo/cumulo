'use client';

import { recipe, cx, type RecipeVariants } from '@cumulo/css';
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useId,
  useMemo,
  useEffect,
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
import { popoverTransition } from '../transitions.js';
import { Button, type ButtonProps } from './Button.js';
import type { SurfaceLevel } from './Surface.js';

export type PopoverLevel = SurfaceLevel | 'inherit';

export interface PopoverContextValue {
  id: string;
  open: boolean;
  level?: PopoverLevel;
  setOpen: (open: boolean) => void;
  show: () => void;
  hide: () => void;
  toggle: () => void;
  close: () => void;
  popoverRef: React.RefObject<HTMLElement | null>;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}

const PopoverContext = createContext<PopoverContextValue | null>(null);

export const usePopover = (): PopoverContextValue => {
  const context = useContext(PopoverContext);
  if (!context) {
    throw new Error('usePopover must be used within a Popover.Root');
  }
  return context;
};

/* -------------------------------------------------------------------------------------------------
 * PopoverRoot
 * -----------------------------------------------------------------------------------------------*/

interface PopoverProps {
  /** Controlled open state of the popover. */
  open?: boolean;
  /**
   * Initial open state for uncontrolled usage.
   * @default false
   */
  defaultOpen?: boolean;
  /** Callback fired when the popover opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /**
   * Surface elevation level for the popover content.
   * Can be 0, 1, 2, or 'inherit' to inherit the surface level from the parent context.
   * @default 0
   */
  level?: PopoverLevel;
  /**
   * Delay in milliseconds before opening when triggered by hover or focus.
   * @default 0
   */
  delay?: number;
  /** Popover subcomponents (`Popover.Trigger`, `Popover.Content`, etc.). */
  children?: ReactNode;
  /** Optional base ID used to derive CSS anchor names and ARIA attributes. */
  id?: string;
}

function PopoverRoot({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  level = 0,
  delay = 0,
  id: providedId,
  children,
}: PopoverProps): React.JSX.Element {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  const generatedId = useId();
  const id = providedId || generatedId;
  const popoverRef = useRef<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return clearTimer;
  }, [clearTimer]);

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      clearTimer();
      if (!isControlled) {
        setUncontrolledOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
    },
    [clearTimer, isControlled, onOpenChange],
  );

  const show = useCallback(() => {
    clearTimer();
    if (delay > 0) {
      timerRef.current = setTimeout(() => {
        if (!isControlled) {
          setUncontrolledOpen(true);
        }
        onOpenChange?.(true);
      }, delay);
    } else {
      if (!isControlled) {
        setUncontrolledOpen(true);
      }
      onOpenChange?.(true);
    }
  }, [clearTimer, delay, isControlled, onOpenChange]);

  const hide = useCallback(() => {
    clearTimer();
    if (!isControlled) {
      setUncontrolledOpen(false);
    }
    onOpenChange?.(false);
  }, [clearTimer, isControlled, onOpenChange]);

  const close = useCallback(() => {
    hide();
  }, [hide]);

  const toggle = useCallback(() => {
    clearTimer();
    setOpen(!open);
  }, [clearTimer, open, setOpen]);

  const contextValue = useMemo(
    (): PopoverContextValue => ({
      id,
      open,
      level,
      setOpen,
      show,
      hide,
      toggle,
      close,
      popoverRef,
      triggerRef,
    }),
    [id, open, level, setOpen, show, hide, toggle, close],
  );

  return <PopoverContext.Provider value={contextValue}>{children}</PopoverContext.Provider>;
}

/* -------------------------------------------------------------------------------------------------
 * PopoverTrigger
 * -----------------------------------------------------------------------------------------------*/

interface PopoverTriggerProps extends ElementProps<HTMLElement> {
  /**
   * Element or component rendered as the trigger.
   * @default Button
   */
  as?: React.ElementType;
  /**
   * Interaction mode that opens the popover.
   * @default 'click'
   */
  trigger?: 'click' | 'hover';
  /** Button visual variant when rendered with the default `Button` trigger. */
  variant?: ButtonProps['variant'];
  /** Button semantic intent when rendered with the default `Button` trigger. */
  intent?: ButtonProps['intent'];
  /** Button size scale when rendered with the default `Button` trigger. */
  size?: ButtonProps['size'];
  /** Button corner shape when rendered with the default `Button` trigger. */
  shape?: ButtonProps['shape'];
  /** Button width behavior when rendered with the default `Button` trigger. */
  width?: ButtonProps['width'];
  /** ARIA popup role hint announced to assistive technologies. */
  'aria-haspopup'?: React.AriaAttributes['aria-haspopup'];
  /** Destination URL when `as` is a link component. */
  href?: string;
  /** Router destination path when `as` is a router link component. */
  to?: string;
  /** Native button type attribute. */
  type?: 'button' | 'submit' | 'reset';
  /** Disables the trigger and prevents opening the popover. */
  disabled?: boolean;
}

function PopoverTrigger({
  as: Component = Button,
  trigger = 'click',
  children,
  onClick,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  onKeyDown,
  style,
  ref,
  'aria-haspopup': ariaHasPopupProp,
  'aria-describedby': ariaDescribedByProp,
  ...props
}: PopoverTriggerProps): React.JSX.Element {
  const { id, open, close, toggle, show, hide, popoverRef, triggerRef } = usePopover();

  const anchorName = useMemo(() => `--popover-${id}`, [id]);
  const anchorStyle = useMemo(
    (): React.CSSProperties => ({
      // Link the trigger element to the CSS Anchor Positioning engine
      anchorName,
      ...style,
    }),
    [anchorName, style],
  );

  const handleClick = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      onClick?.(event);
      if (event.defaultPrevented || trigger === 'hover') return;
      togglePopoverFromTrigger(popoverRef.current, event.currentTarget, toggle);
    },
    [onClick, popoverRef, toggle, trigger],
  );

  const handlePointerEnter = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      onPointerEnter?.(event);
      if (trigger === 'hover' && !event.defaultPrevented) {
        show();
      }
    },
    [onPointerEnter, show, trigger],
  );

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      onPointerLeave?.(event);
      if (trigger === 'hover' && !event.defaultPrevented) {
        hide();
      }
    },
    [onPointerLeave, hide, trigger],
  );

  const handleFocus = useCallback(
    (event: React.FocusEvent<HTMLElement>) => {
      onFocus?.(event);
      if (trigger === 'hover' && !event.defaultPrevented) {
        show();
      }
    },
    [onFocus, show, trigger],
  );

  const handleBlur = useCallback(
    (event: React.FocusEvent<HTMLElement>) => {
      onBlur?.(event);
      if (trigger === 'hover' && !event.defaultPrevented) {
        hide();
      }
    },
    [onBlur, hide, trigger],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented) return;

      if (event.key === 'Escape' && open) {
        close();
        return;
      }

      // If popover is open and user tabs backwards from the trigger, dismiss the popover
      if (open && event.key === 'Tab' && event.shiftKey) {
        close();
        safeHidePopover(popoverRef.current);
      }
    },
    [close, onKeyDown, open, popoverRef],
  );

  const mergedRef = useMergeRefs(triggerRef, ref);

  const ariaHasPopup =
    ariaHasPopupProp !== undefined ? ariaHasPopupProp : trigger === 'hover' ? undefined : 'dialog';

  const ariaDescribedBy = ariaDescribedByProp
    ? trigger === 'hover'
      ? `${ariaDescribedByProp} ${id}`
      : ariaDescribedByProp
    : trigger === 'hover'
      ? id
      : undefined;

  const isButtonLike = Component === Button || Component === 'button' || props.role !== undefined;
  const ariaExpanded =
    props['aria-expanded'] !== undefined
      ? props['aria-expanded']
      : trigger === 'hover'
        ? undefined
        : isButtonLike
          ? open
          : undefined;

  const ariaControls =
    props['aria-controls'] !== undefined
      ? props['aria-controls']
      : trigger === 'hover'
        ? undefined
        : id;

  if (Component === Button) {
    return (
      <Button
        ref={mergedRef}
        type="button"
        popoverTarget={trigger === 'click' ? id : undefined}
        popoverTargetAction={trigger === 'click' ? 'toggle' : undefined}
        aria-haspopup={ariaHasPopup}
        aria-expanded={ariaExpanded}
        aria-controls={ariaControls}
        aria-describedby={ariaDescribedBy}
        onClick={handleClick}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        style={anchorStyle}
        {...props}
      >
        {children}
      </Button>
    );
  }

  return React.createElement(
    Component,
    {
      ref: mergedRef,
      popoverTarget: trigger === 'click' ? id : undefined,
      popoverTargetAction: trigger === 'click' ? 'toggle' : undefined,
      'aria-haspopup': ariaHasPopup,
      'aria-expanded': ariaExpanded,
      'aria-controls': ariaControls,
      'aria-describedby': ariaDescribedBy,
      onClick: handleClick,
      onPointerEnter: handlePointerEnter,
      onPointerLeave: handlePointerLeave,
      onFocus: handleFocus,
      onBlur: handleBlur,
      onKeyDown: handleKeyDown,
      style: anchorStyle,
      ...props,
    },
    children,
  );
}

/* -------------------------------------------------------------------------------------------------
 * PopoverContent
 * -----------------------------------------------------------------------------------------------*/

const popoverRecipe = recipe(
  {
    layer: 'components',
    base: [
      popoverTransition,
      {
        position: 'fixed',
        positionArea: 'bottom span-right',
        positionTryFallbacks: 'flip-block, flip-inline, flip-block flip-inline',
        margin: 0,
        inset: 'auto',
        boxSizing: 'border-box',
        outline: 'none',
        selectors: {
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
      variant: {
        popover: {
          width: 'fit-content',
          height: 'fit-content',
          borderWidth: vars.surface.stroke.width,
          borderStyle: 'solid',
          borderColor: vars.surface.border,
          borderRadius: vars.radius.lg,
          backgroundColor: vars.surface.bg.DEFAULT,
          color: vars.surface.fg,
          boxShadow: vars.shadow['2'],
          padding: vars.spacing.md,
          zIndex: 50,
          maxWidth: '90vw',
        },
        tooltip: {
          width: 'max-content',
          height: 'fit-content',
          borderWidth: 0,
          borderStyle: 'none',
          borderRadius: vars.radius.md,
          backgroundColor: vars.surface.fg,
          color: vars.surface.bg.DEFAULT,
          boxShadow: vars.shadow['2'],
          padding: `${vars.spacing['2xs']} ${vars.spacing.xs}`,
          fontSize: vars.font.size.xs,
          fontWeight: vars.font.weight.medium,
          fontFamily: vars.font.sans,
          whiteSpace: 'nowrap',
          pointerEvents: 'none',
          maxWidth: 'max-content',
          zIndex: 1000,
        },
      },
      placement: {
        bottom: {
          positionArea: 'bottom center',
          marginBlockStart: vars.spacing.xs,
          marginBlockEnd: 0,
          marginInlineStart: 0,
          marginInlineEnd: 0,
        },
        'bottom-start': {
          positionArea: 'bottom span-right',
          marginBlockStart: vars.spacing.xs,
          marginBlockEnd: 0,
          marginInlineStart: 0,
          marginInlineEnd: 0,
        },
        'bottom-end': {
          positionArea: 'bottom span-left',
          marginBlockStart: vars.spacing.xs,
          marginBlockEnd: 0,
          marginInlineStart: 0,
          marginInlineEnd: 0,
        },
        top: {
          positionArea: 'top center',
          marginBlockStart: 0,
          marginBlockEnd: vars.spacing.xs,
          marginInlineStart: 0,
          marginInlineEnd: 0,
        },
        'top-start': {
          positionArea: 'top span-right',
          marginBlockStart: 0,
          marginBlockEnd: vars.spacing.xs,
          marginInlineStart: 0,
          marginInlineEnd: 0,
        },
        'top-end': {
          positionArea: 'top span-left',
          marginBlockStart: 0,
          marginBlockEnd: vars.spacing.xs,
          marginInlineStart: 0,
          marginInlineEnd: 0,
        },
        left: {
          positionArea: 'left center',
          marginBlockStart: 0,
          marginBlockEnd: 0,
          marginInlineStart: 0,
          marginInlineEnd: vars.spacing.xs,
        },
        right: {
          positionArea: 'right center',
          marginBlockStart: 0,
          marginBlockEnd: 0,
          marginInlineStart: vars.spacing.xs,
          marginInlineEnd: 0,
        },
      },
      size: {
        auto: { width: 'max-content', padding: vars.spacing.md },
        sm: { width: 'min(90vw, 240px)', padding: vars.spacing.sm },
        md: { width: 'min(90vw, 320px)', padding: vars.spacing.md },
        lg: { width: 'min(90vw, 420px)', padding: vars.spacing.lg },
      },
    },
    defaultVariants: {
      variant: 'popover',
      placement: 'bottom-start',
    },
  },
  'popover-content',
);

type PopoverVariants = RecipeVariants<typeof popoverRecipe>;

type PopoverContentProps = Omit<ElementProps<HTMLDivElement>, 'role' | 'popover'> & {
  /**
   * Anchor placement relative to the trigger.
   * @default 'bottom-start'
   */
  placement?: PopoverVariants['placement'];
  children?: ReactNode;
} & (PopoverDialogOptions | PopoverTooltipOptions);

interface PopoverDialogOptions {
  /**
   * The variant styling of the popover content.
   * @default 'popover'
   */
  variant?: 'popover';
  /**
   * Surface elevation level for the popover content.
   * Overrides the level defined on Popover.Root.
   * @default 0
   */
  level?: PopoverLevel;
  /**
   * Width and padding size presets for the popover dialog.
   * Tooltip variant does not accept size presets.
   * @default 'md'
   */
  size?: PopoverVariants['size'];
  /**
   * The native HTML popover attribute value.
   * In dialog mode, defaults to 'auto' so clicking outside or pressing Escape dismisses the popover.
   * @default 'auto'
   */
  popover?: 'auto' | 'manual';
  /**
   * The ARIA role of the popover content.
   * @default 'dialog'
   */
  role?: 'dialog' | 'alertdialog';
  /**
   * Whether to loop focus inside the popover.
   * If false (default), the popover will close when tabbing out of its contents.
   * @default false
   */
  loopFocus?: boolean;
  /**
   * Whether the popover should automatically close when focus moves outside via Tab navigation.
   * @default true
   */
  closeOnTabOut?: boolean;
}

interface PopoverTooltipOptions {
  /**
   * Tooltip variant used by `<Tooltip>` under the hood.
   */
  variant: 'tooltip';
  level?: never;
  size?: never;
  loopFocus?: never;
  closeOnTabOut?: never;
  popover?: never;
  role?: never;
}

function PopoverContent({
  id: providedId,
  variant = 'popover',
  level: levelProp,
  popover,
  placement = 'bottom-start',
  size = 'md',
  loopFocus = false,
  closeOnTabOut = true,
  tabIndex,
  role,
  className,
  style,
  children,
  onToggle,
  ref,
  ...props
}: PopoverContentProps): React.JSX.Element {
  const {
    id: rootId,
    open,
    level: contextLevel,
    close,
    setOpen,
    popoverRef,
    triggerRef,
  } = usePopover();
  const id = providedId || rootId;
  const isTooltip = variant === 'tooltip';

  const resolvedLevel = isTooltip ? undefined : (levelProp ?? contextLevel ?? 0);
  const surfaceClass =
    resolvedLevel !== undefined && resolvedLevel !== 'inherit'
      ? `surface-${resolvedLevel}`
      : undefined;

  const resolvedPopover = isTooltip ? 'manual' : (popover ?? 'auto');
  const resolvedRole = isTooltip ? 'tooltip' : (role ?? 'dialog');

  const anchorStyle = useMemo(
    (): React.CSSProperties => ({
      positionAnchor: `--popover-${rootId}`,
      ...style,
    }),
    [rootId, style],
  );

  // Sync native popover open/close state via native toggle event (auto popovers only;
  // manual popovers like Tooltip are driven solely by React state, so feeding back the
  // async native toggle event can race with fast pointerenter -> pointerleave transitions).
  const handleToggle = useCallback(
    (e: React.ToggleEvent<HTMLDivElement>) => {
      if (resolvedPopover === 'manual') {
        onToggle?.(e);
        return;
      }
      handlePopoverToggleEvent(e, setOpen, onToggle);
    },
    [onToggle, resolvedPopover, setOpen],
  );

  const handleTabOut = useCallback(() => {
    close();
    safeHidePopover(popoverRef.current);
  }, [close, popoverRef]);

  const ignoreRefs = useMemo(() => [triggerRef], [triggerRef]);

  const focusRef = useFocus<HTMLDivElement>({
    type: 'modality',
    trap: !isTooltip && loopFocus,
    onTabOut: !isTooltip && closeOnTabOut ? handleTabOut : undefined,
    onEscape: close,
    focusOnMount: !isTooltip && loopFocus,
    restoreFocusOnUnmount: !isTooltip,
    open,
    ignoreRefs,
  });

  const dismissibleRef = useDismissible({
    onDismiss: () => {
      if (isTooltip) return;
      close();
      safeHidePopover(popoverRef.current);
    },
    dismissOnClickOutside: !isTooltip,
    ignoreRefs,
    open,
  });

  const classes = popoverRecipe({ variant, placement, size: isTooltip ? undefined : size });
  const mergedRef = useMergeRefs(popoverRef, focusRef, dismissibleRef, ref);

  return (
    /* oxlint-disable jsx-a11y/no-static-element-interactions */
    <div
      ref={mergedRef}
      id={id}
      tabIndex={tabIndex ?? -1}
      onToggle={handleToggle}
      data-state={open ? 'open' : 'closed'}
      data-level={resolvedLevel}
      {...props}
      role={resolvedRole}
      aria-modal={resolvedRole === 'dialog' ? true : undefined}
      popover={resolvedPopover}
      className={cx(classes, surfaceClass, className)}
      style={anchorStyle}
    >
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------------------------------
 * PopoverClose
 * -----------------------------------------------------------------------------------------------*/

interface PopoverCloseProps extends ButtonProps {
  /**
   * Accessible label for screen readers.
   * @default 'Close popover'
   */
  'aria-label'?: string;
}

function PopoverClose({
  onClick,
  children = 'Close',
  variant = 'ghost',
  size = 'sm',
  'aria-label': ariaLabel = 'Close popover',
  ...props
}: PopoverCloseProps): React.JSX.Element {
  const { close, popoverRef, id } = usePopover();

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (event.defaultPrevented) return;

      if (!safeHidePopover(popoverRef.current)) {
        close();
      }
    },
    [close, onClick, popoverRef],
  );

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      aria-label={ariaLabel}
      popoverTarget={id}
      popoverTargetAction="hide"
      onClick={handleClick}
      {...props}
    >
      {children}
    </Button>
  );
}

PopoverRoot.displayName = 'Popover.Root';
PopoverTrigger.displayName = 'Popover.Trigger';
PopoverContent.displayName = 'Popover.Content';
PopoverClose.displayName = 'Popover.Close';

export {
  PopoverRoot as Root,
  PopoverTrigger as Trigger,
  PopoverContent as Content,
  PopoverClose as Close,
};

export type {
  PopoverProps,
  PopoverProps as RootProps,
  PopoverTriggerProps as TriggerProps,
  PopoverContentProps as ContentProps,
  PopoverCloseProps as CloseProps,
  PopoverVariants as ContentVariants,
  PopoverLevel as Level,
};

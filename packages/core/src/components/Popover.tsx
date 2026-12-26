'use client';

import { recipe, cx, type RecipeVariants } from '@cumulo/css';
import React, {
  createContext,
  useContext,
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
import { forcedColors, forcedColorsPresets } from '../forcedColors.js';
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
import { mergeAnchorNames, mergeIdRefs, useRender, type RenderProp } from '../hooks/useRender.js';
import { popoverTransition } from '../transitions.js';
import { Button, type ButtonProps, buttonTypeProps } from './Button.js';
import { Heading, type HeadingProps } from './Heading.js';
import type { SurfaceLevel } from './Surface.js';

export type PopoverLevel = SurfaceLevel | 'inherit';
export type PopoverPart = 'title';

export interface PopoverContextValue {
  id: string;
  open: boolean;
  level?: PopoverLevel;
  setOpen: (open: boolean) => void;
  show: () => void;
  hide: () => void;
  scheduleClose: () => void;
  cancelClose: () => void;
  toggle: () => void;
  close: () => void;
  popoverRef: React.RefObject<HTMLElement | null>;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  hoverTriggerRef: React.RefObject<boolean>;
  titleId: string;
  registerPart: (part: PopoverPart, id: string) => () => void;
  getPartId: (part: PopoverPart) => string | undefined;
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
  const [open, setOpenState] = useControllableState({
    value: controlledOpen,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });

  const generatedId = useId();
  const id = providedId || generatedId;
  const popoverRef = useRef<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { registerPart, getPartId, parts } = usePartsRegistry<PopoverPart>();
  const titleId = parts.title || `${id}-title`;

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cancelClose = useCallback(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimer();
      cancelClose();
    };
  }, [cancelClose, clearTimer]);

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      clearTimer();
      cancelClose();
      setOpenState(nextOpen);
    },
    [cancelClose, clearTimer, setOpenState],
  );

  const show = useCallback(() => {
    cancelClose();
    clearTimer();
    if (delay > 0) {
      timerRef.current = setTimeout(() => {
        setOpenState(true);
      }, delay);
    } else {
      setOpenState(true);
    }
  }, [cancelClose, clearTimer, delay, setOpenState]);

  const hide = useCallback(() => {
    cancelClose();
    clearTimer();
    setOpenState(false);
  }, [cancelClose, clearTimer, setOpenState]);

  const scheduleClose = useCallback(() => {
    clearTimer();
    cancelClose();
    closeTimerRef.current = setTimeout(() => {
      setOpenState(false);
      closeTimerRef.current = null;
    }, 150);
  }, [cancelClose, clearTimer, setOpenState]);

  const close = useCallback(() => {
    hide();
  }, [hide]);

  const toggle = useCallback(() => {
    clearTimer();
    cancelClose();
    setOpen(!open);
  }, [cancelClose, clearTimer, open, setOpen]);

  const hoverTriggerRef = useRef(false);

  const contextValue = useMemo(
    (): PopoverContextValue => ({
      id,
      open,
      level,
      setOpen,
      show,
      hide,
      scheduleClose,
      cancelClose,
      toggle,
      close,
      popoverRef,
      triggerRef,
      hoverTriggerRef,
      titleId,
      registerPart,
      getPartId,
    }),
    [
      id,
      open,
      level,
      setOpen,
      show,
      hide,
      scheduleClose,
      cancelClose,
      toggle,
      close,
      titleId,
      registerPart,
      getPartId,
    ],
  );

  return <PopoverContext.Provider value={contextValue}>{children}</PopoverContext.Provider>;
}

/* -------------------------------------------------------------------------------------------------
 * PopoverTrigger
 * -----------------------------------------------------------------------------------------------*/

export interface PopoverTriggerRenderProps extends Omit<ElementProps<HTMLElement>, 'ref'> {
  ref: React.RefCallback<HTMLElement>;
}

interface PopoverTriggerProps extends ElementProps<HTMLElement> {
  /**
   * Custom render prop for polymorphic triggers: an intrinsic HTML tag name,
   * a React element to clone with merged trigger props, or a function `(props) => ReactElement`.
   *
   * When omitted, renders a default `<Button type="button">`. The trigger always sets
   * `aria-expanded` (click mode), `aria-haspopup`, `aria-controls` and `popoverTarget`, which take
   * precedence over the same props on a render element.
   *
   * When rendering a non-interactive element (e.g. `render="span"` or `render="div"`) in click
   * mode, you are responsible for making it accessible: add `role="button"` and `tabIndex={0}`
   * and handle keyboard activation, otherwise `aria-expanded` is announced on an element that
   * cannot be focused or operated with the keyboard.
   */
  render?: RenderProp<PopoverTriggerRenderProps>;
  /**
   * Interaction mode that opens the popover.
   * @default 'click'
   */
  trigger?: 'click' | 'hover';
  /** ARIA popup role hint announced to assistive technologies. */
  'aria-haspopup'?: React.AriaAttributes['aria-haspopup'];
}

const POPOVER_TRIGGER_BASE_WINS: readonly string[] = [
  'aria-haspopup',
  'aria-expanded',
  'aria-controls',
  'popoverTarget',
  'popoverTargetAction',
];

function PopoverTrigger({
  render,
  trigger = 'click',
  children,
  onClick,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  onKeyDown,
  style,
  popoverTarget: _popoverTarget,
  popoverTargetAction: _popoverTargetAction,
  ref,
  'aria-haspopup': ariaHasPopupProp,
  'aria-describedby': ariaDescribedByProp,
  ...props
}: PopoverTriggerProps): React.JSX.Element {
  const {
    id,
    open,
    close,
    toggle,
    show,
    hide,
    scheduleClose,
    cancelClose,
    popoverRef,
    triggerRef,
    hoverTriggerRef,
  } = usePopover();

  const anchorName = useMemo(() => `--popover-${id}`, [id]);
  const anchorStyle = useMemo(
    (): React.CSSProperties => ({
      // Link the trigger element to the CSS Anchor Positioning engine
      ...style,
      anchorName: mergeAnchorNames(anchorName, style?.anchorName),
    }),
    [anchorName, style],
  );

  const handleClick = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      onClick?.(event);
      if (event.defaultPrevented || trigger === 'hover') return;
      hoverTriggerRef.current = false;
      togglePopoverFromTrigger(popoverRef.current, event.currentTarget, toggle);
    },
    [hoverTriggerRef, onClick, popoverRef, toggle, trigger],
  );

  const handlePointerEnter = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      onPointerEnter?.(event);
      if (trigger === 'hover' && !event.defaultPrevented) {
        hoverTriggerRef.current = true;
        cancelClose();
        show();
      }
    },
    [cancelClose, hoverTriggerRef, onPointerEnter, show, trigger],
  );

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      onPointerLeave?.(event);
      if (trigger === 'hover' && !event.defaultPrevented) {
        scheduleClose();
      }
    },
    [onPointerLeave, scheduleClose, trigger],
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

  const ariaDescribedBy = mergeIdRefs(ariaDescribedByProp, trigger === 'hover' ? id : undefined);

  const ariaExpanded =
    props['aria-expanded'] !== undefined
      ? props['aria-expanded']
      : trigger === 'hover'
        ? undefined
        : open;

  const ariaControls =
    props['aria-controls'] !== undefined
      ? props['aria-controls']
      : trigger === 'hover'
        ? undefined
        : id;

  const renderProps: PopoverTriggerRenderProps = {
    ...props,
    ...buttonTypeProps(render),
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
    children,
  };

  return useRender({
    render,
    props: renderProps,
    baseWins: POPOVER_TRIGGER_BASE_WINS,
    defaultRender: (defaultProps) => <Button type="button" {...defaultProps} />,
  });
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
        positionTryFallbacks: 'flip-block, flip-inline, flip-block flip-inline',
        boxSizing: 'border-box',
        outline: 'none',
        selectors: {
          '&::backdrop': {
            backgroundColor: 'transparent',
          },
        },
        '@supports': {
          '(position-area: block-end)': {
            positionArea: 'block-end span-inline-end',
            inset: 'auto',
            margin: 0,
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
          zIndex: vars.z.popover,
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
          maxWidth: 'max-content',
          ...forcedColors(forcedColorsPresets.trackBorder),
        },
      },
      placement: {
        bottom: {
          positionArea: 'block-end center',
          '@supports': {
            '(position-area: block-end)': {
              marginBlockStart: vars.spacing.xs,
              marginBlockEnd: 0,
              marginInlineStart: 0,
              marginInlineEnd: 0,
            },
          },
        },
        'bottom-start': {
          positionArea: 'block-end span-inline-end',
          '@supports': {
            '(position-area: block-end)': {
              marginBlockStart: vars.spacing.xs,
              marginBlockEnd: 0,
              marginInlineStart: 0,
              marginInlineEnd: 0,
            },
          },
        },
        'bottom-end': {
          positionArea: 'block-end span-inline-start',
          '@supports': {
            '(position-area: block-end)': {
              marginBlockStart: vars.spacing.xs,
              marginBlockEnd: 0,
              marginInlineStart: 0,
              marginInlineEnd: 0,
            },
          },
        },
        top: {
          positionArea: 'block-start center',
          '@supports': {
            '(position-area: block-end)': {
              marginBlockStart: 0,
              marginBlockEnd: vars.spacing.xs,
              marginInlineStart: 0,
              marginInlineEnd: 0,
            },
          },
        },
        'top-start': {
          positionArea: 'block-start span-inline-end',
          '@supports': {
            '(position-area: block-end)': {
              marginBlockStart: 0,
              marginBlockEnd: vars.spacing.xs,
              marginInlineStart: 0,
              marginInlineEnd: 0,
            },
          },
        },
        'top-end': {
          positionArea: 'block-start span-inline-start',
          '@supports': {
            '(position-area: block-end)': {
              marginBlockStart: 0,
              marginBlockEnd: vars.spacing.xs,
              marginInlineStart: 0,
              marginInlineEnd: 0,
            },
          },
        },
        left: {
          positionArea: 'inline-start center',
          '@supports': {
            '(position-area: block-end)': {
              marginBlockStart: 0,
              marginBlockEnd: 0,
              marginInlineStart: 0,
              marginInlineEnd: vars.spacing.xs,
            },
          },
        },
        right: {
          positionArea: 'inline-end center',
          '@supports': {
            '(position-area: block-end)': {
              marginBlockStart: 0,
              marginBlockEnd: 0,
              marginInlineStart: vars.spacing.xs,
              marginInlineEnd: 0,
            },
          },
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
  onPointerEnter,
  onPointerLeave,
  ref,
  ...props
}: PopoverContentProps): React.JSX.Element {
  const {
    id: rootId,
    open,
    level: contextLevel,
    close,
    setOpen,
    scheduleClose,
    cancelClose,
    popoverRef,
    triggerRef,
    hoverTriggerRef,
    getPartId,
  } = usePopover();
  const id = providedId || rootId;
  const isTooltip = variant === 'tooltip';
  const registeredTitleId = !isTooltip ? getPartId('title') : undefined;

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

  const handlePointerEnter = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      onPointerEnter?.(event);
      if (isTooltip || hoverTriggerRef.current) {
        cancelClose();
      }
    },
    [cancelClose, hoverTriggerRef, isTooltip, onPointerEnter],
  );

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      onPointerLeave?.(event);
      if (isTooltip || hoverTriggerRef.current) {
        scheduleClose();
      }
    },
    [hoverTriggerRef, isTooltip, onPointerLeave, scheduleClose],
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
      close();
      safeHidePopover(popoverRef.current);
    },
    dismissOnClickOutside: !isTooltip,
    dismissOnEscape: true,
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
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      data-state={open ? 'open' : 'closed'}
      data-level={resolvedLevel}
      {...props}
      role={resolvedRole}
      aria-labelledby={props['aria-labelledby'] ?? registeredTitleId}
      aria-modal={resolvedRole === 'alertdialog' ? true : undefined}
      popover={resolvedPopover}
      className={cx(classes, surfaceClass, className)}
      style={anchorStyle}
    >
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------------------------------
 * PopoverTitle
 * -----------------------------------------------------------------------------------------------*/

interface PopoverTitleProps extends HeadingProps {
  children?: ReactNode;
}

function PopoverTitle({
  id: providedId,
  as = 'h2',
  size = 'md',
  weight = 'semibold',
  children,
  ...props
}: PopoverTitleProps): React.JSX.Element {
  const { titleId, registerPart } = usePopover();
  const id = providedId || titleId;

  useEffect(() => {
    return registerPart('title', id);
  }, [id, registerPart]);

  return (
    <Heading id={id} as={as} size={size} weight={weight} {...props}>
      {children}
    </Heading>
  );
}

/* -------------------------------------------------------------------------------------------------
 * PopoverClose
 * -----------------------------------------------------------------------------------------------*/

interface PopoverCloseProps extends ButtonProps {
  /**
   * Accessible label for screen readers. Omit when visible text children are provided
   * so the accessible name matches the visible label (WCAG 2.5.3).
   */
  'aria-label'?: string;
}

function PopoverClose({
  onClick,
  children = 'Close',
  variant = 'ghost',
  size = 'sm',
  'aria-label': ariaLabel,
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
PopoverTitle.displayName = 'Popover.Title';
PopoverClose.displayName = 'Popover.Close';

export {
  PopoverRoot as Root,
  PopoverTrigger as Trigger,
  PopoverContent as Content,
  PopoverTitle as Title,
  PopoverClose as Close,
};

export type {
  PopoverProps,
  PopoverProps as RootProps,
  PopoverTriggerProps as TriggerProps,
  PopoverContentProps as ContentProps,
  PopoverTitleProps as TitleProps,
  PopoverCloseProps as CloseProps,
  PopoverVariants as ContentVariants,
  PopoverLevel as Level,
};

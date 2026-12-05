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
  useBelowBreakpoint,
  useOptionalAppFrame,
  type AppFrameBreakpoint,
} from '../hooks/useAppFrame.js';
import { useDismissible } from '../hooks/useDismissible.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { paddingStyles } from '../layout.js';
import { Button, type ButtonProps } from './Button.js';
import { Heading } from './Heading.js';
import {
  PanelSplitterContext,
  type PanelSplitterContextValue,
  type PanelSplitterResizeEndArgs,
  type PanelSplitterResizeStartArgs,
} from './PanelSplitter.js';
import { HStack, VStack } from './Stack.js';
import { Text } from './Text.js';

export const sidePanelContract = createThemeContract(
  {
    width: null,
  },
  'side-panel',
);

const sidePanelRecipe = recipe(
  {
    layer: 'components',
    base: {
      display: 'flex',
      flexDirection: 'column',
      boxSizing: 'border-box',
      flexShrink: 0,
      position: 'relative',
      backgroundColor: vars.surface.bg.DEFAULT,
      color: vars.surface.fg,
      zIndex: 15,
      overflow: 'hidden',
      ...sidePanelContract.$set({
        width: '320px',
      }),
      width: sidePanelContract.width,
      transition: `width ${vars.duration.normal} ${vars.ease.snap}, box-shadow ${vars.duration.normal} ${vars.ease.snap}, border-color ${vars.duration.fast} ${vars.ease.default}, visibility ${vars.duration.normal} ${vars.ease.snap} allow-discrete`,
      '@media': {
        '(prefers-reduced-motion: reduce)': {
          transition: 'none',
        },
      },
      selectors: {
        '&[data-resizing="true"]': {
          transition: 'none',
        },
        '&[data-state="closed"]': {
          width: '0px',
          minWidth: 0,
          borderLeftWidth: 0,
          borderRightWidth: 0,
          boxShadow: 'none',
          visibility: 'hidden',
          pointerEvents: 'none',
        },
        '[data-app-frame="true"] > &[data-slot="panel"]': {
          gridArea: 'panel',
          alignSelf: 'start',
        },
        '[data-app-frame="true"] > &[data-slot="aside"]': {
          gridArea: 'aside',
          alignSelf: 'start',
          zIndex: 28,
        },
        '[data-app-frame="true"] > &[data-type="push"][data-slot="panel"]': {
          position: 'sticky',
          top: appFrameContract.topOffset,
          height: `calc(${appFrameContract.viewportHeight} - ${appFrameContract.topOffset})`,
        },
        '[data-app-frame="true"] > &[data-type="push"][data-slot="aside"]': {
          position: 'sticky',
          top: appFrameContract.bannerHeight,
          height: `calc(${appFrameContract.viewportHeight} - ${appFrameContract.bannerHeight})`,
        },
        '[data-app-frame="true"] > &[data-type="overlay"][data-slot="panel"]': {
          position: 'fixed',
          top: appFrameContract.topOffset,
          height: `calc(${appFrameContract.viewportHeight} - ${appFrameContract.topOffset})`,
          zIndex: 35,
        },
        '[data-app-frame="true"] > &[data-type="overlay"][data-slot="aside"]': {
          position: 'fixed',
          top: appFrameContract.bannerHeight,
          height: `calc(${appFrameContract.viewportHeight} - ${appFrameContract.bannerHeight})`,
          zIndex: 38,
        },
      },
    },
    variants: {
      type: {
        push: {},
        overlay: {
          position: 'absolute',
          top: 0,
          bottom: 0,
          zIndex: 35,
          boxShadow: vars.shadow['2'],
        },
      },
      position: {
        right: {},
        left: {},
      },
      bordered: {
        true: {},
        false: {},
      },
    },
    compoundVariants: [
      {
        variants: { type: 'overlay', position: 'right' },
        style: {
          insetInlineEnd: 0,
        },
      },
      {
        variants: { type: 'overlay', position: 'left' },
        style: {
          insetInlineStart: 0,
        },
      },
      {
        variants: { position: 'right', bordered: true },
        style: {
          borderLeftWidth: 1,
          borderLeftStyle: 'solid',
          borderLeftColor: vars.surface.border,
        },
      },
      {
        variants: { position: 'left', bordered: true },
        style: {
          borderRightWidth: 1,
          borderRightStyle: 'solid',
          borderRightColor: vars.surface.border,
        },
      },
    ],
    defaultVariants: {
      type: 'push',
      position: 'right',
      bordered: true,
    },
  },
  'side-panel',
);

type SidePanelVariants = RecipeVariants<typeof sidePanelRecipe>;
export type SidePanelType = NonNullable<SidePanelVariants['type']>;
export type SidePanelPosition = NonNullable<SidePanelVariants['position']>;
export type SidePanelSlot = 'panel' | 'aside';
export type SidePanelLevel = 0 | 1 | 2;
export type SidePanelTag = 'aside' | 'section' | 'div';

export interface SidePanelContextValue {
  /** Whether the panel is currently open. */
  open: boolean;
  /** Sets the open state of the panel. */
  setOpen: (open: boolean) => void;
  /** Closes the panel (`setOpen(false)`). */
  close: () => void;
  /** Toggles the open state of the panel. */
  toggle: () => void;
  /** Current width in pixels. */
  width: number;
  /** Updates the panel width in pixels. */
  setWidth: (width: number) => void;
  /** Whether the user is actively dragging a `PanelSplitter` inside this panel. */
  isResizing: boolean;
  /** Whether the panel is currently rendered in overlay mode (explicitly or via `overlayBelow`). */
  isOverlay: boolean;
  /** Assigned `AppFrame` slot (`'panel'` or `'aside'`). */
  slot: SidePanelSlot;
}

export const SidePanelContext = createContext<SidePanelContextValue | null>(null);

/**
 * Accesses the enclosing `SidePanel.Root` state and controls.
 */
export function useSidePanel(): SidePanelContextValue {
  const ctx = use(SidePanelContext);
  if (!ctx) {
    throw new Error('useSidePanel must be used within a SidePanel.Root');
  }
  return ctx;
}

interface SidePanelRootProps extends ElementProps<HTMLElement> {
  /**
   * Grid slot occupied when rendered as a direct child of `AppFrame.Root`:
   * - `'panel'`: Trailing side panel beside `AppFrame.Main`, below `TopNav` (ideal for inspectors/details).
   * - `'aside'`: Full-height trailing panel alongside both `TopNav` and `AppFrame.Main`, below `AppFrame.Banner` (ideal for AI chat/assistants).
   * @default 'panel'
   */
  slot?: SidePanelSlot;
  /**
   * Controlled open state. Keep `SidePanel.Root` mounted with `open={false}` to retain user-resized width across open/close cycles.
   */
  open?: boolean;
  /**
   * Initial uncontrolled open state.
   * @default true
   */
  defaultOpen?: boolean;
  /**
   * Called when open state changes (e.g. via `SidePanel.Close` or Escape in overlay mode).
   */
  onOpenChange?: (open: boolean) => void;
  /**
   * Presentation mode:
   * - `'push'`: Inline in layout flow, sharing horizontal space with `AppFrame.Main`.
   * - `'overlay'`: Floats over `AppFrame.Main` with elevation shadow without shifting content.
   * @default 'push'
   */
  type?: SidePanelType;
  /**
   * Breakpoint token (`'sm' | 'md' | 'lg' | 'xl' | '2xl'`) or pixel width below which
   * the panel automatically switches from `'push'` to `'overlay'` mode.
   */
  overlayBelow?: AppFrameBreakpoint;
  /**
   * Edge placement (`'right'` or `'left'`). Controls border side and `PanelSplitter` edge.
   * @default 'right'
   */
  position?: SidePanelPosition;
  /**
   * Controlled panel width in pixels.
   */
  width?: number;
  /**
   * Initial uncontrolled panel width in pixels.
   * @default 320
   */
  defaultWidth?: number;
  /**
   * Called whenever width changes via `PanelSplitter` drag or keyboard resizing.
   */
  onWidthChange?: (width: number) => void;
  /**
   * Minimum width in pixels allowed when resizing.
   * @default 240
   */
  minWidth?: number;
  /**
   * Maximum width in pixels allowed when resizing.
   * @default 640
   */
  maxWidth?: number;
  /**
   * Called when a `PanelSplitter` resize gesture begins.
   */
  onResizeStart?: (args: PanelSplitterResizeStartArgs) => void;
  /**
   * Called when a `PanelSplitter` resize gesture finishes.
   */
  onResizeEnd?: (args: PanelSplitterResizeEndArgs) => void;
  /**
   * Draws a 1px divider along the inner edge of the panel.
   * @default true
   */
  bordered?: boolean;
  /**
   * Surface elevation level (`0 | 1 | 2`).
   */
  level?: SidePanelLevel;
  /**
   * Accessible label for the `<aside>` landmark (`aria-label`) and default skip link label.
   * @default 'Side panel'
   */
  label?: string;
  /**
   * Custom label for `AppFrame.Root`'s skip links bar. Defaults to `label`.
   */
  skipLinkLabel?: string;
  /**
   * Semantic HTML tag to render.
   * @default 'aside'
   */
  as?: SidePanelTag;
  /**
   * Whether pressing Escape closes the panel when in overlay mode.
   * @default true
   */
  dismissOnEscape?: boolean;
  children?: React.ReactNode;
}

/**
 * Resizable, collapsible side panel primitive for detail inspectors (`slot="panel"`) or
 * full-height trailing assistants (`slot="aside"`). Drop a `<PanelSplitter />` inside to
 * enable pointer-drag and keyboard resizing.
 */
function SidePanelRoot({
  slot = 'panel',
  open: controlledOpen,
  defaultOpen = true,
  onOpenChange,
  type = 'push',
  overlayBelow,
  position = 'right',
  width: controlledWidth,
  defaultWidth = 320,
  onWidthChange,
  minWidth = 240,
  maxWidth = 640,
  onResizeStart,
  onResizeEnd,
  bordered = true,
  level,
  label = 'Side panel',
  skipLinkLabel,
  as: Component = 'aside',
  dismissOnEscape = true,
  id: providedId,
  className,
  style: styleProp,
  children,
  ref,
  ...props
}: SidePanelRootProps): React.JSX.Element {
  const appFrame = useOptionalAppFrame();
  const generatedId = useId();
  const id = providedId ?? `side-panel-${generatedId}`;

  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpenControlled = controlledOpen !== undefined;
  const isOpen = isOpenControlled ? controlledOpen : uncontrolledOpen;

  const setOpen = useCallback(
    (next: boolean): void => {
      if (!isOpenControlled) {
        setUncontrolledOpen(next);
      }
      onOpenChange?.(next);
    },
    [isOpenControlled, onOpenChange],
  );

  const close = useCallback((): void => {
    setOpen(false);
  }, [setOpen]);

  const toggle = useCallback((): void => {
    setOpen(!isOpen);
  }, [isOpen, setOpen]);

  const [uncontrolledWidth, setUncontrolledWidth] = useState(defaultWidth);
  const [isResizing, setIsResizing] = useState(false);
  const isWidthControlled = controlledWidth !== undefined;
  const currentWidth = isWidthControlled ? controlledWidth : uncontrolledWidth;

  const isResponsiveOverlay = useBelowBreakpoint(overlayBelow);

  const effectiveType: SidePanelType =
    type === 'overlay' || isResponsiveOverlay ? 'overlay' : 'push';
  const isOverlay = effectiveType === 'overlay';

  // Calculate effective max width respecting available AppFrame width so Main isn't crushed
  const effectiveMaxWidth = useMemo((): number => {
    if (!appFrame || appFrame.containerWidth === null) {
      return maxWidth;
    }
    if (isOverlay) {
      return Math.max(minWidth, Math.min(maxWidth, Math.floor(appFrame.containerWidth * 0.9)));
    }
    const otherSlotsWidth = Object.entries(appFrame.slotWidths).reduce((sum, [key, value]) => {
      if (key === slot || value === undefined) return sum;
      return sum + value;
    }, 0);
    const available = appFrame.containerWidth - otherSlotsWidth - appFrame.mainMinWidth;
    return Math.max(minWidth, Math.min(maxWidth, Math.floor(available)));
  }, [appFrame, isOverlay, maxWidth, minWidth, slot]);

  const clampedWidth = Math.round(
    Math.min(Math.max(minWidth, effectiveMaxWidth), Math.max(minWidth, currentWidth)),
  );

  const setSlotWidth = appFrame?.setSlotWidth;
  const registerSkipLink = appFrame?.registerSkipLink;

  // Report active inline width to AppFrame for space-sharing calculations
  useEffect(() => {
    if (!setSlotWidth) return;
    if (isOpen && !isOverlay) {
      setSlotWidth(slot, clampedWidth);
    } else {
      setSlotWidth(slot, null);
    }
    return () => {
      setSlotWidth(slot, null);
    };
  }, [setSlotWidth, clampedWidth, isOpen, isOverlay, slot]);

  // Register skip link when open
  useEffect(() => {
    if (!registerSkipLink || !isOpen) return;
    const linkLabel = skipLinkLabel ?? label;
    if (!linkLabel) return;
    const order = slot === 'aside' ? 5 : 4;
    return registerSkipLink({ id, label: linkLabel, order });
  }, [registerSkipLink, id, isOpen, label, skipLinkLabel, slot]);

  const setWidth = useCallback(
    (nextWidth: number): void => {
      if (!isWidthControlled) {
        setUncontrolledWidth(nextWidth);
      }
      onWidthChange?.(nextWidth);
    },
    [isWidthControlled, onWidthChange],
  );

  const handleResizeStart = useCallback(
    (initialWidth: number): void => {
      setIsResizing(true);
      onResizeStart?.({ initialWidth });
    },
    [onResizeStart],
  );

  const handleResizeEnd = useCallback(
    (initialWidth: number, finalWidth: number): void => {
      setIsResizing(false);
      onResizeEnd?.({ initialWidth, finalWidth });
    },
    [onResizeEnd],
  );

  const handleResetWidth = useCallback((): void => {
    setWidth(defaultWidth);
  }, [defaultWidth, setWidth]);

  const dismissRef = useDismissible<HTMLElement>({
    open: isOverlay && isOpen && dismissOnEscape,
    onDismiss: close,
    dismissOnClickOutside: false,
  });

  const panelElementRef = useRef<HTMLElement | null>(null);
  const mergedRef = useMergeRefs(ref, panelElementRef, dismissRef);

  const splitterContextValue = useMemo(
    (): PanelSplitterContextValue => ({
      edge: position === 'left' ? 'end' : 'start',
      width: clampedWidth,
      minWidth,
      maxWidth: effectiveMaxWidth,
      defaultWidth,
      hidden: !isOpen,
      panelId: id,
      onResize: setWidth,
      onResizeStart: handleResizeStart,
      onResizeEnd: handleResizeEnd,
      onResetWidth: handleResetWidth,
    }),
    [
      clampedWidth,
      defaultWidth,
      effectiveMaxWidth,
      handleResetWidth,
      handleResizeEnd,
      handleResizeStart,
      id,
      isOpen,
      minWidth,
      position,
      setWidth,
    ],
  );

  const sidePanelContextValue = useMemo(
    (): SidePanelContextValue => ({
      open: isOpen,
      setOpen,
      close,
      toggle,
      width: clampedWidth,
      setWidth,
      isResizing,
      isOverlay,
      slot,
    }),
    [clampedWidth, close, isOpen, isOverlay, isResizing, setOpen, setWidth, slot, toggle],
  );

  const customStyle = useMemo(
    (): React.CSSProperties => ({
      ...sidePanelContract.$set({ width: `${clampedWidth}px` }),
      ...styleProp,
    }),
    [clampedWidth, styleProp],
  );

  const classes = cx(
    level !== undefined && `surface-${level}`,
    sidePanelRecipe({ type: effectiveType, position, bordered }),
    className,
  );

  return (
    <SidePanelContext value={sidePanelContextValue}>
      <PanelSplitterContext value={splitterContextValue}>
        {React.createElement(
          Component,
          {
            ref: mergedRef,
            id,
            'aria-label': props['aria-label'] ?? label,
            'aria-hidden': !isOpen ? true : undefined,
            inert: !isOpen ? true : undefined,
            'data-part': 'side-panel',
            'data-slot': slot,
            'data-type': effectiveType,
            'data-state': isOpen ? 'open' : 'closed',
            'data-resizing': isResizing ? 'true' : undefined,
            style: customStyle,
            className: classes,
            ...props,
          },
          children,
        )}
      </PanelSplitterContext>
    </SidePanelContext>
  );
}

SidePanelRoot.displayName = 'SidePanel.Root';

/* -------------------------------------------------------------------------------------------------
 * SidePanel.Close
 * -----------------------------------------------------------------------------------------------*/

const closeIconStyle = style(
  {
    width: '16px',
    height: '16px',
    flexShrink: 0,
  },
  { layer: 'components' },
);

interface SidePanelCloseProps extends ButtonProps {
  children?: React.ReactNode;
}

/**
 * Icon button that closes the enclosing `SidePanel.Root`.
 */
function SidePanelClose({
  onClick,
  children,
  ref,
  ...props
}: SidePanelCloseProps): React.JSX.Element {
  const { close } = useSidePanel();

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>): void => {
      onClick?.(event);
      if (!event.defaultPrevented) {
        close();
      }
    },
    [close, onClick],
  );

  return (
    <Button
      ref={ref}
      type="button"
      variant="ghost"
      size="sm"
      width="square"
      aria-label={props['aria-label'] ?? 'Close panel'}
      onClick={handleClick}
      icon={
        children ?? (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={closeIconStyle.className}
          >
            <line x1="18" x2="6" y1="6" y2="18" />
            <line x1="6" x2="18" y1="6" y2="18" />
          </svg>
        )
      }
      {...props}
    />
  );
}

SidePanelClose.displayName = 'SidePanel.Close';

/* -------------------------------------------------------------------------------------------------
 * SidePanel.Header
 * -----------------------------------------------------------------------------------------------*/

const sidePanelHeaderRecipe = recipe(
  {
    layer: 'components',
    extend: [paddingStyles],
    base: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: vars.spacing.sm,
      width: '100%',
      minHeight: vars.size.lg,
      flexShrink: 0,
      boxSizing: 'border-box',
    },
    variants: {
      bordered: {
        true: {
          borderBottomWidth: 1,
          borderBottomStyle: 'solid',
          borderBottomColor: vars.surface.border,
        },
        false: {},
      },
    },
    defaultVariants: {
      bordered: true,
      padding: 'sm',
    },
  },
  'side-panel-header',
);

type SidePanelHeaderVariants = RecipeVariants<typeof sidePanelHeaderRecipe>;

const sidePanelTitleGroupStyle = style(
  {
    minWidth: 0,
    flex: 1,
  },
  { layer: 'components' },
);

interface SidePanelHeaderProps extends ElementProps<HTMLDivElement> {
  /** Primary title displayed in the panel header. */
  title?: React.ReactNode;
  /** Optional subtitle or metadata displayed below `title`. */
  description?: React.ReactNode;
  /** Draws a 1px bottom border separating header from body. @default true */
  bordered?: SidePanelHeaderVariants['bordered'];
  /** Padding scale for the header. @default 'sm' */
  padding?: SidePanelHeaderVariants['padding'];
  /**
   * Renders a built-in close button (`SidePanel.Close`) at the trailing edge.
   * Defaults to `true` when `onClose` is provided, `false` otherwise.
   */
  showClose?: boolean;
  /** Optional close handler; automatically shows the close button when provided. */
  onClose?: () => void;
  /** Trailing action controls rendered before the close button. */
  children?: React.ReactNode;
}

/**
 * Pinned top header bar for `SidePanel.Root` with optional title, description, actions, and close button.
 */
function SidePanelHeader({
  title,
  description,
  bordered = true,
  padding = 'sm',
  showClose,
  onClose,
  className,
  children,
  ref,
  ...props
}: SidePanelHeaderProps): React.JSX.Element {
  const shouldShowClose = showClose ?? onClose !== undefined;

  return (
    <div
      ref={ref}
      data-part="side-panel-header"
      className={cx(sidePanelHeaderRecipe({ bordered, padding }), className)}
      {...props}
    >
      {(title || description) && (
        <VStack gap="sm" className={sidePanelTitleGroupStyle.className}>
          {title &&
            (typeof title === 'string' ? (
              <Heading as="h3" size="sm">
                {title}
              </Heading>
            ) : (
              title
            ))}
          {description &&
            (typeof description === 'string' ? (
              <Text type="label" size="xs" color="subtle">
                {description}
              </Text>
            ) : (
              description
            ))}
        </VStack>
      )}
      {(children || shouldShowClose) && (
        <HStack inline align="center" gap="2xs">
          {children}
          {shouldShowClose && (
            <SidePanelClose
              onClick={
                onClose
                  ? (event) => {
                      event.preventDefault();
                      onClose();
                    }
                  : undefined
              }
            />
          )}
        </HStack>
      )}
    </div>
  );
}

SidePanelHeader.displayName = 'SidePanel.Header';

/* -------------------------------------------------------------------------------------------------
 * SidePanel.Body
 * -----------------------------------------------------------------------------------------------*/

const sidePanelBodyRecipe = recipe(
  {
    layer: 'components',
    extend: [paddingStyles],
    base: {
      display: 'flex',
      flexDirection: 'column',
      flex: 1,
      minHeight: 0,
      minWidth: 0,
      overflowY: 'auto',
      overflowX: 'clip',
      boxSizing: 'border-box',
    },
    variants: {
      scrollbar: {
        thin: {
          scrollbarWidth: 'thin',
          scrollbarColor: `${vars.surface.border} transparent`,
        },
        default: {},
      },
    },
    defaultVariants: {
      scrollbar: 'thin',
      padding: 'md',
    },
  },
  'side-panel-body',
);

type SidePanelBodyVariants = RecipeVariants<typeof sidePanelBodyRecipe>;

interface SidePanelBodyProps extends ElementProps<HTMLDivElement> {
  /** Scrollbar style (`'thin'` or `'default'`). @default 'thin' */
  scrollbar?: SidePanelBodyVariants['scrollbar'];
  /** Padding scale for the scrollable content region. @default 'md' */
  padding?: SidePanelBodyVariants['padding'];
  children?: React.ReactNode;
}

/**
 * Scrollable middle content area inside `SidePanel.Root`. Grows (`flex: 1`) to push `SidePanel.Footer` to the bottom.
 */
function SidePanelBody({
  scrollbar = 'thin',
  padding = 'md',
  className,
  children,
  ref,
  ...props
}: SidePanelBodyProps): React.JSX.Element {
  return (
    <div
      ref={ref}
      data-part="side-panel-body"
      className={cx(sidePanelBodyRecipe({ scrollbar, padding }), className)}
      {...props}
    >
      {children}
    </div>
  );
}

SidePanelBody.displayName = 'SidePanel.Body';

/* -------------------------------------------------------------------------------------------------
 * SidePanel.Footer
 * -----------------------------------------------------------------------------------------------*/

const sidePanelFooterRecipe = recipe(
  {
    layer: 'components',
    extend: [paddingStyles],
    base: {
      display: 'flex',
      alignItems: 'center',
      gap: vars.spacing.xs,
      width: '100%',
      flexShrink: 0,
      boxSizing: 'border-box',
    },
    variants: {
      bordered: {
        true: {
          borderTopWidth: 1,
          borderTopStyle: 'solid',
          borderTopColor: vars.surface.border,
        },
        false: {},
      },
    },
    defaultVariants: {
      bordered: true,
      padding: 'sm',
    },
  },
  'side-panel-footer',
);

type SidePanelFooterVariants = RecipeVariants<typeof sidePanelFooterRecipe>;

interface SidePanelFooterProps extends ElementProps<HTMLDivElement> {
  /** Draws a 1px top divider border. @default true */
  bordered?: SidePanelFooterVariants['bordered'];
  /** Padding scale for the footer bar. @default 'sm' */
  padding?: SidePanelFooterVariants['padding'];
  children?: React.ReactNode;
}

/**
 * Pinned bottom bar inside `SidePanel.Root` (e.g. form actions or chat composer input).
 */
function SidePanelFooter({
  bordered = true,
  padding = 'sm',
  className,
  children,
  ref,
  ...props
}: SidePanelFooterProps): React.JSX.Element {
  return (
    <div
      ref={ref}
      data-part="side-panel-footer"
      className={cx(sidePanelFooterRecipe({ bordered, padding }), className)}
      {...props}
    >
      {children}
    </div>
  );
}

SidePanelFooter.displayName = 'SidePanel.Footer';

export {
  SidePanelRoot as Root,
  SidePanelHeader as Header,
  SidePanelBody as Body,
  SidePanelFooter as Footer,
  SidePanelClose as Close,
};

export type {
  SidePanelRootProps as RootProps,
  SidePanelVariants as RootVariants,
  SidePanelHeaderProps as HeaderProps,
  SidePanelBodyProps as BodyProps,
  SidePanelFooterProps as FooterProps,
  SidePanelCloseProps as CloseProps,
};

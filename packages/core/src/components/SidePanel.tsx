'use client';

import { createThemeContract, cx, recipe, style, type RecipeVariants } from '@cumulo/css';
import React, { createContext, use, useCallback, useId, useMemo, useRef, useState } from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import {
  appFrameContract,
  SKIP_LINK_ORDER,
  useBelowBreakpoint,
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
import { Header } from './Header.js';
import { Panel } from './Panel.js';
import { PanelSplitterContext, usePanelResize } from './PanelSplitter.js';
import { HStack } from './Stack.js';

export const sidePanelContract = createThemeContract(
  {
    width: null,
    headerHeight: null,
  },
  'side-panel',
);

const sidePanelInternalContract = createThemeContract({ top: null }, 'sp');

// Border widths snap to 0 when closed, so border-color needs no transition of its own.
const panelTiming = `${vars.duration.normal} ${vars.ease.snap}`;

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
        headerHeight: vars.size.lg,
      }),
      width: sidePanelContract.width,
      transition: [
        `width ${panelTiming}`,
        `margin-inline-start ${panelTiming}`,
        `margin-inline-end ${panelTiming}`,
        `box-shadow ${panelTiming}`,
        `visibility ${panelTiming} allow-discrete`,
      ].join(', '),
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
        '&[data-state="closed"]': {
          width: '0px',
          minWidth: 0,
          marginInlineStart: '0px',
          marginInlineEnd: '0px',
          borderLeftWidth: 0,
          borderRightWidth: 0,
          boxShadow: 'none',
          visibility: 'hidden',
          pointerEvents: 'none',
        },
        '[data-app-frame="true"] > &': {
          ...sidePanelInternalContract.$set({
            top: appFrameContract.topOffset,
          }),
          alignSelf: 'start',
          position: 'sticky',
          top: sidePanelInternalContract.top,
          bottom: 'auto',
          insetInlineStart: 'auto',
          insetInlineEnd: 'auto',
          height: `calc(${appFrameContract.viewportHeight} - ${sidePanelInternalContract.top})`,
        },
        '[data-app-frame="true"] > &[data-slot="panel"]': {
          gridArea: 'panel',
        },
        '[data-app-frame="true"] > &[data-slot="aside"]': {
          ...sidePanelInternalContract.$set({
            top: appFrameContract.bannerHeight,
          }),
          gridArea: 'aside',
          zIndex: 28,
        },
        '[data-app-frame="true"][data-contained="true"] > &': {
          position: 'relative',
          top: 'auto',
          alignSelf: 'stretch',
          height: 'auto',
          minHeight: 0,
        },
        '[data-app-frame="true"] > &[data-type="overlay"]': {
          minWidth: 0,
          zIndex: 35,
        },
        '[data-app-frame="true"] > &[data-type="overlay"][data-slot="aside"]': {
          zIndex: 38,
        },
        '[data-app-frame="true"] > &[data-type="overlay"][data-position="right"]:not([data-state="closed"])':
          {
            marginInlineStart: `calc(-1 * ${sidePanelContract.width})`,
          },
        '[data-app-frame="true"] > &[data-type="overlay"][data-position="left"]:not([data-state="closed"])':
          {
            marginInlineEnd: `calc(-1 * ${sidePanelContract.width})`,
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
  /** Assigned `AppFrame` slot. */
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
   * Breakpoint token or pixel width below which
   * the panel automatically switches from `'push'` to `'overlay'` mode.
   */
  overlayBelow?: AppFrameBreakpoint;
  /**
   * Edge placement. Controls border side and `PanelSplitter` edge.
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
   * Draws a 1px divider along the inner edge of the panel.
   * @default true
   */
  bordered?: boolean;
  /**
   * Surface elevation level.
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
  const generatedId = useId();
  const id = providedId ?? `side-panel-${generatedId}`;
  const panelElRef = useRef<HTMLElement | null>(null);

  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpenControlled = controlledOpen !== undefined;
  const isOpen = isOpenControlled ? controlledOpen : uncontrolledOpen;

  const setOpen = useCallback(
    (next: boolean): void => {
      if (next === isOpen) return;
      if (!isOpenControlled) {
        setUncontrolledOpen(next);
      }
      onOpenChange?.(next);
    },
    [isOpen, isOpenControlled, onOpenChange],
  );

  const close = useCallback((): void => {
    setOpen(false);
  }, [setOpen]);

  const toggle = useCallback((): void => {
    setOpen(!isOpen);
  }, [isOpen, setOpen]);

  const isResponsiveOverlay = useBelowBreakpoint(overlayBelow);
  const effectiveType: SidePanelType =
    type === 'overlay' || isResponsiveOverlay ? 'overlay' : 'push';
  const isOverlay = effectiveType === 'overlay';

  const {
    width: clampedWidth,
    isResizing,
    setWidth,
    splitterContextValue,
  } = usePanelResize({
    edge: position === 'left' ? 'end' : 'start',
    slot,
    width: controlledWidth,
    defaultWidth,
    minWidth,
    maxWidth,
    onWidthChange,
    isOverlay,
    hidden: !isOpen,
    panelId: id,
    panelRef: panelElRef,
    widthContractVar: sidePanelContract.width,
  });

  const dismissRef = useDismissible<HTMLElement>({
    open: isOverlay && isOpen && dismissOnEscape,
    onDismiss: close,
    dismissOnClickOutside: false,
  });

  const mergedRef = useMergeRefs(ref, panelElRef, dismissRef);

  const resolvedSkipLabel = skipLinkLabel ?? label;

  const isSkipTarget = useRegisterSkipLink({
    id,
    label: resolvedSkipLabel,
    order: slot === 'aside' ? SKIP_LINK_ORDER.aside : SKIP_LINK_ORDER.panel,
    enabled: isOpen,
  });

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
            tabIndex: props.tabIndex ?? (isSkipTarget ? -1 : undefined),
            'aria-label': props['aria-label'] ?? label,
            'aria-hidden': !isOpen ? true : undefined,
            inert: !isOpen ? true : undefined,
            'data-part': 'side-panel',
            'data-slot': slot,
            'data-type': effectiveType,
            'data-position': position,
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
    extend: [paddingStyles, borderBottomStyles],
    base: {
      boxSizing: 'border-box',
      minHeight: sidePanelContract.headerHeight,
    },
    variants: {
      height: {
        auto: {},
        'top-nav': {
          minHeight: vars.size.xl,
          paddingBlock: vars.spacing['2xs'],
          selectors: {
            '[data-app-frame="true"] &': {
              minHeight: `max(${vars.size.md}, ${appFrameContract.topNavHeight})`,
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
      bordered: true,
      padding: 'sm',
      height: 'auto',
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
   * Minimum height of the panel header:
   * - `'auto'`: Standard panel header height (`sidePanelContract.headerHeight`, default `vars.size.lg`).
   * - `'top-nav'`: Matches `TopNav.Root` height (`appFrameContract.topNavHeight`, or `vars.size.xl` standalone) so bottom borders align flush.
   * - `number | string`: Explicit CSS length applied via `sidePanelContract.headerHeight` (e.g. `56` or `'3.5rem'`).
   * Defaults to `'top-nav'` inside `slot="aside"` and `'auto'` inside `slot="panel"`.
   */
  height?: 'auto' | 'top-nav' | number | (string & {});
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
  height,
  showClose,
  onClose,
  className,
  style: styleProp,
  children,
  ref,
  ...props
}: SidePanelHeaderProps): React.JSX.Element {
  const sidePanel = use(SidePanelContext);
  const shouldShowClose = showClose ?? onClose !== undefined;
  const resolvedHeight = height ?? (sidePanel?.slot === 'aside' ? 'top-nav' : 'auto');
  const heightVariant: NonNullable<SidePanelHeaderVariants['height']> =
    resolvedHeight === 'auto' ? 'auto' : resolvedHeight === 'top-nav' ? 'top-nav' : 'custom';
  const customHeight =
    heightVariant === 'custom'
      ? typeof resolvedHeight === 'number'
        ? `${resolvedHeight}px`
        : resolvedHeight
      : undefined;
  const contractStyle = customHeight
    ? { ...sidePanelContract.$set({ headerHeight: customHeight }), ...styleProp }
    : styleProp;

  return (
    <HStack
      ref={ref}
      align="center"
      justify="between"
      gap="sm"
      width="full"
      flex="none"
      data-part="side-panel-header"
      data-height={heightVariant}
      style={contractStyle}
      className={cx(sidePanelHeaderRecipe({ bordered, padding, height: heightVariant }), className)}
      {...props}
    >
      {(title || description) && (
        <Header
          title={title}
          description={description}
          headingAs="h3"
          size="sm"
          descriptionSize="xs"
          className={sidePanelTitleGroupStyle.className}
        />
      )}
      {(children || shouldShowClose) && (
        <HStack inline align="center" gap="2xs">
          {children}
          {shouldShowClose && (
            <SidePanelClose
              onClick={
                onClose
                  ? () => {
                      onClose();
                    }
                  : undefined
              }
            />
          )}
        </HStack>
      )}
    </HStack>
  );
}

SidePanelHeader.displayName = 'SidePanel.Header';

/* -------------------------------------------------------------------------------------------------
 * SidePanel.Body
 * -----------------------------------------------------------------------------------------------*/

type SidePanelBodyScrollbar = 'thin' | 'default';

interface SidePanelBodyProps extends ElementProps<HTMLDivElement> {
  /** Scrollbar style. @default 'thin' */
  scrollbar?: SidePanelBodyScrollbar;
  /** Padding scale for the scrollable content region. @default 'md' */
  padding?: PaddingVariant;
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
    <Panel
      ref={ref}
      flex={1}
      scrollbar={scrollbar}
      padding={padding}
      data-part="side-panel-body"
      className={className}
      {...props}
    >
      {children}
    </Panel>
  );
}

SidePanelBody.displayName = 'SidePanel.Body';

/* -------------------------------------------------------------------------------------------------
 * SidePanel.Footer
 * -----------------------------------------------------------------------------------------------*/

const sidePanelFooterRecipe = recipe(
  {
    layer: 'components',
    extend: [paddingStyles, borderTopStyles],
    base: {
      boxSizing: 'border-box',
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
    <HStack
      ref={ref}
      align="center"
      gap="xs"
      width="full"
      flex="none"
      data-part="side-panel-footer"
      className={cx(sidePanelFooterRecipe({ bordered, padding }), className)}
      {...props}
    >
      {children}
    </HStack>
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

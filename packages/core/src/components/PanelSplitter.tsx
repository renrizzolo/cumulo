'use client';

import { createThemeContract, cx, recipe, type RecipeVariants } from '@cumulo/css';
import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { forcedColors, forcedColorsPresets } from '../forcedColors.js';
import {
  computeAvailableSlotMaxWidth,
  extractCssVarName,
  useOptionalAppFrame,
  type AppFrameSlot,
} from '../hooks/useAppFrame.js';
import { useDrag } from '../hooks/useDrag.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import * as Tooltip from './Tooltip.js';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export const panelSplitterContract = createThemeContract(
  {
    hitWidth: null,
    lineWidth: null,
    lineColor: null,
  },
  'panel-splitter',
);

const panelSplitterRecipe = recipe(
  {
    layer: 'components',
    base: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      zIndex: vars.z.splitter,
      padding: 0,
      margin: 0,
      border: 'none',
      backgroundColor: 'transparent',
      cursor: 'col-resize',
      touchAction: 'none',
      userSelect: 'none',
      outline: 'none',
      ...panelSplitterContract.$set({
        hitWidth: '8px',
        lineWidth: '1px',
        lineColor: vars.primary.DEFAULT,
      }),
      width: panelSplitterContract.hitWidth,
      '::after': {
        content: '""',
        position: 'absolute',
        top: 0,
        bottom: 0,
        width: panelSplitterContract.lineWidth,
        backgroundColor: 'transparent',
        transition: `background-color ${vars.duration.fast} ${vars.ease.default}, width ${vars.duration.fast} ${vars.ease.default}`,
      },
      selectors: {
        '&::after': {
          '@media': {
            '(prefers-reduced-motion: reduce)': {
              transition: 'none',
            },
          },
        },
        '&:hover::after': {
          backgroundColor: panelSplitterContract.lineColor,
        },
        '&:focus-visible': forcedColors(forcedColorsPresets.highlightOutline),
        '&:focus-visible::after': {
          backgroundColor: panelSplitterContract.lineColor,
          width: '3px',
          ...forcedColors({ backgroundColor: 'Highlight' }),
        },
        '&[data-resizing="true"]::after': {
          backgroundColor: panelSplitterContract.lineColor,
          width: '3px',
        },
        '&[data-disabled="true"]': {
          cursor: 'default',
          pointerEvents: 'none',
        },
        '&[data-disabled="true"]::after': {
          backgroundColor: 'transparent',
        },
      },
    },
    variants: {
      edge: {
        // Extend hit area onto the inline-end (scrollbar-free) side of the border in both LTR and RTL.
        // Vertical scrollbars always live at the inline-end edge of the preceding pane, so keeping the
        // hit target on the leading side of the following pane avoids covering any scrollbar track.
        end: {
          insetInlineEnd: `calc(-1 * ${panelSplitterContract.hitWidth})`,
          '::after': {
            insetInlineStart: 0,
          },
        },
        start: {
          insetInlineStart: `calc(-1 * ${panelSplitterContract.lineWidth})`,
          '::after': {
            insetInlineStart: 0,
          },
        },
        endInset: {
          insetInlineEnd: 0,
          '::after': {
            insetInlineEnd: 0,
          },
        },
        startInset: {
          insetInlineStart: 0,
          '::after': {
            insetInlineStart: 0,
          },
        },
      },
    },
    defaultVariants: {
      edge: 'end',
    },
  },
  'panel-splitter',
);

export type PanelSplitterVariants = RecipeVariants<typeof panelSplitterRecipe>;
export type PanelSplitterEdge = NonNullable<PanelSplitterVariants['edge']>;

export interface PanelSplitterResizeStartArgs {
  /** Panel width in pixels when the resize gesture began. */
  initialWidth: number;
}

export interface PanelSplitterResizeEndArgs extends PanelSplitterResizeStartArgs {
  /** Committed panel width in pixels when the resize gesture finished. */
  finalWidth: number;
}

/** Shared width bounds for resizable panels and splitters (`Sidebar.Root`, `SidePanel.Root`, `PanelSplitter`). */
export interface PanelResizeBounds {
  /** Initial uncontrolled width in pixels. */
  defaultWidth?: number;
  /** Minimum width in pixels allowed when resizing. */
  minWidth?: number;
  /** Maximum width in pixels allowed when resizing. */
  maxWidth?: number;
}

/** Shared controlled/uncontrolled resize props for resizable panels (`Sidebar.Root`, `SidePanel.Root`). */
export interface PanelResizeProps extends PanelResizeBounds {
  /** Controlled panel width in pixels. */
  width?: number;
  /** Called whenever width changes via `PanelSplitter` drag or keyboard resizing. */
  onWidthChange?: (width: number) => void;
}

export interface PanelSplitterContextValue
  extends
    Required<Pick<PanelResizeBounds, 'minWidth' | 'maxWidth'>>,
    Pick<PanelResizeBounds, 'defaultWidth'> {
  /** Which edge of the panel the splitter sits along (`'end'` for left panels, `'start'` for right panels). */
  edge: PanelSplitterEdge;
  /** Current panel width in pixels. */
  width: number;
  /** Optional dynamic max-width resolver accounting for live `AppFrame` space sharing. */
  getMaxWidth?: () => number;
  /** When true, hides the splitter (e.g. while the parent sidebar is collapsed). */
  hidden?: boolean;
  /** Disables resizing interactions without unmounting. */
  disabled?: boolean;
  /** ID of the controlled panel element for `aria-controls`. */
  panelId?: string;
  /** Updates the panel width in React state (called on keyboard resize or drag commit). */
  onResize: (nextWidth: number) => void;
  /**
   * Optional zero-rerender DOM fast-path used during uncontrolled pointer drags to write
   * the CSS width variable directly without re-rendering the panel subtree on every pixel.
   */
  onLiveResize?: (nextWidth: number) => void;
  /** Notifies the parent panel that a resize gesture started. */
  onResizeStart?: () => void;
  /** Notifies the parent panel that a resize gesture ended. */
  onResizeEnd?: () => void;
  /** Resets the panel back to its default width. */
  onResetWidth?: () => void;
  /** Registers an active `PanelSplitter` with the enclosing panel so it can expose `data-resizable`. */
  registerSplitter?: () => () => void;
}

export const PanelSplitterContext = createContext<PanelSplitterContextValue | null>(null);

function clampWidth(value: number, min: number, max: number): number {
  const effectiveMax = Math.max(min, max);
  return Math.round(Math.min(effectiveMax, Math.max(min, value)));
}

export interface PanelSplitterProps
  extends
    Omit<
      ElementProps<HTMLDivElement>,
      'role' | 'aria-orientation' | 'aria-valuenow' | 'aria-valuemin' | 'aria-valuemax'
    >,
    PanelResizeBounds {
  /**
   * Accessible label describing what this splitter resizes.
   * @default 'Resize panel'
   */
  label?: string;
  /**
   * Edge of the panel where the resize handle is anchored.
   * Automatically inherited from `Sidebar.Root` or `SidePanel.Root` when omitted.
   * `'end'` and `'start'` place the hit target on the scrollbar-free side of the border
   * so adjacent vertical scrollbars stay clickable in both LTR and RTL.
   */
  edge?: PanelSplitterEdge;
  /**
   * Controlled panel width in pixels (for standalone usage outside `Sidebar`/`SidePanel`).
   */
  width?: number;
  /**
   * Pixel increment per arrow key press (`Shift` multiplies by 3).
   * @default 16
   */
  step?: number;
  /**
   * Disables pointer and keyboard resizing.
   * @default false
   */
  disabled?: boolean;
  /**
   * Optional tooltip shown on hover/focus (automatically hidden while dragging).
   */
  tooltip?: React.ReactNode;
  /**
   * Width update callback for standalone usage outside `Sidebar`/`SidePanel`.
   */
  onResize?: (width: number) => void;
  /**
   * Called when a pointer drag or keyboard resize begins.
   */
  onResizeStart?: (args: PanelSplitterResizeStartArgs) => void;
  /**
   * Called when a pointer drag or keyboard resize finishes.
   */
  onResizeEnd?: (args: PanelSplitterResizeEndArgs) => void;
  /**
   * Optional callback invoked on double-click or `Enter` to restore default width.
   */
  onResetWidth?: () => void;
}

/**
 * Interactive drag-and-keyboard resize handle for `Sidebar.Root`, `SidePanel.Root`,
 * or custom resizable panes.
 *
 * Implements the WAI-ARIA Window Splitter pattern (`role="separator"`, `aria-valuenow`,
 * arrow-key resizing, `Home`/`End` min/max jumps, and double-click or `Enter` width reset).
 */
export function PanelSplitter({
  label = 'Resize panel',
  edge: edgeProp,
  width: widthProp,
  defaultWidth: defaultWidthProp,
  minWidth: minWidthProp,
  maxWidth: maxWidthProp,
  step = 16,
  disabled: disabledProp,
  tooltip,
  onResize: onResizeProp,
  onResizeStart,
  onResizeEnd,
  onResetWidth: onResetWidthProp,
  onKeyDown,
  onDoubleClick,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  className,
  ref,
  ...props
}: PanelSplitterProps): React.JSX.Element | null {
  const context = use(PanelSplitterContext);

  const edge: PanelSplitterEdge = edgeProp ?? context?.edge ?? 'end';
  const isEndEdge = edge === 'end' || edge === 'endInset';
  const width = widthProp ?? context?.width ?? 280;
  const minWidth = minWidthProp ?? context?.minWidth ?? 160;
  const maxWidth = maxWidthProp ?? context?.maxWidth ?? 640;
  const isHidden = context?.hidden ?? false;
  const isDisabled = disabledProp ?? context?.disabled ?? isHidden;
  const panelId = props['aria-controls'] ?? context?.panelId;

  const splitterElRef = useRef<HTMLDivElement | null>(null);
  const pointerActiveRef = useRef(false);
  const [tooltipOpen, setTooltipOpen] = useState(false);

  const handleTooltipOpenChange = useCallback((nextOpen: boolean): void => {
    if (nextOpen && pointerActiveRef.current) return;
    setTooltipOpen(nextOpen);
  }, []);

  const releasePointerInteraction = useCallback((): void => {
    pointerActiveRef.current = false;
    setTooltipOpen(false);
    if (typeof document !== 'undefined' && document.activeElement === splitterElRef.current) {
      splitterElRef.current?.blur();
    }
  }, []);

  const resolveMaxWidth = useCallback((): number => {
    if (maxWidthProp !== undefined) return maxWidthProp;
    return context?.getMaxWidth ? context.getMaxWidth() : maxWidth;
  }, [context, maxWidth, maxWidthProp]);

  const commitWidth = useCallback(
    (nextWidth: number, boundMax: number): number => {
      const clamped = clampWidth(nextWidth, minWidth, boundMax);
      context?.onResize(clamped);
      onResizeProp?.(clamped);
      return clamped;
    },
    [context, minWidth, onResizeProp],
  );

  const startWidthRef = useRef(width);
  const lastWidthRef = useRef(width);
  const dragMaxWidthRef = useRef(maxWidth);

  const { ref: dragRef, isDragging } = useDrag({
    axis: 'x',
    threshold: 1,
    disabled: isDisabled,
    onDragStart: () => {
      pointerActiveRef.current = true;
      setTooltipOpen(false);
      startWidthRef.current = width;
      lastWidthRef.current = width;
      dragMaxWidthRef.current = resolveMaxWidth();
      context?.onResizeStart?.();
      onResizeStart?.({ initialWidth: width });
    },
    onDragMove: (state) => {
      const isRtl =
        splitterElRef.current !== null &&
        getComputedStyle(splitterElRef.current).direction === 'rtl';
      const effectiveIsEndEdge = isRtl ? !isEndEdge : isEndEdge;
      const signedDelta = effectiveIsEndEdge ? state.deltaX : -state.deltaX;
      const clamped = clampWidth(
        startWidthRef.current + signedDelta,
        minWidth,
        dragMaxWidthRef.current,
      );
      if (clamped === lastWidthRef.current) return;
      lastWidthRef.current = clamped;

      if (context?.onLiveResize && !onResizeProp) {
        context.onLiveResize(clamped);
        splitterElRef.current?.setAttribute('aria-valuenow', String(clamped));
      } else {
        commitWidth(clamped, dragMaxWidthRef.current);
      }
    },
    onDragEnd: () => {
      const initialWidth = startWidthRef.current;
      const finalWidth = lastWidthRef.current;
      if (context?.onLiveResize && !onResizeProp) {
        context.onResize(finalWidth);
      }
      releasePointerInteraction();
      context?.onResizeEnd?.();
      onResizeEnd?.({ initialWidth, finalWidth });
    },
    onDragCancel: () => {
      const initialWidth = startWidthRef.current;
      if (context?.onLiveResize && !onResizeProp) {
        context.onLiveResize(initialWidth);
        splitterElRef.current?.setAttribute('aria-valuenow', String(initialWidth));
      } else {
        commitWidth(initialWidth, dragMaxWidthRef.current);
      }
      lastWidthRef.current = initialWidth;
      releasePointerInteraction();
      context?.onResizeEnd?.();
      onResizeEnd?.({ initialWidth, finalWidth: initialWidth });
    },
  });

  // Lock body cursor & prevent accidental text selection while actively dragging
  useEffect(() => {
    if (!isDragging || typeof document === 'undefined') return;
    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    return () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
    };
  }, [isDragging]);

  const canReset =
    onResetWidthProp !== undefined ||
    context?.onResetWidth !== undefined ||
    (defaultWidthProp !== undefined && onResizeProp !== undefined);

  const handleReset = useCallback(() => {
    if (isDisabled || !canReset) return;
    const initialWidth = width;
    const boundMax = resolveMaxWidth();
    const resolvedDefault = defaultWidthProp ?? context?.defaultWidth;
    const targetWidth = clampWidth(resolvedDefault ?? initialWidth, minWidth, boundMax);

    context?.onResizeStart?.();
    onResizeStart?.({ initialWidth });

    if (onResetWidthProp) {
      onResetWidthProp();
    } else if (context?.onResetWidth) {
      context.onResetWidth();
    } else if (defaultWidthProp !== undefined && onResizeProp) {
      onResizeProp(targetWidth);
    }

    context?.onResizeEnd?.();
    onResizeEnd?.({ initialWidth, finalWidth: targetWidth });
  }, [
    canReset,
    context,
    defaultWidthProp,
    isDisabled,
    minWidth,
    onResetWidthProp,
    onResizeEnd,
    onResizeProp,
    onResizeStart,
    resolveMaxWidth,
    width,
  ]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented || isDisabled) return;

      const boundMax = resolveMaxWidth();
      const deltaAmount = event.shiftKey ? step * 3 : step;
      let nextTarget: number | null = null;

      const isRtl =
        splitterElRef.current !== null &&
        getComputedStyle(splitterElRef.current).direction === 'rtl';
      const effectiveIsEndEdge = isRtl ? !isEndEdge : isEndEdge;

      if (event.key === 'ArrowRight') {
        nextTarget = width + (effectiveIsEndEdge ? deltaAmount : -deltaAmount);
      } else if (event.key === 'ArrowLeft') {
        nextTarget = width + (effectiveIsEndEdge ? -deltaAmount : deltaAmount);
      } else if (event.key === 'Home') {
        nextTarget = minWidth;
      } else if (event.key === 'End') {
        nextTarget = boundMax;
      } else if (event.key === 'Enter') {
        if (canReset) {
          event.preventDefault();
          handleReset();
        }
        return;
      }

      if (nextTarget === null) return;

      event.preventDefault();
      const initialWidth = width;
      context?.onResizeStart?.();
      onResizeStart?.({ initialWidth });
      const finalWidth = commitWidth(nextTarget, boundMax);
      context?.onResizeEnd?.();
      onResizeEnd?.({ initialWidth, finalWidth });
    },
    [
      canReset,
      commitWidth,
      context,
      handleReset,
      isDisabled,
      isEndEdge,
      minWidth,
      onKeyDown,
      onResizeEnd,
      onResizeStart,
      resolveMaxWidth,
      step,
      width,
    ],
  );

  const handleDoubleClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      onDoubleClick?.(event);
      if (event.defaultPrevented || isDisabled) return;
      handleReset();
    },
    [handleReset, isDisabled, onDoubleClick],
  );

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>): void => {
      onPointerDown?.(event);
      if (event.button === 0 && !isDisabled) {
        pointerActiveRef.current = true;
        setTooltipOpen(false);
      }
    },
    [isDisabled, onPointerDown],
  );

  const handlePointerUp = useCallback(
    (event: React.PointerEvent<HTMLDivElement>): void => {
      onPointerUp?.(event);
      pointerActiveRef.current = false;
    },
    [onPointerUp],
  );

  const handlePointerCancel = useCallback(
    (event: React.PointerEvent<HTMLDivElement>): void => {
      onPointerCancel?.(event);
      pointerActiveRef.current = false;
    },
    [onPointerCancel],
  );

  const mergedRef = useMergeRefs(ref, dragRef, splitterElRef);

  const registerSplitter = context?.registerSplitter;
  useIsomorphicLayoutEffect(() => {
    if (!registerSplitter || isHidden) return;
    return registerSplitter();
  }, [registerSplitter, isHidden]);

  if (isHidden) {
    return null;
  }

  const classes = cx(panelSplitterRecipe({ edge }), className);
  const effectiveMax = Math.max(minWidth, maxWidth);

  const splitterProps: React.HTMLAttributes<HTMLDivElement> & {
    'data-part': string;
    'data-edge': PanelSplitterEdge;
    'data-resizing'?: string;
    'data-disabled'?: string;
  } = {
    role: 'separator',
    tabIndex: isDisabled ? -1 : 0,
    'aria-orientation': 'vertical',
    'aria-label': label,
    'aria-valuenow': Math.round(width),
    'aria-valuemin': Math.round(minWidth),
    'aria-valuemax': Math.round(effectiveMax),
    'aria-controls': panelId,
    'aria-disabled': isDisabled || undefined,
    'data-part': 'panel-splitter',
    'data-edge': edge,
    'data-resizing': isDragging ? 'true' : undefined,
    'data-disabled': isDisabled ? 'true' : undefined,
    className: classes,
    onKeyDown: handleKeyDown,
    onDoubleClick: handleDoubleClick,
    onPointerDown: handlePointerDown,
    onPointerUp: handlePointerUp,
    onPointerCancel: handlePointerCancel,
  };

  const splitterElement = <div ref={mergedRef} {...props} {...splitterProps} />;

  if (tooltip && !isDisabled) {
    return (
      <Tooltip.Root open={isDragging ? false : tooltipOpen} onOpenChange={handleTooltipOpenChange}>
        <Tooltip.Trigger render={splitterElement} />
        <Tooltip.Content placement={isEndEdge ? 'right' : 'left'}>{tooltip}</Tooltip.Content>
      </Tooltip.Root>
    );
  }

  return splitterElement;
}

PanelSplitter.displayName = 'PanelSplitter';

/**
 * Reads the enclosing `PanelSplitterContext` provided by `Sidebar.Root`, `SidePanel.Root`,
 * or a custom resizable panel container.
 */
export function usePanelSplitter(): PanelSplitterContextValue | null {
  return use(PanelSplitterContext);
}

export interface UsePanelResizeOptions
  extends Required<PanelResizeBounds>, Pick<PanelResizeProps, 'width' | 'onWidthChange'> {
  /** Edge of the panel where `PanelSplitter` attaches (`'end'` for left panels, `'start'` for right panels). */
  edge: PanelSplitterEdge;
  /** Optional `AppFrame` slot name used for synchronous space-sharing clamping. */
  slot?: AppFrameSlot;
  /** Whether the panel is currently in overlay mode. */
  isOverlay?: boolean;
  /** Whether the splitter should be hidden (e.g. collapsed sidebar or closed side panel). */
  hidden?: boolean;
  /** ID of the controlled panel element for `aria-controls`. */
  panelId?: string;
  /** Optional ref to the panel DOM element for zero-rerender uncontrolled pointer drag updates. */
  panelRef?: React.RefObject<HTMLElement | null>;
  /** Optional CSS variable reference (`var(--...)` or `--...`) updated on `panelRef` during uncontrolled drags. */
  widthContractVar?: string;
}

export interface UsePanelResizeReturn {
  /** Active clamped pixel width. */
  width: number;
  /** Whether the user has resized the panel (or width is controlled). */
  hasResized: boolean;
  /** Whether an active `PanelSplitter` is currently mounted inside this panel. */
  hasSplitter: boolean;
  /** Whether a pointer drag gesture is actively in progress. */
  isResizing: boolean;
  /** Updates the panel width (respecting controlled/uncontrolled mode). */
  setWidth: (nextWidth: number) => void;
  /** Context value to pass into `<PanelSplitterContext value={splitterContextValue}>`. */
  splitterContextValue: PanelSplitterContextValue;
}

/**
 * Shared resize state and `PanelSplitterContext` builder for `Sidebar.Root`, `SidePanel.Root`,
 * and custom resizable panels. Computes `AppFrame` space-sharing bounds synchronously from DOM
 * geometry without `useEffect` or state cascades.
 */
export function usePanelResize({
  edge,
  slot,
  width: controlledWidth,
  defaultWidth,
  minWidth,
  maxWidth,
  onWidthChange,
  isOverlay = false,
  hidden = false,
  panelId,
  panelRef,
  widthContractVar,
}: UsePanelResizeOptions): UsePanelResizeReturn {
  const appFrame = useOptionalAppFrame();
  const [uncontrolledWidth, setUncontrolledWidth] = useState<number | null>(null);
  const [isResizing, setIsResizing] = useState(false);
  const [splitterCount, setSplitterCount] = useState(0);

  const registerSplitter = useCallback((): (() => void) => {
    setSplitterCount((count) => count + 1);
    return () => {
      setSplitterCount((count) => Math.max(0, count - 1));
    };
  }, []);

  const isControlled = controlledWidth !== undefined;
  const rawWidth = isControlled ? controlledWidth : (uncontrolledWidth ?? defaultWidth);
  const clampedWidth = clampWidth(rawWidth, minWidth, maxWidth);

  const setWidth = useCallback(
    (nextWidth: number): void => {
      if (!isControlled) {
        setUncontrolledWidth(nextWidth);
      }
      onWidthChange?.(nextWidth);
    },
    [isControlled, onWidthChange],
  );

  const canLiveResizeDom =
    !isControlled &&
    onWidthChange === undefined &&
    panelRef !== undefined &&
    widthContractVar !== undefined;

  const widthCssVarName = useMemo(
    (): string | null => (widthContractVar ? extractCssVarName(widthContractVar) : null),
    [widthContractVar],
  );

  const handleLiveResize = useCallback(
    (nextWidth: number): void => {
      if (!panelRef?.current || !widthCssVarName) return;
      panelRef.current.style.setProperty(widthCssVarName, `${nextWidth}px`);
    },
    [panelRef, widthCssVarName],
  );

  const frameRef = appFrame?.frameRef;
  const mainMinWidth = appFrame?.mainMinWidth ?? 320;

  const getMaxWidth = useCallback((): number => {
    if (!frameRef) return maxWidth;
    return computeAvailableSlotMaxWidth({
      frameEl: frameRef.current,
      slot,
      minWidth,
      maxWidth,
      mainMinWidth,
      isOverlay,
    });
  }, [frameRef, isOverlay, mainMinWidth, maxWidth, minWidth, slot]);

  const handleResizeStart = useCallback((): void => {
    setIsResizing(true);
  }, []);

  const handleResizeEnd = useCallback((): void => {
    setIsResizing(false);
  }, []);

  const handleResetWidth = useCallback((): void => {
    setWidth(clampWidth(defaultWidth, minWidth, getMaxWidth()));
  }, [defaultWidth, getMaxWidth, minWidth, setWidth]);

  const splitterContextValue = useMemo(
    (): PanelSplitterContextValue => ({
      edge,
      width: clampedWidth,
      minWidth,
      maxWidth,
      getMaxWidth,
      defaultWidth,
      hidden,
      panelId,
      onResize: setWidth,
      onLiveResize: canLiveResizeDom ? handleLiveResize : undefined,
      onResizeStart: handleResizeStart,
      onResizeEnd: handleResizeEnd,
      onResetWidth: handleResetWidth,
      registerSplitter,
    }),
    [
      canLiveResizeDom,
      clampedWidth,
      defaultWidth,
      edge,
      getMaxWidth,
      handleLiveResize,
      handleResetWidth,
      handleResizeEnd,
      handleResizeStart,
      hidden,
      maxWidth,
      minWidth,
      panelId,
      registerSplitter,
      setWidth,
    ],
  );

  return {
    width: clampedWidth,
    hasResized: isControlled || uncontrolledWidth !== null,
    hasSplitter: splitterCount > 0,
    isResizing,
    setWidth,
    splitterContextValue,
  };
}

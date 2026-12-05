'use client';

import { createThemeContract, cx, recipe, type RecipeVariants } from '@cumulo/css';
import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import {
  computeAvailableSlotMaxWidth,
  useOptionalAppFrame,
  type AppFrameSlot,
} from '../hooks/useAppFrame.js';
import { useDrag } from '../hooks/useDrag.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import * as Tooltip from './Tooltip.js';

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
      zIndex: 20,
      padding: 0,
      margin: 0,
      border: 'none',
      backgroundColor: 'transparent',
      cursor: 'col-resize',
      touchAction: 'none',
      userSelect: 'none',
      outline: 'none',
      ...panelSplitterContract.$set({
        hitWidth: '12px',
        lineWidth: '2px',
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
        '&:hover::after': {
          backgroundColor: panelSplitterContract.lineColor,
        },
        '&:focus-visible::after': {
          backgroundColor: panelSplitterContract.lineColor,
          width: '3px',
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
        end: {
          insetInlineEnd: 0,
          '::after': {
            insetInlineEnd: 0,
          },
        },
        start: {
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

export interface PanelSplitterResizeEndArgs {
  /** Panel width in pixels when the resize gesture began. */
  initialWidth: number;
  /** Committed panel width in pixels when the resize gesture finished. */
  finalWidth: number;
}

export interface PanelSplitterContextValue {
  /** Which edge of the panel the splitter sits along (`'end'` for left panels, `'start'` for right panels). */
  edge: PanelSplitterEdge;
  /** Current panel width in pixels. */
  width: number;
  /** Minimum allowed panel width in pixels. */
  minWidth: number;
  /** Maximum allowed panel width in pixels. */
  maxWidth: number;
  /** Optional dynamic max-width resolver accounting for live `AppFrame` space sharing. */
  getMaxWidth?: () => number;
  /** Default panel width in pixels (used when resetting via double-click or Enter). */
  defaultWidth?: number;
  /** When true, hides the splitter (e.g. while the parent sidebar is collapsed). */
  hidden?: boolean;
  /** Disables resizing interactions without unmounting. */
  disabled?: boolean;
  /** ID of the controlled panel element for `aria-controls`. */
  panelId?: string;
  /** Updates the panel width during pointer drag or keyboard resizing. */
  onResize: (nextWidth: number) => void;
  /** Notifies the parent panel that a resize gesture started. */
  onResizeStart?: () => void;
  /** Notifies the parent panel that a resize gesture ended. */
  onResizeEnd?: () => void;
  /** Resets the panel back to its default width. */
  onResetWidth?: () => void;
}

export const PanelSplitterContext = createContext<PanelSplitterContextValue | null>(null);

function clampWidth(value: number, min: number, max: number): number {
  const effectiveMax = Math.max(min, max);
  return Math.round(Math.min(effectiveMax, Math.max(min, value)));
}

export interface PanelSplitterProps extends Omit<
  ElementProps<HTMLDivElement>,
  'role' | 'aria-orientation' | 'aria-valuenow' | 'aria-valuemin' | 'aria-valuemax'
> {
  /**
   * Accessible label describing what this splitter resizes.
   * @default 'Resize panel'
   */
  label?: string;
  /**
   * Edge of the panel where the resize handle is anchored.
   * Automatically inherited from `Sidebar.Root` or `SidePanel.Root` when omitted.
   */
  edge?: PanelSplitterEdge;
  /**
   * Controlled panel width in pixels (for standalone usage outside `Sidebar`/`SidePanel`).
   */
  width?: number;
  /**
   * Minimum width in pixels (for standalone usage outside `Sidebar`/`SidePanel`).
   */
  minWidth?: number;
  /**
   * Maximum width in pixels (for standalone usage outside `Sidebar`/`SidePanel`).
   */
  maxWidth?: number;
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
  className,
  ref,
  ...props
}: PanelSplitterProps): React.JSX.Element {
  const context = use(PanelSplitterContext);

  const edge: PanelSplitterEdge = edgeProp ?? context?.edge ?? 'end';
  const width = widthProp ?? context?.width ?? 280;
  const minWidth = minWidthProp ?? context?.minWidth ?? 160;
  const maxWidth = maxWidthProp ?? context?.maxWidth ?? 640;
  const isHidden = context?.hidden ?? false;
  const isDisabled = disabledProp ?? context?.disabled ?? isHidden;
  const panelId = props['aria-controls'] ?? context?.panelId;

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
      startWidthRef.current = width;
      lastWidthRef.current = width;
      dragMaxWidthRef.current = resolveMaxWidth();
      context?.onResizeStart?.();
      onResizeStart?.({ initialWidth: width });
    },
    onDragMove: (state) => {
      const signedDelta = edge === 'end' ? state.deltaX : -state.deltaX;
      const next = commitWidth(startWidthRef.current + signedDelta, dragMaxWidthRef.current);
      lastWidthRef.current = next;
    },
    onDragEnd: () => {
      const initialWidth = startWidthRef.current;
      const finalWidth = lastWidthRef.current;
      context?.onResizeEnd?.();
      onResizeEnd?.({ initialWidth, finalWidth });
    },
    onDragCancel: () => {
      const initialWidth = startWidthRef.current;
      commitWidth(initialWidth, dragMaxWidthRef.current);
      lastWidthRef.current = initialWidth;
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

  const handleReset = useCallback(() => {
    if (isDisabled) return;
    const resetHandler = onResetWidthProp ?? context?.onResetWidth;
    if (!resetHandler) return;
    const initialWidth = width;
    const boundMax = resolveMaxWidth();
    context?.onResizeStart?.();
    onResizeStart?.({ initialWidth });
    resetHandler();
    const targetWidth = clampWidth(context?.defaultWidth ?? initialWidth, minWidth, boundMax);
    context?.onResizeEnd?.();
    onResizeEnd?.({ initialWidth, finalWidth: targetWidth });
  }, [
    context,
    isDisabled,
    minWidth,
    onResetWidthProp,
    onResizeEnd,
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

      if (event.key === 'ArrowRight') {
        nextTarget = width + (edge === 'end' ? deltaAmount : -deltaAmount);
      } else if (event.key === 'ArrowLeft') {
        nextTarget = width + (edge === 'end' ? -deltaAmount : deltaAmount);
      } else if (event.key === 'Home') {
        nextTarget = minWidth;
      } else if (event.key === 'End') {
        nextTarget = boundMax;
      } else if (event.key === 'Enter') {
        if (onResetWidthProp || context?.onResetWidth) {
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
      commitWidth,
      context,
      edge,
      handleReset,
      isDisabled,
      minWidth,
      onKeyDown,
      onResetWidthProp,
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

  const mergedRef = useMergeRefs(ref, dragRef);

  if (isHidden) {
    return <></>;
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
  };

  if (tooltip && !isDisabled) {
    return (
      <Tooltip.Root open={isDragging ? false : undefined}>
        <Tooltip.Trigger as="div" ref={mergedRef} {...props} {...splitterProps} />
        <Tooltip.Content placement={edge === 'end' ? 'right' : 'left'}>{tooltip}</Tooltip.Content>
      </Tooltip.Root>
    );
  }

  return <div ref={mergedRef} {...props} {...splitterProps} />;
}

PanelSplitter.displayName = 'PanelSplitter';

/**
 * Reads the enclosing `PanelSplitterContext` provided by `Sidebar.Root`, `SidePanel.Root`,
 * or a custom resizable panel container.
 */
export function usePanelSplitter(): PanelSplitterContextValue | null {
  return use(PanelSplitterContext);
}

export interface UsePanelResizeOptions {
  /** Edge of the panel where `PanelSplitter` attaches (`'end'` for left panels, `'start'` for right panels). */
  edge: PanelSplitterEdge;
  /** Optional `AppFrame` slot name used for synchronous space-sharing clamping. */
  slot?: AppFrameSlot;
  /** Controlled numeric width in pixels. */
  width?: number;
  /** Initial uncontrolled width in pixels. */
  defaultWidth: number;
  /** Minimum allowed width in pixels. */
  minWidth: number;
  /** Maximum allowed width in pixels. */
  maxWidth: number;
  /** Called whenever width changes via `PanelSplitter`. */
  onWidthChange?: (width: number) => void;
  /** Whether the panel is currently in overlay mode. */
  isOverlay?: boolean;
  /** Whether the splitter should be hidden (e.g. collapsed sidebar or closed side panel). */
  hidden?: boolean;
  /** ID of the controlled panel element for `aria-controls`. */
  panelId?: string;
}

export interface UsePanelResizeReturn {
  /** Active clamped pixel width. */
  width: number;
  /** Whether the user has resized the panel (or width is controlled). */
  hasResized: boolean;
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
}: UsePanelResizeOptions): UsePanelResizeReturn {
  const appFrame = useOptionalAppFrame();
  const [uncontrolledWidth, setUncontrolledWidth] = useState<number | null>(null);
  const [isResizing, setIsResizing] = useState(false);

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
    setWidth(defaultWidth);
  }, [defaultWidth, setWidth]);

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
      onResizeStart: handleResizeStart,
      onResizeEnd: handleResizeEnd,
      onResetWidth: handleResetWidth,
    }),
    [
      clampedWidth,
      defaultWidth,
      edge,
      getMaxWidth,
      handleResetWidth,
      handleResizeEnd,
      handleResizeStart,
      hidden,
      maxWidth,
      minWidth,
      panelId,
      setWidth,
    ],
  );

  return {
    width: clampedWidth,
    hasResized: isControlled || uncontrolledWidth !== null,
    isResizing,
    setWidth,
    splitterContextValue,
  };
}

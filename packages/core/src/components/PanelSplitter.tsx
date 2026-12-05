'use client';

import { createThemeContract, cx, recipe, type RecipeVariants } from '@cumulo/css';
import React, { createContext, use, useCallback, useEffect, useRef } from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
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
  onResizeStart?: (initialWidth: number) => void;
  /** Notifies the parent panel that a resize gesture ended. */
  onResizeEnd?: (initialWidth: number, finalWidth: number) => void;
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

  const commitWidth = useCallback(
    (nextWidth: number): number => {
      const clamped = clampWidth(nextWidth, minWidth, maxWidth);
      context?.onResize(clamped);
      onResizeProp?.(clamped);
      return clamped;
    },
    [context, maxWidth, minWidth, onResizeProp],
  );

  const startWidthRef = useRef(width);
  const lastWidthRef = useRef(width);

  const { ref: dragRef, isDragging } = useDrag({
    axis: 'x',
    threshold: 1,
    disabled: isDisabled,
    onDragStart: () => {
      startWidthRef.current = width;
      lastWidthRef.current = width;
      context?.onResizeStart?.(width);
      onResizeStart?.({ initialWidth: width });
    },
    onDragMove: (state) => {
      const signedDelta = edge === 'end' ? state.deltaX : -state.deltaX;
      const next = commitWidth(startWidthRef.current + signedDelta);
      lastWidthRef.current = next;
    },
    onDragEnd: () => {
      const initialWidth = startWidthRef.current;
      const finalWidth = lastWidthRef.current;
      context?.onResizeEnd?.(initialWidth, finalWidth);
      onResizeEnd?.({ initialWidth, finalWidth });
    },
    onDragCancel: () => {
      const initialWidth = startWidthRef.current;
      commitWidth(initialWidth);
      lastWidthRef.current = initialWidth;
      context?.onResizeEnd?.(initialWidth, initialWidth);
      onResizeEnd?.({ initialWidth, finalWidth: initialWidth });
    },
  });

  // Lock body cursor & prevent accidental text selection during drag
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
    context?.onResizeStart?.(initialWidth);
    onResizeStart?.({ initialWidth });
    resetHandler();
    const targetWidth = clampWidth(context?.defaultWidth ?? initialWidth, minWidth, maxWidth);
    context?.onResizeEnd?.(initialWidth, targetWidth);
    onResizeEnd?.({ initialWidth, finalWidth: targetWidth });
  }, [
    context,
    isDisabled,
    maxWidth,
    minWidth,
    onResetWidthProp,
    onResizeEnd,
    onResizeStart,
    width,
  ]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented || isDisabled) return;

      const deltaAmount = event.shiftKey ? step * 3 : step;
      let nextTarget: number | null = null;

      if (event.key === 'ArrowRight') {
        nextTarget = width + (edge === 'end' ? deltaAmount : -deltaAmount);
      } else if (event.key === 'ArrowLeft') {
        nextTarget = width + (edge === 'end' ? -deltaAmount : deltaAmount);
      } else if (event.key === 'Home') {
        nextTarget = minWidth;
      } else if (event.key === 'End') {
        nextTarget = maxWidth;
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
      context?.onResizeStart?.(initialWidth);
      onResizeStart?.({ initialWidth });
      const finalWidth = commitWidth(nextTarget);
      context?.onResizeEnd?.(initialWidth, finalWidth);
      onResizeEnd?.({ initialWidth, finalWidth });
    },
    [
      commitWidth,
      context,
      edge,
      handleReset,
      isDisabled,
      maxWidth,
      minWidth,
      onKeyDown,
      onResetWidthProp,
      onResizeEnd,
      onResizeStart,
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

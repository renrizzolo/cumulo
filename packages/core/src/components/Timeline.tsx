'use client';

import {
  createTheme,
  createThemeContract,
  cx,
  recipe,
  style,
  type RecipeVariants,
} from '@cumulo/css';
import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { forcedColors, forcedColorsPresets } from '../forcedColors.js';
import { isRtlElement } from '../hooks/listNavigation.js';
import { createSharedResizeObserver } from '../hooks/useAppFrame.js';
import { useControllableState } from '../hooks/useControllableState.js';
import { useDrag, type DragState } from '../hooks/useDrag.js';
import { useIsomorphicLayoutEffect } from '../hooks/useIsomorphicLayoutEffect.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { useRender, type RenderProp } from '../hooks/useRender.js';
import { useRovingList } from '../hooks/useRovingList.js';
import {
  useZoomPan,
  type ScrollAlign,
  type ViewRange,
  type WheelZoomMode,
} from '../hooks/useZoomPan.js';
import { useOptionalAnnounce } from './LiveAnnouncer.js';

export type TimeSubscriber = (listener: (time: number) => void) => () => void;
export type HoverTimeSubscriber = (listener: (time: number | null) => void) => () => void;

export interface TimelineLabels {
  /**
   * Default accessible name for `Timeline.Root`.
   * @default 'Timeline'
   */
  timeline?: string;
  /**
   * Default accessible name for `Timeline.Scrubber`.
   * @default 'Seek timeline'
   */
  scrubber?: string;
  /**
   * Default accessible name for `Timeline.Minimap`.
   * @default 'Timeline overview'
   */
  minimap?: string;
  /**
   * Default accessible name for the minimap viewport window.
   * @default 'Visible timeline window'
   */
  minimapWindow?: string;
  /**
   * Formatter for `Timeline.Scrubber` `aria-valuetext`.
   */
  formatValueText?: (time: number, duration: number) => string;
  /**
   * Formatter for ruler tick labels.
   */
  formatTick?: (time: number) => string;
}

export interface TimelineContextValue {
  duration: number;
  currentTime: number;
  getCurrentTime: () => number;
  subscribeTime: TimeSubscriber;
  seek: (time: number) => void;
  previewTime: (time: number) => void;
  beginScrub: () => void;
  endScrub: (time: number) => void;
  beginInteraction: () => void;
  endInteraction: () => void;
  getHoverTime: () => number | null;
  subscribeHoverTime: HoverTimeSubscriber;
  setHoverTime: (time: number | null) => void;
  range: ViewRange;
  zoom: number;
  isZoomed: boolean;
  canZoomIn: boolean;
  canZoomOut: boolean;
  viewportWidth: number;
  setViewportWidth: (width: number) => void;
  rtl: boolean;
  setRtl: (rtl: boolean) => void;
  disabled: boolean;
  valueToPx: (value: number) => number;
  pxToValue: (px: number) => number;
  valueToPercent: (value: number) => number;
  isVisible: (value: number, padding?: number) => boolean;
  isRangeVisible: (start: number, end: number) => boolean;
  setRange: (next: ViewRange) => void;
  zoomTo: (targetZoom: number, anchorValue?: number) => void;
  zoomIn: (factor?: number, anchorValue?: number) => void;
  zoomOut: (factor?: number, anchorValue?: number) => void;
  panBy: (deltaValue: number) => void;
  panByPx: (deltaPx: number) => void;
  zoomToRange: (start: number, end: number) => void;
  scrollToTime: (time: number, align?: ScrollAlign) => void;
  resetZoom: () => void;
  activeItemId: string | null;
  setActiveItemId: (id: string | null) => void;
  hoveredItemId: string | null;
  setHoveredItemId: (id: string | null) => void;
  selection: ViewRange | null;
  setSelection: (next: ViewRange | null) => void;
  isSelecting: boolean;
  setIsSelecting: (selecting: boolean) => void;
  selectionMode: boolean;
  notifySelectionEnd: (range: ViewRange) => void;
  markerRovingActiveId: string | null;
  setMarkerRovingActiveId: (id: string | null) => void;
  registerMarker: (entry: { id: string; element: HTMLElement; disabled?: boolean }) => () => void;
  handleMarkerKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  labels: Required<TimelineLabels>;
}

const TimelineContext = createContext<TimelineContextValue | null>(null);

/**
 * Returns the nearest `Timeline` context value, throwing if called outside `Timeline.Root`.
 */
export function useTimeline(): TimelineContextValue {
  const ctx = use(TimelineContext);
  if (!ctx) {
    throw new Error('useTimeline must be used within a Timeline.Root');
  }
  return ctx;
}

/**
 * Returns the nearest `Timeline` context value, or `null` when outside `Timeline.Root`.
 */
export function useOptionalTimeline(): TimelineContextValue | null {
  return use(TimelineContext);
}

/**
 * Default concise timestamp formatter (`MM:SS` or `HH:MM:SS`).
 */
function defaultFormatTick(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const paddedSecs = secs < 10 ? `0${secs}` : `${secs}`;
  if (hours > 0) {
    const paddedMins = mins < 10 ? `0${mins}` : `${mins}`;
    return `${hours}:${paddedMins}:${paddedSecs}`;
  }
  return `${mins}:${paddedSecs}`;
}

function defaultFormatValueText(time: number, duration: number): string {
  return `${defaultFormatTick(time)} of ${defaultFormatTick(duration)}`;
}

// ============================================================================
// Theme Contract & Styles
// ============================================================================

export const timelineContract = createThemeContract({
  playhead: {
    width: null,
    color: null,
  },
  ruler: {
    height: null,
  },
  track: {
    minHeight: null,
  },
  marker: {
    size: null,
  },
  region: {
    radius: null,
  },
});

const timelineTheme = createTheme(
  timelineContract,
  {
    playhead: {
      width: '1px',
      color: vars.fg,
    },
    ruler: {
      height: vars.size.sm,
    },
    track: {
      minHeight: `calc(${vars.size.xl} * 2)`,
    },
    marker: {
      size: vars.size['2xs'],
    },
    region: {
      radius: vars.radius.control,
    },
  },
  { layer: 'components' },
);

const rootStyle = style(
  {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    minWidth: 0,
    boxSizing: 'border-box',
  },
  { prefix: 'timeline-root', layer: 'components' },
);

const viewportStyle = style(
  {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    minWidth: 0,
    overflow: 'hidden',
    userSelect: 'none',
    touchAction: 'pan-y',
    borderRadius: vars.radius.md,
    border: `1px solid ${vars.border}`,
    backgroundColor: vars.surface.bg.DEFAULT,
    boxSizing: 'border-box',
    selectors: {
      '&[data-panning="true"]': {
        cursor: 'grabbing',
      },
      '&[data-zoomed="true"]:not([data-panning="true"])': {
        cursor: 'grab',
      },
      '&[data-disabled="true"]': {
        opacity: vars.disabled.opacity,
        cursor: 'not-allowed',
      },
    },
  },
  { prefix: 'timeline-viewport', layer: 'components' },
);

const rulerStyle = style(
  {
    position: 'relative',
    width: '100%',
    height: timelineContract.ruler.height,
    borderBottom: `1px solid ${vars.border}`,
    backgroundColor: vars.surface.bg.x1,
    overflow: 'hidden',
    cursor: 'pointer',
    boxSizing: 'border-box',
    flexShrink: 0,
    selectors: {
      '&[data-zoomed="true"]': {
        cursor: 'grab',
      },
      '&[data-panning="true"]': {
        cursor: 'grabbing',
      },
    },
  },
  { prefix: 'timeline-ruler', layer: 'components' },
);

const rulerTickStyle = style(
  {
    position: 'absolute',
    top: vars.spacing['2xs'],
    bottom: 0,
    display: 'flex',
    alignItems: 'center',
    pointerEvents: 'none',
    borderInlineStart: `1px solid ${vars.grey['400']}`,
    paddingInlineStart: vars.spacing.xs,
    fontSize: vars.font.size['2xs'],
    fontFamily: vars.font.mono,
    fontVariantNumeric: 'tabular-nums',
    lineHeight: 1,
    color: vars.muted,
    whiteSpace: 'nowrap',
  },
  { prefix: 'timeline-ruler-tick', layer: 'components' },
);

const rulerMinorTickStyle = style(
  {
    position: 'absolute',
    bottom: 0,
    height: vars.spacing.xs,
    borderInlineStart: `1px solid ${vars.grey['300']}`,
    pointerEvents: 'none',
  },
  { prefix: 'timeline-ruler-minor-tick', layer: 'components' },
);

const loopRangeStyle = style(
  {
    position: 'absolute',
    top: 0,
    bottom: 0,
    zIndex: 2,
    pointerEvents: 'none',
    boxSizing: 'border-box',
    borderTop: `3px solid ${vars.grey['400']}`,
    selectors: {
      '&[data-interactive="true"]': {
        pointerEvents: 'auto',
        cursor: 'grab',
      },
      '&[data-dragging="true"]': {
        cursor: 'grabbing',
      },
      '&[data-active="true"]': {
        borderTopColor: vars.primary.DEFAULT,
      },
      '&::before': {
        content: '""',
        position: 'absolute',
        inset: 0,
        backgroundColor: vars.grey['300'],
        opacity: 0.14,
        pointerEvents: 'none',
      },
      '&[data-active="true"]::before': {
        backgroundColor: vars.primary.DEFAULT,
        opacity: 0.14,
      },
    },
    ...forcedColors({
      borderTopColor: 'Highlight',
    }),
  },
  { prefix: 'timeline-loop-range', layer: 'components' },
);

const loopLocatorStyle = style(
  {
    position: 'absolute',
    top: 0,
    width: '14px',
    height: '14px',
    pointerEvents: 'none',
    selectors: {
      '[data-timeline-loop-range][data-interactive="true"] &': {
        pointerEvents: 'auto',
        cursor: 'ew-resize',
      },
      '&::before': {
        content: '""',
        position: 'absolute',
        top: 0,
        width: '9px',
        height: '9px',
        backgroundColor: vars.grey['400'],
        ...forcedColors({
          backgroundColor: 'Highlight',
        }),
      },
      '[data-timeline-loop-range][data-active="true"] &::before': {
        backgroundColor: vars.primary.DEFAULT,
      },
    },
  },
  { prefix: 'timeline-loop-locator', layer: 'components' },
);

const loopLocatorStartStyle = style(
  {
    insetInlineStart: 0,
    selectors: {
      '&::before': {
        insetInlineStart: 0,
        clipPath: 'polygon(0 0, 100% 0, 0 100%)',
      },
    },
  },
  { prefix: 'timeline-loop-locator-start', layer: 'components' },
);

const loopLocatorEndStyle = style(
  {
    insetInlineEnd: 0,
    selectors: {
      '&::before': {
        insetInlineEnd: 0,
        clipPath: 'polygon(0 0, 100% 0, 100% 100%)',
      },
    },
  },
  { prefix: 'timeline-loop-locator-end', layer: 'components' },
);

const trackStyle = style(
  {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    width: '100%',
    minHeight: timelineContract.track.minHeight,
    overflow: 'hidden',
    boxSizing: 'border-box',
  },
  { prefix: 'timeline-track', layer: 'components' },
);

const scrubberWrapperStyle = style(
  {
    position: 'absolute',
    inset: 0,
    zIndex: 2,
    cursor: 'pointer',
    selectors: {
      '&:has(input:focus-visible)': {
        outline: `2px solid ${vars.primary.DEFAULT}`,
        outlineOffset: '-2px',
      },
      '&[data-selection-mode="true"], &[data-selecting="true"]': {
        cursor: 'crosshair',
      },
      '&[data-pan-mode="true"]': {
        cursor: 'grab',
      },
      '&[data-panning="true"]': {
        cursor: 'grabbing',
      },
      '&[data-disabled="true"]': {
        cursor: 'not-allowed',
      },
    },
  },
  { prefix: 'timeline-scrubber', layer: 'components' },
);

const scrubberInputStyle = style(
  {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    margin: 0,
    padding: 0,
    opacity: 0,
    cursor: 'inherit',
    pointerEvents: 'none',
  },
  { prefix: 'timeline-scrubber-input', layer: 'components' },
);

const playheadStyle = style(
  {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: timelineContract.playhead.width,
    backgroundColor: timelineContract.playhead.color,
    pointerEvents: 'none',
    zIndex: 3,
    willChange: 'transform',
    selectors: {
      '&::before': {
        content: '""',
        position: 'absolute',
        top: 0,
        left: '50%',
        width: '9px',
        height: '8px',
        transform: 'translateX(-50%)',
        backgroundColor: timelineContract.playhead.color,
        clipPath: 'polygon(0 0, 100% 0, 100% 50%, 50% 100%, 0 50%)',
        ...forcedColors({
          backgroundColor: 'Highlight',
        }),
      },
    },
    ...forcedColors({
      backgroundColor: 'Highlight',
    }),
  },
  { prefix: 'timeline-playhead', layer: 'components' },
);

const markerBaseStyle = style(
  {
    position: 'absolute',
    top: vars.spacing.xs,
    zIndex: 4,
    transform: 'translateX(-50%)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minInlineSize: '24px',
    minBlockSize: '24px',
    padding: 0,
    border: `1px solid ${vars.border}`,
    borderRadius: vars.radius.full,
    backgroundColor: vars.surface.bg.x2,
    color: vars.fg,
    cursor: 'pointer',
    fontSize: vars.font.size['2xs'],
    fontWeight: vars.font.weight.semibold,
    transition: `transform ${vars.duration.fast} ${vars.ease.default}, background-color ${vars.duration.fast} ${vars.ease.default}, border-color ${vars.duration.fast} ${vars.ease.default}`,
    selectors: {
      '&:hover, &[data-hovered="true"]': {
        transform: 'translateX(-50%) scale(1.1)',
        borderColor: vars.primary.DEFAULT,
        zIndex: 5,
      },
      '&[data-active="true"]': {
        backgroundColor: vars.primary.DEFAULT,
        borderColor: vars.primary.DEFAULT,
        color: vars.primary.fg,
        zIndex: 6,
      },
      '&:focus-visible': {
        outline: `2px solid ${vars.primary.focus}`,
        outlineOffset: '2px',
      },
    },
    ...forcedColors(forcedColorsPresets.highlightOutline),
  },
  { prefix: 'timeline-marker', layer: 'components' },
);

const regionRecipe = recipe(
  {
    layer: 'components',
    base: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      zIndex: 1,
      padding: 0,
      border: 'none',
      borderTopWidth: '2px',
      borderTopStyle: 'solid',
      borderTopColor: vars.primary.DEFAULT,
      backgroundColor: vars.primary.subtle,
      opacity: 0.22,
      boxSizing: 'border-box',
      transition: `opacity ${vars.duration.fast} ${vars.ease.default}`,
      selectors: {
        '&[data-interactive="true"]': {
          cursor: 'pointer',
          pointerEvents: 'auto',
        },
        '&[data-interactive="false"]': {
          pointerEvents: 'none',
        },
        '&[data-hovered="true"], &[data-interactive="true"]:hover': {
          opacity: 0.36,
        },
        '&[data-active="true"]': {
          opacity: 0.45,
        },
        '&:focus-visible': {
          outline: `2px solid ${vars.primary.focus}`,
          outlineOffset: '-2px',
        },
      },
    },
    variants: {
      intent: {
        default: {
          backgroundColor: vars.primary.subtle,
          borderTopColor: vars.primary.DEFAULT,
        },
        info: {
          backgroundColor: vars.info['100'],
          borderTopColor: vars.info['500'],
        },
        success: {
          backgroundColor: vars.success['100'],
          borderTopColor: vars.success['500'],
        },
        warning: {
          backgroundColor: vars.warning['100'],
          borderTopColor: vars.warning['500'],
        },
        error: {
          backgroundColor: vars.error['100'],
          borderTopColor: vars.error['500'],
        },
      },
    },
    defaultVariants: {
      intent: 'default',
    },
  },
  'timeline-region',
);

export type TimelineRegionVariants = RecipeVariants<typeof regionRecipe>;

const regionLaneStyle = style(
  {
    bottom: 'auto',
    display: 'inline-flex',
    alignItems: 'center',
    gap: vars.spacing['2xs'],
    paddingInline: vars.spacing.xs,
    border: `1px solid ${vars.border}`,
    borderRadius: timelineContract.region.radius,
    opacity: 0.9,
    color: vars.fg,
    fontSize: vars.font.size.xs,
    fontWeight: vars.font.weight.medium,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    textAlign: 'start',
    selectors: {
      '&[data-hovered="true"], &[data-interactive="true"]:hover': {
        opacity: 1,
        borderColor: vars.grey['400'],
      },
      '&[data-active="true"]': {
        opacity: 1,
        borderColor: vars.grey['500'],
        boxShadow: vars.shadow['0'],
      },
    },
  },
  { prefix: 'timeline-region-lane', layer: 'components' },
);

const selectionStyle = style(
  {
    position: 'absolute',
    top: 0,
    bottom: 0,
    zIndex: 2,
    pointerEvents: 'none',
    backgroundColor: vars.primary.subtle,
    opacity: 0.4,
    borderInlineStart: `1px solid ${vars.primary.border}`,
    borderInlineEnd: `1px solid ${vars.primary.border}`,
    boxSizing: 'border-box',
    ...forcedColors({
      borderColor: 'Highlight',
    }),
  },
  { prefix: 'timeline-selection', layer: 'components' },
);

const lanesStyle = style(
  {
    position: 'relative',
    width: '100%',
    overflow: 'hidden',
    borderTop: `1px solid ${vars.border}`,
    backgroundColor: vars.surface.bg.x1,
    boxSizing: 'border-box',
  },
  { prefix: 'timeline-lanes', layer: 'components' },
);

const minimapStyle = style(
  {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    width: '100%',
    height: vars.size.lg,
    borderRadius: vars.radius.md,
    border: `1px solid ${vars.border}`,
    backgroundColor: vars.surface.bg.x1,
    overflow: 'hidden',
    userSelect: 'none',
    touchAction: 'pan-y',
    cursor: 'pointer',
    boxSizing: 'border-box',
    selectors: {
      '&[data-dragging="true"]': {
        cursor: 'grabbing',
      },
    },
  },
  { prefix: 'timeline-minimap', layer: 'components' },
);

const minimapWindowStyle = style(
  {
    position: 'absolute',
    top: 0,
    bottom: 0,
    zIndex: 2,
    border: `1px solid ${vars.grey['400']}`,
    borderRadius: vars.radius.control,
    backgroundColor: vars.primary.subtle,
    opacity: 0.4,
    cursor: 'grab',
    boxSizing: 'border-box',
    selectors: {
      '&[data-dragging="true"]': {
        cursor: 'grabbing',
        opacity: 0.55,
      },
      '&:focus-visible': {
        outline: `2px solid ${vars.primary.focus}`,
        outlineOffset: '-2px',
      },
    },
  },
  { prefix: 'timeline-minimap-window', layer: 'components' },
);

const minimapHandleStyle = style(
  {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: vars.spacing.sm,
    zIndex: 3,
    cursor: 'ew-resize',
    backgroundColor: vars.primary.DEFAULT,
    opacity: 0.85,
  },
  { prefix: 'timeline-minimap-handle', layer: 'components' },
);

const minimapHandleStartStyle = style(
  {
    insetInlineStart: 0,
    borderStartStartRadius: vars.radius.control,
    borderEndStartRadius: vars.radius.control,
  },
  { prefix: 'timeline-minimap-handle-start', layer: 'components' },
);

const minimapHandleEndStyle = style(
  {
    insetInlineEnd: 0,
    borderStartEndRadius: vars.radius.control,
    borderEndEndRadius: vars.radius.control,
  },
  { prefix: 'timeline-minimap-handle-end', layer: 'components' },
);

// ============================================================================
// Ruler Interval Calculation
// ============================================================================

const NICE_INTERVALS = [
  0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600,
] as const;

interface RulerTick {
  readonly time: number;
  readonly major: boolean;
}

function computeRulerTicks(
  viewStart: number,
  viewEnd: number,
  viewportWidth: number,
  minMajorTickPx = 80,
): readonly RulerTick[] {
  const span = viewEnd - viewStart;
  if (span <= 0) return [];
  const effectiveWidth = viewportWidth > 0 ? viewportWidth : 600;
  const maxMajorTicks = Math.max(2, Math.floor(effectiveWidth / minMajorTickPx));
  const rawStep = span / maxMajorTicks;

  let majorStep: number = NICE_INTERVALS[NICE_INTERVALS.length - 1];
  for (const candidate of NICE_INTERVALS) {
    if (candidate >= rawStep) {
      majorStep = candidate;
      break;
    }
  }

  const minorStep = majorStep / 4;
  const firstMinor = Math.ceil(viewStart / minorStep) * minorStep;
  const ticks: RulerTick[] = [];

  for (let t = firstMinor; t <= viewEnd + 1e-6; t += minorStep) {
    const rounded = Math.round(t * 1000) / 1000;
    const majorMod = Math.abs(rounded / majorStep - Math.round(rounded / majorStep));
    const major = majorMod < 1e-4;
    ticks.push({ time: rounded, major });
  }

  return ticks;
}

// ============================================================================
// Timeline.Root
// ============================================================================

export interface TimelineRootProps extends ElementProps<HTMLElement> {
  /** Total timeline duration in domain units (e.g. seconds). */
  duration: number;
  /** Controlled playhead position. */
  currentTime?: number;
  /** Initial uncontrolled playhead position. @default 0 */
  defaultCurrentTime?: number;
  /** Called when the user seeks via scrubber, ruler, or keyboard. */
  onSeek?: (time: number) => void;
  /** Called when the user begins a pointer scrub drag on `Timeline.Scrubber`. */
  onScrubStart?: () => void;
  /** Called when the user finishes a pointer scrub drag on `Timeline.Scrubber`. */
  onScrubEnd?: (time: number) => void;
  /**
   * Optional high-frequency time subscription channel (e.g. from `@cumulo/media` `Media.Root`)
   * so `Timeline.Playhead` updates at 60fps without triggering React re-renders.
   */
  subscribeTime?: TimeSubscriber;
  /** Controlled visible range `[start, end]`. */
  range?: ViewRange;
  /** Initial uncontrolled visible range. */
  defaultRange?: ViewRange;
  /** Called when zoom or pan changes the visible range. */
  onRangeChange?: (range: ViewRange) => void;
  /** Minimum zoom multiplier. @default 1 */
  minZoom?: number;
  /** Maximum zoom multiplier. @default 100 */
  maxZoom?: number;
  /** Controlled active/selected marker or region ID (for syncing with external lists/panels). */
  activeItemId?: string | null;
  /** Initial uncontrolled active item ID. @default null */
  defaultActiveItemId?: string | null;
  /** Called when the active marker or region changes. */
  onActiveItemChange?: (id: string | null) => void;
  /** Controlled hovered item ID (for bidirectional hover highlight with external lists/panels). */
  hoveredItemId?: string | null;
  /** Called when the hovered marker or region changes. */
  onHoveredItemChange?: (id: string | null) => void;
  /** Controlled active range selection `[start, end]`, or `null` when cleared. */
  selection?: ViewRange | null;
  /** Initial uncontrolled range selection. @default null */
  defaultSelection?: ViewRange | null;
  /** Called whenever the active range selection changes (including live drag preview). */
  onSelectionChange?: (selection: ViewRange | null) => void;
  /** Called once when the user finishes dragging a non-empty range selection. */
  onSelectionEnd?: (selection: ViewRange) => void;
  /**
   * When `true`, dragging on `Timeline.Scrubber` selects a range instead of scrubbing.
   * Users can also hold `Alt`/`Option` while dragging to select a range at any time.
   * @default false
   */
  selectionMode?: boolean;
  /**
   * When `true` and zoomed in, automatically pans the viewport to keep the playhead
   * centered as playback advances. Pauses automatically while the user is scrubbing.
   * @default false
   */
  followPlayback?: boolean;
  /** Disables seeking, zooming, panning, and interactive markers. @default false */
  disabled?: boolean;
  /** Customizable accessible labels and formatters. */
  labels?: TimelineLabels;
}

function TimelineRoot({
  duration,
  currentTime: controlledTime,
  defaultCurrentTime = 0,
  onSeek,
  onScrubStart,
  onScrubEnd,
  subscribeTime: externalSubscribeTime,
  range: controlledRange,
  defaultRange,
  onRangeChange,
  minZoom = 1,
  maxZoom = 100,
  activeItemId: controlledActiveItemId,
  defaultActiveItemId = null,
  onActiveItemChange,
  hoveredItemId: controlledHoveredItemId,
  onHoveredItemChange,
  selection: controlledSelection,
  defaultSelection = null,
  onSelectionChange,
  onSelectionEnd,
  selectionMode = false,
  followPlayback = false,
  disabled = false,
  labels: userLabels,
  className,
  children,
  ref,
  ...props
}: TimelineRootProps): React.ReactElement {
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;

  const [currentTime, setCurrentTime] = useControllableState({
    value: controlledTime,
    defaultValue: defaultCurrentTime,
    onChange: onSeek,
  });

  const defaultNull: string | null = null;
  const [activeItemId, setActiveItemId] = useControllableState({
    value: controlledActiveItemId,
    defaultValue: defaultActiveItemId ?? defaultNull,
    onChange: onActiveItemChange,
  });

  const [hoveredItemId, setHoveredItemId] = useControllableState({
    value: controlledHoveredItemId,
    defaultValue: defaultNull,
    onChange: onHoveredItemChange,
  });

  const defaultNullSelection: ViewRange | null = null;
  const [selection, setSelection] = useControllableState({
    value: controlledSelection,
    defaultValue: defaultSelection ?? defaultNullSelection,
    onChange: onSelectionChange,
  });

  const [isSelecting, setIsSelecting] = useState(false);

  const notifySelectionEnd = useCallback(
    (selectedRange: ViewRange): void => {
      onSelectionEnd?.(selectedRange);
    },
    [onSelectionEnd],
  );

  const [viewportWidth, setViewportWidth] = useState(0);
  const [rtl, setRtl] = useState(false);

  const zoomPan = useZoomPan({
    min: 0,
    max: safeDuration,
    range: controlledRange,
    defaultRange,
    onRangeChange,
    minZoom,
    maxZoom,
    viewportWidth,
    rtl,
    disabled,
  });

  const latestTimeRef = useRef(currentTime);
  const isScrubbingRef = useRef(false);
  const interactionCountRef = useRef(0);
  const internalListenersRef = useRef(new Set<(time: number) => void>());

  const hoverTimeRef = useRef<number | null>(null);
  const hoverListenersRef = useRef(new Set<(time: number | null) => void>());

  const { isZoomed: zoomPanIsZoomed, scrollToValue: zoomPanScrollToValue } = zoomPan;

  // Single coordinated subscription to external 60fps time updates.
  // When followPlayback schedules a new range, skip the immediate imperative notify
  // against the previous range so Timeline.Playhead and Waveform paint synchronously
  // in useIsomorphicLayoutEffect with the committed range + latestTimeRef (zero jitter).
  useEffect(() => {
    if (!externalSubscribeTime) return;
    return externalSubscribeTime((time) => {
      if (isScrubbingRef.current) return;
      latestTimeRef.current = time;

      let rangeChanged = false;
      if (followPlayback && zoomPanIsZoomed && interactionCountRef.current === 0) {
        rangeChanged = zoomPanScrollToValue(time, 'center');
      }

      if (!rangeChanged) {
        for (const listener of internalListenersRef.current) {
          listener(time);
        }
      }
    });
  }, [externalSubscribeTime, followPlayback, zoomPanIsZoomed, zoomPanScrollToValue]);

  // Keep imperative subscribers notified when controlled/uncontrolled currentTime prop updates
  useEffect(() => {
    if (isScrubbingRef.current) return;
    latestTimeRef.current = currentTime;
    for (const listener of internalListenersRef.current) {
      listener(currentTime);
    }
  }, [currentTime]);

  const subscribeTime: TimeSubscriber = useCallback(
    (listener: (time: number) => void): (() => void) => {
      internalListenersRef.current.add(listener);
      return () => {
        internalListenersRef.current.delete(listener);
      };
    },
    [],
  );

  const getCurrentTime = useCallback((): number => latestTimeRef.current, []);

  const previewTime = useCallback(
    (rawTime: number): void => {
      if (disabled) return;
      const clamped = Math.min(safeDuration, Math.max(0, Number.isFinite(rawTime) ? rawTime : 0));
      latestTimeRef.current = clamped;
      for (const listener of internalListenersRef.current) {
        listener(clamped);
      }
    },
    [disabled, safeDuration],
  );

  const seek = useCallback(
    (rawTime: number): void => {
      if (disabled) return;
      const clamped = Math.min(safeDuration, Math.max(0, Number.isFinite(rawTime) ? rawTime : 0));
      latestTimeRef.current = clamped;
      setCurrentTime(clamped);
      for (const listener of internalListenersRef.current) {
        listener(clamped);
      }
    },
    [disabled, safeDuration, setCurrentTime],
  );

  const beginScrub = useCallback((): void => {
    if (disabled) return;
    isScrubbingRef.current = true;
    onScrubStart?.();
  }, [disabled, onScrubStart]);

  const endScrub = useCallback(
    (rawTime: number): void => {
      isScrubbingRef.current = false;
      if (disabled) return;
      const clamped = Math.min(safeDuration, Math.max(0, Number.isFinite(rawTime) ? rawTime : 0));
      seek(clamped);
      onScrubEnd?.(clamped);
    },
    [disabled, safeDuration, seek, onScrubEnd],
  );

  const beginInteraction = useCallback((): void => {
    interactionCountRef.current += 1;
  }, []);

  const endInteraction = useCallback((): void => {
    interactionCountRef.current = Math.max(0, interactionCountRef.current - 1);
  }, []);

  const getHoverTime = useCallback((): number | null => hoverTimeRef.current, []);

  const subscribeHoverTime: HoverTimeSubscriber = useCallback(
    (listener: (time: number | null) => void): (() => void) => {
      hoverListenersRef.current.add(listener);
      return () => {
        hoverListenersRef.current.delete(listener);
      };
    },
    [],
  );

  const setHoverTime = useCallback(
    (rawTime: number | null): void => {
      const next =
        rawTime === null || !Number.isFinite(rawTime)
          ? null
          : Math.min(safeDuration, Math.max(0, rawTime));
      if (hoverTimeRef.current === next) return;
      hoverTimeRef.current = next;
      for (const listener of hoverListenersRef.current) {
        listener(next);
      }
    },
    [safeDuration],
  );

  const markerRoving = useRovingList({
    orientation: 'horizontal',
    loop: false,
    fallbackActiveId: activeItemId,
  });

  const mergedLabels = useMemo(
    (): Required<TimelineLabels> => ({
      timeline: userLabels?.timeline ?? 'Timeline',
      scrubber: userLabels?.scrubber ?? 'Seek timeline',
      minimap: userLabels?.minimap ?? 'Timeline overview',
      minimapWindow: userLabels?.minimapWindow ?? 'Visible timeline window',
      formatValueText: userLabels?.formatValueText ?? defaultFormatValueText,
      formatTick: userLabels?.formatTick ?? defaultFormatTick,
    }),
    [userLabels],
  );

  const contextValue = useMemo(
    (): TimelineContextValue => ({
      duration: safeDuration,
      currentTime,
      getCurrentTime,
      subscribeTime,
      seek,
      previewTime,
      beginScrub,
      endScrub,
      beginInteraction,
      endInteraction,
      getHoverTime,
      subscribeHoverTime,
      setHoverTime,
      range: zoomPan.range,
      zoom: zoomPan.zoom,
      isZoomed: zoomPan.isZoomed,
      canZoomIn: zoomPan.canZoomIn,
      canZoomOut: zoomPan.canZoomOut,
      viewportWidth,
      setViewportWidth,
      rtl,
      setRtl,
      disabled,
      valueToPx: zoomPan.valueToPx,
      pxToValue: zoomPan.pxToValue,
      valueToPercent: zoomPan.valueToPercent,
      isVisible: zoomPan.isVisible,
      isRangeVisible: zoomPan.isRangeVisible,
      setRange: zoomPan.setRange,
      zoomTo: zoomPan.zoomTo,
      zoomIn: zoomPan.zoomIn,
      zoomOut: zoomPan.zoomOut,
      panBy: zoomPan.panBy,
      panByPx: zoomPan.panByPx,
      zoomToRange: zoomPan.zoomToRange,
      scrollToTime: zoomPan.scrollToValue,
      resetZoom: zoomPan.resetZoom,
      activeItemId,
      setActiveItemId,
      hoveredItemId,
      setHoveredItemId,
      selection,
      setSelection,
      isSelecting,
      setIsSelecting,
      selectionMode,
      notifySelectionEnd,
      markerRovingActiveId: markerRoving.activeId,
      setMarkerRovingActiveId: markerRoving.setActiveId,
      registerMarker: markerRoving.registerItem,
      handleMarkerKeyDown: markerRoving.handleKeyDown,
      labels: mergedLabels,
    }),
    [
      safeDuration,
      currentTime,
      getCurrentTime,
      subscribeTime,
      seek,
      previewTime,
      beginScrub,
      endScrub,
      beginInteraction,
      endInteraction,
      getHoverTime,
      subscribeHoverTime,
      setHoverTime,
      zoomPan,
      viewportWidth,
      rtl,
      disabled,
      activeItemId,
      setActiveItemId,
      hoveredItemId,
      setHoveredItemId,
      selection,
      setSelection,
      isSelecting,
      selectionMode,
      notifySelectionEnd,
      markerRoving.activeId,
      markerRoving.setActiveId,
      markerRoving.registerItem,
      markerRoving.handleKeyDown,
      mergedLabels,
    ],
  );

  return (
    <TimelineContext value={contextValue}>
      <section
        ref={ref}
        aria-label={
          props['aria-labelledby'] ? undefined : (props['aria-label'] ?? mergedLabels.timeline)
        }
        data-disabled={disabled ? 'true' : undefined}
        className={cx(timelineTheme, rootStyle, className)}
        {...props}
      >
        {children}
      </section>
    </TimelineContext>
  );
}

TimelineRoot.displayName = 'Timeline.Root';

// ============================================================================
// Timeline.Viewport
// ============================================================================

export interface TimelineViewportProps extends ElementProps<HTMLDivElement> {
  /**
   * Controls how vertical mouse wheel / trackpad scroll behaves on the viewport.
   * - `'ctrl-zoom'` (default): Ctrl/Cmd+wheel (and trackpad pinch) zooms; horizontal wheel pans.
   * - `'zoom'`: vertical wheel zooms directly; horizontal wheel pans.
   * - `'pan'`: wheel pans horizontally when zoomed.
   * @default 'ctrl-zoom'
   */
  wheelMode?: WheelZoomMode;
  /**
   * Enables pointer drag-to-pan when zoomed in. Defaults to `false` so pointer dragging
   * over `Timeline.Track` / `Timeline.Scrubber` scrubs the playhead without fighting pan;
   * panning is available via `Timeline.Minimap` and horizontal wheel/trackpad scrolling.
   * @default false
   */
  dragToPan?: boolean;
  /**
   * Called when the user clicks on the timeline viewport background (not dragging),
   * useful for attaching a new comment or marker at that timestamp.
   */
  onTimelineClick?: (time: number, event: MouseEvent<HTMLDivElement>) => void;
}

function usePointerInteractionPause(
  elementRef: React.RefObject<HTMLElement | null>,
  disabled: boolean,
  beginInteraction: () => void,
  endInteraction: () => void,
): void {
  useEffect(() => {
    const el = elementRef.current;
    if (!el || disabled) return;
    let active = false;

    const release = (): void => {
      if (!active) return;
      active = false;
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      endInteraction();
    };

    const handlePointerDown = (): void => {
      if (active) return;
      active = true;
      beginInteraction();
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
    };

    el.addEventListener('pointerdown', handlePointerDown, { capture: true });
    return () => {
      el.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      release();
    };
  }, [elementRef, disabled, beginInteraction, endInteraction]);
}

function TimelineViewport({
  wheelMode = 'ctrl-zoom',
  dragToPan = false,
  onTimelineClick,
  onClick,
  onKeyDown,
  className,
  children,
  ref,
  ...props
}: TimelineViewportProps): React.ReactElement {
  const ctx = useTimeline();
  const localRef = useRef<HTMLDivElement | null>(null);
  const lastDragDeltaRef = useRef(0);
  const justDraggedRef = useRef(false);
  const ignoreDragRef = useRef(false);

  const drag = useDrag({
    axis: 'x',
    threshold: 5,
    disabled: ctx.disabled || !dragToPan || !ctx.isZoomed,
    onDragStart: (_state: DragState, event: PointerEvent) => {
      ignoreDragRef.current =
        event.target instanceof Element &&
        event.target.closest('[data-timeline-scrubber]') !== null;
      if (ignoreDragRef.current) return;
      ctx.beginInteraction();
      lastDragDeltaRef.current = 0;
      justDraggedRef.current = true;
    },
    onDragMove: (state: DragState) => {
      if (ignoreDragRef.current) return;
      const incrementalPx = state.deltaX - lastDragDeltaRef.current;
      lastDragDeltaRef.current = state.deltaX;
      // Dragging right pulls earlier content into view
      ctx.panByPx(-incrementalPx);
    },
    onDragEnd: () => {
      if (!ignoreDragRef.current) {
        ctx.endInteraction();
      }
      ignoreDragRef.current = false;
      lastDragDeltaRef.current = 0;
    },
    onDragCancel: () => {
      if (!ignoreDragRef.current) {
        ctx.endInteraction();
      }
      ignoreDragRef.current = false;
      lastDragDeltaRef.current = 0;
    },
  });

  const mergedRef = useMergeRefs(ref, localRef, drag.ref);

  const {
    setRtl,
    setViewportWidth,
    disabled,
    isZoomed,
    pxToValue,
    zoomIn,
    zoomOut,
    panByPx,
    duration,
    resetZoom,
  } = ctx;

  useEffect(() => {
    const el = localRef.current;
    if (!el) return;
    setRtl(isRtlElement(el));
    const initialWidth = el.getBoundingClientRect().width;
    if (initialWidth > 0) {
      setViewportWidth(initialWidth);
    }
    const observer = createSharedResizeObserver();
    return observer.observe(el, (entry) => {
      const width = entry.contentRect.width;
      if (width > 0) {
        setViewportWidth(width);
      }
      setRtl(isRtlElement(el));
    });
  }, [setViewportWidth, setRtl]);

  useEffect(() => {
    const el = localRef.current;
    if (!el || disabled) return;

    const handleWheel = (event: WheelEvent): void => {
      const wantsZoom =
        wheelMode === 'zoom' || (wheelMode === 'ctrl-zoom' && (event.ctrlKey || event.metaKey));

      if (wantsZoom && event.deltaY !== 0) {
        event.preventDefault();
        const rect = el.getBoundingClientRect();
        const pointerX = event.clientX - rect.left;
        const anchorTime = pxToValue(pointerX);
        const factor = Math.pow(1.002, Math.abs(event.deltaY));
        if (event.deltaY < 0) {
          zoomIn(factor, anchorTime);
        } else {
          zoomOut(factor, anchorTime);
        }
        return;
      }

      const horizontalDelta =
        event.deltaX !== 0
          ? event.deltaX
          : event.shiftKey || wheelMode === 'pan'
            ? event.deltaY
            : 0;

      if (horizontalDelta !== 0 && isZoomed) {
        event.preventDefault();
        panByPx(horizontalDelta);
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, [wheelMode, disabled, isZoomed, pxToValue, zoomIn, zoomOut, panByPx]);

  const handleClick = useCallback(
    (event: MouseEvent<HTMLDivElement>): void => {
      onClick?.(event);
      if (event.defaultPrevented || disabled) return;
      if (justDraggedRef.current) {
        justDraggedRef.current = false;
        return;
      }
      if (onTimelineClick && localRef.current) {
        const rect = localRef.current.getBoundingClientRect();
        const time = pxToValue(event.clientX - rect.left);
        onTimelineClick(Math.min(duration, Math.max(0, time)), event);
      }
    },
    [onClick, disabled, pxToValue, duration, onTimelineClick],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>): void => {
      onKeyDown?.(event);
      if (event.defaultPrevented || disabled) return;
      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        zoomIn();
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        zoomOut();
      } else if (event.key === '0' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        resetZoom();
      }
    },
    [onKeyDown, disabled, zoomIn, zoomOut, resetZoom],
  );

  return (
    <div
      ref={mergedRef}
      role="presentation"
      data-zoomed={isZoomed ? 'true' : 'false'}
      data-panning={drag.isDragging ? 'true' : 'false'}
      data-disabled={disabled ? 'true' : undefined}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={cx(viewportStyle, className)}
      {...props}
    >
      {children}
    </div>
  );
}

TimelineViewport.displayName = 'Timeline.Viewport';

// ============================================================================
// Timeline.Ruler
// ============================================================================

export interface TimelineRulerProps extends ElementProps<HTMLDivElement> {
  /**
   * Minimum pixel spacing between major tick labels.
   * @default 80
   */
  minTickSpacingPx?: number;
  /**
   * Optional custom formatter for major tick labels. Defaults to `Timeline.Root` `labels.formatTick`.
   */
  formatTick?: (time: number) => string;
  /**
   * Whether clicking the ruler seeks the timeline.
   * @default true
   */
  seekOnClick?: boolean;
}

function TimelineRuler({
  minTickSpacingPx = 80,
  formatTick,
  seekOnClick = true,
  onClick,
  className,
  children,
  ref,
  ...props
}: TimelineRulerProps): React.ReactElement {
  const {
    range,
    viewportWidth,
    labels,
    disabled,
    isZoomed,
    pxToValue,
    panByPx,
    seek,
    valueToPercent,
    beginInteraction,
    endInteraction,
  } = useTimeline();
  const localRef = useRef<HTMLDivElement | null>(null);
  const lastDragDeltaRef = useRef(0);
  const justDraggedRef = useRef(false);
  const ignoreDragRef = useRef(false);

  usePointerInteractionPause(localRef, disabled, beginInteraction, endInteraction);

  const rulerDrag = useDrag({
    axis: 'x',
    threshold: 4,
    disabled: disabled || !isZoomed,
    onDragStart: (_state: DragState, event: PointerEvent) => {
      ignoreDragRef.current =
        event.target instanceof Element &&
        event.target.closest('[data-timeline-loop-range]') !== null;
      if (ignoreDragRef.current) return;
      lastDragDeltaRef.current = 0;
      justDraggedRef.current = true;
    },
    onDragMove: (state: DragState) => {
      if (ignoreDragRef.current) return;
      const incrementalPx = state.deltaX - lastDragDeltaRef.current;
      lastDragDeltaRef.current = state.deltaX;
      panByPx(-incrementalPx);
    },
    onDragEnd: () => {
      ignoreDragRef.current = false;
      lastDragDeltaRef.current = 0;
    },
    onDragCancel: () => {
      ignoreDragRef.current = false;
      lastDragDeltaRef.current = 0;
    },
  });

  const mergedRef = useMergeRefs(ref, localRef, rulerDrag.ref);
  const formatter = formatTick ?? labels.formatTick;

  const ticks = useMemo(
    (): readonly RulerTick[] =>
      computeRulerTicks(range.start, range.end, viewportWidth, minTickSpacingPx),
    [range.start, range.end, viewportWidth, minTickSpacingPx],
  );

  const handleClick = useCallback(
    (event: MouseEvent<HTMLDivElement>): void => {
      onClick?.(event);
      if (
        event.target instanceof Element &&
        event.target.closest('[data-timeline-loop-range]') !== null
      ) {
        return;
      }
      if (justDraggedRef.current) {
        justDraggedRef.current = false;
        return;
      }
      if (event.defaultPrevented || !seekOnClick || disabled || !localRef.current) return;
      const rect = localRef.current.getBoundingClientRect();
      const time = pxToValue(event.clientX - rect.left);
      seek(time);
    },
    [onClick, seekOnClick, disabled, pxToValue, seek],
  );

  return (
    <div
      ref={mergedRef}
      role="presentation"
      aria-hidden="true"
      data-zoomed={isZoomed ? 'true' : 'false'}
      data-panning={rulerDrag.isDragging ? 'true' : 'false'}
      onClick={handleClick}
      className={cx(rulerStyle, className)}
      {...props}
    >
      {ticks.map((tick) => {
        const leftPercent = valueToPercent(tick.time);
        if (leftPercent < -5 || leftPercent > 105) return null;
        return tick.major ? (
          <span
            key={tick.time}
            className={rulerTickStyle.className}
            style={{ left: `${leftPercent}%` }}
          >
            {formatter(tick.time)}
          </span>
        ) : (
          <span
            key={tick.time}
            className={rulerMinorTickStyle.className}
            style={{ left: `${leftPercent}%` }}
          />
        );
      })}
      {children}
    </div>
  );
}

TimelineRuler.displayName = 'Timeline.Ruler';

// ============================================================================
// Timeline.Track
// ============================================================================

export interface TimelineTrackProps extends ElementProps<HTMLDivElement> {}

function TimelineTrack({
  className,
  children,
  ref,
  ...props
}: TimelineTrackProps): React.ReactElement {
  return (
    <div ref={ref} className={cx(trackStyle, className)} {...props}>
      {children}
    </div>
  );
}

TimelineTrack.displayName = 'Timeline.Track';

// ============================================================================
// Timeline.Scrubber
// ============================================================================

export interface TimelineScrubberProps extends Omit<ElementProps<HTMLDivElement>, 'children'> {
  /**
   * Keyboard step increment in domain units (e.g. seconds).
   * @default 1
   */
  step?: number;
  /**
   * Large step increment for `PageUp`/`PageDown` or `Shift+Arrow`.
   * @default 10
   */
  largeStep?: number;
  /** Accessible name for the underlying native `<input type="range">`. */
  'aria-label'?: string;
  /** Accessible labelledby for the underlying native `<input type="range">`. */
  'aria-labelledby'?: string;
}

function TimelineScrubber({
  step = 1,
  largeStep = 10,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onPointerLeave,
  className,
  ref,
  ...props
}: TimelineScrubberProps): React.ReactElement {
  const {
    subscribeTime,
    duration,
    labels,
    disabled,
    rtl,
    range,
    isZoomed,
    panByPx,
    seek,
    previewTime,
    beginScrub,
    endScrub,
    beginInteraction,
    endInteraction,
    setHoverTime,
    getCurrentTime,
    currentTime,
    selectionMode,
    isSelecting,
    setSelection,
    setIsSelecting,
    notifySelectionEnd,
  } = useTimeline();
  const announce = useOptionalAnnounce();
  const localRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isPointerInsideRef = useRef(false);
  const scrubbingPointerIdRef = useRef<number | null>(null);
  const scrubTimeRef = useRef(0);
  const selectingDragRef = useRef<{
    pointerId: number;
    anchorTime: number;
    anchorClientX: number;
    currentTime: number;
  } | null>(null);
  const panDragRef = useRef<{
    pointerId: number;
    lastClientX: number;
  } | null>(null);
  const [altHeld, setAltHeld] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const mergedRef = useMergeRefs(ref, localRef);
  const inputId = useId();

  // Track Alt/Option (range select) and Space (pan) modifier keys
  useEffect(() => {
    if (disabled) return;
    const isEditableOrControl = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      if (target.isContentEditable) return true;
      if (
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLButtonElement
      ) {
        return true;
      }
      if (target instanceof HTMLInputElement && target.type !== 'range') {
        return true;
      }
      return false;
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent): void => {
      if (event.key === 'Alt') {
        setAltHeld(true);
      } else if (event.code === 'Space' || event.key === ' ') {
        if (isEditableOrControl(event.target)) return;
        if (
          isPointerInsideRef.current ||
          panDragRef.current !== null ||
          document.activeElement === inputRef.current
        ) {
          event.preventDefault();
          setSpaceHeld(true);
        }
      } else if (event.key === 'Escape' && selectingDragRef.current !== null) {
        selectingDragRef.current = null;
        setIsSelecting(false);
        setSelection(null);
        endInteraction();
      }
    };
    const handleKeyUp = (event: globalThis.KeyboardEvent): void => {
      if (event.key === 'Alt') {
        setAltHeld(false);
      } else if (event.code === 'Space' || event.key === ' ') {
        setSpaceHeld(false);
      }
    };
    const handleBlur = (): void => {
      setAltHeld(false);
      setSpaceHeld(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [disabled, setIsSelecting, setSelection, endInteraction]);

  // Keep native input value synced during 60fps imperative playback without React re-renders
  useEffect(() => {
    return subscribeTime((time) => {
      const input = inputRef.current;
      if (!input || document.activeElement === input) return;
      input.value = String(time);
      input.setAttribute('aria-valuetext', labels.formatValueText(time, duration));
    });
  }, [subscribeTime, duration, labels]);

  const timeFromClientX = useCallback(
    (clientX: number): number | null => {
      const el = localRef.current;
      if (!el || disabled) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return null;
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const adjusted = rtl ? 1 - ratio : ratio;
      return range.start + adjusted * (range.end - range.start);
    },
    [disabled, rtl, range.start, range.end],
  );

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      onPointerDown?.(event);
      if (event.defaultPrevented || disabled || event.button !== 0) return;

      if (typeof event.currentTarget.setPointerCapture === 'function') {
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Ignore synthetic environments
        }
      }
      setHoverTime(null);

      if (spaceHeld && isZoomed) {
        panDragRef.current = {
          pointerId: event.pointerId,
          lastClientX: event.clientX,
        };
        beginInteraction();
        setIsPanning(true);
        return;
      }

      const targetTime = timeFromClientX(event.clientX);
      if (targetTime === null) return;

      if (selectionMode || event.altKey) {
        selectingDragRef.current = {
          pointerId: event.pointerId,
          anchorTime: targetTime,
          anchorClientX: event.clientX,
          currentTime: targetTime,
        };
        beginInteraction();
        setIsSelecting(true);
        setSelection({ start: targetTime, end: targetTime });
        return;
      }

      scrubbingPointerIdRef.current = event.pointerId;
      scrubTimeRef.current = targetTime;
      beginScrub();
      previewTime(targetTime);
    },
    [
      onPointerDown,
      disabled,
      setHoverTime,
      spaceHeld,
      isZoomed,
      beginInteraction,
      timeFromClientX,
      selectionMode,
      setIsSelecting,
      setSelection,
      beginScrub,
      previewTime,
    ],
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      onPointerMove?.(event);
      isPointerInsideRef.current = true;
      if (disabled) return;

      const panning = panDragRef.current;
      if (panning && panning.pointerId === event.pointerId) {
        const deltaPx = event.clientX - panning.lastClientX;
        panning.lastClientX = event.clientX;
        panByPx(-deltaPx);
        return;
      }

      const targetTime = timeFromClientX(event.clientX);
      if (targetTime === null) return;

      const selecting = selectingDragRef.current;
      if (selecting && selecting.pointerId === event.pointerId) {
        selecting.currentTime = targetTime;
        setSelection({
          start: Math.min(selecting.anchorTime, targetTime),
          end: Math.max(selecting.anchorTime, targetTime),
        });
        return;
      }

      if (scrubbingPointerIdRef.current === event.pointerId) {
        scrubTimeRef.current = targetTime;
        previewTime(targetTime);
      } else {
        setHoverTime(targetTime);
      }
    },
    [onPointerMove, disabled, panByPx, timeFromClientX, setSelection, previewTime, setHoverTime],
  );

  const finishInteraction = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean): void => {
      const panning = panDragRef.current;
      if (panning && panning.pointerId === event.pointerId) {
        panDragRef.current = null;
        if (typeof event.currentTarget.releasePointerCapture === 'function') {
          try {
            event.currentTarget.releasePointerCapture(event.pointerId);
          } catch {
            // Ignore if already released
          }
        }
        setIsPanning(false);
        endInteraction();
        return;
      }

      const selecting = selectingDragRef.current;
      if (selecting && selecting.pointerId === event.pointerId) {
        selectingDragRef.current = null;
        if (typeof event.currentTarget.releasePointerCapture === 'function') {
          try {
            event.currentTarget.releasePointerCapture(event.pointerId);
          } catch {
            // Ignore if already released
          }
        }
        setIsSelecting(false);
        endInteraction();
        if (cancelled) {
          setSelection(null);
          return;
        }
        const finalTime = timeFromClientX(event.clientX) ?? selecting.currentTime;
        const start = Math.min(selecting.anchorTime, finalTime);
        const end = Math.max(selecting.anchorTime, finalTime);
        const movedPx = Math.abs(event.clientX - selecting.anchorClientX);
        if (movedPx >= 4 && end - start > 1e-4) {
          const committed: ViewRange = { start, end };
          setSelection(committed);
          notifySelectionEnd(committed);
        } else {
          setSelection(null);
        }
        return;
      }

      if (scrubbingPointerIdRef.current !== event.pointerId) return;
      scrubbingPointerIdRef.current = null;
      if (typeof event.currentTarget.releasePointerCapture === 'function') {
        try {
          event.currentTarget.releasePointerCapture(event.pointerId);
        } catch {
          // Ignore if already released
        }
      }
      const finalTime = timeFromClientX(event.clientX) ?? scrubTimeRef.current;
      endScrub(finalTime);
    },
    [timeFromClientX, setIsSelecting, endInteraction, setSelection, notifySelectionEnd, endScrub],
  );

  const handlePointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      onPointerUp?.(event);
      finishInteraction(event, false);
    },
    [onPointerUp, finishInteraction],
  );

  const handlePointerCancel = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      onPointerCancel?.(event);
      finishInteraction(event, true);
      setHoverTime(null);
    },
    [onPointerCancel, finishInteraction, setHoverTime],
  );

  const handlePointerEnter = useCallback((): void => {
    isPointerInsideRef.current = true;
  }, []);

  const handlePointerLeave = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      onPointerLeave?.(event);
      isPointerInsideRef.current = false;
      if (
        scrubbingPointerIdRef.current === null &&
        selectingDragRef.current === null &&
        panDragRef.current === null
      ) {
        setHoverTime(null);
      }
    },
    [onPointerLeave, setHoverTime],
  );

  const handleInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>): void => {
      const next = Number(event.target.value);
      if (Number.isFinite(next)) {
        seek(next);
      }
    },
    [seek],
  );

  const handleInputKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>): void => {
      if (disabled) return;
      if (event.key === 'PageUp' || (event.shiftKey && event.key === 'ArrowRight')) {
        event.preventDefault();
        const next = Math.min(duration, getCurrentTime() + largeStep);
        seek(next);
        announce?.(labels.formatValueText(next, duration));
      } else if (event.key === 'PageDown' || (event.shiftKey && event.key === 'ArrowLeft')) {
        event.preventDefault();
        const next = Math.max(0, getCurrentTime() - largeStep);
        seek(next);
        announce?.(labels.formatValueText(next, duration));
      }
    },
    [disabled, duration, getCurrentTime, seek, labels, largeStep, announce],
  );

  const valueText = labels.formatValueText(currentTime, duration);
  const isPanModeActive = spaceHeld && isZoomed;
  const isSelectionModeActive = !isPanModeActive && (selectionMode || altHeld);

  return (
    <div
      ref={mergedRef}
      data-timeline-scrubber=""
      data-pan-mode={isPanModeActive ? 'true' : undefined}
      data-panning={isPanning ? 'true' : undefined}
      data-selection-mode={isSelectionModeActive ? 'true' : undefined}
      data-selecting={isSelecting ? 'true' : undefined}
      data-disabled={disabled ? 'true' : undefined}
      onPointerEnter={handlePointerEnter}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onPointerLeave={handlePointerLeave}
      className={cx(scrubberWrapperStyle, className)}
      {...props}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="range"
        min={0}
        max={duration}
        step={step}
        value={currentTime}
        disabled={disabled}
        aria-label={ariaLabelledBy ? undefined : (ariaLabel ?? labels.scrubber)}
        aria-labelledby={ariaLabelledBy}
        aria-valuetext={valueText}
        onChange={handleInputChange}
        onKeyDown={handleInputKeyDown}
        className={scrubberInputStyle.className}
      />
    </div>
  );
}

TimelineScrubber.displayName = 'Timeline.Scrubber';

// ============================================================================
// Timeline.Playhead
// ============================================================================

export interface TimelinePlayheadProps extends ElementProps<HTMLDivElement> {}

function TimelinePlayhead({
  className,
  style: inlineStyle,
  ref,
  ...props
}: TimelinePlayheadProps): React.ReactElement {
  const { range, viewportWidth, valueToPx, valueToPercent, getCurrentTime, subscribeTime } =
    useTimeline();
  const localRef = useRef<HTMLDivElement | null>(null);
  const mergedRef = useMergeRefs(ref, localRef);

  const applyPosition = useCallback(
    (time: number): void => {
      const el = localRef.current;
      if (!el) return;
      const inView = time >= range.start && time <= range.end;
      el.style.visibility = inView ? 'visible' : 'hidden';
      if (!inView) return;
      if (viewportWidth > 0) {
        const px = valueToPx(time);
        el.style.transform = `translate3d(${px}px, 0, 0)`;
      } else {
        const pct = valueToPercent(time);
        el.style.left = `${pct}%`;
        el.style.transform = '';
      }
    },
    [range.start, range.end, viewportWidth, valueToPx, valueToPercent],
  );

  const applyPositionRef = useRef(applyPosition);

  // Sync synchronously with React's DOM commit whenever range/viewport changes (prevents 1-frame follow jitter)
  useIsomorphicLayoutEffect(() => {
    applyPositionRef.current = applyPosition;
    applyPosition(getCurrentTime());
  }, [getCurrentTime, applyPosition]);

  useEffect(() => {
    return subscribeTime((time) => {
      applyPositionRef.current(time);
    });
  }, [subscribeTime]);

  return (
    <div
      ref={mergedRef}
      aria-hidden="true"
      className={cx(playheadStyle, className)}
      style={inlineStyle}
      {...props}
    />
  );
}

TimelinePlayhead.displayName = 'Timeline.Playhead';

// ============================================================================
// Timeline.Marker
// ============================================================================

export interface TimelineMarkerRenderProps {
  id: string;
  time: number;
  active: boolean;
  hovered: boolean;
  passed: boolean;
  disabled: boolean;
}

export interface TimelineMarkerProps extends Omit<
  ElementProps<HTMLButtonElement>,
  'id' | 'onSelect'
> {
  /** Unique identifier for this marker (used for roving focus and external list sync). */
  id: string;
  /** Timestamp position on the timeline. */
  time: number;
  /** Whether clicking the marker also seeks the timeline to `time`. @default true */
  seekOnSelect?: boolean;
  /** Called when the marker is clicked/activated. */
  onSelect?: (id: string, time: number) => void;
  /** Polymorphic render prop (e.g. for composing with `Popover.Trigger` or custom pin UI). */
  render?: RenderProp<ElementProps<HTMLButtonElement>>;
}

function TimelineMarker({
  id,
  time,
  seekOnSelect = true,
  onSelect,
  render,
  disabled: propDisabled = false,
  onClick,
  onFocus,
  onKeyDown,
  onPointerEnter,
  onPointerLeave,
  className,
  style: inlineStyle,
  children,
  ref,
  ...props
}: TimelineMarkerProps): React.ReactElement | null {
  const {
    disabled: timelineDisabled,
    activeItemId,
    hoveredItemId,
    currentTime,
    markerRovingActiveId,
    registerMarker,
    setActiveItemId,
    seek,
    setMarkerRovingActiveId,
    handleMarkerKeyDown,
    setHoveredItemId,
    valueToPercent,
  } = useTimeline();
  const isDisabled = timelineDisabled || propDisabled;

  const isActive = activeItemId === id;
  const isHovered = hoveredItemId === id;
  const isPassed = currentTime >= time;
  const isTabStop = markerRovingActiveId === null || markerRovingActiveId === id;

  const registerRef = useCallback(
    (node: HTMLElement | null) => {
      if (!node) return;
      return registerMarker({ id, element: node, disabled: isDisabled });
    },
    [registerMarker, id, isDisabled],
  );

  const mergedRef = useMergeRefs(ref, registerRef);

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      onClick?.(event);
      if (event.defaultPrevented || isDisabled) return;
      setActiveItemId(id);
      if (seekOnSelect) {
        seek(time);
      }
      onSelect?.(id, time);
    },
    [onClick, isDisabled, setActiveItemId, seek, id, seekOnSelect, time, onSelect],
  );

  const handleFocus = useCallback(
    (event: React.FocusEvent<HTMLButtonElement>): void => {
      onFocus?.(event);
      setMarkerRovingActiveId(id);
    },
    [onFocus, setMarkerRovingActiveId, id],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>): void => {
      onKeyDown?.(event);
      if (!event.defaultPrevented) {
        handleMarkerKeyDown(event);
      }
    },
    [onKeyDown, handleMarkerKeyDown],
  );

  const handlePointerEnter = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>): void => {
      onPointerEnter?.(event);
      setHoveredItemId(id);
    },
    [onPointerEnter, setHoveredItemId, id],
  );

  const handlePointerLeave = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>): void => {
      onPointerLeave?.(event);
      if (hoveredItemId === id) {
        setHoveredItemId(null);
      }
    },
    [onPointerLeave, hoveredItemId, setHoveredItemId, id],
  );

  const positionPercent = valueToPercent(time);
  const isOutOfBounds = positionPercent < -5 || positionPercent > 105;

  const markerProps: ElementProps<HTMLButtonElement> & Record<`data-${string}`, string> = {
    type: 'button',
    disabled: isDisabled,
    tabIndex: isDisabled ? -1 : isTabStop ? 0 : -1,
    'aria-pressed': isActive,
    'data-timeline-marker-id': id,
    'data-active': isActive ? 'true' : 'false',
    'data-hovered': isHovered ? 'true' : 'false',
    'data-passed': isPassed ? 'true' : 'false',
    className: cx(markerBaseStyle, className),
    style: { ...inlineStyle, left: `${positionPercent}%` },
    onClick: handleClick,
    onFocus: handleFocus,
    onKeyDown: handleKeyDown,
    onPointerEnter: handlePointerEnter,
    onPointerLeave: handlePointerLeave,
    ref: mergedRef,
    children,
    ...props,
  };

  const rendered = useRender({
    render,
    props: markerProps,
    eventHandlerOrder: isDisabled ? 'base-first' : 'element-first',
    defaultRender: (defaultProps) => <button {...defaultProps} />,
  });

  if (isOutOfBounds) {
    return null;
  }

  return rendered;
}

TimelineMarker.displayName = 'Timeline.Marker';

// ============================================================================
// Timeline.Selection
// ============================================================================

export interface TimelineSelectionProps extends ElementProps<HTMLDivElement> {
  /** Optional explicit range override; defaults to `Timeline.Root`'s active `selection`. */
  selection?: ViewRange | null;
}

function TimelineSelection({
  selection: propSelection,
  className,
  style: inlineStyle,
  ref,
  ...props
}: TimelineSelectionProps): React.ReactElement | null {
  const {
    selection: ctxSelection,
    isSelecting,
    isRangeVisible,
    range,
    valueToPercent,
  } = useTimeline();

  const activeSelection = propSelection !== undefined ? propSelection : ctxSelection;
  if (!activeSelection) return null;

  const lo = Math.min(activeSelection.start, activeSelection.end);
  const hi = Math.max(activeSelection.start, activeSelection.end);
  if (hi - lo <= 1e-6 || !isRangeVisible(lo, hi)) {
    return null;
  }

  const clampedStart = Math.max(lo, range.start);
  const clampedEnd = Math.min(hi, range.end);
  const startPct = valueToPercent(clampedStart);
  const endPct = valueToPercent(clampedEnd);
  const leftPct = Math.min(startPct, endPct);
  const widthPct = Math.max(0, Math.abs(endPct - startPct));

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-timeline-selection=""
      data-selecting={isSelecting ? 'true' : 'false'}
      className={cx(selectionStyle, className)}
      style={{ ...inlineStyle, left: `${leftPct}%`, width: `${widthPct}%` }}
      {...props}
    />
  );
}

TimelineSelection.displayName = 'Timeline.Selection';

// ============================================================================
// Timeline.LoopRange
// ============================================================================

export interface TimelineLoopRangeProps extends ElementProps<HTMLDivElement> {
  /** Start timestamp of the loop/cycle range. */
  start: number;
  /** End timestamp of the loop/cycle range. */
  end: number;
  /**
   * Whether cycling/looping is currently active. Inactive loop ranges render
   * muted locator markers (Cubase-style) so In/Out points stay visible.
   * @default true
   */
  active?: boolean;
  /**
   * Minimum allowed span in domain units when resizing the loop locators.
   * @default 0.1
   */
  minSpan?: number;
  /** Called continuously while dragging the loop bar or resizing start/end locators. */
  onRangeChange?: (nextRange: ViewRange) => void;
  /** Called once when the user releases a drag or resize interaction. */
  onRangeChangeEnd?: (nextRange: ViewRange) => void;
}

function TimelineLoopRange({
  start,
  end,
  active = true,
  minSpan = 0.1,
  onRangeChange,
  onRangeChangeEnd,
  onClick,
  className,
  style: inlineStyle,
  ref,
  ...props
}: TimelineLoopRangeProps): React.ReactElement | null {
  const {
    isRangeVisible,
    range,
    duration,
    viewportWidth,
    rtl,
    disabled,
    valueToPercent,
    beginInteraction,
    endInteraction,
  } = useTimeline();

  const localRef = useRef<HTMLDivElement | null>(null);
  const mergedRef = useMergeRefs(ref, localRef);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    mode: 'move' | 'start' | 'end';
    pointerId: number;
    startClientX: number;
    initialLo: number;
    initialHi: number;
    lastRange: ViewRange;
  } | null>(null);

  const lo = Math.min(start, end);
  const hi = Math.max(start, end);
  const isInteractive = !disabled && onRangeChange !== undefined;
  const safeMinSpan = Math.max(0.01, Math.min(minSpan, duration > 0 ? duration : minSpan));

  const startDrag = useCallback(
    (mode: 'move' | 'start' | 'end', event: ReactPointerEvent<HTMLElement>): void => {
      if (!isInteractive || event.button !== 0) return;
      event.stopPropagation();
      dragRef.current = {
        mode,
        pointerId: event.pointerId,
        startClientX: event.clientX,
        initialLo: lo,
        initialHi: hi,
        lastRange: { start: lo, end: hi },
      };
      setIsDragging(true);
      beginInteraction();
      if (typeof event.currentTarget.setPointerCapture === 'function') {
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Ignore synthetic environments
        }
      }
    },
    [isInteractive, lo, hi, beginInteraction],
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>): void => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId || !onRangeChange) return;
      event.stopPropagation();

      const parentWidth = localRef.current?.parentElement?.getBoundingClientRect().width ?? 0;
      const width = parentWidth > 0 ? parentWidth : viewportWidth;
      const visibleSpan = range.end - range.start;
      if (width <= 0 || visibleSpan <= 0) return;

      const deltaPx = event.clientX - drag.startClientX;
      const signedDeltaPx = rtl ? -deltaPx : deltaPx;
      const deltaTime = (signedDeltaPx / width) * visibleSpan;

      let nextRange: ViewRange;
      if (drag.mode === 'move') {
        const span = drag.initialHi - drag.initialLo;
        const maxStart = Math.max(0, duration - span);
        const nextStart = Math.min(maxStart, Math.max(0, drag.initialLo + deltaTime));
        nextRange = { start: nextStart, end: nextStart + span };
      } else if (drag.mode === 'start') {
        const maxStart = Math.max(0, drag.initialHi - safeMinSpan);
        const nextStart = Math.min(maxStart, Math.max(0, drag.initialLo + deltaTime));
        nextRange = { start: nextStart, end: drag.initialHi };
      } else {
        const minEnd = Math.min(duration, drag.initialLo + safeMinSpan);
        const nextEnd = Math.max(minEnd, Math.min(duration, drag.initialHi + deltaTime));
        nextRange = { start: drag.initialLo, end: nextEnd };
      }

      drag.lastRange = nextRange;
      onRangeChange(nextRange);
    },
    [onRangeChange, viewportWidth, range.start, range.end, rtl, duration, safeMinSpan],
  );

  const finishDrag = useCallback(
    (event: ReactPointerEvent<HTMLElement>, cancelled: boolean): void => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      event.stopPropagation();
      dragRef.current = null;
      setIsDragging(false);
      endInteraction();
      if (typeof event.currentTarget.releasePointerCapture === 'function') {
        try {
          event.currentTarget.releasePointerCapture(event.pointerId);
        } catch {
          // Ignore if already released
        }
      }
      if (!cancelled) {
        onRangeChangeEnd?.(drag.lastRange);
      }
    },
    [endInteraction, onRangeChangeEnd],
  );

  const handleClick = useCallback(
    (event: MouseEvent<HTMLDivElement>): void => {
      if (isInteractive) {
        event.stopPropagation();
      }
      onClick?.(event);
    },
    [isInteractive, onClick],
  );

  if (hi - lo <= 1e-6 || !isRangeVisible(lo, hi)) {
    return null;
  }

  const clampedStart = Math.max(lo, range.start);
  const clampedEnd = Math.min(hi, range.end);
  const startPct = valueToPercent(clampedStart);
  const endPct = valueToPercent(clampedEnd);
  const leftPct = Math.min(startPct, endPct);
  const widthPct = Math.max(0, Math.abs(endPct - startPct));
  const showStartFlag = lo >= range.start - 1e-6;
  const showEndFlag = hi <= range.end + 1e-6;

  return (
    <div
      ref={mergedRef}
      aria-hidden="true"
      data-timeline-loop-range=""
      data-active={active ? 'true' : 'false'}
      data-interactive={isInteractive ? 'true' : 'false'}
      data-dragging={isDragging ? 'true' : 'false'}
      onPointerDown={(event) => startDrag('move', event)}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => finishDrag(event, false)}
      onPointerCancel={(event) => finishDrag(event, true)}
      onClick={handleClick}
      className={cx(loopRangeStyle, className)}
      style={{ ...inlineStyle, left: `${leftPct}%`, width: `${widthPct}%` }}
      {...props}
    >
      {showStartFlag ? (
        <span
          data-timeline-loop-locator="start"
          onPointerDown={(event) => startDrag('start', event)}
          onPointerMove={handlePointerMove}
          onPointerUp={(event) => finishDrag(event, false)}
          onPointerCancel={(event) => finishDrag(event, true)}
          className={cx(loopLocatorStyle, loopLocatorStartStyle)}
        />
      ) : null}
      {showEndFlag ? (
        <span
          data-timeline-loop-locator="end"
          onPointerDown={(event) => startDrag('end', event)}
          onPointerMove={handlePointerMove}
          onPointerUp={(event) => finishDrag(event, false)}
          onPointerCancel={(event) => finishDrag(event, true)}
          className={cx(loopLocatorStyle, loopLocatorEndStyle)}
        />
      ) : null}
    </div>
  );
}

TimelineLoopRange.displayName = 'Timeline.LoopRange';

// ============================================================================
// Timeline.Lanes
// ============================================================================

interface TimelineLanesContextValue {
  readonly laneHeight: number;
  readonly laneGap: number;
  readonly paddingY: number;
}

const TimelineLanesContext = createContext<TimelineLanesContextValue | null>(null);

export interface TimelineLanesProps extends ElementProps<HTMLDivElement> {
  /**
   * Number of stacked rows (typically `laneCount` returned by `useTimelineLanes`).
   * @default 1
   */
  laneCount?: number;
  /** Height of each lane row in CSS pixels. @default 26 */
  laneHeight?: number;
  /** Vertical gap between adjacent lane rows in CSS pixels. @default 4 */
  laneGap?: number;
  /** Vertical padding inside the lanes container in CSS pixels. @default 6 */
  paddingY?: number;
}

function TimelineLanes({
  laneCount = 1,
  laneHeight = 26,
  laneGap = 4,
  paddingY = 6,
  className,
  style: inlineStyle,
  children,
  ref,
  ...props
}: TimelineLanesProps): React.ReactElement | null {
  const safeCount = Math.max(0, Math.floor(laneCount));
  const lanesCtx = useMemo(
    (): TimelineLanesContextValue => ({ laneHeight, laneGap, paddingY }),
    [laneHeight, laneGap, paddingY],
  );

  if (safeCount === 0) {
    return null;
  }

  const totalHeight = paddingY * 2 + safeCount * laneHeight + Math.max(0, safeCount - 1) * laneGap;

  return (
    <TimelineLanesContext value={lanesCtx}>
      <div
        ref={ref}
        data-timeline-lanes=""
        data-lane-count={safeCount}
        className={cx(lanesStyle, className)}
        style={{ ...inlineStyle, height: `${totalHeight}px` }}
        {...props}
      >
        {children}
      </div>
    </TimelineLanesContext>
  );
}

TimelineLanes.displayName = 'Timeline.Lanes';

// ============================================================================
// Timeline.Region
// ============================================================================

export interface TimelineRegionProps
  extends Omit<ElementProps<HTMLElement>, 'id' | 'onSelect'>, TimelineRegionVariants {
  /** Unique identifier for this region (used for active/hover sync with external panels). */
  id: string;
  /** Start timestamp of the region. */
  start: number;
  /** End timestamp of the region. */
  end: number;
  /**
   * Optional zero-based row index (e.g. from `useTimelineLanes`) for calendar-style
   * stacked multi-row layout inside `Timeline.Lanes`.
   */
  lane?: number;
  /**
   * Whether the region is interactive/selectable.
   * @default false
   */
  interactive?: boolean;
  /** Called when an interactive region is selected. */
  onSelect?: (id: string, range: ViewRange) => void;
}

function TimelineRegion({
  id,
  start,
  end,
  lane,
  intent = 'default',
  interactive = false,
  onSelect,
  onClick,
  onPointerEnter,
  onPointerLeave,
  className,
  style: inlineStyle,
  children,
  ref,
  ...props
}: TimelineRegionProps): React.ReactElement | null {
  const {
    activeItemId,
    hoveredItemId,
    disabled,
    setActiveItemId,
    setHoveredItemId,
    isRangeVisible,
    range,
    valueToPercent,
  } = useTimeline();
  const lanesCtx = use(TimelineLanesContext);

  const mergedRef = useMergeRefs(ref);
  const lo = Math.min(start, end);
  const hi = Math.max(start, end);

  const isActive = activeItemId === id;
  const isHovered = hoveredItemId === id;

  const handleActivate = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      onClick?.(event);
      if (event.defaultPrevented || !interactive || disabled) return;
      setActiveItemId(id);
      onSelect?.(id, { start: lo, end: hi });
    },
    [onClick, interactive, disabled, setActiveItemId, id, onSelect, lo, hi],
  );

  const handlePointerEnter = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>): void => {
      onPointerEnter?.(event);
      setHoveredItemId(id);
    },
    [onPointerEnter, setHoveredItemId, id],
  );

  const handlePointerLeave = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>): void => {
      onPointerLeave?.(event);
      if (hoveredItemId === id) {
        setHoveredItemId(null);
      }
    },
    [onPointerLeave, hoveredItemId, id, setHoveredItemId],
  );

  if (!isRangeVisible(lo, hi)) {
    return null;
  }

  const clampedStart = Math.max(lo, range.start);
  const clampedEnd = Math.min(hi, range.end);
  const startPct = valueToPercent(clampedStart);
  const endPct = valueToPercent(clampedEnd);
  const leftPct = Math.min(startPct, endPct);
  const widthPct = Math.max(0, Math.abs(endPct - startPct));

  const isLaneMode = lane !== undefined;
  const laneHeight = lanesCtx?.laneHeight ?? 26;
  const laneGap = lanesCtx?.laneGap ?? 4;
  const paddingY = lanesCtx?.paddingY ?? 6;
  const laneInlineStyle = isLaneMode
    ? {
        top: `${paddingY + Math.max(0, lane) * (laneHeight + laneGap)}px`,
        height: `${laneHeight}px`,
      }
    : undefined;

  const regionStyle = {
    ...inlineStyle,
    ...laneInlineStyle,
    left: `${leftPct}%`,
    width: `${widthPct}%`,
  };
  const regionClassName = cx(
    regionRecipe({ intent }),
    isLaneMode ? regionLaneStyle : undefined,
    className,
  );

  if (!interactive) {
    return (
      <div
        ref={mergedRef}
        data-timeline-region-id={id}
        data-timeline-lane={isLaneMode ? lane : undefined}
        data-interactive="false"
        data-active={isActive ? 'true' : 'false'}
        data-hovered={isHovered ? 'true' : 'false'}
        className={regionClassName}
        style={regionStyle}
        {...props}
      >
        {children}
      </div>
    );
  }

  return (
    <button
      ref={mergedRef}
      type="button"
      disabled={disabled}
      aria-pressed={isActive}
      data-timeline-region-id={id}
      data-timeline-lane={isLaneMode ? lane : undefined}
      data-interactive="true"
      data-active={isActive ? 'true' : 'false'}
      data-hovered={isHovered ? 'true' : 'false'}
      onClick={handleActivate}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      className={regionClassName}
      style={regionStyle}
      {...props}
    >
      {children}
    </button>
  );
}

TimelineRegion.displayName = 'Timeline.Region';

// ============================================================================
// Timeline.Minimap
// ============================================================================

export interface TimelineMinimapProps extends ElementProps<HTMLElement> {}

function TimelineMinimap({
  className,
  children,
  ref,
  ...props
}: TimelineMinimapProps): React.ReactElement {
  const {
    range,
    disabled,
    duration,
    rtl,
    setRange,
    panBy,
    zoomIn,
    zoomOut,
    beginInteraction,
    endInteraction,
    labels,
  } = useTimeline();
  const containerRef = useRef<HTMLElement | null>(null);
  const mergedRef = useMergeRefs(ref, containerRef);

  usePointerInteractionPause(
    containerRef,
    disabled || duration <= 0,
    beginInteraction,
    endInteraction,
  );

  const dragStartRangeRef = useRef<ViewRange>(range);

  const windowDrag = useDrag({
    axis: 'x',
    threshold: 2,
    disabled: disabled || duration <= 0,
    onDragStart: () => {
      dragStartRangeRef.current = range;
    },
    onDragMove: (state: DragState) => {
      const container = containerRef.current;
      if (!container || duration <= 0) return;
      const width = container.getBoundingClientRect().width;
      if (width <= 0) return;
      const signedDeltaPx = rtl ? -state.deltaX : state.deltaX;
      const deltaTime = (signedDeltaPx / width) * duration;
      setRange({
        start: dragStartRangeRef.current.start + deltaTime,
        end: dragStartRangeRef.current.end + deltaTime,
      });
    },
  });

  const startHandleDrag = useDrag({
    axis: 'x',
    threshold: 1,
    disabled: disabled || duration <= 0,
    onDragStart: () => {
      dragStartRangeRef.current = range;
    },
    onDragMove: (state: DragState) => {
      const container = containerRef.current;
      if (!container || duration <= 0) return;
      const width = container.getBoundingClientRect().width;
      if (width <= 0) return;
      const signedDeltaPx = rtl ? -state.deltaX : state.deltaX;
      const deltaTime = (signedDeltaPx / width) * duration;
      const nextStart = Math.min(
        dragStartRangeRef.current.end - 0.01,
        dragStartRangeRef.current.start + deltaTime,
      );
      setRange({ start: nextStart, end: dragStartRangeRef.current.end });
    },
  });

  const endHandleDrag = useDrag({
    axis: 'x',
    threshold: 1,
    disabled: disabled || duration <= 0,
    onDragStart: () => {
      dragStartRangeRef.current = range;
    },
    onDragMove: (state: DragState) => {
      const container = containerRef.current;
      if (!container || duration <= 0) return;
      const width = container.getBoundingClientRect().width;
      if (width <= 0) return;
      const signedDeltaPx = rtl ? -state.deltaX : state.deltaX;
      const deltaTime = (signedDeltaPx / width) * duration;
      const nextEnd = Math.max(
        dragStartRangeRef.current.start + 0.01,
        dragStartRangeRef.current.end + deltaTime,
      );
      setRange({ start: dragStartRangeRef.current.start, end: nextEnd });
    },
  });

  // Stop native pointerdown propagation so handle drags resize instead of bubbling to windowDrag
  useEffect(() => {
    const startEl = startHandleDrag.ref.current;
    const endEl = endHandleDrag.ref.current;
    const stopBubble = (event: PointerEvent): void => {
      event.stopPropagation();
    };
    startEl?.addEventListener('pointerdown', stopBubble);
    endEl?.addEventListener('pointerdown', stopBubble);
    return () => {
      startEl?.removeEventListener('pointerdown', stopBubble);
      endEl?.removeEventListener('pointerdown', stopBubble);
    };
  }, [startHandleDrag.ref, endHandleDrag.ref]);

  const [isOuterDragging, setIsOuterDragging] = useState(false);
  const outerDragRef = useRef<{ pointerId: number; span: number } | null>(null);

  const moveWindowToClientX = useCallback(
    (clientX: number, span: number): void => {
      const container = containerRef.current;
      if (!container || duration <= 0) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const rawRatio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const ratio = rtl ? 1 - rawRatio : rawRatio;
      const targetTime = ratio * duration;
      setRange({ start: targetTime - span / 2, end: targetTime + span / 2 });
    },
    [duration, rtl, setRange],
  );

  const handleContainerPointerDown = useCallback(
    (event: React.PointerEvent<HTMLElement>): void => {
      if (disabled || duration <= 0 || event.button !== 0) return;
      if (event.target instanceof Node && windowDrag.ref.current?.contains(event.target)) {
        return;
      }
      const span = range.end - range.start;
      outerDragRef.current = { pointerId: event.pointerId, span };
      setIsOuterDragging(true);
      event.currentTarget.setPointerCapture?.(event.pointerId);
      moveWindowToClientX(event.clientX, span);
    },
    [disabled, duration, range.start, range.end, windowDrag.ref, moveWindowToClientX],
  );

  const handleContainerPointerMove = useCallback(
    (event: React.PointerEvent<HTMLElement>): void => {
      const active = outerDragRef.current;
      if (!active || active.pointerId !== event.pointerId) return;
      moveWindowToClientX(event.clientX, active.span);
    },
    [moveWindowToClientX],
  );

  const handleContainerPointerEnd = useCallback((event: React.PointerEvent<HTMLElement>): void => {
    const active = outerDragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    outerDragRef.current = null;
    setIsOuterDragging(false);
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }, []);

  const handleWindowKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>): void => {
      if (disabled) return;
      const step = (range.end - range.start) * 0.1;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        panBy(-step);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        panBy(step);
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        zoomIn();
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        zoomOut();
      }
    },
    [disabled, range.start, range.end, panBy, zoomIn, zoomOut],
  );

  const startPct = duration > 0 ? (range.start / duration) * 100 : 0;
  const endPct = duration > 0 ? (range.end / duration) * 100 : 100;
  const leftPct = rtl ? 100 - endPct : startPct;
  const widthPct = Math.max(2, endPct - startPct);
  const isAnyWindowDragging = windowDrag.isDragging || isOuterDragging;

  return (
    <section
      ref={mergedRef}
      aria-label={props['aria-labelledby'] ? undefined : (props['aria-label'] ?? labels.minimap)}
      data-dragging={isAnyWindowDragging ? 'true' : 'false'}
      onPointerDown={handleContainerPointerDown}
      onPointerMove={handleContainerPointerMove}
      onPointerUp={handleContainerPointerEnd}
      onPointerCancel={handleContainerPointerEnd}
      className={cx(minimapStyle, className)}
      {...props}
    >
      {children}
      <div
        ref={windowDrag.ref}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- composite 2-handle viewport window cannot use <input type="range">
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={labels.minimapWindow}
        aria-valuemin={0}
        aria-valuemax={duration}
        aria-valuenow={Math.round(range.start * 100) / 100}
        aria-valuetext={`${labels.formatTick(range.start)} to ${labels.formatTick(range.end)}`}
        data-dragging={isAnyWindowDragging ? 'true' : 'false'}
        onKeyDown={handleWindowKeyDown}
        className={minimapWindowStyle.className}
        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
      >
        <div
          ref={startHandleDrag.ref}
          aria-hidden="true"
          data-minimap-handle="start"
          className={cx(minimapHandleStyle, minimapHandleStartStyle)}
        />
        <div
          ref={endHandleDrag.ref}
          aria-hidden="true"
          data-minimap-handle="end"
          className={cx(minimapHandleStyle, minimapHandleEndStyle)}
        />
      </div>
    </section>
  );
}

TimelineMinimap.displayName = 'Timeline.Minimap';

export {
  TimelineRoot as Root,
  TimelineViewport as Viewport,
  TimelineRuler as Ruler,
  TimelineTrack as Track,
  TimelineScrubber as Scrubber,
  TimelineSelection as Selection,
  TimelineLoopRange as LoopRange,
  TimelineLanes as Lanes,
  TimelinePlayhead as Playhead,
  TimelineMarker as Marker,
  TimelineRegion as Region,
  TimelineMinimap as Minimap,
};

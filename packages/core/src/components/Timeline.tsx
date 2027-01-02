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
import { buttonRenderAttrs } from './Button.js';
import { useOptionalAnnounce } from './LiveAnnouncer.js';

export type TimeSubscriber = (listener: (time: number) => void) => () => void;
export type HoverTimeSubscriber = (listener: (time: number | null) => void) => () => void;

/**
 * Controls how a zoomed `Timeline` automatically pans to follow the playhead/cursor:
 * - `false` (default): disabled.
 * - `true` or `'center'`: keeps the playhead centered as playback advances.
 * - `'keepInBounds'`: pans only once the cursor reaches either viewport edge (with `followInsetPx` padding).
 */
export type TimelineFollowMode = boolean | 'center' | 'keepInBounds';

/**
 * Controls where `Timeline` keyboard shortcuts (`+`/`-`/`0` zoom, `ArrowLeft`/`ArrowRight`,
 * `Shift+Arrow`, `PageUp`/`PageDown`, `Home`/`End`) are active.
 * - `'focused'` (default): active when focus is anywhere inside `Timeline.Root`.
 * - `'global'`: active anywhere on the page (ignoring editable fields, open overlays, and arrow-consuming widgets).
 * - `false`: disables `Timeline.Root` shortcut handling (native `<input type="range">` scrubber keys still work when focused).
 */
export type TimelineKeyboardShortcutsMode = 'focused' | 'global' | false;

const sharedViewportResizeObserver = createSharedResizeObserver();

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
  snapValue: (value: number, bypass?: boolean) => number;
  range: ViewRange;
  zoom: number;
  maxZoom: number;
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
  scrollToTime: (time: number, align?: ScrollAlign, inset?: number) => void;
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
  hasSelection: boolean;
  registerSelection: () => () => void;
  registerScrubberStep: (step: number, largeStep: number) => void;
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
 * Default domain-agnostic numeric tick formatter.
 * Rounds floating-point noise while keeping integers compact (e.g. `10`, `10.25`, `1000`).
 */
function defaultFormatTick(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 1000) / 1000;
  if (Object.is(rounded, -0)) return '0';
  return String(rounded);
}

function defaultFormatValueText(value: number, duration: number): string {
  return `${defaultFormatTick(value)} of ${defaultFormatTick(duration)}`;
}

// ============================================================================
// Theme Contract & Styles
// ============================================================================

export const timelineContract = createThemeContract(
  {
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
  },
  'timeline',
);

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
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    minWidth: 0,
    boxSizing: 'border-box',
    WebkitTapHighlightColor: 'transparent',
  },
  { prefix: 'timeline-root', layer: 'components' },
);

const viewportStyle = style(
  {
    position: 'relative',
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    minWidth: 0,
    overflow: 'hidden',
    userSelect: 'none',
    touchAction: 'pan-y',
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
    WebkitTapHighlightColor: 'transparent',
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
        borderTopColor: vars.primary['600'],
      },
      '&:focus-visible': {
        outline: `2px solid ${vars.primary.focus}`,
        outlineOffset: '-2px',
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
        backgroundColor: vars.primary['600'],
        opacity: 0.14,
      },
    },
    ...forcedColors({
      borderTopColor: 'Highlight',
    }),
  },
  { prefix: 'timeline-loop-range', layer: 'components' },
);

const LOOP_LOCATOR_HANDLE_PX = 14;
const LOOP_MIN_SPAN_PX = LOOP_LOCATOR_HANDLE_PX * 2;
const MINIMAP_HANDLE_PX = 12;
const MINIMAP_MIN_SPAN_PX = MINIMAP_HANDLE_PX * 2;
const REGION_HANDLE_PX = 8;
const REGION_MIN_SPAN_PX = REGION_HANDLE_PX * 2;

const loopLocatorStyle = style(
  {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: `${LOOP_LOCATOR_HANDLE_PX}px`,
    height: '100%',
    pointerEvents: 'none',
    selectors: {
      '[data-timeline-loop-range][data-interactive="true"] &': {
        pointerEvents: 'auto',
        cursor: 'ew-resize',
      },
      '&:focus-visible': {
        outline: `2px solid ${vars.primary.focus}`,
        outlineOffset: '-2px',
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
        backgroundColor: vars.primary['600'],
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
      '&:dir(rtl)::before': {
        clipPath: 'polygon(0 0, 100% 0, 100% 100%)',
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
      '&:dir(rtl)::before': {
        clipPath: 'polygon(0 0, 100% 0, 0 100%)',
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
      '&:has(> input:focus-visible)': {
        outline: `2px solid ${vars.primary.focus}`,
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
    minInlineSize: timelineContract.marker.size,
    minBlockSize: timelineContract.marker.size,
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
        borderColor: vars.primary['600'],
        zIndex: 5,
      },
      '&[data-active="true"]': {
        backgroundColor: vars.primary['600'],
        borderColor: vars.primary['600'],
        color: vars.inverse.fg,
        zIndex: 6,
      },
      '&:focus-visible': {
        outline: `2px solid ${vars.primary.focus}`,
        outlineOffset: '2px',
      },
    },
    '@media': {
      ...forcedColors(forcedColorsPresets.highlightOutline)['@media'],
      '(prefers-reduced-motion: reduce)': {
        transition: 'none',
      },
    },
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
      borderTopColor: vars.primary['600'],
      backgroundColor: vars.primary.subtle,
      opacity: 0.22,
      boxSizing: 'border-box',
      transition: `opacity ${vars.duration.fast} ${vars.ease.default}`,
      '@media': {
        '(prefers-reduced-motion: reduce)': {
          transition: 'none',
        },
      },
      selectors: {
        '&[data-interactive="true"]': {
          cursor: 'pointer',
          pointerEvents: 'auto',
        },
        '&[data-interactive="false"]': {
          pointerEvents: 'none',
        },
        '&[data-movable="true"], &[data-resizable="true"]': {
          pointerEvents: 'auto',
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
          borderTopColor: vars.primary['600'],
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

const regionOverlayRecipe = recipe(
  {
    layer: 'components',
    base: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      zIndex: 1,
      pointerEvents: 'none',
      boxSizing: 'border-box',
      borderTopWidth: '2px',
      borderTopStyle: 'solid',
      borderInlineStartWidth: '1px',
      borderInlineStartStyle: 'solid',
      transition: `background-color ${vars.duration.fast} ${vars.ease.default}, border-color ${vars.duration.fast} ${vars.ease.default}`,
      '@media': {
        '(prefers-reduced-motion: reduce)': {
          transition: 'none',
        },
      },
    },
    variants: {
      intent: {
        default: {
          backgroundColor: `color-mix(in oklch, ${vars.primary['500']} 4%, transparent)`,
          borderTopColor: vars.primary['600'],
          borderInlineStartColor: `color-mix(in oklch, ${vars.primary['600']} 22%, transparent)`,
          selectors: {
            '&[data-hovered="true"]': {
              backgroundColor: `color-mix(in oklch, ${vars.primary['500']} 8%, transparent)`,
            },
          },
        },
        info: {
          backgroundColor: `color-mix(in oklch, ${vars.info['500']} 4%, transparent)`,
          borderTopColor: vars.info['500'],
          borderInlineStartColor: `color-mix(in oklch, ${vars.info['500']} 22%, transparent)`,
          selectors: {
            '&[data-hovered="true"]': {
              backgroundColor: `color-mix(in oklch, ${vars.info['500']} 8%, transparent)`,
            },
          },
        },
        success: {
          backgroundColor: `color-mix(in oklch, ${vars.success['500']} 4%, transparent)`,
          borderTopColor: vars.success['500'],
          borderInlineStartColor: `color-mix(in oklch, ${vars.success['500']} 22%, transparent)`,
          selectors: {
            '&[data-hovered="true"]': {
              backgroundColor: `color-mix(in oklch, ${vars.success['500']} 8%, transparent)`,
            },
          },
        },
        warning: {
          backgroundColor: `color-mix(in oklch, ${vars.warning['500']} 5%, transparent)`,
          borderTopColor: vars.warning['500'],
          borderInlineStartColor: `color-mix(in oklch, ${vars.warning['500']} 26%, transparent)`,
          selectors: {
            '&[data-hovered="true"]': {
              backgroundColor: `color-mix(in oklch, ${vars.warning['500']} 9%, transparent)`,
            },
          },
        },
        error: {
          backgroundColor: `color-mix(in oklch, ${vars.error['500']} 4%, transparent)`,
          borderTopColor: vars.error['500'],
          borderInlineStartColor: `color-mix(in oklch, ${vars.error['500']} 22%, transparent)`,
          selectors: {
            '&[data-hovered="true"]': {
              backgroundColor: `color-mix(in oklch, ${vars.error['500']} 8%, transparent)`,
            },
          },
        },
      },
    },
    defaultVariants: {
      intent: 'default',
    },
  },
  'timeline-region-overlay',
);

const regionHeaderRecipe = recipe(
  {
    layer: 'components',
    base: {
      position: 'absolute',
      top: 0,
      zIndex: 3,
      display: 'inline-flex',
      alignItems: 'center',
      height: '20px',
      paddingBlock: 0,
      paddingInline: vars.spacing.xs,
      border: 'none',
      borderTopWidth: '2px',
      borderTopStyle: 'solid',
      borderInlineStartWidth: '1px',
      borderInlineStartStyle: 'solid',
      borderInlineEndWidth: '1px',
      borderInlineEndStyle: 'solid',
      borderBottomWidth: '1px',
      borderBottomStyle: 'solid',
      borderEndEndRadius: vars.radius.control,
      color: vars.fg,
      cursor: 'pointer',
      pointerEvents: 'auto',
      boxSizing: 'border-box',
      overflowX: 'clip',
      whiteSpace: 'nowrap',
      textAlign: 'start',
      WebkitTapHighlightColor: 'transparent',
      transition: `background-color ${vars.duration.fast} ${vars.ease.default}, border-color ${vars.duration.fast} ${vars.ease.default}`,
      selectors: {
        '&:focus-visible': {
          outline: `2px solid ${vars.primary.focus}`,
          outlineOffset: '-2px',
        },
      },
    },
    variants: {
      intent: {
        default: {
          backgroundColor: vars.primary['100'],
          borderTopColor: vars.primary['600'],
          borderInlineStartColor: vars.primary['300'],
          borderInlineEndColor: vars.primary['300'],
          borderBottomColor: vars.primary['300'],
          selectors: {
            '&:hover, &[data-hovered="true"]': {
              backgroundColor: vars.primary['200'],
            },
          },
        },
        info: {
          backgroundColor: vars.info['100'],
          borderTopColor: vars.info['500'],
          borderInlineStartColor: vars.info['300'],
          borderInlineEndColor: vars.info['300'],
          borderBottomColor: vars.info['300'],
          selectors: {
            '&:hover, &[data-hovered="true"]': {
              backgroundColor: vars.info['200'],
            },
          },
        },
        success: {
          backgroundColor: vars.success['100'],
          borderTopColor: vars.success['500'],
          borderInlineStartColor: vars.success['300'],
          borderInlineEndColor: vars.success['300'],
          borderBottomColor: vars.success['300'],
          selectors: {
            '&:hover, &[data-hovered="true"]': {
              backgroundColor: vars.success['200'],
            },
          },
        },
        warning: {
          backgroundColor: vars.warning['100'],
          borderTopColor: vars.warning['500'],
          borderInlineStartColor: vars.warning['300'],
          borderInlineEndColor: vars.warning['300'],
          borderBottomColor: vars.warning['300'],
          selectors: {
            '&:hover, &[data-hovered="true"]': {
              backgroundColor: vars.warning['200'],
            },
          },
        },
        error: {
          backgroundColor: vars.error['100'],
          borderTopColor: vars.error['500'],
          borderInlineStartColor: vars.error['300'],
          borderInlineEndColor: vars.error['300'],
          borderBottomColor: vars.error['300'],
          selectors: {
            '&:hover, &[data-hovered="true"]': {
              backgroundColor: vars.error['200'],
            },
          },
        },
      },
    },
    defaultVariants: {
      intent: 'default',
    },
  },
  'timeline-region-header',
);

const regionHeaderEmptyStyle = style(
  {
    height: '10px',
    paddingInline: 0,
    borderEndEndRadius: 0,
    backgroundColor: 'transparent',
    borderInlineEndWidth: 0,
    borderBottomWidth: 0,
    selectors: {
      '&:hover, &[data-hovered="true"]': {
        backgroundColor: 'transparent',
      },
    },
  },
  { prefix: 'timeline-region-header-empty', layer: 'components' },
);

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
    overflowX: 'clip',
    textAlign: 'start',
    transition: `top ${vars.duration.normal} ${vars.ease.default}, opacity ${vars.duration.fast} ${vars.ease.default}, border-color ${vars.duration.fast} ${vars.ease.default}`,
    '@media': {
      '(prefers-reduced-motion: reduce)': {
        transition: 'none',
      },
    },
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
      '&[data-movable="true"]': {
        cursor: 'grab',
      },
      '&[data-dragging="true"]': {
        opacity: 1,
        cursor: 'grabbing',
        zIndex: 5,
      },
    },
  },
  { prefix: 'timeline-region-lane', layer: 'components' },
);

const regionResizeHandleStyle = style(
  {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: `${REGION_HANDLE_PX}px`,
    zIndex: 2,
    cursor: 'ew-resize',
    pointerEvents: 'auto',
    backgroundColor: 'transparent',
    transition: `background-color ${vars.duration.fast} ${vars.ease.default}`,
    '@media': {
      '(prefers-reduced-motion: reduce)': {
        transition: 'none',
      },
    },
    selectors: {
      '&:hover, &:focus-visible': {
        backgroundColor: vars.grey['400'],
        opacity: 0.45,
      },
      '&:focus-visible': {
        outline: `2px solid ${vars.primary.focus}`,
        outlineOffset: '-2px',
      },
    },
  },
  { prefix: 'timeline-region-handle', layer: 'components' },
);

const regionResizeHandleStartStyle = style(
  {
    insetInlineStart: 0,
    borderStartStartRadius: timelineContract.region.radius,
    borderEndStartRadius: timelineContract.region.radius,
  },
  { prefix: 'timeline-region-handle-start', layer: 'components' },
);

const regionResizeHandleEndStyle = style(
  {
    insetInlineEnd: 0,
    borderStartEndRadius: timelineContract.region.radius,
    borderEndEndRadius: timelineContract.region.radius,
  },
  { prefix: 'timeline-region-handle-end', layer: 'components' },
);

const selectionStyle = style(
  {
    position: 'absolute',
    top: 0,
    bottom: 0,
    zIndex: 2,
    pointerEvents: 'none',
    backgroundColor: vars.info['400'],
    opacity: 0.25,
    boxSizing: 'border-box',
    ...forcedColors({
      backgroundColor: 'Highlight',
      opacity: 0.35,
    }),
  },
  { prefix: 'timeline-selection', layer: 'components' },
);

const selectionActionsStyle = style(
  {
    position: 'absolute',
    insetBlockStart: vars.spacing.xs,
    zIndex: 5,
    display: 'flex',
    justifyContent: 'center',
    pointerEvents: 'none',
    minWidth: 'max-content',
  },
  { prefix: 'timeline-selection-actions', layer: 'components' },
);

const selectionActionsInnerStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    gap: vars.spacing['2xs'],
    paddingBlock: '2px',
    paddingInline: vars.spacing['2xs'],
    borderRadius: vars.radius.control,
    border: `1px solid ${vars.border}`,
    backgroundColor: vars.surface.bg.x2,
    boxShadow: vars.shadow['0'],
    pointerEvents: 'auto',
  },
  { prefix: 'timeline-selection-actions-inner', layer: 'components' },
);

const hoverLineStyle = style(
  {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: '1px',
    backgroundColor: vars.grey['500'],
    opacity: 0.55,
    pointerEvents: 'none',
    zIndex: 2,
    willChange: 'transform',
    visibility: 'hidden',
    ...forcedColors({
      backgroundColor: 'CanvasText',
      opacity: 1,
    }),
  },
  { prefix: 'timeline-hover-line', layer: 'components' },
);

const hoverLineLabelStyle = style(
  {
    position: 'absolute',
    top: vars.spacing['2xs'],
    left: '50%',
    transform: 'translateX(-50%)',
    paddingBlock: '1px',
    paddingInline: vars.spacing['2xs'],
    borderRadius: vars.radius.control,
    border: `1px solid ${vars.border}`,
    backgroundColor: vars.surface.bg.x2,
    color: vars.fg,
    fontFamily: vars.font.mono,
    fontSize: vars.font.size['2xs'],
    fontVariantNumeric: 'tabular-nums',
    lineHeight: 1.25,
    whiteSpace: 'nowrap',
    boxShadow: vars.shadow['0'],
    pointerEvents: 'none',
  },
  { prefix: 'timeline-hover-line-label', layer: 'components' },
);

const lanesStyle = style(
  {
    position: 'relative',
    width: '100%',
    overflow: 'hidden',
    borderTop: `1px solid ${vars.border}`,
    backgroundColor: vars.surface.bg.x1,
    boxSizing: 'border-box',
    WebkitTapHighlightColor: 'transparent',
    transition: `height ${vars.duration.normal} ${vars.ease.default}`,
    '@media': {
      '(prefers-reduced-motion: reduce)': {
        transition: 'none',
      },
    },
    selectors: {
      '&[data-pan-on-drag="true"][data-zoomed="true"]': {
        cursor: 'grab',
      },
      '&[data-pan-on-drag="true"][data-panning="true"]': {
        cursor: 'grabbing',
      },
    },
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
    width: `${MINIMAP_HANDLE_PX}px`,
    zIndex: 3,
    cursor: 'ew-resize',
    backgroundColor: vars.primary['600'],
    opacity: 0.85,
    selectors: {
      '&:focus-visible': {
        outline: `2px solid ${vars.primary.focus}`,
        outlineOffset: '-2px',
        opacity: 1,
      },
    },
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

export interface TimelineRulerTickContext {
  readonly start: number;
  readonly end: number;
  readonly viewportWidth: number;
  readonly minTickSpacingPx: number;
}

export interface TimelineRulerTick {
  readonly value: number;
  readonly major: boolean;
  /** Optional pre-formatted label for major ticks (falls back to `formatTick(tick.value)`). */
  readonly label?: string;
}

function computeNiceStep(rawStep: number): number {
  if (!Number.isFinite(rawStep) || rawStep <= 0) return 1;
  const exponent = Math.floor(Math.log10(rawStep));
  const magnitude = 10 ** exponent;
  const fraction = rawStep / magnitude;
  if (fraction <= 1) return magnitude;
  if (fraction <= 2) return 2 * magnitude;
  if (fraction <= 5) return 5 * magnitude;
  return 10 * magnitude;
}

function computeRulerTicks({
  start,
  end,
  viewportWidth,
  minTickSpacingPx,
}: TimelineRulerTickContext): readonly TimelineRulerTick[] {
  const span = end - start;
  if (span <= 0) return [];
  const effectiveWidth = viewportWidth > 0 ? viewportWidth : 600;
  const maxMajorTicks = Math.max(2, Math.floor(effectiveWidth / Math.max(1, minTickSpacingPx)));
  const majorStep = computeNiceStep(span / maxMajorTicks);
  const minorStep = majorStep / 4;
  const decimals = Math.max(0, -Math.floor(Math.log10(minorStep)) + 1);
  const roundFactor = 10 ** Math.min(10, decimals);
  const firstMinor = Math.ceil(start / minorStep) * minorStep;
  const ticks: TimelineRulerTick[] = [];

  for (let t = firstMinor; t <= end + minorStep * 1e-4; t += minorStep) {
    const rounded = Math.round(t * roundFactor) / roundFactor;
    const majorMod = Math.abs(rounded / majorStep - Math.round(rounded / majorStep));
    const major = majorMod < 1e-4;
    ticks.push({ value: Object.is(rounded, -0) ? 0 : rounded, major });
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
   * Controls how a zoomed timeline automatically pans to keep the playhead/cursor in view.
   * - `false` (default): disabled.
   * - `true` or `'center'`: keeps the playhead centered as playback advances.
   * - `'keepInBounds'`: pans only once the cursor reaches either edge of the viewport
   *   (with `followInsetPx` padding so the playhead is not cropped).
   * Pauses automatically during pointer scrubbing, dragging, or minimap interaction.
   * @default false
   */
  followPlayback?: TimelineFollowMode;
  /**
   * Edge inset in CSS pixels used when `followPlayback="keepInBounds"` so the playhead
   * begins panning slightly before reaching the clipped viewport border.
   * @default 24
   */
  followInsetPx?: number;
  /**
   * Controls where timeline keyboard shortcuts (`+`/`-`/`0` zoom, `ArrowLeft`/`ArrowRight`,
   * `Shift+Arrow`, `PageUp`/`PageDown`, `Home`/`End`) are active.
   * - `'focused'` (default): active when focus is inside `Timeline.Root`.
   * - `'global'`: active globally on `window` without needing to focus the timeline first
   *   (automatically ignores editable fields, open overlays, and arrow-consuming widgets).
   * - `false`: disables `Timeline.Root` shortcut handling.
   * @default 'focused'
   */
  keyboardShortcuts?: TimelineKeyboardShortcutsMode;
  /**
   * Snaps pointer-driven times (scrub, hover, selection, region/loop drags) to a grid.
   * A number is the grid step in timeline units; a function maps a raw value to a snapped value.
   * Hold `Shift` while dragging to bypass snapping. Keyboard seeking is unaffected.
   */
  snap?: number | ((value: number) => number);
  /** Disables seeking, zooming, panning, and interactive markers. @default false */
  disabled?: boolean;
  /** Customizable accessible labels and formatters. */
  labels?: TimelineLabels;
}

const DEFAULT_FOLLOW_INSET_PX = 24;

function computeFollowInset(span: number, viewportWidth: number, insetPx: number): number {
  if (span <= 0) return 0;
  const safePx = Number.isFinite(insetPx) ? Math.max(0, insetPx) : DEFAULT_FOLLOW_INSET_PX;
  if (viewportWidth > 0) {
    return Math.min((safePx / viewportWidth) * span, span * 0.25);
  }
  return safePx > 0 ? span * 0.05 : 0;
}

const EDITABLE_SHORTCUT_SELECTOR =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="spinbutton"]';
const ARROW_WIDGET_SELECTOR =
  '[role="slider"], [role="tablist"], [role="tab"], [role="menu"], [role="menuitem"], [role="listbox"], [role="option"], [role="radiogroup"], [role="radio"], [role="tree"], [role="grid"], [data-timeline-marker-id], [data-timeline-region-id]';

function isScrubberRangeInput(target: EventTarget | null, rootEl: HTMLElement | null): boolean {
  return (
    target instanceof HTMLInputElement &&
    target.type === 'range' &&
    target.closest('[data-timeline-scrubber]') !== null &&
    (rootEl === null || rootEl.contains(target))
  );
}

function isInsideActiveOverlay(
  target: EventTarget | null,
  rootEl: HTMLElement | null,
  globalScope: boolean,
): boolean {
  if (!(target instanceof Element)) return false;
  if (globalScope) {
    if (
      target.closest('[popover]:popover-open, dialog[open], [role="dialog"], [role="alertdialog"]')
    ) {
      return true;
    }
  }
  return isInsideOverlayContent(target, rootEl);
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
  followInsetPx = DEFAULT_FOLLOW_INSET_PX,
  keyboardShortcuts = 'focused',
  snap,
  disabled = false,
  labels: userLabels,
  className,
  children,
  ref,
  ...props
}: TimelineRootProps): React.ReactElement {
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const clampTime = useCallback(
    (rawTime: number): number =>
      Math.min(safeDuration, Math.max(0, Number.isFinite(rawTime) ? rawTime : 0)),
    [safeDuration],
  );

  const [rawCurrentTime, setCurrentTime] = useControllableState({
    value: controlledTime,
    defaultValue: defaultCurrentTime,
    onChange: onSeek,
  });
  const currentTime = clampTime(rawCurrentTime);
  const currentTimeRef = useRef(currentTime);
  const onSeekRef = useRef(onSeek);
  useIsomorphicLayoutEffect(() => {
    currentTimeRef.current = currentTime;
    onSeekRef.current = onSeek;
  }, [currentTime, onSeek]);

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
  const selectionMountCountRef = useRef(0);
  const [hasSelection, setHasSelection] = useState(false);

  const registerSelection = useCallback((): (() => void) => {
    selectionMountCountRef.current += 1;
    setHasSelection(true);
    return () => {
      selectionMountCountRef.current = Math.max(0, selectionMountCountRef.current - 1);
      setHasSelection(selectionMountCountRef.current > 0);
    };
  }, []);

  const scrubberStepRef = useRef({ step: 1, largeStep: 5 });
  const registerScrubberStep = useCallback((step: number, largeStep: number): void => {
    scrubberStepRef.current = {
      step: Number.isFinite(step) && step > 0 ? step : 1,
      largeStep: Number.isFinite(largeStep) && largeStep > 0 ? largeStep : 5,
    };
  }, []);

  const notifySelectionEnd = useCallback(
    (selectedRange: ViewRange): void => {
      onSelectionEnd?.(selectedRange);
    },
    [onSelectionEnd],
  );

  const rootLocalRef = useRef<HTMLElement | null>(null);
  const mergedRootRef = useMergeRefs(ref, rootLocalRef);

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

  const isRangeControlled = controlledRange !== undefined;
  const latestTimeRef = useRef(currentTime);
  const isScrubbingRef = useRef(false);
  const interactionCountRef = useRef(0);
  const internalListenersRef = useRef(new Set<(time: number) => void>());

  const hoverTimeRef = useRef<number | null>(null);
  const hoverListenersRef = useRef(new Set<(time: number | null) => void>());

  const followConfigRef = useRef({
    followPlayback,
    followInsetPx,
    viewportWidth,
    rangeSpan: zoomPan.range.end - zoomPan.range.start,
    isZoomed: zoomPan.isZoomed,
    isRangeControlled,
    scrollToValue: zoomPan.scrollToValue,
    clampTime,
  });
  useIsomorphicLayoutEffect(() => {
    followConfigRef.current = {
      followPlayback,
      followInsetPx,
      viewportWidth,
      rangeSpan: zoomPan.range.end - zoomPan.range.start,
      isZoomed: zoomPan.isZoomed,
      isRangeControlled,
      scrollToValue: zoomPan.scrollToValue,
      clampTime,
    };
  }, [
    followPlayback,
    followInsetPx,
    viewportWidth,
    zoomPan.range.end,
    zoomPan.range.start,
    zoomPan.isZoomed,
    isRangeControlled,
    zoomPan.scrollToValue,
    clampTime,
  ]);

  const applyFollow = useCallback((time: number): boolean => {
    const cfg = followConfigRef.current;
    if (!cfg.followPlayback || !cfg.isZoomed || interactionCountRef.current !== 0) {
      return false;
    }
    if (cfg.followPlayback === 'keepInBounds') {
      const inset = computeFollowInset(cfg.rangeSpan, cfg.viewportWidth, cfg.followInsetPx);
      return cfg.scrollToValue(time, 'nearest', inset);
    }
    return cfg.scrollToValue(time, 'center');
  }, []);

  // Single coordinated subscription to external 60fps time updates.
  // When followPlayback schedules a new uncontrolled range, skip the immediate imperative notify
  // against the previous range so Timeline.Playhead and Waveform paint synchronously
  // in useIsomorphicLayoutEffect with the committed range + latestTimeRef (zero jitter).
  useEffect(() => {
    if (!externalSubscribeTime) return;
    return externalSubscribeTime((rawTime) => {
      if (isScrubbingRef.current) return;
      const cfg = followConfigRef.current;
      const time = cfg.clampTime(rawTime);
      latestTimeRef.current = time;

      const rangeChanged = applyFollow(time);

      if (!rangeChanged || cfg.isRangeControlled) {
        for (const listener of internalListenersRef.current) {
          listener(time);
        }
      }
    });
  }, [externalSubscribeTime, applyFollow]);

  // Keep imperative subscribers notified (and followPlayback synced when not using subscribeTime)
  // when controlled/uncontrolled currentTime prop updates.
  useEffect(() => {
    if (isScrubbingRef.current) return;
    latestTimeRef.current = currentTime;
    if (!externalSubscribeTime) {
      applyFollow(currentTime);
    }
    for (const listener of internalListenersRef.current) {
      listener(currentTime);
    }
  }, [currentTime, externalSubscribeTime, applyFollow]);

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
      const clamped = clampTime(rawTime);
      latestTimeRef.current = clamped;
      for (const listener of internalListenersRef.current) {
        listener(clamped);
      }
    },
    [disabled, clampTime],
  );

  const seek = useCallback(
    (rawTime: number): void => {
      if (disabled) return;
      const clamped = clampTime(rawTime);
      const prevReactTime = currentTimeRef.current;
      latestTimeRef.current = clamped;
      setCurrentTime(clamped);
      // When subscribeTime drives 60fps playback without updating React currentTime,
      // seeking back to prevReactTime would be skipped by useControllableState's Object.is guard.
      if (Object.is(clamped, prevReactTime)) {
        onSeekRef.current?.(clamped);
      }
      for (const listener of internalListenersRef.current) {
        listener(clamped);
      }
    },
    [disabled, clampTime, setCurrentTime],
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
      const clamped = clampTime(rawTime);
      seek(clamped);
      onScrubEnd?.(clamped);
    },
    [disabled, clampTime, seek, onScrubEnd],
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

  const snapValue = useCallback(
    (value: number, bypass = false): number => {
      if (bypass || snap === undefined) return value;
      const snapped =
        typeof snap === 'function'
          ? snap(value)
          : Number.isFinite(snap) && snap > 0
            ? Math.round(value / snap) * snap
            : value;
      if (!Number.isFinite(snapped)) return value;
      return Math.min(safeDuration, Math.max(0, snapped));
    },
    [snap, safeDuration],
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

  const shortcutStateRef = useRef({
    disabled,
    rtl,
    duration: safeDuration,
    isZoomed: zoomPan.isZoomed,
    isVisible: zoomPan.isVisible,
    zoomIn: zoomPan.zoomIn,
    zoomOut: zoomPan.zoomOut,
    resetZoom: zoomPan.resetZoom,
    seek,
    selection,
    setSelection,
    zoomToRange: zoomPan.zoomToRange,
  });
  useIsomorphicLayoutEffect(() => {
    shortcutStateRef.current = {
      disabled,
      rtl,
      duration: safeDuration,
      isZoomed: zoomPan.isZoomed,
      isVisible: zoomPan.isVisible,
      zoomIn: zoomPan.zoomIn,
      zoomOut: zoomPan.zoomOut,
      resetZoom: zoomPan.resetZoom,
      seek,
      selection,
      setSelection,
      zoomToRange: zoomPan.zoomToRange,
    };
  }, [
    disabled,
    rtl,
    safeDuration,
    zoomPan.isZoomed,
    zoomPan.isVisible,
    zoomPan.zoomIn,
    zoomPan.zoomOut,
    zoomPan.resetZoom,
    seek,
    selection,
    setSelection,
    zoomPan.zoomToRange,
  ]);

  const handleShortcutKeyDown = useCallback(
    (event: globalThis.KeyboardEvent | KeyboardEvent<HTMLElement>, globalScope: boolean): void => {
      const state = shortcutStateRef.current;
      if (event.defaultPrevented || state.disabled) return;
      // Never hijack browser shortcuts (Cmd/Ctrl + +/-/0 page zoom, Alt + Arrow history nav, etc.)
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const rootEl = rootLocalRef.current;
      const target = event.target;
      if (isInsideActiveOverlay(target, rootEl, globalScope)) return;

      const onOwnScrubber = isScrubberRangeInput(target, rootEl);
      const isEditable =
        !onOwnScrubber &&
        target instanceof Element &&
        target.closest(EDITABLE_SHORTCUT_SELECTOR) !== null;
      if (isEditable) return;

      const anchor = state.isVisible(latestTimeRef.current) ? latestTimeRef.current : undefined;
      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        state.zoomIn(undefined, anchor);
        return;
      }
      if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        state.zoomOut(undefined, anchor);
        return;
      }
      if (event.key === '0' && state.isZoomed) {
        event.preventDefault();
        state.resetZoom();
        return;
      }
      if (event.key === 'Escape' && state.selection !== null) {
        event.preventDefault();
        state.setSelection(null);
        return;
      }
      if (event.shiftKey && (event.key === 'z' || event.key === 'Z') && state.isZoomed) {
        event.preventDefault();
        state.resetZoom();
        return;
      }
      if (!event.shiftKey && (event.key === 'z' || event.key === 'Z') && state.selection !== null) {
        event.preventDefault();
        state.zoomToRange(state.selection.start, state.selection.end);
        return;
      }

      // Cursor seek shortcuts: skip if target is the native scrubber input (handles its own keys)
      // or any widget that uses Arrow/Home/End keys (sliders, markers, regions, tabs, menus, etc.).
      if (onOwnScrubber) return;
      if (
        target instanceof Element &&
        (target.closest(EDITABLE_SHORTCUT_SELECTOR) !== null ||
          target.closest(ARROW_WIDGET_SELECTOR) !== null)
      ) {
        return;
      }

      const { step, largeStep } = scrubberStepRef.current;
      const dir = state.rtl ? -1 : 1;
      const current = latestTimeRef.current;

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        const delta = event.shiftKey ? largeStep : step;
        state.seek(current + delta * dir);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        const delta = event.shiftKey ? largeStep : step;
        state.seek(current - delta * dir);
      } else if (event.key === 'PageUp') {
        event.preventDefault();
        state.seek(current + largeStep);
      } else if (event.key === 'PageDown') {
        event.preventDefault();
        state.seek(current - largeStep);
      } else if (event.key === 'Home') {
        event.preventDefault();
        state.seek(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        state.seek(state.duration);
      }
    },
    [],
  );

  useEffect(() => {
    if (keyboardShortcuts === false || disabled) return;
    if (keyboardShortcuts === 'global') {
      const listener = (event: globalThis.KeyboardEvent): void => {
        handleShortcutKeyDown(event, true);
      };
      window.addEventListener('keydown', listener);
      return () => {
        window.removeEventListener('keydown', listener);
      };
    }
    const el = rootLocalRef.current;
    if (!el) return;
    const listener = (event: globalThis.KeyboardEvent): void => {
      handleShortcutKeyDown(event, false);
    };
    el.addEventListener('keydown', listener);
    return () => {
      el.removeEventListener('keydown', listener);
    };
  }, [keyboardShortcuts, disabled, handleShortcutKeyDown]);

  const safeMaxZoom = Number.isFinite(maxZoom) && maxZoom >= 1 ? maxZoom : 100;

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
      snapValue,
      range: zoomPan.range,
      zoom: zoomPan.zoom,
      maxZoom: safeMaxZoom,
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
      hasSelection,
      registerSelection,
      registerScrubberStep,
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
      snapValue,
      zoomPan,
      safeMaxZoom,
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
      hasSelection,
      registerSelection,
      registerScrubberStep,
      notifySelectionEnd,
      markerRoving.activeId,
      markerRoving.setActiveId,
      markerRoving.registerItem,
      markerRoving.handleKeyDown,
      mergedLabels,
    ],
  );

  const { 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledBy, ...restProps } = props;

  return (
    <TimelineContext value={contextValue}>
      <section
        {...restProps}
        ref={mergedRootRef}
        aria-labelledby={ariaLabelledBy}
        aria-label={ariaLabelledBy ? undefined : (ariaLabel ?? mergedLabels.timeline)}
        data-disabled={disabled ? 'true' : undefined}
        className={cx(timelineTheme, rootStyle, className)}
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

export interface TimelineViewportProps extends Omit<ElementProps<HTMLDivElement>, 'role'> {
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

const OVERLAY_CONTENT_SELECTOR = '[popover], dialog, [role="dialog"], [role="alertdialog"]';

/**
 * Returns true when an event target sits inside a top-layer popover or dialog
 * rendered as a DOM descendant of `container`. Scoping to `container.contains(overlay)`
 * ensures a Timeline hosted *inside* an outer Dialog/Popover remains interactive.
 */
function isInsideOverlayContent(
  target: EventTarget | null,
  container: HTMLElement | null,
): boolean {
  if (!(target instanceof Element)) return false;
  const overlay = target.closest(OVERLAY_CONTENT_SELECTOR);
  return (
    overlay !== null &&
    (container === null || (overlay !== container && container.contains(overlay)))
  );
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
    let activePointerId: number | null = null;

    const release = (): void => {
      if (activePointerId === null) return;
      activePointerId = null;
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      window.removeEventListener('blur', release);
      endInteraction();
    };

    const handlePointerEnd = (event: PointerEvent): void => {
      if (activePointerId === null || event.pointerId !== activePointerId) return;
      release();
    };

    const handlePointerDown = (event: PointerEvent): void => {
      if (
        event.button !== 0 ||
        activePointerId !== null ||
        isInsideOverlayContent(event.target, el)
      ) {
        return;
      }
      activePointerId = event.pointerId ?? 0;
      beginInteraction();
      window.addEventListener('pointerup', handlePointerEnd);
      window.addEventListener('pointercancel', handlePointerEnd);
      window.addEventListener('blur', release);
    };

    el.addEventListener('pointerdown', handlePointerDown, { capture: true });
    return () => {
      el.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      release();
    };
  }, [elementRef, disabled, beginInteraction, endInteraction]);
}

function normalizeWheelDelta(delta: number, deltaMode: number): number {
  if (deltaMode === 1) return delta * 16; // DOM_DELTA_LINE
  if (deltaMode === 2) return delta * 400; // DOM_DELTA_PAGE
  return delta;
}

function TimelineViewport({
  wheelMode = 'ctrl-zoom',
  dragToPan = false,
  onTimelineClick,
  onClick,
  className,
  children,
  ref,
  ...props
}: TimelineViewportProps): React.ReactElement {
  const ctx = useTimeline();
  const localRef = useRef<HTMLDivElement | null>(null);
  const lastDragDeltaRef = useRef(0);
  const justDraggedRef = useRef(false);
  const clearJustDraggedTimerRef = useRef<number | null>(null);

  const scheduleClearJustDragged = useCallback((): void => {
    if (clearJustDraggedTimerRef.current !== null) {
      window.clearTimeout(clearJustDraggedTimerRef.current);
    }
    clearJustDraggedTimerRef.current = window.setTimeout(() => {
      justDraggedRef.current = false;
      clearJustDraggedTimerRef.current = null;
    }, 0);
  }, []);

  useEffect(() => {
    return () => {
      if (clearJustDraggedTimerRef.current !== null) {
        window.clearTimeout(clearJustDraggedTimerRef.current);
        clearJustDraggedTimerRef.current = null;
      }
    };
  }, []);

  const shouldStartViewportDrag = useCallback((event: PointerEvent): boolean => {
    if (isInsideOverlayContent(event.target, localRef.current)) return false;
    return !(
      event.target instanceof Element && event.target.closest('[data-timeline-scrubber]') !== null
    );
  }, []);

  const drag = useDrag({
    axis: 'x',
    threshold: 5,
    disabled: ctx.disabled || !dragToPan || !ctx.isZoomed,
    shouldStart: shouldStartViewportDrag,
    onDragStart: () => {
      lastDragDeltaRef.current = 0;
      justDraggedRef.current = true;
    },
    onDragMove: (state: DragState) => {
      const incrementalPx = state.deltaX - lastDragDeltaRef.current;
      lastDragDeltaRef.current = state.deltaX;
      // Dragging right pulls earlier content into view
      ctx.panByPx(-incrementalPx);
    },
    onDragEnd: () => {
      lastDragDeltaRef.current = 0;
      scheduleClearJustDragged();
    },
    onDragCancel: () => {
      lastDragDeltaRef.current = 0;
      scheduleClearJustDragged();
    },
  });

  // Track drag interaction pause via effect so blur, disabled toggle, or unmount always releases it.
  const { beginInteraction, endInteraction } = ctx;
  useEffect(() => {
    if (!drag.isDragging) return;
    beginInteraction();
    return () => {
      endInteraction();
    };
  }, [drag.isDragging, beginInteraction, endInteraction]);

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
  } = ctx;

  const wheelStateRef = useRef({ wheelMode, isZoomed, pxToValue, zoomIn, zoomOut, panByPx });
  useIsomorphicLayoutEffect(() => {
    wheelStateRef.current = { wheelMode, isZoomed, pxToValue, zoomIn, zoomOut, panByPx };
  }, [wheelMode, isZoomed, pxToValue, zoomIn, zoomOut, panByPx]);

  useEffect(() => {
    const el = localRef.current;
    if (!el) return;
    setRtl(isRtlElement(el));
    const initialWidth = el.clientWidth || el.getBoundingClientRect().width;
    if (initialWidth > 0) {
      setViewportWidth(initialWidth);
    }
    return sharedViewportResizeObserver.observe(el, (entry) => {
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
      if (isInsideOverlayContent(event.target, el)) return;
      const cur = wheelStateRef.current;
      const deltaX = normalizeWheelDelta(event.deltaX, event.deltaMode);
      const deltaY = normalizeWheelDelta(event.deltaY, event.deltaMode);
      const wantsZoom =
        cur.wheelMode === 'zoom' ||
        (cur.wheelMode === 'ctrl-zoom' && (event.ctrlKey || event.metaKey));

      if (wantsZoom && deltaY !== 0) {
        event.preventDefault();
        const rect = el.getBoundingClientRect();
        const pointerX = event.clientX - rect.left;
        const anchorTime = cur.pxToValue(pointerX);
        const factor = Math.pow(1.002, Math.abs(deltaY));
        if (deltaY < 0) {
          cur.zoomIn(factor, anchorTime);
        } else {
          cur.zoomOut(factor, anchorTime);
        }
        return;
      }

      const horizontalDelta =
        deltaX !== 0 ? deltaX : event.shiftKey || cur.wheelMode === 'pan' ? deltaY : 0;

      if (horizontalDelta !== 0 && cur.isZoomed) {
        event.preventDefault();
        cur.panByPx(horizontalDelta);
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, [disabled]);

  const handleClick = useCallback(
    (event: MouseEvent<HTMLDivElement>): void => {
      onClick?.(event);
      if (
        event.defaultPrevented ||
        disabled ||
        isInsideOverlayContent(event.target, localRef.current)
      ) {
        return;
      }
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

  return (
    <div
      {...props}
      ref={mergedRef}
      role="presentation"
      data-zoomed={isZoomed ? 'true' : 'false'}
      data-panning={drag.isDragging ? 'true' : 'false'}
      data-disabled={disabled ? 'true' : undefined}
      onClick={handleClick}
      className={cx(viewportStyle, className)}
    >
      {children}
    </div>
  );
}

TimelineViewport.displayName = 'Timeline.Viewport';

// ============================================================================
// Timeline.Ruler
// ============================================================================

type RangeDragMode = 'move' | 'start' | 'end';

function resolveEffectiveMinSpan(
  minSpan: number,
  minSpanPx: number,
  trackWidth: number,
  trackSpan: number,
  domainMax: number,
): number {
  const timeMin = Math.max(0.01, Number.isFinite(minSpan) ? minSpan : 0.01);
  const pxMin =
    minSpanPx > 0 && trackWidth > 0 && trackSpan > 0 ? (minSpanPx / trackWidth) * trackSpan : 0;
  const combined = Math.max(timeMin, pxMin);
  return domainMax > 0 ? Math.min(domainMax, combined) : combined;
}

function clampWindowPercents(
  rawLeftPct: number,
  rawWidthPct: number,
  minWidthPct: number,
): { leftPct: number; widthPct: number } {
  const widthPct = Math.min(100, Math.max(minWidthPct, rawWidthPct));
  const leftPct = Math.min(100 - widthPct, Math.max(0, rawLeftPct));
  return { leftPct, widthPct };
}

interface UseResizableRangeDragOptions {
  readonly start: number;
  readonly end: number;
  readonly domainMax: number;
  readonly trackSpan: number;
  readonly minSpan: number;
  readonly minSpanPx?: number;
  readonly allowMove?: boolean;
  readonly allowResize?: boolean;
  readonly rtl: boolean;
  readonly disabled: boolean;
  readonly getTrackWidth: () => number;
  readonly onChange?: (nextRange: ViewRange) => void;
  readonly onChangeEnd?: (nextRange: ViewRange) => void;
  /** Optional grid snapper for pointer drags (`bypass` is true while Shift is held). */
  readonly snap?: (value: number, bypass: boolean) => number;
  readonly onDragStart?: (mode: RangeDragMode) => void;
  readonly onInteractionStart?: () => void;
  readonly onInteractionEnd?: () => void;
}

interface UseResizableRangeDragReturn {
  readonly isDragging: boolean;
  readonly startDrag: (mode: RangeDragMode, event: ReactPointerEvent<HTMLElement>) => void;
  readonly handleKeyDown: (mode: RangeDragMode, event: KeyboardEvent<HTMLElement>) => boolean;
}

/**
 * Shared edge-resize + main-bar move + keyboard controller used by
 * `Timeline.Minimap`, `Timeline.LoopRange`, and `Timeline.Region`. Attaches
 * move/up/cancel listeners on `window` so drags never get stuck if a handle
 * unmounts past the viewport edge, and always releases active interactions on unmount.
 */
function useResizableRangeDrag({
  start,
  end,
  domainMax,
  trackSpan,
  minSpan,
  minSpanPx = 0,
  allowMove = true,
  allowResize = true,
  rtl,
  disabled,
  getTrackWidth,
  onChange,
  onChangeEnd,
  snap,
  onDragStart,
  onInteractionStart,
  onInteractionEnd,
}: UseResizableRangeDragOptions): UseResizableRangeDragReturn {
  const [isDragging, setIsDragging] = useState(false);

  const latestRef = useRef({
    start,
    end,
    domainMax,
    trackSpan,
    minSpan,
    minSpanPx,
    rtl,
    disabled,
    getTrackWidth,
    onChange,
    onChangeEnd,
    snap,
    onDragStart,
    onInteractionEnd,
  });
  useIsomorphicLayoutEffect(() => {
    latestRef.current = {
      start,
      end,
      domainMax,
      trackSpan,
      minSpan,
      minSpanPx,
      rtl,
      disabled,
      getTrackWidth,
      onChange,
      onChangeEnd,
      snap,
      onDragStart,
      onInteractionEnd,
    };
  }, [
    start,
    end,
    domainMax,
    trackSpan,
    minSpan,
    minSpanPx,
    rtl,
    disabled,
    getTrackWidth,
    onChange,
    onChangeEnd,
    snap,
    onDragStart,
    onInteractionEnd,
  ]);

  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (disabled) {
      cleanupRef.current?.();
      cleanupRef.current = null;
    }
  }, [disabled]);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  const startDrag = useCallback(
    (mode: RangeDragMode, event: ReactPointerEvent<HTMLElement>): void => {
      if (disabled || !onChange || event.button !== 0) return;
      if (mode === 'move' && !allowMove) return;
      if (mode !== 'move' && !allowResize) return;
      event.stopPropagation();

      cleanupRef.current?.();

      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      const pointerId = event.pointerId;
      const startClientX = event.clientX;
      let lastRange: ViewRange = { start: lo, end: hi };
      let notifiedDragStart = false;
      let hasMoved = false;
      let active = true;

      setIsDragging(true);
      onInteractionStart?.();

      const handleMove = (moveEvent: PointerEvent): void => {
        if (!active || moveEvent.pointerId !== pointerId) return;
        const cur = latestRef.current;
        if (cur.disabled || !cur.onChange || cur.trackSpan <= 0 || cur.domainMax <= 0) return;
        const width = cur.getTrackWidth();
        if (width <= 0) return;

        const deltaPx = moveEvent.clientX - startClientX;
        if (!notifiedDragStart && Math.abs(deltaPx) >= 3) {
          notifiedDragStart = true;
          cur.onDragStart?.(mode);
        }

        const safeMinSpan = resolveEffectiveMinSpan(
          cur.minSpan,
          cur.minSpanPx,
          width,
          cur.trackSpan,
          cur.domainMax,
        );
        const signedDeltaPx = cur.rtl ? -deltaPx : deltaPx;
        const deltaTime = (signedDeltaPx / width) * cur.trackSpan;

        const snapTo = (value: number): number =>
          cur.snap ? cur.snap(value, moveEvent.shiftKey) : value;

        let nextRange: ViewRange;
        if (mode === 'move') {
          const span = hi - lo;
          const maxStart = Math.max(0, cur.domainMax - span);
          const nextStart = Math.min(maxStart, Math.max(0, snapTo(lo + deltaTime)));
          nextRange = { start: nextStart, end: nextStart + span };
        } else if (mode === 'start') {
          const maxStart = Math.max(0, hi - safeMinSpan);
          const nextStart = Math.min(maxStart, Math.max(0, snapTo(lo + deltaTime)));
          nextRange = { start: nextStart, end: hi };
        } else {
          const minEnd = Math.min(cur.domainMax, lo + safeMinSpan);
          const nextEnd = Math.max(minEnd, Math.min(cur.domainMax, snapTo(hi + deltaTime)));
          nextRange = { start: lo, end: nextEnd };
        }

        hasMoved = true;
        lastRange = nextRange;
        cur.onChange(nextRange);
      };

      const finish = (cancelled: boolean): void => {
        if (!active) return;
        active = false;
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        window.removeEventListener('pointercancel', handleCancel);
        window.removeEventListener('blur', handleBlur);
        cleanupRef.current = null;
        setIsDragging(false);
        latestRef.current.onInteractionEnd?.();
        if (!cancelled && hasMoved) {
          latestRef.current.onChangeEnd?.(lastRange);
        }
      };

      const handleUp = (upEvent: PointerEvent): void => {
        if (upEvent.pointerId !== pointerId) return;
        finish(false);
      };

      const handleCancel = (cancelEvent: PointerEvent): void => {
        if (cancelEvent.pointerId !== pointerId) return;
        finish(true);
      };

      const handleBlur = (): void => {
        finish(true);
      };

      cleanupRef.current = () => {
        finish(true);
      };

      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
      window.addEventListener('pointercancel', handleCancel);
      window.addEventListener('blur', handleBlur);
    },
    [disabled, onChange, allowMove, allowResize, start, end, onInteractionStart],
  );

  const handleKeyDown = useCallback(
    (mode: RangeDragMode, event: KeyboardEvent<HTMLElement>): boolean => {
      if (disabled || !onChange || domainMax <= 0) return false;
      if (mode === 'move' && !allowMove) return false;
      if (mode !== 'move' && !allowResize) return false;
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      const span = hi - lo;
      const safeMinSpan = resolveEffectiveMinSpan(
        minSpan,
        minSpanPx,
        getTrackWidth(),
        trackSpan,
        domainMax,
      );
      const baseStep = Math.max(safeMinSpan, span * 0.1);
      const step = event.shiftKey ? baseStep * 3 : baseStep;
      const dir = rtl ? -1 : 1;

      let nextRange: ViewRange | null = null;

      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const delta = (event.key === 'ArrowRight' ? step : -step) * dir;
        if (mode === 'move') {
          const maxStart = Math.max(0, domainMax - span);
          const nextStart = Math.min(maxStart, Math.max(0, lo + delta));
          nextRange = { start: nextStart, end: nextStart + span };
        } else if (mode === 'start') {
          const maxStart = Math.max(0, hi - safeMinSpan);
          const nextStart = Math.min(maxStart, Math.max(0, lo + delta));
          nextRange = { start: nextStart, end: hi };
        } else {
          const minEnd = Math.min(domainMax, lo + safeMinSpan);
          const nextEnd = Math.max(minEnd, Math.min(domainMax, hi + delta));
          nextRange = { start: lo, end: nextEnd };
        }
      } else if (event.key === 'Home') {
        if (mode === 'move') {
          nextRange = { start: 0, end: Math.min(domainMax, span) };
        } else if (mode === 'start') {
          nextRange = { start: 0, end: hi };
        } else {
          nextRange = { start: lo, end: Math.min(domainMax, lo + safeMinSpan) };
        }
      } else if (event.key === 'End') {
        if (mode === 'move') {
          nextRange = { start: Math.max(0, domainMax - span), end: domainMax };
        } else if (mode === 'start') {
          nextRange = { start: Math.max(0, hi - safeMinSpan), end: hi };
        } else {
          nextRange = { start: lo, end: domainMax };
        }
      }

      if (!nextRange) return false;
      event.preventDefault();
      event.stopPropagation();
      onChange(nextRange);
      onChangeEnd?.(nextRange);
      return true;
    },
    [
      disabled,
      onChange,
      onChangeEnd,
      allowMove,
      allowResize,
      domainMax,
      start,
      end,
      minSpan,
      minSpanPx,
      getTrackWidth,
      trackSpan,
      rtl,
    ],
  );

  return { isDragging, startDrag, handleKeyDown };
}

const INTERACTIVE_LANE_REGION_SELECTOR =
  '[data-timeline-region-id][data-movable="true"], [data-timeline-region-id][data-resizable="true"], [data-timeline-region-id][data-interactive="true"]';

function resolveValueFromClientX(
  el: HTMLElement | null,
  clientX: number,
  rtl: boolean,
  rangeStart: number,
  rangeEnd: number,
): number | null {
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0) return null;
  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  const adjusted = rtl ? 1 - ratio : ratio;
  return rangeStart + adjusted * (rangeEnd - rangeStart);
}

export interface TimelineRulerProps extends ElementProps<HTMLDivElement> {
  /**
   * Minimum pixel spacing between major tick labels.
   * @default 108
   */
  minTickSpacingPx?: number;
  /**
   * Optional custom formatter for major tick labels. Defaults to `Timeline.Root` `labels.formatTick`.
   */
  formatTick?: (value: number) => string;
  /**
   * Optional custom tick generator for domain-specific scales (e.g. base-60 timecodes
   * via `@cumulo/media`'s `getTimeRulerTicks`, calendar weeks/months, sprint days, or
   * irregular chart axes). Defaults to a scale-invariant decimal `1-2-5` ruler.
   */
  getTicks?: (context: TimelineRulerTickContext) => readonly TimelineRulerTick[];
  /**
   * Whether clicking the ruler seeks the timeline.
   * @default true
   */
  seekOnClick?: boolean;
  /**
   * Called on `Ctrl` / `Cmd` + pointerdown and drag anywhere in the ruler
   * (Cubase-style left locator / Loop In). Does not seek or pan.
   */
  onSetRangeStart?: (time: number) => void;
  /**
   * Called on `Alt` / `Option` + pointerdown and drag anywhere in the ruler
   * (Cubase-style right locator / Loop Out). Does not seek or pan.
   */
  onSetRangeEnd?: (time: number) => void;
}

function TimelineRuler({
  minTickSpacingPx = 108,
  formatTick,
  getTicks,
  seekOnClick = true,
  onSetRangeStart,
  onSetRangeEnd,
  onClick,
  onPointerMove,
  onPointerLeave,
  onPointerCancel,
  className,
  children,
  ref,
  ...props
}: TimelineRulerProps): React.ReactElement {
  const {
    range,
    viewportWidth,
    rtl,
    labels,
    disabled,
    isZoomed,
    pxToValue,
    panByPx,
    seek,
    setHoverTime,
    snapValue,
    valueToPercent,
    beginInteraction,
    endInteraction,
  } = useTimeline();
  const localRef = useRef<HTMLDivElement | null>(null);
  const lastDragDeltaRef = useRef(0);
  const justDraggedRef = useRef(false);
  const pointerDownOnLoopRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const ignoreDragRef = useRef(false);

  const locatorStateRef = useRef({
    disabled,
    rtl,
    rangeStart: range.start,
    rangeEnd: range.end,
    pxToValue,
    snapValue,
    onSetRangeStart,
    onSetRangeEnd,
  });
  useIsomorphicLayoutEffect(() => {
    locatorStateRef.current = {
      disabled,
      rtl,
      rangeStart: range.start,
      rangeEnd: range.end,
      pxToValue,
      snapValue,
      onSetRangeStart,
      onSetRangeEnd,
    };
  }, [disabled, rtl, range.start, range.end, pxToValue, snapValue, onSetRangeStart, onSetRangeEnd]);

  usePointerInteractionPause(localRef, disabled, beginInteraction, endInteraction);

  // Capture pointerdown target before useDrag fires onDragStart (which runs on pointermove
  // after the 4px threshold, when event.target may already have moved off the loop locator).
  // Also handles Cubase-style Ctrl/Cmd+drag (range start) and Alt/Option+drag (range end)
  // anywhere in the ruler—including over an existing Timeline.LoopRange—and suppresses the
  // subsequent click so the playhead cursor never seeks.
  useEffect(() => {
    const el = localRef.current;
    if (!el) return;
    let resetTimer: ReturnType<typeof setTimeout> | null = null;
    let activeModifierCleanup: (() => void) | null = null;

    const timeFromClientX = (clientX: number, bypassSnap: boolean): number => {
      const cur = locatorStateRef.current;
      const rect = el.getBoundingClientRect();
      const raw =
        rect.width > 0
          ? (() => {
              const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
              const adjusted = cur.rtl ? 1 - ratio : ratio;
              return cur.rangeStart + adjusted * (cur.rangeEnd - cur.rangeStart);
            })()
          : cur.pxToValue(clientX - rect.left);
      return cur.snapValue(raw, bypassSnap);
    };

    const handlePointerDown = (event: PointerEvent): void => {
      if (isInsideOverlayContent(event.target, el)) return;
      const cur = locatorStateRef.current;
      const isStartMod =
        !cur.disabled &&
        event.button === 0 &&
        (event.ctrlKey || event.metaKey) &&
        cur.onSetRangeStart !== undefined;
      const isEndMod =
        !cur.disabled &&
        event.button === 0 &&
        !isStartMod &&
        event.altKey &&
        cur.onSetRangeEnd !== undefined;

      if (isStartMod || isEndMod) {
        event.preventDefault();
        event.stopPropagation();
        pointerDownOnLoopRef.current = true;
        suppressNextClickRef.current = true;
        if (resetTimer !== null) {
          clearTimeout(resetTimer);
          resetTimer = null;
        }
        activeModifierCleanup?.();

        const mode: 'start' | 'end' = isStartMod ? 'start' : 'end';
        const pointerId = event.pointerId;
        const emitTime = (clientX: number, bypassSnap: boolean): void => {
          const latest = locatorStateRef.current;
          const t = timeFromClientX(clientX, bypassSnap);
          if (mode === 'start') {
            latest.onSetRangeStart?.(t);
          } else {
            latest.onSetRangeEnd?.(t);
          }
        };

        emitTime(event.clientX, event.shiftKey);

        const handleModMove = (moveEvent: PointerEvent): void => {
          if (moveEvent.pointerId !== pointerId) return;
          emitTime(moveEvent.clientX, moveEvent.shiftKey);
        };
        const stopModDrag = (endEvent: PointerEvent): void => {
          if (endEvent.pointerId !== pointerId) return;
          activeModifierCleanup?.();
        };

        activeModifierCleanup = () => {
          window.removeEventListener('pointermove', handleModMove);
          window.removeEventListener('pointerup', stopModDrag);
          window.removeEventListener('pointercancel', stopModDrag);
          activeModifierCleanup = null;
        };

        window.addEventListener('pointermove', handleModMove);
        window.addEventListener('pointerup', stopModDrag);
        window.addEventListener('pointercancel', stopModDrag);
        return;
      }

      const onLoop =
        event.target instanceof Element &&
        event.target.closest('[data-timeline-loop-range]') !== null;
      pointerDownOnLoopRef.current = onLoop;
      if (onLoop) {
        suppressNextClickRef.current = true;
        if (resetTimer !== null) {
          clearTimeout(resetTimer);
          resetTimer = null;
        }
      }
    };

    const handlePointerReset = (): void => {
      const wasOnLoop = pointerDownOnLoopRef.current;
      pointerDownOnLoopRef.current = false;
      if (wasOnLoop) {
        // Clear suppression on next macrotask in case pointerup occurred outside the ruler
        // and no click event is dispatched.
        resetTimer = setTimeout(() => {
          suppressNextClickRef.current = false;
          resetTimer = null;
        }, 0);
      }
    };

    el.addEventListener('pointerdown', handlePointerDown, { capture: true });
    window.addEventListener('pointerup', handlePointerReset);
    window.addEventListener('pointercancel', handlePointerReset);
    return () => {
      el.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      window.removeEventListener('pointerup', handlePointerReset);
      window.removeEventListener('pointercancel', handlePointerReset);
      activeModifierCleanup?.();
      if (resetTimer !== null) {
        clearTimeout(resetTimer);
      }
    };
  }, []);

  const clearJustDraggedTimerRef = useRef<number | null>(null);
  const scheduleClearJustDragged = useCallback((): void => {
    if (clearJustDraggedTimerRef.current !== null) {
      window.clearTimeout(clearJustDraggedTimerRef.current);
    }
    clearJustDraggedTimerRef.current = window.setTimeout(() => {
      justDraggedRef.current = false;
      clearJustDraggedTimerRef.current = null;
    }, 0);
  }, []);

  useEffect(() => {
    return () => {
      if (clearJustDraggedTimerRef.current !== null) {
        window.clearTimeout(clearJustDraggedTimerRef.current);
        clearJustDraggedTimerRef.current = null;
      }
    };
  }, []);

  const shouldStartRulerDrag = useCallback((event: PointerEvent): boolean => {
    if (isInsideOverlayContent(event.target, localRef.current)) return false;
    const cur = locatorStateRef.current;
    const isStartMod = (event.ctrlKey || event.metaKey) && cur.onSetRangeStart !== undefined;
    const isEndMod = !isStartMod && event.altKey && cur.onSetRangeEnd !== undefined;
    if (isStartMod || isEndMod) return false;
    const onLoop =
      event.target instanceof Element &&
      event.target.closest('[data-timeline-loop-range]') !== null;
    return !onLoop;
  }, []);

  const rulerDrag = useDrag({
    axis: 'x',
    threshold: 4,
    disabled: disabled || !isZoomed,
    shouldStart: shouldStartRulerDrag,
    onDragStart: (_state: DragState, event: PointerEvent) => {
      ignoreDragRef.current =
        pointerDownOnLoopRef.current ||
        (event.target instanceof Element &&
          event.target.closest('[data-timeline-loop-range]') !== null);
      if (ignoreDragRef.current) return;
      lastDragDeltaRef.current = 0;
      justDraggedRef.current = true;
      setHoverTime(null);
    },
    onDragMove: (state: DragState) => {
      if (ignoreDragRef.current) return;
      const incrementalPx = state.deltaX - lastDragDeltaRef.current;
      lastDragDeltaRef.current = state.deltaX;
      panByPx(-incrementalPx);
    },
    onDragEnd: () => {
      ignoreDragRef.current = false;
      pointerDownOnLoopRef.current = false;
      lastDragDeltaRef.current = 0;
      scheduleClearJustDragged();
    },
    onDragCancel: () => {
      ignoreDragRef.current = false;
      pointerDownOnLoopRef.current = false;
      lastDragDeltaRef.current = 0;
      scheduleClearJustDragged();
    },
  });

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      onPointerMove?.(event);
      if (disabled || rulerDrag.isDragging) return;
      if (isInsideOverlayContent(event.target, localRef.current)) {
        setHoverTime(null);
        return;
      }
      const targetTime = resolveValueFromClientX(
        localRef.current,
        event.clientX,
        rtl,
        range.start,
        range.end,
      );
      if (targetTime !== null) {
        setHoverTime(snapValue(targetTime, event.shiftKey));
      }
    },
    [
      onPointerMove,
      disabled,
      rulerDrag.isDragging,
      rtl,
      range.start,
      range.end,
      setHoverTime,
      snapValue,
    ],
  );

  const handlePointerLeave = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      onPointerLeave?.(event);
      setHoverTime(null);
    },
    [onPointerLeave, setHoverTime],
  );

  const handlePointerCancel = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      onPointerCancel?.(event);
      setHoverTime(null);
    },
    [onPointerCancel, setHoverTime],
  );

  const mergedRef = useMergeRefs(ref, localRef, rulerDrag.ref);
  const formatter = formatTick ?? labels.formatTick;

  const tickGenerator = getTicks ?? computeRulerTicks;
  const ticks = useMemo(
    (): readonly TimelineRulerTick[] =>
      tickGenerator({
        start: range.start,
        end: range.end,
        viewportWidth,
        minTickSpacingPx,
      }),
    [tickGenerator, range.start, range.end, viewportWidth, minTickSpacingPx],
  );

  const handleClick = useCallback(
    (event: MouseEvent<HTMLDivElement>): void => {
      onClick?.(event);
      if (isInsideOverlayContent(event.target, localRef.current)) {
        return;
      }
      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        return;
      }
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
      if (event.defaultPrevented || disabled || !localRef.current || !seekOnClick) return;
      const rect = localRef.current.getBoundingClientRect();
      let time: number;
      if (rect.width > 0) {
        const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
        const adjusted = rtl ? 1 - ratio : ratio;
        time = range.start + adjusted * (range.end - range.start);
      } else {
        time = pxToValue(event.clientX - rect.left);
      }
      seek(time);
    },
    [onClick, disabled, seekOnClick, rtl, range.start, range.end, pxToValue, seek],
  );

  const visibleSpan = range.end - range.start;

  return (
    <div
      {...props}
      ref={mergedRef}
      role="presentation"
      data-zoomed={isZoomed ? 'true' : 'false'}
      data-panning={rulerDrag.isDragging ? 'true' : 'false'}
      onClick={handleClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerCancel}
      className={cx(rulerStyle, className)}
    >
      {ticks.map((tick) => {
        const inlineStartPercent =
          visibleSpan > 0
            ? ((tick.value - range.start) / visibleSpan) * 100
            : valueToPercent(tick.value);
        if (inlineStartPercent < -5 || inlineStartPercent > 105) return null;
        return tick.major ? (
          <span
            key={`M-${tick.value}`}
            aria-hidden="true"
            className={rulerTickStyle.className}
            style={{ insetInlineStart: `${inlineStartPercent}%` }}
          >
            {tick.label ?? formatter(tick.value)}
          </span>
        ) : (
          <span
            key={`m-${tick.value}`}
            aria-hidden="true"
            className={rulerMinorTickStyle.className}
            style={{ insetInlineStart: `${inlineStartPercent}%` }}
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
  onPointerEnter,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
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
    snapValue,
    getCurrentTime,
    currentTime,
    selectionMode,
    hasSelection,
    isSelecting,
    setSelection,
    setIsSelecting,
    notifySelectionEnd,
    registerScrubberStep,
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

  useEffect(() => {
    registerScrubberStep(step, largeStep);
  }, [registerScrubberStep, step, largeStep]);

  // Ensure any active scrub/select/pan state is released if the scrubber unmounts mid-gesture.
  const unmountCleanupRef = useRef({ endScrub, endInteraction, setIsSelecting, setSelection });
  useIsomorphicLayoutEffect(() => {
    unmountCleanupRef.current = { endScrub, endInteraction, setIsSelecting, setSelection };
  }, [endScrub, endInteraction, setIsSelecting, setSelection]);
  useEffect(() => {
    return () => {
      const cleanup = unmountCleanupRef.current;
      if (panDragRef.current !== null) {
        panDragRef.current = null;
        cleanup.endInteraction();
      }
      if (selectingDragRef.current !== null) {
        selectingDragRef.current = null;
        cleanup.setIsSelecting(false);
        cleanup.setSelection(null);
        cleanup.endInteraction();
      }
      if (scrubbingPointerIdRef.current !== null) {
        scrubbingPointerIdRef.current = null;
        cleanup.endScrub(scrubTimeRef.current);
      }
    };
  }, []);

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
        if (
          hasSelection &&
          (isPointerInsideRef.current ||
            selectingDragRef.current !== null ||
            document.activeElement === inputRef.current)
        ) {
          setAltHeld(true);
        }
      } else if (event.code === 'Space' || event.key === ' ') {
        if (!isZoomed || isEditableOrControl(event.target)) return;
        if (
          isPointerInsideRef.current ||
          panDragRef.current !== null ||
          document.activeElement === inputRef.current
        ) {
          event.preventDefault();
          setSpaceHeld(true);
        }
      } else if (event.key === 'Escape' && selectingDragRef.current !== null) {
        const pointerId = selectingDragRef.current.pointerId;
        selectingDragRef.current = null;
        if (localRef.current && typeof localRef.current.releasePointerCapture === 'function') {
          try {
            localRef.current.releasePointerCapture(pointerId);
          } catch {
            // Ignore if not captured
          }
        }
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
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [disabled, hasSelection, isZoomed, setIsSelecting, setSelection, endInteraction]);

  // Keep native input value synced across re-renders (e.g. followPlayback range pans) and 60fps playback
  useIsomorphicLayoutEffect(() => {
    const input = inputRef.current;
    if (!input || document.activeElement === input) return;
    const liveTime = getCurrentTime();
    input.value = String(liveTime);
    input.setAttribute('aria-valuetext', labels.formatValueText(liveTime, duration));
  }, [getCurrentTime, duration, labels, range.start, range.end, currentTime]);

  useEffect(() => {
    return subscribeTime((time) => {
      const input = inputRef.current;
      if (!input || document.activeElement === input) return;
      input.value = String(time);
      input.setAttribute('aria-valuetext', labels.formatValueText(time, duration));
    });
  }, [subscribeTime, duration, labels]);

  const timeFromClientX = useCallback(
    (clientX: number, bypassSnap = false): number | null => {
      if (disabled) return null;
      const raw = resolveValueFromClientX(localRef.current, clientX, rtl, range.start, range.end);
      return raw === null ? null : snapValue(raw, bypassSnap);
    },
    [disabled, rtl, range.start, range.end, snapValue],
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

      const targetTime = timeFromClientX(event.clientX, event.shiftKey);
      if (targetTime === null) return;

      if (selectionMode || (hasSelection && event.altKey)) {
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
      hasSelection,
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

      const targetTime = timeFromClientX(event.clientX, event.shiftKey);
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
        const finalTime = timeFromClientX(event.clientX, event.shiftKey) ?? selecting.currentTime;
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
      const finalTime = timeFromClientX(event.clientX, event.shiftKey) ?? scrubTimeRef.current;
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

  const handleLostPointerCapture = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      onLostPointerCapture?.(event);
      finishInteraction(event, true);
    },
    [onLostPointerCapture, finishInteraction],
  );

  const handlePointerEnter = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      onPointerEnter?.(event);
      isPointerInsideRef.current = true;
    },
    [onPointerEnter],
  );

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
      const dir = rtl ? -1 : 1;
      if (event.key === 'PageUp') {
        event.preventDefault();
        const next = Math.min(duration, getCurrentTime() + largeStep);
        seek(next);
        announce?.(labels.formatValueText(next, duration));
      } else if (event.key === 'PageDown') {
        event.preventDefault();
        const next = Math.max(0, getCurrentTime() - largeStep);
        seek(next);
        announce?.(labels.formatValueText(next, duration));
      } else if (event.shiftKey && event.key === 'ArrowRight') {
        event.preventDefault();
        const next = Math.min(duration, Math.max(0, getCurrentTime() + largeStep * dir));
        seek(next);
        announce?.(labels.formatValueText(next, duration));
      } else if (event.shiftKey && event.key === 'ArrowLeft') {
        event.preventDefault();
        const next = Math.min(duration, Math.max(0, getCurrentTime() - largeStep * dir));
        seek(next);
        announce?.(labels.formatValueText(next, duration));
      }
    },
    [disabled, rtl, duration, getCurrentTime, seek, labels, largeStep, announce],
  );

  const valueText = labels.formatValueText(currentTime, duration);
  const isPanModeActive = spaceHeld && isZoomed;
  const isSelectionModeActive = !isPanModeActive && (selectionMode || (hasSelection && altHeld));

  return (
    <div
      {...props}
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
      onLostPointerCapture={handleLostPointerCapture}
      onPointerLeave={handlePointerLeave}
      className={cx(scrubberWrapperStyle, className)}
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
        el.style.left = '';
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
// Timeline.HoverLine
// ============================================================================

export interface TimelineHoverLineProps extends Omit<ElementProps<HTMLDivElement>, 'children'> {
  /**
   * Renders a small time label at the top of the line.
   * @default false
   */
  showLabel?: boolean;
  /** Formats the label text. Defaults to the timeline's `labels.formatTick`. */
  formatLabel?: (time: number) => string;
}

function TimelineHoverLine({
  showLabel = false,
  formatLabel,
  className,
  style: inlineStyle,
  ref,
  ...props
}: TimelineHoverLineProps): React.ReactElement {
  const {
    range,
    viewportWidth,
    valueToPx,
    valueToPercent,
    getHoverTime,
    subscribeHoverTime,
    labels,
    disabled,
  } = useTimeline();
  const localRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const mergedRef = useMergeRefs(ref, localRef);
  const format = formatLabel ?? labels.formatTick;

  const applyPosition = useCallback(
    (time: number | null): void => {
      const el = localRef.current;
      if (!el) return;
      const visible = !disabled && time !== null && time >= range.start && time <= range.end;
      el.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible || time === null) return;
      if (viewportWidth > 0) {
        el.style.left = '';
        el.style.transform = `translate3d(${valueToPx(time)}px, 0, 0)`;
      } else {
        el.style.left = `${valueToPercent(time)}%`;
        el.style.transform = '';
      }
      if (labelRef.current) {
        labelRef.current.textContent = format(time);
      }
    },
    [disabled, range.start, range.end, viewportWidth, valueToPx, valueToPercent, format],
  );

  const applyPositionRef = useRef(applyPosition);

  useIsomorphicLayoutEffect(() => {
    applyPositionRef.current = applyPosition;
    applyPosition(getHoverTime());
  }, [getHoverTime, applyPosition]);

  useEffect(() => {
    return subscribeHoverTime((time) => {
      applyPositionRef.current(time);
    });
  }, [subscribeHoverTime]);

  return (
    <div
      ref={mergedRef}
      aria-hidden="true"
      data-timeline-hover-line=""
      className={cx(hoverLineStyle, className)}
      style={inlineStyle}
      {...props}
    >
      {showLabel ? <span ref={labelRef} className={hoverLineLabelStyle.className} /> : null}
    </div>
  );
}

TimelineHoverLine.displayName = 'Timeline.HoverLine';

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

const MARKER_BASE_WINS: readonly string[] = [
  'tabIndex',
  'aria-pressed',
  'disabled',
  'aria-disabled',
  'data-timeline-marker-id',
  'data-active',
  'data-hovered',
  'data-passed',
];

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
      if (isDisabled) {
        event.preventDefault();
        return;
      }
      onClick?.(event);
      if (event.defaultPrevented) return;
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
    ...props,
    ...buttonRenderAttrs(render, isDisabled),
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
  };

  const rendered = useRender({
    render,
    props: markerProps,
    baseWins: MARKER_BASE_WINS,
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
  /** Accessible label for the floating selection actions toolbar (when `children` are provided). @default 'Selection actions' */
  actionsLabel?: string;
}

function stopSelectionActionEvent(event: React.SyntheticEvent): void {
  event.stopPropagation();
}

function TimelineSelection({
  selection: propSelection,
  actionsLabel = 'Selection actions',
  className,
  style: inlineStyle,
  children,
  ref,
  ...props
}: TimelineSelectionProps): React.ReactElement | null {
  const {
    selection: ctxSelection,
    isSelecting,
    isRangeVisible,
    range,
    valueToPercent,
    registerSelection,
  } = useTimeline();

  useEffect(() => registerSelection(), [registerSelection]);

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
  const showActions = !isSelecting && children !== undefined && children !== null && children !== false;
  const centerPct = Math.min(92, Math.max(8, leftPct + widthPct / 2));

  return (
    <>
      <div
        ref={ref}
        aria-hidden="true"
        data-timeline-selection=""
        data-selecting={isSelecting ? 'true' : 'false'}
        className={cx(selectionStyle, className)}
        style={{ ...inlineStyle, left: `${leftPct}%`, width: `${widthPct}%` }}
        {...props}
      />
      {showActions ? (
        <div
          role="toolbar"
          aria-label={actionsLabel}
          data-timeline-selection-actions=""
          className={selectionActionsStyle.className}
          style={{ left: `${centerPct}%`, transform: 'translateX(-50%)' }}
        >
          <div
            className={selectionActionsInnerStyle.className}
            onPointerDown={stopSelectionActionEvent}
            onClick={stopSelectionActionEvent}
          >
            {children}
          </div>
        </div>
      ) : null}
    </>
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
  /**
   * Minimum allowed rendered width in CSS pixels (prevents left and right locator
   * indicators from overlapping when zoomed out). Combined with `minSpan` via `max`.
   * @default 28
   */
  minSpanPx?: number;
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
  minSpanPx = LOOP_MIN_SPAN_PX,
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
    labels,
    valueToPercent,
    beginInteraction,
    endInteraction,
    snapValue,
  } = useTimeline();

  const localRef = useRef<HTMLDivElement | null>(null);
  const mergedRef = useMergeRefs(ref, localRef);

  const lo = Math.min(start, end);
  const hi = Math.max(start, end);
  const isInteractive = !disabled && onRangeChange !== undefined;

  const getTrackWidth = useCallback((): number => {
    const parentWidth = localRef.current?.parentElement?.getBoundingClientRect().width ?? 0;
    return parentWidth > 0 ? parentWidth : viewportWidth;
  }, [viewportWidth]);

  const rangeDrag = useResizableRangeDrag({
    start: lo,
    end: hi,
    domainMax: duration,
    trackSpan: range.end - range.start,
    minSpan,
    minSpanPx,
    rtl,
    disabled: !isInteractive,
    getTrackWidth,
    onChange: onRangeChange,
    onChangeEnd: onRangeChangeEnd,
    snap: snapValue,
    onInteractionStart: beginInteraction,
    onInteractionEnd: endInteraction,
  });

  const handleRangePointerDown = useCallback(
    (mode: RangeDragMode, event: ReactPointerEvent<HTMLElement>): void => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      rangeDrag.startDrag(mode, event);
    },
    [rangeDrag],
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
  const rawLeftPct = Math.min(startPct, endPct);
  const rawWidthPct = Math.max(0, Math.abs(endPct - startPct));
  const showStartFlag = lo >= range.start - 1e-6;
  const showEndFlag = hi <= range.end + 1e-6;
  const minWidthPct =
    showStartFlag && showEndFlag && viewportWidth > 0 ? (minSpanPx / viewportWidth) * 100 : 0;
  const { leftPct, widthPct } =
    minWidthPct > 0
      ? clampWindowPercents(rawLeftPct, rawWidthPct, minWidthPct)
      : { leftPct: rawLeftPct, widthPct: rawWidthPct };

  if (!isInteractive) {
    return (
      <div
        ref={mergedRef}
        aria-hidden="true"
        data-timeline-loop-range=""
        data-active={active ? 'true' : 'false'}
        data-interactive="false"
        data-dragging="false"
        className={cx(loopRangeStyle, className)}
        style={{ ...inlineStyle, left: `${leftPct}%`, width: `${widthPct}%` }}
        {...props}
      >
        {showStartFlag ? (
          <span
            data-timeline-loop-locator="start"
            className={cx(loopLocatorStyle, loopLocatorStartStyle)}
          />
        ) : null}
        {showEndFlag ? (
          <span
            data-timeline-loop-locator="end"
            className={cx(loopLocatorStyle, loopLocatorEndStyle)}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div
      ref={mergedRef}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- composite 2-handle loop bar cannot use <input type="range">
      role="slider"
      tabIndex={0}
      aria-label={props['aria-label'] ?? 'Loop range'}
      aria-valuemin={0}
      aria-valuemax={duration}
      aria-valuenow={Math.round(lo * 100) / 100}
      aria-valuetext={`${labels.formatTick(lo)} to ${labels.formatTick(hi)}`}
      data-timeline-loop-range=""
      data-active={active ? 'true' : 'false'}
      data-interactive="true"
      data-dragging={rangeDrag.isDragging ? 'true' : 'false'}
      onPointerDown={(event) => handleRangePointerDown('move', event)}
      onKeyDown={(event) => {
        rangeDrag.handleKeyDown('move', event);
      }}
      onClick={handleClick}
      className={cx(loopRangeStyle, className)}
      style={{ ...inlineStyle, left: `${leftPct}%`, width: `${widthPct}%` }}
      {...props}
    >
      {showStartFlag ? (
        <span
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- edge resize handle for composite loop range
          role="slider"
          tabIndex={0}
          aria-label="Loop start"
          aria-valuemin={0}
          aria-valuemax={hi}
          aria-valuenow={Math.round(lo * 100) / 100}
          aria-valuetext={labels.formatTick(lo)}
          data-timeline-loop-locator="start"
          onPointerDown={(event) => handleRangePointerDown('start', event)}
          onKeyDown={(event) => {
            rangeDrag.handleKeyDown('start', event);
          }}
          className={cx(loopLocatorStyle, loopLocatorStartStyle)}
        />
      ) : null}
      {showEndFlag ? (
        <span
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- edge resize handle for composite loop range
          role="slider"
          tabIndex={0}
          aria-label="Loop end"
          aria-valuemin={lo}
          aria-valuemax={duration}
          aria-valuenow={Math.round(hi * 100) / 100}
          aria-valuetext={labels.formatTick(hi)}
          data-timeline-loop-locator="end"
          onPointerDown={(event) => handleRangePointerDown('end', event)}
          onKeyDown={(event) => {
            rangeDrag.handleKeyDown('end', event);
          }}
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
  /**
   * Allows horizontally dragging empty lane space to pan when zoomed in.
   * Pointerdowns on interactive, movable, or resizable lane items are ignored.
   * @default true
   */
  panOnDrag?: boolean;
  /**
   * Updates the timeline hover position while moving the pointer over the lanes
   * so synced previews (such as `Waveform`) track it.
   * @default false
   */
  syncHover?: boolean;
}

function TimelineLanes({
  laneCount = 1,
  laneHeight = 26,
  laneGap = 4,
  paddingY = 6,
  panOnDrag = true,
  syncHover = false,
  onPointerMove,
  onPointerLeave,
  onPointerCancel,
  className,
  style: inlineStyle,
  children,
  ref,
  ...props
}: TimelineLanesProps): React.ReactElement | null {
  const {
    disabled,
    isZoomed,
    rtl,
    range,
    panByPx,
    setHoverTime,
    snapValue,
    beginInteraction,
    endInteraction,
  } = useTimeline();
  const localRef = useRef<HTMLDivElement | null>(null);
  const lastDragDeltaRef = useRef(0);
  const safeCount = Math.max(0, Math.floor(laneCount));

  usePointerInteractionPause(
    localRef,
    disabled || !panOnDrag || safeCount === 0,
    beginInteraction,
    endInteraction,
  );

  const shouldStartLanesDrag = useCallback((event: PointerEvent): boolean => {
    if (isInsideOverlayContent(event.target, localRef.current)) return false;
    const target = event.target;
    const onInteractiveRegion =
      target instanceof Element && target.closest(INTERACTIVE_LANE_REGION_SELECTOR) !== null;
    return !onInteractiveRegion;
  }, []);

  const lanesDrag = useDrag({
    axis: 'x',
    threshold: 4,
    disabled: disabled || !isZoomed || !panOnDrag || safeCount === 0,
    shouldStart: shouldStartLanesDrag,
    onDragStart: () => {
      lastDragDeltaRef.current = 0;
      if (syncHover) {
        setHoverTime(null);
      }
    },
    onDragMove: (state: DragState) => {
      const incrementalPx = state.deltaX - lastDragDeltaRef.current;
      lastDragDeltaRef.current = state.deltaX;
      panByPx(-incrementalPx);
    },
    onDragEnd: () => {
      lastDragDeltaRef.current = 0;
    },
    onDragCancel: () => {
      lastDragDeltaRef.current = 0;
    },
  });

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      onPointerMove?.(event);
      if (!syncHover || disabled || lanesDrag.isDragging) return;
      if (isInsideOverlayContent(event.target, localRef.current)) {
        setHoverTime(null);
        return;
      }
      const targetTime = resolveValueFromClientX(
        localRef.current,
        event.clientX,
        rtl,
        range.start,
        range.end,
      );
      if (targetTime !== null) {
        setHoverTime(snapValue(targetTime, event.shiftKey));
      }
    },
    [
      onPointerMove,
      syncHover,
      disabled,
      lanesDrag.isDragging,
      rtl,
      range.start,
      range.end,
      setHoverTime,
      snapValue,
    ],
  );

  const handlePointerLeave = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      onPointerLeave?.(event);
      if (syncHover) {
        setHoverTime(null);
      }
    },
    [onPointerLeave, syncHover, setHoverTime],
  );

  const handlePointerCancel = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      onPointerCancel?.(event);
      if (syncHover) {
        setHoverTime(null);
      }
    },
    [onPointerCancel, syncHover, setHoverTime],
  );

  const mergedRef = useMergeRefs(ref, localRef, lanesDrag.ref);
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
        ref={mergedRef}
        data-timeline-lanes=""
        data-lane-count={safeCount}
        data-pan-on-drag={panOnDrag ? 'true' : 'false'}
        data-zoomed={isZoomed ? 'true' : 'false'}
        data-panning={lanesDrag.isDragging ? 'true' : 'false'}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerCancel}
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
  /** Start position of the region in domain units. */
  start: number;
  /** End position of the region in domain units. */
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
  /**
   * Whether the region can be dragged horizontally to change its position while keeping span.
   * Requires `onRangeChange`.
   * @default false
   */
  movable?: boolean;
  /**
   * Whether the region edges can be dragged (or resized via keyboard) to change start/end.
   * Requires `onRangeChange`.
   * @default false
   */
  resizable?: boolean;
  /**
   * Minimum allowed span in domain units when resizing this region.
   * @default 0.01
   */
  minSpan?: number;
  /**
   * Minimum allowed rendered width in CSS pixels when resizing this region
   * (prevents left and right resize handles from overlapping). Combined with `minSpan` via `max`.
   * @default 16
   */
  minSpanPx?: number;
  /** Called when an interactive region is selected. */
  onSelect?: (id: string, range: ViewRange) => void;
  /** Called continuously while moving or resizing this region. */
  onRangeChange?: (id: string, nextRange: ViewRange) => void;
  /** Called once when moving or resizing finishes. */
  onRangeChangeEnd?: (id: string, nextRange: ViewRange) => void;
}

function TimelineRegion({
  id,
  start,
  end,
  lane,
  intent = 'default',
  interactive = false,
  movable = false,
  resizable = false,
  minSpan = 0.01,
  minSpanPx = REGION_MIN_SPAN_PX,
  onSelect,
  onRangeChange,
  onRangeChangeEnd,
  onClick,
  onKeyDown,
  onPointerDown,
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
    duration,
    viewportWidth,
    rtl,
    labels,
    setActiveItemId,
    setHoveredItemId,
    isRangeVisible,
    range,
    valueToPercent,
    beginInteraction,
    endInteraction,
    snapValue,
  } = useTimeline();
  const lanesCtx = use(TimelineLanesContext);

  const localRef = useRef<HTMLElement | null>(null);
  const mergedRef = useMergeRefs(ref, localRef);
  const suppressNextClickRef = useRef(false);
  const resetClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetClickTimerRef.current !== null) {
        clearTimeout(resetClickTimerRef.current);
      }
    };
  }, []);

  const lo = Math.min(start, end);
  const hi = Math.max(start, end);

  const isActive = activeItemId === id;
  const isHovered = hoveredItemId === id;
  const canMove = !disabled && movable && onRangeChange !== undefined;
  const canResize = !disabled && resizable && onRangeChange !== undefined;
  const canManipulate = canMove || canResize;

  const getTrackWidth = useCallback((): number => {
    const parentWidth = localRef.current?.parentElement?.getBoundingClientRect().width ?? 0;
    return parentWidth > 0 ? parentWidth : viewportWidth;
  }, [viewportWidth]);

  const handleRangeChange = useCallback(
    (nextRange: ViewRange): void => {
      onRangeChange?.(id, nextRange);
    },
    [id, onRangeChange],
  );

  const handleRangeChangeEnd = useCallback(
    (nextRange: ViewRange): void => {
      onRangeChangeEnd?.(id, nextRange);
    },
    [id, onRangeChangeEnd],
  );

  const handleInteractionEnd = useCallback((): void => {
    endInteraction();
    if (suppressNextClickRef.current) {
      if (resetClickTimerRef.current !== null) {
        clearTimeout(resetClickTimerRef.current);
      }
      resetClickTimerRef.current = setTimeout(() => {
        suppressNextClickRef.current = false;
        resetClickTimerRef.current = null;
      }, 0);
    }
  }, [endInteraction]);

  const handleDragStart = useCallback((): void => {
    suppressNextClickRef.current = true;
    if (resetClickTimerRef.current !== null) {
      clearTimeout(resetClickTimerRef.current);
      resetClickTimerRef.current = null;
    }
  }, []);

  const rangeDrag = useResizableRangeDrag({
    start: lo,
    end: hi,
    domainMax: duration,
    trackSpan: range.end - range.start,
    minSpan,
    minSpanPx,
    allowMove: canMove,
    allowResize: canResize,
    rtl,
    disabled: !canManipulate,
    getTrackWidth,
    onChange: onRangeChange ? handleRangeChange : undefined,
    onChangeEnd: onRangeChangeEnd ? handleRangeChangeEnd : undefined,
    snap: snapValue,
    onDragStart: handleDragStart,
    onInteractionStart: beginInteraction,
    onInteractionEnd: handleInteractionEnd,
  });

  const handleActivate = useCallback(
    (event: MouseEvent<HTMLElement>): void => {
      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onClick?.(event);
      if (event.defaultPrevented || !interactive || disabled) return;
      setActiveItemId(id);
      onSelect?.(id, { start: lo, end: hi });
    },
    [onClick, interactive, disabled, setActiveItemId, id, onSelect, lo, hi],
  );

  const handleRegionKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>): void => {
      onKeyDown?.(event);
      if (event.defaultPrevented) return;
      if (event.target !== event.currentTarget) return;
      if (canMove && rangeDrag.handleKeyDown('move', event)) {
        return;
      }
      if (interactive && !disabled && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        event.currentTarget.click();
      }
    },
    [onKeyDown, canMove, rangeDrag, interactive, disabled],
  );

  const handleRegionPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>): void => {
      onPointerDown?.(event);
      if (event.defaultPrevented || !canMove) return;
      suppressNextClickRef.current = false;
      rangeDrag.startDrag('move', event);
    },
    [onPointerDown, canMove, rangeDrag],
  );

  const handlePointerEnter = useCallback(
    (event: ReactPointerEvent<HTMLElement>): void => {
      onPointerEnter?.(event);
      setHoveredItemId(id);
    },
    [onPointerEnter, setHoveredItemId, id],
  );

  const handlePointerLeave = useCallback(
    (event: ReactPointerEvent<HTMLElement>): void => {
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
  const rawLeftPct = Math.min(startPct, endPct);
  const rawWidthPct = Math.max(0, Math.abs(endPct - startPct));
  const showStartHandle = canResize && lo >= range.start - 1e-6;
  const showEndHandle = canResize && hi <= range.end + 1e-6;
  const minWidthPct =
    showStartHandle && showEndHandle && viewportWidth > 0 ? (minSpanPx / viewportWidth) * 100 : 0;
  const { leftPct, widthPct } =
    minWidthPct > 0
      ? clampWindowPercents(rawLeftPct, rawWidthPct, minWidthPct)
      : { leftPct: rawLeftPct, widthPct: rawWidthPct };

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

  if (!interactive && !canManipulate) {
    return (
      <div
        ref={mergedRef}
        data-timeline-region-id={id}
        data-timeline-lane={isLaneMode ? lane : undefined}
        data-interactive="false"
        data-movable="false"
        data-resizable="false"
        data-active={isActive ? 'true' : 'false'}
        data-hovered={isHovered ? 'true' : 'false'}
        className={isLaneMode ? regionClassName : cx(regionOverlayRecipe({ intent }), className)}
        style={regionStyle}
        {...props}
      >
        {children}
      </div>
    );
  }

  if (interactive && !canManipulate && !isLaneMode) {
    return (
      <>
        <div
          aria-hidden="true"
          data-timeline-region-backdrop={id}
          data-active={isActive ? 'true' : 'false'}
          data-hovered={isHovered ? 'true' : 'false'}
          className={regionOverlayRecipe({ intent })}
          style={regionStyle}
        />
        <button
          ref={mergedRef}
          type="button"
          disabled={disabled}
          aria-pressed={isActive}
          data-timeline-region-id={id}
          data-interactive="true"
          data-movable="false"
          data-resizable="false"
          data-active={isActive ? 'true' : 'false'}
          data-hovered={isHovered ? 'true' : 'false'}
          onClick={handleActivate}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
          className={cx(
            regionHeaderRecipe({ intent }),
            children ? undefined : regionHeaderEmptyStyle,
            className,
          )}
          style={{
            ...inlineStyle,
            left: `${leftPct}%`,
            maxWidth: `${widthPct}%`,
            width: children ? undefined : `${widthPct}%`,
          }}
          {...props}
        >
          {children}
        </button>
      </>
    );
  }

  if (interactive && !canManipulate) {
    return (
      <button
        ref={mergedRef}
        type="button"
        disabled={disabled}
        aria-pressed={isActive}
        data-timeline-region-id={id}
        data-timeline-lane={isLaneMode ? lane : undefined}
        data-interactive="true"
        data-movable="false"
        data-resizable="false"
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

  const startHandle = showStartHandle ? (
    <span
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- edge resize handle for composite region
      role="slider"
      tabIndex={0}
      aria-label="Resize start"
      aria-valuemin={0}
      aria-valuemax={hi}
      aria-valuenow={Math.round(lo * 100) / 100}
      aria-valuetext={labels.formatTick(lo)}
      data-timeline-region-handle="start"
      onPointerDown={(event) => {
        event.stopPropagation();
        rangeDrag.startDrag('start', event);
      }}
      onClick={(event) => {
        event.stopPropagation();
      }}
      onKeyDown={(event) => {
        rangeDrag.handleKeyDown('start', event);
      }}
      className={cx(regionResizeHandleStyle, regionResizeHandleStartStyle)}
    />
  ) : null;

  const endHandle = showEndHandle ? (
    <span
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- edge resize handle for composite region
      role="slider"
      tabIndex={0}
      aria-label="Resize end"
      aria-valuemin={lo}
      aria-valuemax={duration}
      aria-valuenow={Math.round(hi * 100) / 100}
      aria-valuetext={labels.formatTick(hi)}
      data-timeline-region-handle="end"
      onPointerDown={(event) => {
        event.stopPropagation();
        rangeDrag.startDrag('end', event);
      }}
      onClick={(event) => {
        event.stopPropagation();
      }}
      onKeyDown={(event) => {
        rangeDrag.handleKeyDown('end', event);
      }}
      className={cx(regionResizeHandleStyle, regionResizeHandleEndStyle)}
    />
  ) : null;

  if (canMove) {
    return (
      <div
        ref={mergedRef}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- composite draggable/resizable region cannot use <button> or <input type="range">
        role="slider"
        tabIndex={0}
        aria-label={props['aria-label']}
        aria-valuemin={0}
        aria-valuemax={duration}
        aria-valuenow={Math.round(lo * 100) / 100}
        aria-valuetext={`${labels.formatTick(lo)} to ${labels.formatTick(hi)}`}
        data-timeline-region-id={id}
        data-timeline-lane={isLaneMode ? lane : undefined}
        data-interactive={interactive ? 'true' : 'false'}
        data-movable="true"
        data-resizable={canResize ? 'true' : 'false'}
        data-dragging={rangeDrag.isDragging ? 'true' : 'false'}
        data-active={isActive ? 'true' : 'false'}
        data-hovered={isHovered ? 'true' : 'false'}
        onPointerDown={handleRegionPointerDown}
        onClick={handleActivate}
        onKeyDown={handleRegionKeyDown}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        className={regionClassName}
        style={regionStyle}
        {...props}
      >
        {startHandle}
        {children}
        {endHandle}
      </div>
    );
  }

  if (interactive) {
    return (
      <div
        ref={mergedRef}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- composite resizable region cannot nest slider handles inside <button>
        role="button"
        tabIndex={0}
        aria-pressed={isActive}
        aria-label={props['aria-label']}
        data-timeline-region-id={id}
        data-timeline-lane={isLaneMode ? lane : undefined}
        data-interactive="true"
        data-movable="false"
        data-resizable="true"
        data-dragging={rangeDrag.isDragging ? 'true' : 'false'}
        data-active={isActive ? 'true' : 'false'}
        data-hovered={isHovered ? 'true' : 'false'}
        onClick={handleActivate}
        onKeyDown={handleRegionKeyDown}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        className={regionClassName}
        style={regionStyle}
        {...props}
      >
        {startHandle}
        {children}
        {endHandle}
      </div>
    );
  }

  return (
    <div
      ref={mergedRef}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- composite resizable region container
      role="group"
      aria-label={props['aria-label']}
      data-timeline-region-id={id}
      data-timeline-lane={isLaneMode ? lane : undefined}
      data-interactive="false"
      data-movable="false"
      data-resizable="true"
      data-dragging={rangeDrag.isDragging ? 'true' : 'false'}
      data-active={isActive ? 'true' : 'false'}
      data-hovered={isHovered ? 'true' : 'false'}
      className={regionClassName}
      style={regionStyle}
      {...props}
    >
      {startHandle}
      {children}
      {endHandle}
    </div>
  );
}

TimelineRegion.displayName = 'Timeline.Region';

// ============================================================================
// Timeline.Minimap
// ============================================================================

export interface TimelineMinimapProps extends ElementProps<HTMLElement> {
  /**
   * Minimum allowed visible span in domain units when resizing via minimap handles.
   * @default 0.01
   */
  minSpan?: number;
  /**
   * Minimum allowed rendered window width in CSS pixels (prevents left and right resize
   * handles from overlapping). Combined with `minSpan` via `max`.
   * @default 24
   */
  minSpanPx?: number;
}

function TimelineMinimap({
  minSpan = 0.01,
  minSpanPx = MINIMAP_MIN_SPAN_PX,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  className,
  children,
  ref,
  ...props
}: TimelineMinimapProps): React.ReactElement {
  const {
    range,
    disabled,
    duration,
    maxZoom,
    rtl,
    setRange,
    zoomIn,
    zoomOut,
    beginInteraction,
    endInteraction,
    labels,
  } = useTimeline();
  const containerRef = useRef<HTMLElement | null>(null);
  const windowRef = useRef<HTMLDivElement | null>(null);
  const mergedRef = useMergeRefs(ref, containerRef);
  const [minimapWidth, setMinimapWidth] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const initialWidth = el.clientWidth || el.getBoundingClientRect().width;
    if (initialWidth > 0) {
      setMinimapWidth(initialWidth);
    }
    return sharedViewportResizeObserver.observe(el, (entry) => {
      const nextWidth = entry.contentRect.width;
      if (nextWidth > 0) {
        setMinimapWidth(nextWidth);
      }
    });
  }, []);

  usePointerInteractionPause(
    containerRef,
    disabled || duration <= 0,
    beginInteraction,
    endInteraction,
  );

  const getTrackWidth = useCallback(
    (): number => containerRef.current?.getBoundingClientRect().width ?? 0,
    [],
  );

  const maxZoomMinSpan = duration > 0 && maxZoom > 0 ? duration / maxZoom : 0;
  const effectiveMinSpan = Math.max(minSpan, maxZoomMinSpan);

  const rangeDrag = useResizableRangeDrag({
    start: range.start,
    end: range.end,
    domainMax: duration,
    trackSpan: duration,
    minSpan: effectiveMinSpan,
    minSpanPx,
    rtl,
    disabled: disabled || duration <= 0,
    getTrackWidth,
    onChange: setRange,
  });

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
      onPointerDown?.(event);
      if (
        event.defaultPrevented ||
        disabled ||
        duration <= 0 ||
        event.button !== 0 ||
        isInsideOverlayContent(event.target, containerRef.current)
      ) {
        return;
      }
      if (event.target instanceof Node && windowRef.current?.contains(event.target)) {
        return;
      }
      const span = range.end - range.start;
      outerDragRef.current = { pointerId: event.pointerId, span };
      setIsOuterDragging(true);
      if (typeof event.currentTarget.setPointerCapture === 'function') {
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Ignore synthetic environments
        }
      }
      moveWindowToClientX(event.clientX, span);
    },
    [onPointerDown, disabled, duration, range.start, range.end, moveWindowToClientX],
  );

  const handleContainerPointerMove = useCallback(
    (event: React.PointerEvent<HTMLElement>): void => {
      onPointerMove?.(event);
      const active = outerDragRef.current;
      if (!active || active.pointerId !== event.pointerId) return;
      moveWindowToClientX(event.clientX, active.span);
    },
    [onPointerMove, moveWindowToClientX],
  );

  const handleContainerPointerUp = useCallback(
    (event: React.PointerEvent<HTMLElement>): void => {
      onPointerUp?.(event);
      const active = outerDragRef.current;
      if (!active || active.pointerId !== event.pointerId) return;
      outerDragRef.current = null;
      setIsOuterDragging(false);
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    },
    [onPointerUp],
  );

  const handleContainerPointerCancel = useCallback(
    (event: React.PointerEvent<HTMLElement>): void => {
      onPointerCancel?.(event);
      const active = outerDragRef.current;
      if (!active || active.pointerId !== event.pointerId) return;
      outerDragRef.current = null;
      setIsOuterDragging(false);
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    },
    [onPointerCancel],
  );

  const handleWindowKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>): void => {
      if (disabled) return;
      if (rangeDrag.handleKeyDown('move', event)) return;
      if (!event.ctrlKey && !event.metaKey && !event.altKey) {
        if (event.key === '+' || event.key === '=') {
          event.preventDefault();
          zoomIn();
        } else if (event.key === '-' || event.key === '_') {
          event.preventDefault();
          zoomOut();
        }
      }
    },
    [disabled, rangeDrag, zoomIn, zoomOut],
  );

  const startPct = duration > 0 ? (range.start / duration) * 100 : 0;
  const endPct = duration > 0 ? (range.end / duration) * 100 : 100;
  const rawLeftPct = rtl ? 100 - endPct : startPct;
  const rawWidthPct = Math.max(0, endPct - startPct);
  const minWidthPct = minimapWidth > 0 ? (minSpanPx / minimapWidth) * 100 : 2;
  const { leftPct, widthPct } = clampWindowPercents(rawLeftPct, rawWidthPct, minWidthPct);
  const isAnyWindowDragging = rangeDrag.isDragging || isOuterDragging;

  const { 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledBy, ...restProps } = props;

  return (
    <section
      {...restProps}
      ref={mergedRef}
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabelledBy ? undefined : (ariaLabel ?? labels.minimap)}
      data-dragging={isAnyWindowDragging ? 'true' : 'false'}
      onPointerDown={handleContainerPointerDown}
      onPointerMove={handleContainerPointerMove}
      onPointerUp={handleContainerPointerUp}
      onPointerCancel={handleContainerPointerCancel}
      className={cx(minimapStyle, className)}
    >
      {children}
      <div
        ref={windowRef}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- composite 2-handle viewport window cannot use <input type="range">
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled ? 'true' : undefined}
        aria-label={labels.minimapWindow}
        aria-valuemin={0}
        aria-valuemax={duration}
        aria-valuenow={Math.round(range.start * 100) / 100}
        aria-valuetext={`${labels.formatTick(range.start)} to ${labels.formatTick(range.end)}`}
        data-dragging={isAnyWindowDragging ? 'true' : 'false'}
        onPointerDown={(event) => rangeDrag.startDrag('move', event)}
        onKeyDown={handleWindowKeyDown}
        className={minimapWindowStyle.className}
        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
      >
        <div
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- edge resize handle for composite viewport window
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-disabled={disabled ? 'true' : undefined}
          aria-label="Resize visible start"
          aria-valuemin={0}
          aria-valuemax={range.end}
          aria-valuenow={Math.round(range.start * 100) / 100}
          aria-valuetext={labels.formatTick(range.start)}
          data-minimap-handle="start"
          onPointerDown={(event) => rangeDrag.startDrag('start', event)}
          onKeyDown={(event) => {
            rangeDrag.handleKeyDown('start', event);
          }}
          className={cx(minimapHandleStyle, minimapHandleStartStyle)}
        />
        <div
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- edge resize handle for composite viewport window
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-disabled={disabled ? 'true' : undefined}
          aria-label="Resize visible end"
          aria-valuemin={range.start}
          aria-valuemax={duration}
          aria-valuenow={Math.round(range.end * 100) / 100}
          aria-valuetext={labels.formatTick(range.end)}
          data-minimap-handle="end"
          onPointerDown={(event) => rangeDrag.startDrag('end', event)}
          onKeyDown={(event) => {
            rangeDrag.handleKeyDown('end', event);
          }}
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
  TimelineHoverLine as HoverLine,
  TimelineMarker as Marker,
  TimelineRegion as Region,
  TimelineMinimap as Minimap,
};

'use client';

import { useCallback, useMemo, useRef, useState } from 'react';

import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect.js';

export interface ViewRange {
  /** Inclusive start of the visible window in domain units (e.g. seconds). */
  readonly start: number;
  /** Inclusive end of the visible window in domain units (e.g. seconds). */
  readonly end: number;
}

export type ScrollAlign = 'center' | 'start' | 'end' | 'nearest';

export type WheelZoomMode = 'ctrl-zoom' | 'zoom' | 'pan';

export interface UseZoomPanOptions {
  /**
   * Minimum domain bound.
   * @default 0
   */
  min?: number;
  /**
   * Maximum domain bound (e.g. total duration in seconds).
   */
  max: number;
  /**
   * Controlled visible window.
   */
  range?: ViewRange;
  /**
   * Initial uncontrolled visible window. Defaults to `{ start: min, end: max }`.
   */
  defaultRange?: ViewRange;
  /**
   * Called whenever the visible window changes due to zoom, pan, or programmatic navigation.
   */
  onRangeChange?: (range: ViewRange) => void;
  /**
   * Minimum zoom multiplier (`1` = full domain fits in viewport).
   * @default 1
   */
  minZoom?: number;
  /**
   * Maximum zoom multiplier.
   * @default 100
   */
  maxZoom?: number;
  /**
   * Current viewport inline size in CSS pixels, used for pixel/value coordinate conversion.
   * @default 0
   */
  viewportWidth?: number;
  /**
   * Whether coordinates are mirrored for right-to-left layouts.
   * @default false
   */
  rtl?: boolean;
  /**
   * Disables interactive mutations when true.
   * @default false
   */
  disabled?: boolean;
}

export interface UseZoomPanReturn {
  /** Current clamped visible range `[start, end]`. */
  range: ViewRange;
  /** Current zoom multiplier (`domainSpan / visibleSpan`). */
  zoom: number;
  /** Whether the viewport is currently zoomed in beyond `minZoom`. */
  isZoomed: boolean;
  /** Whether zooming in further is possible. */
  canZoomIn: boolean;
  /** Whether zooming out further is possible. */
  canZoomOut: boolean;
  /** Converts a domain value to a CSS pixel offset within the viewport. */
  valueToPx: (value: number) => number;
  /** Converts a CSS pixel offset within the viewport to a domain value. */
  pxToValue: (px: number) => number;
  /** Converts a domain value to a percentage (`0`–`100`) within the visible window. */
  valueToPercent: (value: number) => number;
  /** Returns true if a point value falls within `[range.start, range.end]`. */
  isVisible: (value: number, padding?: number) => boolean;
  /** Returns true if `[start, end]` overlaps `[range.start, range.end]`. */
  isRangeVisible: (start: number, end: number) => boolean;
  /** Directly sets the visible range (clamped to `[min, max]` and zoom bounds). */
  setRange: (next: ViewRange) => void;
  /** Zooms to a specific multiplier around an optional anchor domain value (defaults to center). */
  zoomTo: (targetZoom: number, anchorValue?: number) => void;
  /** Zooms in by `factor` (default `1.5`) around an optional anchor domain value. */
  zoomIn: (factor?: number, anchorValue?: number) => void;
  /** Zooms out by `factor` (default `1.5`) around an optional anchor domain value. */
  zoomOut: (factor?: number, anchorValue?: number) => void;
  /** Pans the visible window by `deltaValue` domain units. */
  panBy: (deltaValue: number) => void;
  /** Pans the visible window by `deltaPx` CSS pixels. */
  panByPx: (deltaPx: number) => void;
  /** Fits the visible window to `[start, end]`. */
  zoomToRange: (start: number, end: number) => void;
  /** Scrolls the visible window to bring `value` into view using `align` (default `'center'`, optional `inset` in domain units for `'nearest'`). Returns `true` if a range update was scheduled. */
  scrollToValue: (value: number, align?: ScrollAlign, inset?: number) => boolean;
  /** Resets the visible window back to the full `[min, max]` domain. */
  resetZoom: () => void;
}

const EPSILON = 1e-6;

/**
 * Pure helper that clamps a candidate `{ start, end }` range to `[min, max]` and `[minZoom, maxZoom]`.
 */
export function clampViewRange(
  candidate: ViewRange,
  min: number,
  max: number,
  minZoom: number,
  maxZoom: number,
): ViewRange {
  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Number.isFinite(max) && max > safeMin ? max : safeMin;
  const domainSpan = safeMax - safeMin;

  if (domainSpan <= 0) {
    return { start: safeMin, end: safeMin };
  }

  const safeMinZoom = Math.max(1, Number.isFinite(minZoom) ? minZoom : 1);
  const safeMaxZoom = Math.max(safeMinZoom, Number.isFinite(maxZoom) ? maxZoom : 100);

  const minVisibleSpan = domainSpan / safeMaxZoom;
  const maxVisibleSpan = domainSpan / safeMinZoom;

  const rawStart = Number.isFinite(candidate.start) ? candidate.start : safeMin;
  const rawEnd = Number.isFinite(candidate.end) ? candidate.end : safeMax;
  const orderedStart = Math.min(rawStart, rawEnd);
  const orderedEnd = Math.max(rawStart, rawEnd);

  const requestedSpan = orderedEnd - orderedStart;
  const clampedSpan = Math.min(maxVisibleSpan, Math.max(minVisibleSpan, requestedSpan));

  let start = orderedStart;
  let end = start + clampedSpan;

  if (start < safeMin) {
    start = safeMin;
    end = safeMin + clampedSpan;
  }
  if (end > safeMax) {
    end = safeMax;
    start = safeMax - clampedSpan;
  }

  return {
    start: Math.max(safeMin, start),
    end: Math.min(safeMax, end),
  };
}

/**
 * Headless 1D viewport zoom/pan controller over a numeric domain `[min, max]`.
 *
 * Provides clamped `[start, end]` window management, cursor-anchored zooming,
 * panning, and coordinate conversion helpers (`valueToPx`, `pxToValue`, `valueToPercent`).
 */
export function useZoomPan(options: UseZoomPanOptions): UseZoomPanReturn {
  const {
    min = 0,
    max,
    range: controlledRange,
    defaultRange,
    onRangeChange,
    minZoom = 1,
    maxZoom = 100,
    viewportWidth = 0,
    rtl = false,
    disabled = false,
  } = options;

  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Number.isFinite(max) && max > safeMin ? max : safeMin;
  const safeMinZoom = Number.isFinite(minZoom) && minZoom >= 1 ? minZoom : 1;
  const safeMaxZoom =
    Number.isFinite(maxZoom) && maxZoom >= safeMinZoom ? maxZoom : Math.max(safeMinZoom, 100);

  const isControlled = controlledRange !== undefined;

  const [uncontrolledRange, setUncontrolledRange] = useState((): ViewRange => {
    const initial = defaultRange ?? { start: safeMin, end: safeMax };
    return clampViewRange(initial, safeMin, safeMax, safeMinZoom, safeMaxZoom);
  });

  const [prevDomain, setPrevDomain] = useState({ min: safeMin, max: safeMax });
  let effectiveUncontrolled = uncontrolledRange;
  if (!isControlled && (prevDomain.min !== safeMin || prevDomain.max !== safeMax)) {
    const wasFullSpan =
      prevDomain.max <= prevDomain.min ||
      (Math.abs(uncontrolledRange.start - prevDomain.min) <= EPSILON &&
        Math.abs(uncontrolledRange.end - prevDomain.max) <= EPSILON);
    setPrevDomain({ min: safeMin, max: safeMax });
    effectiveUncontrolled = wasFullSpan
      ? clampViewRange({ start: safeMin, end: safeMax }, safeMin, safeMax, safeMinZoom, safeMaxZoom)
      : clampViewRange(uncontrolledRange, safeMin, safeMax, safeMinZoom, safeMaxZoom);
    if (
      effectiveUncontrolled.start !== uncontrolledRange.start ||
      effectiveUncontrolled.end !== uncontrolledRange.end
    ) {
      setUncontrolledRange(effectiveUncontrolled);
    }
  }

  const range = useMemo(
    (): ViewRange =>
      clampViewRange(
        isControlled ? controlledRange : effectiveUncontrolled,
        safeMin,
        safeMax,
        safeMinZoom,
        safeMaxZoom,
      ),
    [
      isControlled,
      controlledRange,
      effectiveUncontrolled,
      safeMin,
      safeMax,
      safeMinZoom,
      safeMaxZoom,
    ],
  );

  const rangeRef = useRef(range);
  const onRangeChangeRef = useRef(onRangeChange);
  useIsomorphicLayoutEffect(() => {
    rangeRef.current = range;
    onRangeChangeRef.current = onRangeChange;
  }, [range, onRangeChange]);

  const commitRange = useCallback(
    (candidate: ViewRange): boolean => {
      if (disabled) return false;
      const clamped = clampViewRange(candidate, safeMin, safeMax, safeMinZoom, safeMaxZoom);
      const current = rangeRef.current;
      if (
        Math.abs(clamped.start - current.start) <= EPSILON &&
        Math.abs(clamped.end - current.end) <= EPSILON
      ) {
        return false;
      }
      if (!isControlled) {
        rangeRef.current = clamped;
        setUncontrolledRange(clamped);
        onRangeChangeRef.current?.(clamped);
        return true;
      }
      if (onRangeChangeRef.current) {
        onRangeChangeRef.current(clamped);
        return true;
      }
      return false;
    },
    [disabled, isControlled, safeMin, safeMax, safeMinZoom, safeMaxZoom],
  );

  const domainSpan = Math.max(0, safeMax - safeMin);
  const visibleSpan = Math.max(0, range.end - range.start);
  const zoom = domainSpan > 0 && visibleSpan > 0 ? domainSpan / visibleSpan : 1;

  const valueToPercent = useCallback(
    (value: number): number => {
      const span = range.end - range.start;
      if (span <= 0) return 0;
      const ratio = (value - range.start) / span;
      return (rtl ? 1 - ratio : ratio) * 100;
    },
    [range.start, range.end, rtl],
  );

  const valueToPx = useCallback(
    (value: number): number => {
      if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) return 0;
      return (valueToPercent(value) / 100) * viewportWidth;
    },
    [valueToPercent, viewportWidth],
  );

  const pxToValue = useCallback(
    (px: number): number => {
      const span = range.end - range.start;
      if (!Number.isFinite(viewportWidth) || viewportWidth <= 0 || span <= 0) return range.start;
      const rawRatio = px / viewportWidth;
      const ratio = rtl ? 1 - rawRatio : rawRatio;
      return range.start + ratio * span;
    },
    [range.start, range.end, viewportWidth, rtl],
  );

  const isVisible = useCallback(
    (value: number, padding = 0): boolean =>
      value >= range.start - padding && value <= range.end + padding,
    [range.start, range.end],
  );

  const isRangeVisible = useCallback(
    (start: number, end: number): boolean => {
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      return hi >= range.start && lo <= range.end;
    },
    [range.start, range.end],
  );

  const zoomTo = useCallback(
    (targetZoom: number, anchorValue?: number): void => {
      if (domainSpan <= 0 || !Number.isFinite(targetZoom)) return;
      const current = rangeRef.current;
      const currentSpan = current.end - current.start;
      const clampedZoom = Math.min(safeMaxZoom, Math.max(safeMinZoom, targetZoom));
      const nextSpan = domainSpan / clampedZoom;

      const anchor =
        anchorValue !== undefined && Number.isFinite(anchorValue)
          ? anchorValue
          : current.start + currentSpan / 2;
      const anchorRatio = currentSpan > 0 ? (anchor - current.start) / currentSpan : 0.5;
      const nextStart = anchor - anchorRatio * nextSpan;
      commitRange({ start: nextStart, end: nextStart + nextSpan });
    },
    [domainSpan, safeMinZoom, safeMaxZoom, commitRange],
  );

  const zoomIn = useCallback(
    (factor = 1.5, anchorValue?: number): void => {
      if (domainSpan <= 0 || !Number.isFinite(factor) || factor <= 1) return;
      const current = rangeRef.current;
      const currentSpan = current.end - current.start;
      const currentZoom = currentSpan > 0 ? domainSpan / currentSpan : 1;
      zoomTo(currentZoom * factor, anchorValue);
    },
    [domainSpan, zoomTo],
  );

  const zoomOut = useCallback(
    (factor = 1.5, anchorValue?: number): void => {
      if (domainSpan <= 0 || !Number.isFinite(factor) || factor <= 1) return;
      const current = rangeRef.current;
      const currentSpan = current.end - current.start;
      const currentZoom = currentSpan > 0 ? domainSpan / currentSpan : 1;
      zoomTo(currentZoom / factor, anchorValue);
    },
    [domainSpan, zoomTo],
  );

  const panBy = useCallback(
    (deltaValue: number): void => {
      if (!Number.isFinite(deltaValue) || deltaValue === 0) return;
      const current = rangeRef.current;
      commitRange({ start: current.start + deltaValue, end: current.end + deltaValue });
    },
    [commitRange],
  );

  const panByPx = useCallback(
    (deltaPx: number): void => {
      if (viewportWidth <= 0 || !Number.isFinite(deltaPx) || deltaPx === 0) return;
      const current = rangeRef.current;
      const span = current.end - current.start;
      const signedDelta = rtl ? -deltaPx : deltaPx;
      panBy((signedDelta / viewportWidth) * span);
    },
    [viewportWidth, rtl, panBy],
  );

  const zoomToRange = useCallback(
    (start: number, end: number): void => {
      commitRange({ start, end });
    },
    [commitRange],
  );

  const scrollToValue = useCallback(
    (value: number, align: ScrollAlign = 'center', inset = 0): boolean => {
      if (!Number.isFinite(value)) return false;
      const current = rangeRef.current;
      const span = current.end - current.start;
      if (span <= 0) return false;

      if (align === 'nearest') {
        const safeInset = Number.isFinite(inset) && inset > 0 ? Math.min(inset, span / 2) : 0;
        const innerStart = current.start + safeInset;
        const innerEnd = current.end - safeInset;
        if (value >= innerStart && value <= innerEnd) return false;
        const nextStart = value < innerStart ? value - safeInset : value - span + safeInset;
        return commitRange({ start: nextStart, end: nextStart + span });
      }

      if (align === 'start') {
        return commitRange({ start: value, end: value + span });
      }

      if (align === 'end') {
        return commitRange({ start: value - span, end: value });
      }

      const nextStart = value - span / 2;
      return commitRange({ start: nextStart, end: nextStart + span });
    },
    [commitRange],
  );

  const resetZoom = useCallback((): void => {
    commitRange({ start: min, end: max });
  }, [commitRange, min, max]);

  return useMemo(
    (): UseZoomPanReturn => ({
      range,
      zoom,
      isZoomed: zoom > safeMinZoom + 0.001,
      canZoomIn: domainSpan > 0 && zoom < safeMaxZoom - 0.001,
      canZoomOut: domainSpan > 0 && zoom > safeMinZoom + 0.001,
      valueToPx,
      pxToValue,
      valueToPercent,
      isVisible,
      isRangeVisible,
      setRange: commitRange,
      zoomTo,
      zoomIn,
      zoomOut,
      panBy,
      panByPx,
      zoomToRange,
      scrollToValue,
      resetZoom,
    }),
    [
      range,
      zoom,
      safeMinZoom,
      safeMaxZoom,
      domainSpan,
      valueToPx,
      pxToValue,
      valueToPercent,
      isVisible,
      isRangeVisible,
      commitRange,
      zoomTo,
      zoomIn,
      zoomOut,
      panBy,
      panByPx,
      zoomToRange,
      scrollToValue,
      resetZoom,
    ],
  );
}

'use client';

import { useMemo } from 'react';

export interface TimelineItemLike {
  readonly id: string;
  readonly time: number;
  readonly endTime?: number;
}

export interface TimelineSingleEntry<T extends TimelineItemLike> {
  readonly type: 'single';
  readonly id: string;
  readonly item: T;
  readonly time: number;
  readonly positionPercent: number;
}

export interface TimelineClusterEntry<T extends TimelineItemLike> {
  readonly type: 'cluster';
  readonly id: string;
  readonly items: readonly T[];
  readonly time: number;
  readonly minTime: number;
  readonly maxTime: number;
  readonly positionPercent: number;
}

export type TimelineClusterResult<T extends TimelineItemLike> =
  | TimelineSingleEntry<T>
  | TimelineClusterEntry<T>;

export interface ClusterTimelineOptions {
  /** Start of the visible timeline window. */
  viewStart: number;
  /** End of the visible timeline window. */
  viewEnd: number;
  /** Viewport width in CSS pixels. */
  viewportWidth: number;
  /**
   * Minimum horizontal pixel separation before adjacent items collapse into a cluster.
   * @default 24
   */
  minDistancePx?: number;
  /**
   * Extra pixel margin outside the viewport to keep nearby markers mounted.
   * @default 24
   */
  overscanPx?: number;
  /**
   * Whether the horizontal axis is right-to-left.
   * @default false
   */
  rtl?: boolean;
}

/**
 * Groups timed items that would visually overlap within `minDistancePx` at the current
 * zoom level and viewport width. Pure function suitable for server or client computation.
 */
export function clusterTimelineItems<T extends TimelineItemLike>(
  items: readonly T[],
  options: ClusterTimelineOptions,
): readonly TimelineClusterResult<T>[] {
  const {
    viewStart,
    viewEnd,
    viewportWidth,
    minDistancePx = 24,
    overscanPx = 24,
    rtl = false,
  } = options;

  const span = viewEnd - viewStart;
  if (
    items.length === 0 ||
    !Number.isFinite(viewStart) ||
    !Number.isFinite(viewEnd) ||
    !Number.isFinite(span) ||
    span <= 0
  ) {
    return [];
  }

  const effectiveWidth = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1000;
  const safeOverscanPx = Number.isFinite(overscanPx) ? Math.max(0, overscanPx) : 0;
  const safeMinDistancePx = Number.isFinite(minDistancePx) ? Math.max(0, minDistancePx) : 0;
  const overscanTime = (safeOverscanPx / effectiveWidth) * span;
  const lo = viewStart - overscanTime;
  const hi = viewEnd + overscanTime;

  const visible: T[] = [];
  for (const item of items) {
    if (Number.isFinite(item.time) && item.time >= lo && item.time <= hi) {
      visible.push(item);
    }
  }

  if (visible.length === 0) {
    return [];
  }

  visible.sort((a, b) => a.time - b.time);

  const toPercent = (time: number): number => {
    const ratio = (time - viewStart) / span;
    return (rtl ? 1 - ratio : ratio) * 100;
  };

  const timeThreshold = safeMinDistancePx > 0 ? (safeMinDistancePx / effectiveWidth) * span : 0;

  const results: TimelineClusterResult<T>[] = [];
  let group: T[] = [visible[0]];
  let groupAnchorTime = visible[0].time;

  const flushGroup = (): void => {
    if (group.length === 1) {
      const only = group[0];
      results.push({
        type: 'single',
        id: only.id,
        item: only,
        time: only.time,
        positionPercent: toPercent(only.time),
      });
      return;
    }

    let sum = 0;
    for (const entry of group) {
      sum += entry.time;
    }
    const meanTime = sum / group.length;
    const minTime = group[0].time;
    const maxTime = group[group.length - 1].time;

    results.push({
      type: 'cluster',
      id: `cluster:${group[0].id}:${group.length}`,
      items: group,
      time: meanTime,
      minTime,
      maxTime,
      positionPercent: toPercent(meanTime),
    });
  };

  for (let i = 1; i < visible.length; i++) {
    const next = visible[i];
    if (timeThreshold > 0 && next.time - groupAnchorTime <= timeThreshold) {
      group.push(next);
    } else {
      flushGroup();
      group = [next];
      groupAnchorTime = next.time;
    }
  }
  flushGroup();

  return results;
}

/**
 * Finds the active timed item at `currentTime` using binary search on `items`
 * (sorted ascending by `time`).
 *
 * - For range items (`endTime !== undefined`), matches when `time <= currentTime <= endTime`.
 * - For point items, matches the latest item within `[time, time + tolerance]`, or the
 *   closest item within `tolerance` when `tolerance > 0`.
 */
export function findActiveTimelineItem<T extends TimelineItemLike>(
  sortedItems: readonly T[],
  currentTime: number,
  tolerance = 0.5,
): T | null {
  if (sortedItems.length === 0 || !Number.isFinite(currentTime)) {
    return null;
  }

  const safeTolerance = Number.isFinite(tolerance) ? Math.max(0, tolerance) : 0;

  // First check range items covering currentTime (scan around binary-search insertion point)
  let lo = 0;
  let hi = sortedItems.length - 1;
  let candidateIdx = -1;

  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (sortedItems[mid].time <= currentTime) {
      candidateIdx = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  // Check if any item starting at or before currentTime has an endTime covering currentTime
  if (candidateIdx >= 0) {
    for (let i = candidateIdx; i >= 0; i--) {
      const item = sortedItems[i];
      if (item.endTime !== undefined && currentTime <= item.endTime) {
        return item;
      }
      if (item.endTime === undefined && currentTime - item.time <= safeTolerance) {
        return item;
      }
    }
  }

  // Fallback: check upcoming point items within tolerance before their timestamp
  for (let i = candidateIdx + 1; i < sortedItems.length; i++) {
    const next = sortedItems[i];
    if (next.time - currentTime > safeTolerance) {
      break;
    }
    if (next.endTime === undefined) {
      return next;
    }
  }

  return null;
}

/**
 * Memoized React hook for clustering timeline items at the current viewport zoom/pan state.
 */
export function useTimelineClusters<T extends TimelineItemLike>(
  items: readonly T[],
  options: ClusterTimelineOptions,
): readonly TimelineClusterResult<T>[] {
  const { viewStart, viewEnd, viewportWidth, minDistancePx, overscanPx, rtl } = options;

  return useMemo(
    (): readonly TimelineClusterResult<T>[] =>
      clusterTimelineItems(items, {
        viewStart,
        viewEnd,
        viewportWidth,
        minDistancePx,
        overscanPx,
        rtl,
      }),
    [items, viewStart, viewEnd, viewportWidth, minDistancePx, overscanPx, rtl],
  );
}

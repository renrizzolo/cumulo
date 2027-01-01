'use client';

import { useMemo } from 'react';

export interface TimelineLaneItem {
  readonly id: string;
  readonly start: number;
  readonly end: number;
}

export interface PackedTimelineLaneItem<T extends TimelineLaneItem> {
  readonly item: T;
  /** Zero-based row index assigned to avoid overlap with other items on the same lane. */
  readonly lane: number;
  /** Normalized start (`Math.min(item.start, item.end)`). */
  readonly start: number;
  /** Normalized end (`Math.max(item.start, item.end)`). */
  readonly end: number;
}

export interface TimelineLanesOptions {
  /**
   * Minimum gap in domain units (e.g. seconds) required between two consecutive
   * items on the same lane before placing the next item on a new row.
   * @default 0
   */
  minGap?: number;
}

export interface TimelineLanesResult<T extends TimelineLaneItem> {
  readonly items: readonly PackedTimelineLaneItem<T>[];
  readonly laneCount: number;
}

/**
 * Pure greedy interval-graph lane packer (calendar-style timeline layout).
 *
 * Sorts items by start ascending (ties broken by longer span first) and places
 * each item in the first row whose previous item ended at or before `start - minGap`.
 */
export function packTimelineLanes<T extends TimelineLaneItem>(
  items: readonly T[],
  options: TimelineLanesOptions = {},
): TimelineLanesResult<T> {
  if (items.length === 0) {
    return { items: [], laneCount: 0 };
  }

  const minGap = Math.max(0, Number.isFinite(options.minGap) ? (options.minGap ?? 0) : 0);

  const normalized = items.map((item) => {
    const start = Math.min(item.start, item.end);
    const end = Math.max(item.start, item.end);
    return { item, start, end };
  });

  normalized.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    const durA = a.end - a.start;
    const durB = b.end - b.start;
    if (durA !== durB) return durB - durA;
    return a.item.id.localeCompare(b.item.id);
  });

  const laneEnds: number[] = [];
  const packed: PackedTimelineLaneItem<T>[] = [];

  for (const entry of normalized) {
    let assignedLane = -1;
    for (let i = 0; i < laneEnds.length; i++) {
      if (entry.start >= laneEnds[i] + minGap) {
        assignedLane = i;
        laneEnds[i] = entry.end;
        break;
      }
    }
    if (assignedLane === -1) {
      assignedLane = laneEnds.length;
      laneEnds.push(entry.end);
    }
    packed.push({
      item: entry.item,
      lane: assignedLane,
      start: entry.start,
      end: entry.end,
    });
  }

  return {
    items: packed,
    laneCount: laneEnds.length,
  };
}

/**
 * Memoized React hook wrapping `packTimelineLanes` for calendar-style multi-row
 * timeline region layout where overlapping intervals stack onto new rows.
 */
export function useTimelineLanes<T extends TimelineLaneItem>(
  items: readonly T[],
  options: TimelineLanesOptions = {},
): TimelineLanesResult<T> {
  const { minGap = 0 } = options;
  return useMemo(
    (): TimelineLanesResult<T> => packTimelineLanes(items, { minGap }),
    [items, minGap],
  );
}

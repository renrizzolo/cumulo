'use client';

import { useState } from 'react';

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
  /**
   * Optional previous lane assignments keyed by item `id`. When provided,
   * unchanged items stay in their existing lane whenever possible instead of
   * re-packing the entire layout from scratch.
   */
  previousLanes?: ReadonlyMap<string, number>;
  /**
   * Optional set of item `id`s whose positions changed since the previous pack.
   * Unchanged items get priority to keep their existing lane when a moved item collides.
   */
  changedIds?: ReadonlySet<string>;
}

export interface UseTimelineLanesOptions extends Omit<
  TimelineLanesOptions,
  'previousLanes' | 'changedIds'
> {
  /**
   * Preserves lane assignments for unmoved items across updates so dragging or
   * resizing one item does not unnecessarily rearrange every other row.
   * @default true
   */
  stable?: boolean;
}

export interface TimelineLanesResult<T extends TimelineLaneItem> {
  readonly items: readonly PackedTimelineLaneItem<T>[];
  readonly laneCount: number;
}

interface NormalizedEntry<T extends TimelineLaneItem> {
  readonly item: T;
  readonly start: number;
  readonly end: number;
}

function compareEntries<T extends TimelineLaneItem>(
  a: NormalizedEntry<T>,
  b: NormalizedEntry<T>,
): number {
  if (a.start !== b.start) return a.start - b.start;
  const durA = a.end - a.start;
  const durB = b.end - b.start;
  if (durA !== durB) return durB - durA;
  return a.item.id.localeCompare(b.item.id);
}

function conflictsWithLane(
  start: number,
  end: number,
  occupied: readonly { start: number; end: number }[] | undefined,
  minGap: number,
): boolean {
  if (!occupied) return false;
  for (const slot of occupied) {
    if (start === end && slot.start === slot.end) {
      if (Math.abs(start - slot.start) < minGap) {
        return true;
      }
      continue;
    }
    if (start === end) {
      if (start >= slot.start - minGap && start < slot.end + minGap) {
        return true;
      }
      continue;
    }
    if (slot.start === slot.end) {
      if (slot.start >= start - minGap && slot.start < end + minGap) {
        return true;
      }
      continue;
    }
    if (start < slot.end + minGap && slot.start < end + minGap) {
      return true;
    }
  }
  return false;
}

function normalizeBounds(start: number, end: number): { start: number; end: number } {
  const safeStart = Number.isFinite(start) ? start : 0;
  const safeEnd = Number.isFinite(end) ? end : safeStart;
  return {
    start: Math.min(safeStart, safeEnd),
    end: Math.max(safeStart, safeEnd),
  };
}

function placeInLane(
  lanes: Map<number, { start: number; end: number }[]>,
  lane: number,
  start: number,
  end: number,
): void {
  const existing = lanes.get(lane);
  if (existing) {
    existing.push({ start, end });
  } else {
    lanes.set(lane, [{ start, end }]);
  }
}

/**
 * Pure interval-graph lane packer (calendar-style timeline layout).
 *
 * Initial layout sorts items by start ascending (ties broken by longer span first)
 * and places each item in the first row whose previous item ended at or before
 * `start - minGap`. When `previousLanes` is provided, unchanged items keep their
 * prior lane whenever possible and empty gap rows are compacted away.
 */
export function packTimelineLanes<T extends TimelineLaneItem>(
  items: readonly T[],
  options: TimelineLanesOptions = {},
): TimelineLanesResult<T> {
  if (items.length === 0) {
    return { items: [], laneCount: 0 };
  }

  const minGap = Math.max(0, Number.isFinite(options.minGap) ? (options.minGap ?? 0) : 0);
  const { previousLanes, changedIds } = options;

  const normalized: NormalizedEntry<T>[] = items.map((item) => {
    const { start, end } = normalizeBounds(item.start, item.end);
    return { item, start, end };
  });

  if (!previousLanes || previousLanes.size === 0) {
    normalized.sort(compareEntries);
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

    return { items: packed, laneCount: laneEnds.length };
  }

  // Sticky packing:
  // 1) Unchanged items with a previous lane get first claim on their existing lane.
  // 2) Moved/new/colliding items try their own previous lane first, then lowest free lane.
  // 3) Empty gap lanes are compacted while preserving relative row order.
  const occupied = new Map<number, { start: number; end: number }[]>();
  const assigned = new Map<string, number>();
  const unchanged: NormalizedEntry<T>[] = [];
  const remaining: NormalizedEntry<T>[] = [];

  for (const entry of normalized) {
    const prevLane = previousLanes.get(entry.item.id);
    const isChanged = changedIds?.has(entry.item.id) ?? false;
    if (prevLane !== undefined && !isChanged) {
      unchanged.push(entry);
    } else {
      remaining.push(entry);
    }
  }

  unchanged.sort((a, b) => {
    const laneA = previousLanes.get(a.item.id) ?? 0;
    const laneB = previousLanes.get(b.item.id) ?? 0;
    if (laneA !== laneB) return laneA - laneB;
    return compareEntries(a, b);
  });

  for (const entry of unchanged) {
    const prevLane = previousLanes.get(entry.item.id);
    if (
      prevLane !== undefined &&
      !conflictsWithLane(entry.start, entry.end, occupied.get(prevLane), minGap)
    ) {
      placeInLane(occupied, prevLane, entry.start, entry.end);
      assigned.set(entry.item.id, prevLane);
    } else {
      remaining.push(entry);
    }
  }

  remaining.sort(compareEntries);

  for (const entry of remaining) {
    const prevLane = previousLanes.get(entry.item.id);
    if (
      prevLane !== undefined &&
      occupied.has(prevLane) &&
      !conflictsWithLane(entry.start, entry.end, occupied.get(prevLane), minGap)
    ) {
      placeInLane(occupied, prevLane, entry.start, entry.end);
      assigned.set(entry.item.id, prevLane);
      continue;
    }

    let lane = 0;
    while (conflictsWithLane(entry.start, entry.end, occupied.get(lane), minGap)) {
      lane += 1;
    }
    placeInLane(occupied, lane, entry.start, entry.end);
    assigned.set(entry.item.id, lane);
  }

  const usedLanes = Array.from(occupied.keys()).toSorted((a, b) => a - b);
  const compactMap = new Map<number, number>();
  for (let i = 0; i < usedLanes.length; i++) {
    compactMap.set(usedLanes[i], i);
  }

  normalized.sort(compareEntries);
  const packed: PackedTimelineLaneItem<T>[] = normalized.map((entry) => ({
    item: entry.item,
    lane: compactMap.get(assigned.get(entry.item.id) ?? 0) ?? 0,
    start: entry.start,
    end: entry.end,
  }));

  return {
    items: packed,
    laneCount: usedLanes.length,
  };
}

/**
 * Memoized React hook wrapping `packTimelineLanes` for calendar-style multi-row
 * timeline region layout where overlapping intervals stack onto new rows.
 *
 * By default (`stable: true`), unmoved items keep their previous lane when
 * another item is moved or resized.
 */
export function useTimelineLanes<T extends TimelineLaneItem>(
  items: readonly T[],
  options: UseTimelineLanesOptions = {},
): TimelineLanesResult<T> {
  const { minGap = 0, stable = true } = options;
  const safeMinGap = Math.max(0, Number.isFinite(minGap) ? minGap : 0);

  const [cache, setCache] = useState<{
    items: readonly T[];
    minGap: number;
    stable: boolean;
    result: TimelineLanesResult<T>;
  }>(() => ({
    items,
    minGap: safeMinGap,
    stable,
    result: packTimelineLanes(items, { minGap: safeMinGap }),
  }));

  if (cache.items !== items || cache.minGap !== safeMinGap || cache.stable !== stable) {
    let nextResult: TimelineLanesResult<T>;
    if (!stable) {
      nextResult = packTimelineLanes(items, { minGap: safeMinGap });
    } else {
      const previousLanes = new Map<string, number>();
      const prevRanges = new Map<string, { start: number; end: number }>();
      for (const entry of cache.result.items) {
        previousLanes.set(entry.item.id, entry.lane);
        prevRanges.set(entry.item.id, { start: entry.start, end: entry.end });
      }
      const changedIds = new Set<string>();
      for (const item of items) {
        const { start, end } = normalizeBounds(item.start, item.end);
        const prevRange = prevRanges.get(item.id);
        if (
          !prevRange ||
          Math.abs(prevRange.start - start) > 1e-9 ||
          Math.abs(prevRange.end - end) > 1e-9
        ) {
          changedIds.add(item.id);
        }
      }
      nextResult = packTimelineLanes(items, { minGap: safeMinGap, previousLanes, changedIds });
    }
    setCache({ items, minGap: safeMinGap, stable, result: nextResult });
    return nextResult;
  }

  return cache.result;
}

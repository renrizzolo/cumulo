import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { packTimelineLanes, useTimelineLanes, type TimelineLaneItem } from './useTimelineLanes.js';

describe('useTimelineLanes', () => {
  it('places non-overlapping intervals on a single lane', () => {
    const items: TimelineLaneItem[] = [
      { id: 'a', start: 0, end: 5 },
      { id: 'b', start: 5, end: 10 },
      { id: 'c', start: 12, end: 15 },
    ];

    const result = packTimelineLanes(items);
    expect(result.laneCount).toBe(1);
    expect(result.items.map((entry) => [entry.item.id, entry.lane])).toEqual([
      ['a', 0],
      ['b', 0],
      ['c', 0],
    ]);
  });

  it('stacks overlapping intervals onto new lanes like a calendar timeline', () => {
    const items: TimelineLaneItem[] = [
      { id: 'r1', start: 2, end: 10 },
      { id: 'r2', start: 4, end: 8 },
      { id: 'r3', start: 6, end: 12 },
      { id: 'r4', start: 9, end: 14 },
    ];

    const { result } = renderHook(() => useTimelineLanes(items));
    expect(result.current.laneCount).toBe(3);

    const laneById = Object.fromEntries(result.current.items.map((e) => [e.item.id, e.lane]));
    expect(laneById.r1).toBe(0);
    expect(laneById.r2).toBe(1);
    expect(laneById.r3).toBe(2);
    // r4 starts at 9, after r2 ended at 8, so it reuses lane 1
    expect(laneById.r4).toBe(1);
  });

  it('respects minGap when packing adjacent intervals', () => {
    const items: TimelineLaneItem[] = [
      { id: 'a', start: 0, end: 5 },
      { id: 'b', start: 5.5, end: 10 },
    ];

    expect(packTimelineLanes(items, { minGap: 0 }).laneCount).toBe(1);
    expect(packTimelineLanes(items, { minGap: 1 }).laneCount).toBe(2);
  });

  it('keeps unmoved items in their previous lanes when one item moves (stable default)', () => {
    const initial: TimelineLaneItem[] = [
      { id: 'a', start: 1, end: 11 },
      { id: 'b', start: 4, end: 15 },
      { id: 'c', start: 7, end: 19 },
      { id: 'd', start: 12, end: 26 },
    ];

    const { result, rerender } = renderHook(
      ({ items, stable }: { items: TimelineLaneItem[]; stable?: boolean }) =>
        useTimelineLanes(items, { minGap: 0.4, stable }),
      { initialProps: { items: initial, stable: true } },
    );

    const before = Object.fromEntries(result.current.items.map((e) => [e.item.id, e.lane]));
    expect(before).toEqual({ a: 0, b: 1, c: 2, d: 0 });

    // Move `a` slightly right so it collides with `d` (12..26).
    // Unchanged items b, c, d must keep lanes 1, 2, 0; only `a` moves.
    const moved: TimelineLaneItem[] = [
      { id: 'a', start: 2, end: 12 },
      { id: 'b', start: 4, end: 15 },
      { id: 'c', start: 7, end: 19 },
      { id: 'd', start: 12, end: 26 },
    ];

    rerender({ items: moved, stable: true });
    const after = Object.fromEntries(result.current.items.map((e) => [e.item.id, e.lane]));
    expect(after.b).toBe(1);
    expect(after.c).toBe(2);
    expect(after.d).toBe(0);
    expect(after.a).toBe(3);

    // Move `a` back to free space on lane 0: lane 3 compacts away, others still stay put
    rerender({ items: initial, stable: true });
    const restored = Object.fromEntries(result.current.items.map((e) => [e.item.id, e.lane]));
    expect(restored).toEqual({ a: 0, b: 1, c: 2, d: 0 });
    expect(result.current.laneCount).toBe(3);
  });

  it('compacts empty gap lanes while preserving relative row order', () => {
    const items: TimelineLaneItem[] = [
      { id: 'a', start: 0, end: 5 },
      { id: 'c', start: 2, end: 7 },
    ];
    const previousLanes = new Map<string, number>([
      ['a', 0],
      ['c', 2],
    ]);

    const result = packTimelineLanes(items, { previousLanes, changedIds: new Set() });
    expect(result.laneCount).toBe(2);
    expect(Object.fromEntries(result.items.map((e) => [e.item.id, e.lane]))).toEqual({
      a: 0,
      c: 1,
    });
  });
});

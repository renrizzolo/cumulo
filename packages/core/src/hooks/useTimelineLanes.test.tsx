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
});

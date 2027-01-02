import { describe, expect, it } from 'vitest';

import { clusterTimelineItems, findActiveTimelineItem } from './useTimelineClusters.js';

describe('clusterTimelineItems', () => {
  const items = [
    { id: 'c1', time: 10 },
    { id: 'c2', time: 11 },
    { id: 'c3', time: 50 },
    { id: 'c4', time: 90 },
  ];

  it('clusters items within minDistancePx when zoomed out and separates them when zoomed in', () => {
    // Full 0..100 over 500px => 5px per second. c1 (10s) and c2 (11s) are 5px apart (< 24px).
    const zoomedOut = clusterTimelineItems(items, {
      viewStart: 0,
      viewEnd: 100,
      viewportWidth: 500,
      minDistancePx: 24,
    });

    expect(zoomedOut).toHaveLength(3);
    expect(zoomedOut[0].type).toBe('cluster');
    if (zoomedOut[0].type === 'cluster') {
      expect(zoomedOut[0].items.map((i) => i.id)).toEqual(['c1', 'c2']);
      expect(zoomedOut[0].time).toBeCloseTo(10.5);
    }
    expect(zoomedOut[1].type).toBe('single');
    expect(zoomedOut[2].type).toBe('single');

    // Zoomed in to 5..15 over 500px => 50px per second. c1 and c2 are 50px apart (> 24px).
    const zoomedIn = clusterTimelineItems(items, {
      viewStart: 5,
      viewEnd: 15,
      viewportWidth: 500,
      minDistancePx: 24,
    });

    expect(zoomedIn).toHaveLength(2);
    expect(zoomedIn[0].type).toBe('single');
    expect(zoomedIn[1].type).toBe('single');
  });
});

describe('findActiveTimelineItem', () => {
  it('finds point and range items matching currentTime', () => {
    const items = [
      { id: 'p1', time: 5 },
      { id: 'r1', time: 10, endTime: 20 },
      { id: 'p2', time: 30 },
    ];

    expect(findActiveTimelineItem(items, 5.2, 0.5)?.id).toBe('p1');
    expect(findActiveTimelineItem(items, 15, 0.5)?.id).toBe('r1');
    expect(findActiveTimelineItem(items, 25, 0.5)).toBeNull();
    expect(findActiveTimelineItem(items, 29.7, 0.5)?.id).toBe('p2');
  });
});

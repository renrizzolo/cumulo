import '@testing-library/jest-dom/vitest';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { clampViewRange, useZoomPan } from './useZoomPan.js';

describe('clampViewRange', () => {
  it('clamps range within domain bounds and zoom limits', () => {
    expect(clampViewRange({ start: -10, end: 200 }, 0, 100, 1, 10)).toEqual({
      start: 0,
      end: 100,
    });

    // Span smaller than minVisibleSpan (100 / 10 = 10) expands to 10
    expect(clampViewRange({ start: 50, end: 52 }, 0, 100, 1, 10)).toEqual({
      start: 50,
      end: 60,
    });

    // Shifts left if expanding past max
    expect(clampViewRange({ start: 96, end: 98 }, 0, 100, 1, 10)).toEqual({
      start: 90,
      end: 100,
    });
  });
});

describe('useZoomPan', () => {
  it('converts between domain values, percentages, and pixels (LTR and RTL)', () => {
    const { result, rerender } = renderHook(
      ({ rtl }: { rtl: boolean }) =>
        useZoomPan({
          max: 100,
          defaultRange: { start: 20, end: 70 },
          viewportWidth: 500,
          rtl,
        }),
      { initialProps: { rtl: false } },
    );

    expect(result.current.zoom).toBeCloseTo(2);
    expect(result.current.valueToPercent(45)).toBeCloseTo(50);
    expect(result.current.valueToPx(45)).toBeCloseTo(250);
    expect(result.current.pxToValue(250)).toBeCloseTo(45);

    rerender({ rtl: true });
    expect(result.current.valueToPercent(20)).toBeCloseTo(100);
    expect(result.current.valueToPx(70)).toBeCloseTo(0);
    expect(result.current.pxToValue(0)).toBeCloseTo(70);
  });

  it('zooms around an anchor value so the anchor stays at the same viewport ratio', () => {
    const { result } = renderHook(() =>
      useZoomPan({
        max: 100,
        viewportWidth: 1000,
      }),
    );

    // Anchor at 25 (25% across viewport)
    act(() => {
      result.current.zoomTo(2, 25);
    });

    // Visible span is now 50, and 25 should still be at 25% of viewport
    expect(result.current.range.end - result.current.range.start).toBeCloseTo(50);
    expect(result.current.valueToPercent(25)).toBeCloseTo(25);
  });

  it('pans, scrolls to value, and resets zoom', () => {
    const onRangeChange = vi.fn();
    const { result } = renderHook(() =>
      useZoomPan({
        max: 100,
        defaultRange: { start: 0, end: 20 },
        viewportWidth: 200,
        onRangeChange,
      }),
    );

    act(() => {
      result.current.panBy(10);
    });
    expect(result.current.range).toEqual({ start: 10, end: 30 });

    act(() => {
      result.current.scrollToValue(80, 'center');
    });
    expect(result.current.range).toEqual({ start: 70, end: 90 });

    act(() => {
      result.current.resetZoom();
    });
    expect(result.current.range).toEqual({ start: 0, end: 100 });
    expect(result.current.isZoomed).toBe(false);
    expect(onRangeChange).toHaveBeenCalledTimes(3);
  });

  it('expands full-span uncontrolled range when async duration arrives', () => {
    const { result, rerender } = renderHook(
      ({ max }: { max: number }) => useZoomPan({ max, viewportWidth: 400 }),
      { initialProps: { max: 0 } },
    );

    expect(result.current.range).toEqual({ start: 0, end: 0 });
    rerender({ max: 120 });
    expect(result.current.range).toEqual({ start: 0, end: 120 });
  });
});

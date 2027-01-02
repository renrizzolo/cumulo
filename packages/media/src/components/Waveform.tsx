'use client';

import { useOptionalTimeline } from '@cumulo/core/components/Timeline';
import { vars } from '@cumulo/core/contract';
import type { ElementProps } from '@cumulo/core/ElementProps';
import { createSharedResizeObserver } from '@cumulo/core/hooks/useAppFrame';
import { useIsomorphicLayoutEffect } from '@cumulo/core/hooks/useIsomorphicLayoutEffect';
import { useMergeRefs } from '@cumulo/core/hooks/useMergeRefs';
import {
  createTheme,
  createThemeContract,
  cx,
  recipe,
  style,
  type RecipeVariants,
} from '@cumulo/css';
import React, { useCallback, useEffect, useRef } from 'react';

import type { TimeRange } from '../engine/types.js';
import { selectPeakLevel, type PeakPyramid } from '../waveform/peaks.js';
import { useOptionalMedia } from './Media.js';

const EMPTY_BUFFERED: readonly TimeRange[] = [];
const sharedWaveformResizeObserver = createSharedResizeObserver();

export const waveformContract = createThemeContract(
  {
    color: {
      played: null,
      unplayed: null,
      hoverUnplayed: null,
      hoverPlayed: null,
      buffered: null,
      centerLine: null,
    },
    height: null,
  },
  'waveform',
);

const waveformTheme = createTheme(
  waveformContract,
  {
    color: {
      played: vars.primary['600'],
      unplayed: vars.grey['300'],
      hoverUnplayed: vars.grey['500'],
      hoverPlayed: vars.primary['700'],
      buffered: vars.grey['400'],
      centerLine: vars.border,
    },
    height: `calc(${vars.size.xl} * 1.75)`,
  },
  { layer: 'components' },
);

const waveformContainerRecipe = recipe(
  {
    layer: 'components',
    base: {
      position: 'relative',
      width: '100%',
      height: '100%',
      minHeight: waveformContract.height,
      alignSelf: 'stretch',
      overflow: 'hidden',
      contentVisibility: 'auto',
      containIntrinsicSize: `auto none auto ${waveformContract.height}`,
    },
    variants: {
      size: {
        sm: {
          ...waveformContract.$set({ height: vars.size.lg }),
          height: waveformContract.height,
          minHeight: 0,
          alignSelf: 'center',
        },
        md: {
          ...waveformContract.$set({ height: `calc(${vars.size.xl} * 1.75)` }),
          height: waveformContract.height,
          minHeight: 0,
          alignSelf: 'center',
        },
        lg: {
          ...waveformContract.$set({ height: `calc(${vars.size.xl} * 2.25)` }),
          height: waveformContract.height,
          minHeight: 0,
          alignSelf: 'center',
        },
      },
    },
  },
  'waveform-container',
);

export type WaveformVariants = RecipeVariants<typeof waveformContainerRecipe>;

const waveformCanvasStyle = style(
  {
    display: 'block',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
  },
  { prefix: 'waveform-canvas', layer: 'components' },
);

// Hidden color probe elements so canvas reads resolved CSS token values across themes & light-dark()
const colorProbeStyle = style(
  {
    position: 'absolute',
    width: 0,
    height: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
    visibility: 'hidden',
  },
  { prefix: 'waveform-probe', layer: 'components' },
);

const playedProbeStyle = style(
  { color: waveformContract.color.played },
  { prefix: 'waveform-probe-played', layer: 'components' },
);

const unplayedProbeStyle = style(
  { color: waveformContract.color.unplayed },
  { prefix: 'waveform-probe-unplayed', layer: 'components' },
);

const hoverUnplayedProbeStyle = style(
  { color: waveformContract.color.hoverUnplayed },
  { prefix: 'waveform-probe-hover-unplayed', layer: 'components' },
);

const hoverPlayedProbeStyle = style(
  { color: waveformContract.color.hoverPlayed },
  { prefix: 'waveform-probe-hover-played', layer: 'components' },
);

const bufferedProbeStyle = style(
  { color: waveformContract.color.buffered },
  { prefix: 'waveform-probe-buffered', layer: 'components' },
);

const centerLineProbeStyle = style(
  { color: waveformContract.color.centerLine },
  { prefix: 'waveform-probe-center', layer: 'components' },
);

export type WaveformRenderVariant = 'bars' | 'mirror';

export interface WaveformProps extends ElementProps<HTMLDivElement>, WaveformVariants {
  /** Precomputed or extracted multi-resolution `PeakPyramid`. */
  peaks: PeakPyramid | null;
  /**
   * Visual rendering style.
   * - `'bars'`: crisp rounded vertical bars with gap
   * - `'mirror'`: continuous filled min/max waveform envelope
   * @default 'bars'
   */
  variant?: WaveformRenderVariant;
  /** Bar width in CSS pixels when `variant="bars"`. @default 2 */
  barWidth?: number;
  /** Gap between bars in CSS pixels when `variant="bars"`. @default 2 */
  barGap?: number;
  /** Corner radius for bars in CSS pixels when `variant="bars"`. @default 1 */
  barRadius?: number;
  /** Optional explicit duration (defaults to `Timeline` or `Media` context, then `peaks.duration`). */
  duration?: number;
  /** Optional explicit current time (defaults to `Media` or `Timeline` context). */
  currentTime?: number;
  /** Optional explicit visible window start (defaults to `Timeline` context or `0`). */
  viewStart?: number;
  /** Optional explicit visible window end (defaults to `Timeline` context or `duration`). */
  viewEnd?: number;
  /** Optional explicit buffered ranges (defaults to `Media` context). */
  buffered?: readonly TimeRange[];
}

interface ResolvedColors {
  played: string;
  unplayed: string;
  hoverUnplayed: string;
  hoverPlayed: string;
  buffered: string;
  centerLine: string;
}

function drawRoundedBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  if (r <= 0 || typeof ctx.roundRect !== 'function') {
    ctx.fillRect(x, y, width, height);
    return;
  }
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, r);
  ctx.fill();
}

/**
 * High-DPI `<canvas>` waveform primitive styled with Cumulo theme tokens.
 *
 * Automatically integrates with `Timeline.Root` (for zoomed/panned `[viewStart, viewEnd]`,
 * scrub preview, and hover preview) and `Media.Root` (for 60fps imperative playback progress
 * without React re-renders). Pauses rendering when scrolled off-screen via
 * `content-visibility: auto` + `contentvisibilityautostatechange` (with `IntersectionObserver` fallback).
 */
export function Waveform({
  peaks,
  variant = 'bars',
  size,
  barWidth = 2,
  barGap = 2,
  barRadius = 1,
  duration: propDuration,
  currentTime: propCurrentTime,
  viewStart: propViewStart,
  viewEnd: propViewEnd,
  buffered: propBuffered,
  className,
  ref,
  ...props
}: WaveformProps): React.ReactElement {
  const timeline = useOptionalTimeline();
  const media = useOptionalMedia();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playedProbeRef = useRef<HTMLSpanElement | null>(null);
  const unplayedProbeRef = useRef<HTMLSpanElement | null>(null);
  const hoverUnplayedProbeRef = useRef<HTMLSpanElement | null>(null);
  const hoverPlayedProbeRef = useRef<HTMLSpanElement | null>(null);
  const bufferedProbeRef = useRef<HTMLSpanElement | null>(null);
  const centerLineProbeRef = useRef<HTMLSpanElement | null>(null);
  const mergedRef = useMergeRefs(ref, containerRef);

  const duration =
    propDuration ?? timeline?.duration ?? media?.state.duration ?? peaks?.duration ?? 0;
  const viewStart = propViewStart ?? timeline?.range.start ?? 0;
  const viewEnd = propViewEnd ?? timeline?.range.end ?? duration;
  const buffered = propBuffered ?? media?.state.buffered ?? EMPTY_BUFFERED;
  const rtl = timeline?.rtl ?? false;

  const isOffscreenRef = useRef(false);
  const currentTimeRef = useRef(
    propCurrentTime ?? timeline?.getCurrentTime() ?? media?.getCurrentTime() ?? 0,
  );
  const hoverTimeRef = useRef<number | null>(timeline?.getHoverTime() ?? null);
  const colorsRef = useRef<ResolvedColors>({
    played: 'currentColor',
    unplayed: 'currentColor',
    hoverUnplayed: 'currentColor',
    hoverPlayed: 'currentColor',
    buffered: 'currentColor',
    centerLine: 'currentColor',
  });
  const rafRef = useRef<number | null>(null);

  const readThemeColors = useCallback((): void => {
    if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return;
    const read = (el: HTMLSpanElement | null, fallback: string): string => {
      if (!el) return fallback;
      const c = window.getComputedStyle(el).color;
      return c || fallback;
    };
    colorsRef.current = {
      played: read(playedProbeRef.current, 'currentColor'),
      unplayed: read(unplayedProbeRef.current, 'currentColor'),
      hoverUnplayed: read(hoverUnplayedProbeRef.current, 'currentColor'),
      hoverPlayed: read(hoverPlayedProbeRef.current, 'currentColor'),
      buffered: read(bufferedProbeRef.current, 'currentColor'),
      centerLine: read(centerLineProbeRef.current, 'currentColor'),
    };
  }, []);

  const drawNow = useCallback((): void => {
    if (isOffscreenRef.current) return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const width = Math.floor(rect.width);
    const height = Math.floor(rect.height);
    if (width <= 0 || height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const backingW = Math.floor(width * dpr);
    const backingH = Math.floor(height * dpr);
    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);
    if (rtl) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }

    const colors = colorsRef.current;
    const verticalPadding = Math.min(16, Math.floor(height * 0.14));
    const midY = height / 2;
    const maxHalfHeight = Math.max(2, midY - verticalPadding);
    const visibleSpan = viewEnd - viewStart;

    // Subtle center baseline
    ctx.fillStyle = colors.centerLine;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, Math.floor(midY), width, 1);
    ctx.globalAlpha = 1;

    if (!peaks || peaks.levels.length === 0 || duration <= 0 || visibleSpan <= 0) {
      ctx.restore();
      return;
    }

    const visibleFraction = Math.min(1, Math.max(1e-4, visibleSpan / duration));
    const currentTime = currentTimeRef.current;
    const playedX = ((currentTime - viewStart) / visibleSpan) * width;
    const hoverTime = hoverTimeRef.current;
    const hoverX = hoverTime !== null ? ((hoverTime - viewStart) / visibleSpan) * width : null;

    const isBufferedTime = (time: number): boolean => {
      for (const range of buffered) {
        if (time >= range.start && time <= range.end) return true;
      }
      return false;
    };

    if (variant === 'bars') {
      const safeBarWidth = Math.max(1, Number.isFinite(barWidth) ? barWidth : 2);
      const safeBarGap = Math.max(0, Number.isFinite(barGap) ? barGap : 2);
      const safeBarRadius = Math.max(0, Number.isFinite(barRadius) ? barRadius : 1);
      const step = Math.max(1, safeBarWidth + safeBarGap);
      const columnCount = Math.max(1, Math.floor(width / step));
      const level = selectPeakLevel(peaks, visibleFraction, columnCount);
      if (level.length === 0) {
        ctx.restore();
        return;
      }

      const startNorm = Math.max(0, Math.min(1, viewStart / duration));
      const endNorm = Math.max(startNorm, Math.min(1, viewEnd / duration));
      const startBucket = startNorm * level.length;
      const bucketSpan = (endNorm - startNorm) * level.length;

      for (let col = 0; col < columnCount; col++) {
        const bStart = Math.floor(startBucket + (col / columnCount) * bucketSpan);
        const bEnd = Math.min(
          level.length,
          Math.max(bStart + 1, Math.floor(startBucket + ((col + 1) / columnCount) * bucketSpan)),
        );

        let maxAmp = 0;
        for (let b = bStart; b < bEnd; b++) {
          const minV = Math.abs(level.data[b * 2]);
          const maxV = Math.abs(level.data[b * 2 + 1]);
          const amp = minV > maxV ? minV : maxV;
          if (amp > maxAmp) maxAmp = amp;
        }

        const x = col * step;
        const barRight = x + safeBarWidth;
        const barH = Math.max(2, maxAmp * maxHalfHeight * 2);
        const y = midY - barH / 2;
        const colTime = viewStart + ((col + 0.5) / columnCount) * visibleSpan;

        if (hoverX !== null && hoverX > playedX && barRight > playedX && x < hoverX) {
          // Hovering to the right of the played cursor: grey highlight
          ctx.fillStyle = colors.hoverUnplayed;
        } else if (hoverX !== null && hoverX < playedX && barRight > hoverX && x < playedX) {
          // Hovering to the left of the played cursor: primary hover tint
          ctx.fillStyle = colors.hoverPlayed;
        } else if (barRight <= playedX) {
          ctx.fillStyle = colors.played;
        } else if (buffered.length > 0 && isBufferedTime(colTime)) {
          ctx.fillStyle = colors.buffered;
        } else {
          ctx.fillStyle = colors.unplayed;
        }

        drawRoundedBar(ctx, x, y, safeBarWidth, barH, safeBarRadius);
      }
    } else {
      // Continuous mirrored envelope
      const level = selectPeakLevel(peaks, visibleFraction, width);
      if (level.length === 0) {
        ctx.restore();
        return;
      }

      const startNorm = Math.max(0, Math.min(1, viewStart / duration));
      const endNorm = Math.max(startNorm, Math.min(1, viewEnd / duration));
      const startBucket = startNorm * level.length;
      const bucketSpan = (endNorm - startNorm) * level.length;

      const drawEnvelope = (fillColor: string, clipStartX: number, clipEndX: number): void => {
        if (clipEndX <= clipStartX) return;
        ctx.save();
        ctx.beginPath();
        ctx.rect(clipStartX, 0, clipEndX - clipStartX, height);
        ctx.clip();

        ctx.beginPath();
        for (let x = 0; x < width; x++) {
          const bIdx = Math.min(
            level.length - 1,
            Math.max(0, Math.floor(startBucket + (x / width) * bucketSpan)),
          );
          const maxV = Math.max(0, level.data[bIdx * 2 + 1]);
          const y = midY - maxV * maxHalfHeight;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let x = width - 1; x >= 0; x--) {
          const bIdx = Math.min(
            level.length - 1,
            Math.max(0, Math.floor(startBucket + (x / width) * bucketSpan)),
          );
          const minV = Math.min(0, level.data[bIdx * 2]);
          const y = midY - minV * maxHalfHeight;
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = fillColor;
        ctx.fill();
        ctx.restore();
      };

      const clampedPlayedX = Math.max(0, Math.min(width, playedX));
      if (hoverX !== null) {
        const clampedHoverX = Math.max(0, Math.min(width, hoverX));
        if (clampedHoverX > clampedPlayedX) {
          drawEnvelope(colors.played, 0, clampedPlayedX);
          drawEnvelope(colors.hoverUnplayed, clampedPlayedX, clampedHoverX);
          drawEnvelope(colors.unplayed, clampedHoverX, width);
        } else {
          drawEnvelope(colors.played, 0, clampedHoverX);
          drawEnvelope(colors.hoverPlayed, clampedHoverX, clampedPlayedX);
          drawEnvelope(colors.unplayed, clampedPlayedX, width);
        }
      } else {
        drawEnvelope(colors.unplayed, clampedPlayedX, width);
        drawEnvelope(colors.played, 0, clampedPlayedX);
      }
    }

    ctx.restore();
  }, [peaks, variant, barWidth, barGap, barRadius, duration, viewStart, viewEnd, buffered, rtl]);

  const drawNowRef = useRef(drawNow);

  const drawImmediate = useCallback((): void => {
    if (rafRef.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    drawNowRef.current();
  }, []);

  const scheduleDraw = useCallback((): void => {
    if (isOffscreenRef.current) return;
    if (rafRef.current !== null) return;
    if (typeof requestAnimationFrame !== 'function') {
      drawNowRef.current();
      return;
    }
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      drawNowRef.current();
    });
  }, []);

  // Read resolved CSS token colors before the initial paint so canvas never flashes 'currentColor'
  useIsomorphicLayoutEffect(() => {
    readThemeColors();
  }, [readThemeColors]);

  // Sync synchronously with React's DOM commit whenever viewStart/viewEnd/peaks/visual props change
  // so the canvas stays locked to Timeline.Playhead, Timeline.Ruler, and Timeline.Marker in the same frame.
  const contextGetCurrentTime = timeline?.getCurrentTime ?? media?.getCurrentTime;
  useIsomorphicLayoutEffect(() => {
    drawNowRef.current = drawNow;
    if (propCurrentTime === undefined && contextGetCurrentTime) {
      currentTimeRef.current = contextGetCurrentTime();
    }
    drawImmediate();
  }, [drawNow, drawImmediate, propCurrentTime, contextGetCurrentTime]);

  // Sync explicit currentTime prop
  useIsomorphicLayoutEffect(() => {
    if (propCurrentTime !== undefined) {
      currentTimeRef.current = propCurrentTime;
      drawImmediate();
    }
  }, [propCurrentTime, drawImmediate]);

  // Subscribe to imperative 60fps time updates (prefers Timeline so scrub previews stay synced, falls back to Media)
  useEffect(() => {
    if (propCurrentTime !== undefined) return;
    const sub = timeline?.subscribeTime ?? media?.subscribeTime;
    const get = timeline?.getCurrentTime ?? media?.getCurrentTime;
    if (get) {
      currentTimeRef.current = get();
    }
    drawImmediate();
    if (!sub) return;
    return sub((time) => {
      currentTimeRef.current = time;
      drawImmediate();
    });
  }, [
    propCurrentTime,
    timeline?.subscribeTime,
    timeline?.getCurrentTime,
    media?.subscribeTime,
    media?.getCurrentTime,
    drawImmediate,
  ]);

  // Subscribe to imperative hover-time updates from Timeline.Scrubber (zero React re-renders)
  const timelineGetHoverTime = timeline?.getHoverTime;
  const timelineSubscribeHoverTime = timeline?.subscribeHoverTime;
  useEffect(() => {
    if (!timelineSubscribeHoverTime || !timelineGetHoverTime) return;
    hoverTimeRef.current = timelineGetHoverTime();
    return timelineSubscribeHoverTime((time) => {
      hoverTimeRef.current = time;
      drawImmediate();
    });
  }, [timelineGetHoverTime, timelineSubscribeHoverTime, drawImmediate]);

  // Re-read theme tokens when [data-theme] / colorScheme changes
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return;
    const rootEl = document.documentElement;
    const mutationObserver = new MutationObserver(() => {
      readThemeColors();
      scheduleDraw();
    });
    mutationObserver.observe(rootEl, {
      attributes: true,
      attributeFilter: ['data-theme', 'style', 'class'],
    });

    const mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    const onSchemeChange = (): void => {
      readThemeColors();
      scheduleDraw();
    };
    mql?.addEventListener('change', onSchemeChange);

    return () => {
      mutationObserver.disconnect();
      mql?.removeEventListener('change', onSchemeChange);
    };
  }, [readThemeColors, scheduleDraw]);

  // Observe container resizes
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    return sharedWaveformResizeObserver.observe(el, () => {
      scheduleDraw();
    });
  }, [scheduleDraw]);

  // Pause canvas repaints when scrolled off-screen (contentvisibilityautostatechange + IntersectionObserver fallback)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const supportsContentVisibilityEvent = 'oncontentvisibilityautostatechange' in el;

    if (supportsContentVisibilityEvent) {
      const handleStateChange = (event: Event): void => {
        const skipped = 'skipped' in event && event.skipped === true;
        isOffscreenRef.current = skipped;
        if (!skipped) {
          scheduleDraw();
        }
      };
      el.addEventListener('contentvisibilityautostatechange', handleStateChange);
      return () => {
        el.removeEventListener('contentvisibilityautostatechange', handleStateChange);
      };
    }

    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            isOffscreenRef.current = !entry.isIntersecting;
            if (entry.isIntersecting) {
              scheduleDraw();
            }
          }
        },
        { rootMargin: '200px' },
      );
      io.observe(el);
      return () => {
        io.disconnect();
      };
    }
  }, [scheduleDraw]);

  // Cancel pending rAF on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  return (
    <div
      ref={mergedRef}
      className={cx(waveformTheme, waveformContainerRecipe({ size }), className)}
      {...props}
    >
      <canvas ref={canvasRef} aria-hidden="true" className={waveformCanvasStyle.className} />
      <span aria-hidden="true" className={colorProbeStyle.className}>
        <span ref={playedProbeRef} className={playedProbeStyle.className} />
        <span ref={unplayedProbeRef} className={unplayedProbeStyle.className} />
        <span ref={hoverUnplayedProbeRef} className={hoverUnplayedProbeStyle.className} />
        <span ref={hoverPlayedProbeRef} className={hoverPlayedProbeStyle.className} />
        <span ref={bufferedProbeRef} className={bufferedProbeStyle.className} />
        <span ref={centerLineProbeRef} className={centerLineProbeStyle.className} />
      </span>
    </div>
  );
}

Waveform.displayName = 'Waveform';

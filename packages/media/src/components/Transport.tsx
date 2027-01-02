'use client';

import { Button, type ButtonProps } from '@cumulo/core/components/Button';
import { Slider } from '@cumulo/core/components/Slider';
import { useOptionalTimeline } from '@cumulo/core/components/Timeline';
import { vars } from '@cumulo/core/contract';
import type { ElementProps } from '@cumulo/core/ElementProps';
import { useMergeRefs } from '@cumulo/core/hooks/useMergeRefs';
import { iconSlotStyle } from '@cumulo/core/icons';
import { cx, style } from '@cumulo/css';
import React, { useCallback, useEffect, useRef } from 'react';

import type { TimeRange } from '../engine/types.js';
import { renderMediaIcon } from '../icons.js';
import { formatTime, type FormatTimeOptions } from '../utils/formatTime.js';
import { useMedia, useOptionalMedia } from './Media.js';

const rootStyle = style(
  {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: vars.spacing.xs,
    width: '100%',
    minWidth: 0,
  },
  { prefix: 'transport-root', layer: 'components' },
);

const iconSizeStyle = style(
  {
    width: vars.font.size.md,
    height: vars.font.size.md,
  },
  { prefix: 'transport-icon', layer: 'components' },
);

const timeStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    gap: vars.spacing['2xs'],
    fontFamily: vars.font.mono,
    fontSize: vars.font.size.sm,
    fontVariantNumeric: 'tabular-nums',
    color: vars.muted,
    whiteSpace: 'nowrap',
    userSelect: 'none',
  },
  { prefix: 'transport-time', layer: 'components' },
);

const volumeGroupStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    gap: vars.spacing.xs,
    minWidth: '7rem',
  },
  { prefix: 'transport-volume', layer: 'components' },
);

const volumeSliderStyle = style(
  {
    width: '5rem',
  },
  { prefix: 'transport-volume-slider', layer: 'components' },
);

const zoomGroupStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    gap: vars.spacing['2xs'],
  },
  { prefix: 'transport-zoom', layer: 'components' },
);

// ============================================================================
// Transport.Root
// ============================================================================

export type TransportShortcutsMode = 'focused' | 'global' | false;

export interface TransportRootProps extends Omit<ElementProps<HTMLDivElement>, 'role'> {
  /**
   * Controls where transport keyboard shortcuts are active:
   * `Space`/`K` play or pause, `M` mute, `L` toggle loop, `[` / `]` set the loop in/out point
   * at the playhead, `,` / `.` skip back/forward 5 seconds.
   * - `false` (default): no shortcuts.
   * - `'focused'`: active when focus is inside `Transport.Root`.
   * - `'global'`: active on `window` (ignores editable fields, buttons/links for `Space`,
   *   open overlays, and modifier combinations).
   * @default false
   */
  shortcuts?: TransportShortcutsMode;
}

const TRANSPORT_EDITABLE_SELECTOR =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="spinbutton"], [role="slider"]';
const TRANSPORT_ACTIVATABLE_SELECTOR = 'button, a[href], summary, [role="button"], [role="tab"]';
const TRANSPORT_OVERLAY_SELECTOR = '[popover]:popover-open, dialog[open], [role="dialog"]';
const TRANSPORT_SKIP_SECONDS = 5;

function TransportRoot({
  shortcuts = false,
  onKeyDown,
  className,
  children,
  ref,
  ...props
}: TransportRootProps): React.ReactElement {
  const media = useOptionalMedia();
  const localRef = useRef<HTMLDivElement | null>(null);
  const mergedRef = useMergeRefs(ref, localRef);
  const mediaRef = useRef(media);
  useEffect(() => {
    mediaRef.current = media;
  });

  const handleShortcut = useCallback(
    (event: KeyboardEvent | React.KeyboardEvent<HTMLElement>): void => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (target instanceof Element) {
        if (target.closest(TRANSPORT_EDITABLE_SELECTOR) !== null) return;
        if (target.closest(TRANSPORT_OVERLAY_SELECTOR) !== null) return;
      }
      const current = mediaRef.current;
      if (!current?.engine) return;
      const key = event.key.toLowerCase();
      const time = current.getCurrentTime();
      const duration = current.state.duration;

      if (key === ' ' || key === 'spacebar') {
        // Buttons/links activate on Space natively.
        if (target instanceof Element && target.closest(TRANSPORT_ACTIVATABLE_SELECTOR) !== null)
          return;
        event.preventDefault();
        void current.toggle().catch(() => {});
      } else if (key === 'k') {
        event.preventDefault();
        void current.toggle().catch(() => {});
      } else if (key === 'm') {
        event.preventDefault();
        current.setMuted(!current.state.muted);
      } else if (key === 'l') {
        event.preventDefault();
        current.setLoop(current.state.loop === false);
      } else if (key === '[' || key === ']') {
        if (duration <= 0) return;
        event.preventDefault();
        const loop = current.state.loop;
        const existing = typeof loop === 'object' ? loop : null;
        if (key === '[') {
          const end = existing && existing.end > time ? existing.end : duration;
          current.setLoop({ start: time, end });
        } else {
          const start = existing && existing.start < time ? existing.start : 0;
          current.setLoop({ start, end: time });
        }
      } else if (key === ',' || key === '.') {
        event.preventDefault();
        const delta = key === ',' ? -TRANSPORT_SKIP_SECONDS : TRANSPORT_SKIP_SECONDS;
        current.seek(Math.min(duration, Math.max(0, time + delta)));
      }
    },
    [],
  );

  useEffect(() => {
    if (shortcuts !== 'global') return;
    const listener = (event: KeyboardEvent): void => handleShortcut(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [shortcuts, handleShortcut]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>): void => {
      onKeyDown?.(event);
      if (shortcuts === 'focused') handleShortcut(event);
    },
    [onKeyDown, shortcuts, handleShortcut],
  );

  const { 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledBy, ...restProps } = props;
  return (
    <div
      {...restProps}
      ref={mergedRef}
      role="toolbar"
      tabIndex={-1}
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabelledBy ? undefined : (ariaLabel ?? 'Playback controls')}
      className={cx(rootStyle, className)}
      onKeyDown={handleKeyDown}
    >
      {children}
    </div>
  );
}

TransportRoot.displayName = 'Transport.Root';

// ============================================================================
// Transport.PlayButton
// ============================================================================

export interface TransportPlayButtonProps extends Omit<ButtonProps, 'aria-pressed'> {
  /** Accessible label when paused. @default 'Play' */
  playLabel?: string;
  /** Accessible label when playing. @default 'Pause' */
  pauseLabel?: string;
}

function TransportPlayButton({
  playLabel = 'Play',
  pauseLabel = 'Pause',
  variant = 'primary',
  size = 'sm',
  disabled,
  onClick,
  children,
  ref,
  ...props
}: TransportPlayButtonProps): React.ReactElement {
  const media = useMedia();
  const isPlaying = media.state.playing;
  const isBusy = media.state.status === 'loading' || media.state.status === 'buffering';
  const isDisabled = disabled || !media.engine || media.state.status === 'error';

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>): void => {
      onClick?.(event);
      if (event.defaultPrevented || isDisabled) return;
      void media.toggle().catch(() => {});
    },
    [onClick, isDisabled, media],
  );

  const { 'aria-label': ariaLabel, ...restProps } = props;

  return (
    <Button
      {...restProps}
      ref={ref}
      type="button"
      variant={variant}
      size={size}
      disabled={isDisabled}
      aria-busy={isBusy || undefined}
      aria-label={ariaLabel ?? (isPlaying ? pauseLabel : playLabel)}
      onClick={handleClick}
    >
      {children ?? (
        <span className={cx(iconSlotStyle, iconSizeStyle)}>
          {renderMediaIcon(isPlaying ? 'pause' : 'play')}
        </span>
      )}
    </Button>
  );
}

TransportPlayButton.displayName = 'Transport.PlayButton';

// ============================================================================
// Transport.SkipButton
// ============================================================================

export interface TransportSkipButtonProps extends ButtonProps {
  /** Direction to jump relative to current playback time. */
  direction: 'back' | 'forward';
  /** Number of seconds to jump. @default 10 */
  seconds?: number;
}

function TransportSkipButton({
  direction,
  seconds = 10,
  variant = 'ghost',
  size = 'sm',
  disabled,
  onClick,
  children,
  ref,
  ...props
}: TransportSkipButtonProps): React.ReactElement {
  const media = useMedia();
  const isDisabled = disabled || !media.engine || media.state.duration <= 0;

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>): void => {
      onClick?.(event);
      if (event.defaultPrevented || isDisabled) return;
      const delta = direction === 'back' ? -seconds : seconds;
      media.seek(media.getCurrentTime() + delta);
    },
    [onClick, isDisabled, direction, seconds, media],
  );

  const unit = seconds === 1 ? 'second' : 'seconds';
  const defaultLabel =
    direction === 'back' ? `Skip back ${seconds} ${unit}` : `Skip forward ${seconds} ${unit}`;
  const { 'aria-label': ariaLabel, ...restProps } = props;

  return (
    <Button
      {...restProps}
      ref={ref}
      type="button"
      variant={variant}
      size={size}
      disabled={isDisabled}
      aria-label={ariaLabel ?? defaultLabel}
      onClick={handleClick}
    >
      {children ?? (
        <span className={cx(iconSlotStyle, iconSizeStyle)}>
          {renderMediaIcon(direction === 'back' ? 'skipBack' : 'skipForward')}
        </span>
      )}
    </Button>
  );
}

TransportSkipButton.displayName = 'Transport.SkipButton';

// ============================================================================
// Transport.LoopButton
// ============================================================================

export interface TransportLoopButtonProps extends Omit<ButtonProps, 'aria-pressed'> {
  /** Optional time range to loop instead of the entire track. */
  range?: TimeRange;
}

function TransportLoopButton({
  range,
  variant = 'ghost',
  size = 'sm',
  disabled,
  onClick,
  children,
  ref,
  ...props
}: TransportLoopButtonProps): React.ReactElement {
  const media = useMedia();
  const isLooping = media.state.loop !== false;
  const isDisabled = disabled || !media.engine;

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>): void => {
      onClick?.(event);
      if (event.defaultPrevented || isDisabled) return;
      media.setLoop(isLooping ? false : (range ?? true));
    },
    [onClick, isDisabled, isLooping, range, media],
  );

  const { 'aria-label': ariaLabel, ...restProps } = props;

  return (
    <Button
      {...restProps}
      ref={ref}
      type="button"
      variant={isLooping ? 'secondary' : variant}
      size={size}
      disabled={isDisabled}
      aria-pressed={isLooping}
      aria-label={ariaLabel ?? 'Loop'}
      onClick={handleClick}
    >
      {children ?? (
        <span className={cx(iconSlotStyle, iconSizeStyle)}>{renderMediaIcon('repeat')}</span>
      )}
    </Button>
  );
}

TransportLoopButton.displayName = 'Transport.LoopButton';

// ============================================================================
// Transport.Volume
// ============================================================================

export interface TransportVolumeProps extends ElementProps<HTMLDivElement> {
  /** Accessible label for the volume slider. @default 'Volume' */
  sliderLabel?: string;
}

function TransportVolume({
  sliderLabel = 'Volume',
  className,
  ref,
  ...props
}: TransportVolumeProps): React.ReactElement {
  const media = useMedia();
  const isMuted = media.state.muted || media.state.volume === 0;
  const effectiveVolume = media.state.muted ? 0 : media.state.volume;
  const isDisabled = !media.engine;

  const handleToggleMute = useCallback((): void => {
    if (isDisabled) return;
    if (isMuted) {
      media.setMuted(false);
      if (media.state.volume === 0) {
        media.setVolume(0.5);
      }
    } else {
      media.setMuted(true);
    }
  }, [isDisabled, isMuted, media]);

  const handleSliderChange = useCallback(
    (value: number): void => {
      media.setVolume(value / 100);
    },
    [media],
  );

  const percent = Math.round(effectiveVolume * 100);

  return (
    <div {...props} ref={ref} className={cx(volumeGroupStyle, className)}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={isDisabled}
        aria-pressed={isMuted}
        aria-label="Mute"
        onClick={handleToggleMute}
      >
        <span className={cx(iconSlotStyle, iconSizeStyle)}>
          {renderMediaIcon(isMuted ? 'volumeMuted' : 'volume')}
        </span>
      </Button>
      <div className={volumeSliderStyle.className}>
        <Slider
          size="sm"
          min={0}
          max={100}
          step={5}
          value={percent}
          disabled={isDisabled}
          aria-label={sliderLabel}
          aria-valuetext={`${percent}%`}
          onValueChange={handleSliderChange}
        />
      </div>
    </div>
  );
}

TransportVolume.displayName = 'Transport.Volume';

// ============================================================================
// Transport.PlaybackRate
// ============================================================================

const DEFAULT_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

export interface TransportPlaybackRateProps extends ButtonProps {
  /** Allowed playback speed steps to cycle through. @default [0.5, 0.75, 1, 1.25, 1.5, 2] */
  rates?: readonly number[];
}

function TransportPlaybackRate({
  rates = DEFAULT_RATES,
  variant = 'ghost',
  size = 'sm',
  disabled,
  onClick,
  children,
  ref,
  ...props
}: TransportPlaybackRateProps): React.ReactElement {
  const media = useMedia();
  const currentRate = media.state.playbackRate;
  const isDisabled = disabled || !media.engine || rates.length === 0;

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>): void => {
      onClick?.(event);
      if (event.defaultPrevented || isDisabled) return;
      const idx = rates.findIndex((r) => Math.abs(r - currentRate) < 0.01);
      const nextRate = rates[(idx + 1) % rates.length];
      media.setPlaybackRate(nextRate);
    },
    [onClick, isDisabled, rates, currentRate, media],
  );

  const { 'aria-label': ariaLabel, ...restProps } = props;

  return (
    <Button
      {...restProps}
      ref={ref}
      type="button"
      variant={variant}
      size={size}
      disabled={isDisabled}
      aria-label={ariaLabel ?? `Playback speed ${currentRate}x`}
      onClick={handleClick}
    >
      {children ?? `${currentRate}×`}
    </Button>
  );
}

TransportPlaybackRate.displayName = 'Transport.PlaybackRate';

// ============================================================================
// Transport.Time
// ============================================================================

export type TransportTimeMode = 'elapsed' | 'remaining' | 'duration' | 'elapsed-duration';

export interface TransportTimeProps extends ElementProps<HTMLSpanElement> {
  /** Display format mode. @default 'elapsed-duration' */
  mode?: TransportTimeMode;
  /** Time formatting options (`showHours`, `showMilliseconds`, `padMinutes`). */
  formatOptions?: FormatTimeOptions;
}

function formatTransportText(
  mode: TransportTimeMode,
  currentTime: number,
  duration: number,
  options?: FormatTimeOptions,
): string {
  if (mode === 'duration') {
    return formatTime(duration, options);
  }
  if (mode === 'remaining') {
    return `-${formatTime(Math.max(0, duration - currentTime), options)}`;
  }
  if (mode === 'elapsed') {
    return formatTime(currentTime, options);
  }
  return `${formatTime(currentTime, options)} / ${formatTime(duration, options)}`;
}

function TransportTime({
  mode = 'elapsed-duration',
  formatOptions,
  className,
  ref,
  ...props
}: TransportTimeProps): React.ReactElement {
  const media = useOptionalMedia();
  const timeline = useOptionalTimeline();
  const textRef = useRef<HTMLSpanElement | null>(null);
  const lastTextRef = useRef('');

  const duration = media?.state.duration ?? timeline?.duration ?? 0;
  // Prefer Timeline so live scrub previews stay in sync with Playhead and Waveform
  const getCurrentTime = timeline?.getCurrentTime ?? media?.getCurrentTime;
  const subscribeTime = timeline?.subscribeTime ?? media?.subscribeTime;

  useEffect(() => {
    const updateDom = (time: number): void => {
      const nextText = formatTransportText(mode, time, duration, formatOptions);
      if (nextText !== lastTextRef.current) {
        lastTextRef.current = nextText;
        if (textRef.current) {
          textRef.current.textContent = nextText;
        }
      }
    };

    updateDom(getCurrentTime ? getCurrentTime() : 0);
    if (!subscribeTime || mode === 'duration') return;
    return subscribeTime(updateDom);
  }, [mode, duration, formatOptions, getCurrentTime, subscribeTime]);

  const initialText = formatTransportText(
    mode,
    getCurrentTime ? getCurrentTime() : 0,
    duration,
    formatOptions,
  );

  return (
    <span {...props} ref={ref} className={cx(timeStyle, className)}>
      <span ref={textRef}>{initialText}</span>
    </span>
  );
}

TransportTime.displayName = 'Transport.Time';

// ============================================================================
// Transport.ZoomControls
// ============================================================================

export interface TransportZoomControlsProps extends Omit<ElementProps<HTMLDivElement>, 'role'> {
  /** Zoom step factor for zoom in / zoom out buttons. @default 1.5 */
  stepFactor?: number;
  /** Whether to show a "Reset zoom" button when zoomed in. @default true */
  showReset?: boolean;
}

function TransportZoomControls({
  stepFactor = 1.5,
  showReset = true,
  className,
  ref,
  ...props
}: TransportZoomControlsProps): React.ReactElement | null {
  const timeline = useOptionalTimeline();
  if (!timeline) return null;

  const { 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledBy, ...restProps } = props;

  return (
    <div
      {...restProps}
      ref={ref}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- toolbar subgroup container
      role="group"
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabelledBy ? undefined : (ariaLabel ?? 'Timeline zoom controls')}
      className={cx(zoomGroupStyle, className)}
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={timeline.disabled || !timeline.canZoomOut}
        aria-label="Zoom out"
        onClick={() => timeline.zoomOut(stepFactor)}
      >
        <span className={cx(iconSlotStyle, iconSizeStyle)}>{renderMediaIcon('zoomOut')}</span>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={timeline.disabled || !timeline.canZoomIn}
        aria-label="Zoom in"
        onClick={() => timeline.zoomIn(stepFactor)}
      >
        <span className={cx(iconSlotStyle, iconSizeStyle)}>{renderMediaIcon('zoomIn')}</span>
      </Button>
      {showReset ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={timeline.disabled || !timeline.isZoomed}
          aria-label="Reset zoom"
          onClick={() => timeline.resetZoom()}
        >
          <span className={cx(iconSlotStyle, iconSizeStyle)}>{renderMediaIcon('zoomReset')}</span>
        </Button>
      ) : null}
    </div>
  );
}

TransportZoomControls.displayName = 'Transport.ZoomControls';

export {
  TransportRoot as Root,
  TransportPlayButton as PlayButton,
  TransportSkipButton as SkipButton,
  TransportLoopButton as LoopButton,
  TransportVolume as Volume,
  TransportPlaybackRate as PlaybackRate,
  TransportTime as Time,
  TransportZoomControls as ZoomControls,
};

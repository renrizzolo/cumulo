import type {
  MediaPlaybackEngine,
  MediaPlaybackState,
  MediaStatus,
  StateListener,
  TimeListener,
  TimeRange,
} from './types.js';

export interface HtmlAudioEngineOptions {
  /**
   * Audio URL to load in an internally owned `<audio>` element.
   * Ignored when `element` is provided.
   */
  src?: string;
  /**
   * Externally managed `HTMLAudioElement` (or `HTMLMediaElement`), e.g. one attached
   * to `hls.js`, Dash.js, or native Safari HLS. When provided, `destroy()` detaches
   * listeners without clearing the caller's media source.
   */
  element?: HTMLMediaElement;
  /**
   * Preload hint for internally owned `<audio>` elements.
   * @default 'metadata'
   */
  preload?: 'none' | 'metadata' | 'auto';
  /**
   * CORS mode for internally owned `<audio>` elements.
   */
  crossOrigin?: 'anonymous' | 'use-credentials';
  /**
   * Preserve audio pitch when changing `playbackRate`.
   * @default true
   */
  preservesPitch?: boolean;
  /** Initial volume in `[0, 1]`. @default 1 */
  initialVolume?: number;
  /** Initial muted state. @default false */
  initialMuted?: boolean;
  /** Initial playback rate. @default 1 */
  initialPlaybackRate?: number;
  /** Initial loop setting. @default false */
  initialLoop?: boolean | TimeRange;
}

function readBufferedRanges(el: HTMLMediaElement): readonly TimeRange[] {
  const ranges: TimeRange[] = [];
  const buffered = el.buffered;
  for (let i = 0; i < buffered.length; i++) {
    ranges.push({ start: buffered.start(i), end: buffered.end(i) });
  }
  return ranges;
}

function readSafeDuration(el: HTMLMediaElement): number {
  const d = el.duration;
  return Number.isFinite(d) && d > 0 ? d : 0;
}

function readMediaError(el: HTMLMediaElement): Error | null {
  const err = el.error;
  if (!err) return null;
  return new Error(err.message || `Media playback error (code ${err.code})`);
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function isRangeLoop(loop: boolean | TimeRange): loop is TimeRange {
  return typeof loop === 'object';
}

/**
 * Streaming-capable `MediaPlaybackEngine` backed by `HTMLMediaElement` / `HTMLAudioElement`.
 *
 * Works out of the box with progressive URLs, native Safari HLS, and external MSE/HLS
 * libraries (`hls.js`, Dash.js) via the `element` option.
 */
export class HtmlAudioEngine implements MediaPlaybackEngine {
  readonly element: HTMLMediaElement;
  private readonly ownsElement: boolean;
  private readonly stateListeners = new Set<StateListener>();
  private readonly timeListeners = new Set<TimeListener>();
  private rafId: number | null = null;
  private destroyed = false;
  private state: MediaPlaybackState;
  private readonly cleanupHandlers: Array<() => void> = [];

  constructor(options: HtmlAudioEngineOptions = {}) {
    const {
      src,
      element,
      preload = 'metadata',
      crossOrigin,
      preservesPitch = true,
      initialVolume = 1,
      initialMuted = false,
      initialPlaybackRate = 1,
      initialLoop = false,
    } = options;

    if (element) {
      this.element = element;
      this.ownsElement = false;
    } else {
      const audio = document.createElement('audio');
      audio.preload = preload;
      if (crossOrigin) {
        audio.crossOrigin = crossOrigin;
      }
      if (src) {
        audio.src = src;
      }
      this.element = audio;
      this.ownsElement = true;
    }

    if ('preservesPitch' in this.element) {
      this.element.preservesPitch = preservesPitch;
    }

    const clampedVolume = clamp(initialVolume, 0, 1);
    const clampedRate = clamp(initialPlaybackRate, 0.25, 4);
    this.element.volume = clampedVolume;
    this.element.muted = initialMuted;
    this.element.playbackRate = clampedRate;
    this.element.loop = initialLoop === true;

    const initialDuration = readSafeDuration(this.element);
    const initialStatus: MediaStatus = this.element.error
      ? 'error'
      : this.element.readyState >= 1
        ? 'ready'
        : this.element.currentSrc || this.element.src
          ? 'loading'
          : 'idle';

    this.state = {
      status: initialStatus,
      playing: !this.element.paused && !this.element.ended,
      duration: initialDuration,
      volume: clampedVolume,
      muted: initialMuted,
      playbackRate: clampedRate,
      loop: initialLoop,
      buffered: readBufferedRanges(this.element),
      error: readMediaError(this.element),
    };

    this.bindEvents();
    if (this.state.playing) {
      this.startTicker();
    }
  }

  private bindEvents(): void {
    const el = this.element;
    const on = (event: string, handler: () => void): void => {
      el.addEventListener(event, handler);
      this.cleanupHandlers.push(() => el.removeEventListener(event, handler));
    };

    on('loadstart', () => {
      this.patchState({ status: 'loading', error: null });
    });

    on('loadedmetadata', () => {
      this.patchState({
        status: 'ready',
        duration: readSafeDuration(el),
        buffered: readBufferedRanges(el),
        error: null,
      });
    });

    on('durationchange', () => {
      this.patchState({ duration: readSafeDuration(el) });
    });

    on('progress', () => {
      this.patchState({ buffered: readBufferedRanges(el) });
    });

    on('waiting', () => {
      this.patchState({ status: 'buffering' });
    });

    on('canplay', () => {
      if (this.state.status === 'loading' || this.state.status === 'buffering') {
        this.patchState({ status: 'ready' });
      }
    });

    on('playing', () => {
      this.patchState({ status: 'ready', playing: true });
      this.startTicker();
    });

    on('play', () => {
      this.patchState({ playing: true });
      this.startTicker();
    });

    on('pause', () => {
      this.stopTicker();
      this.patchState({ playing: false });
      this.emitTime(this.getCurrentTime());
    });

    on('ended', () => {
      this.stopTicker();
      this.patchState({ playing: false });
      this.emitTime(this.getCurrentTime());
    });

    on('volumechange', () => {
      this.patchState({ volume: el.volume, muted: el.muted });
    });

    on('ratechange', () => {
      this.patchState({ playbackRate: el.playbackRate });
    });

    on('seeked', () => {
      this.emitTime(this.getCurrentTime());
    });

    on('timeupdate', () => {
      this.checkRegionLoop();
      this.emitTime(this.getCurrentTime());
    });

    on('error', () => {
      this.stopTicker();
      this.patchState({
        status: 'error',
        playing: false,
        error: readMediaError(el) ?? new Error('Media playback error'),
      });
    });
  }

  private patchState(patch: Partial<MediaPlaybackState>): void {
    if (this.destroyed) return;
    const next: MediaPlaybackState = { ...this.state, ...patch };
    const unchanged =
      next.status === this.state.status &&
      next.playing === this.state.playing &&
      next.duration === this.state.duration &&
      next.volume === this.state.volume &&
      next.muted === this.state.muted &&
      next.playbackRate === this.state.playbackRate &&
      next.loop === this.state.loop &&
      next.error === this.state.error &&
      next.buffered === this.state.buffered;

    if (unchanged) return;
    this.state = next;
    for (const listener of this.stateListeners) {
      listener();
    }
  }

  private emitTime(time: number): void {
    if (this.destroyed) return;
    for (const listener of this.timeListeners) {
      listener(time);
    }
  }

  private lastTickTime = 0;

  private checkRegionLoop(): void {
    const loop = this.state.loop;
    const t = this.getCurrentTime();
    const prev = this.lastTickTime;
    this.lastTickTime = t;
    if (!isRangeLoop(loop) || loop.end <= loop.start) return;
    if (prev < loop.end && t >= loop.end) {
      this.element.currentTime = loop.start;
      this.lastTickTime = loop.start;
    }
  }

  private startTicker(): void {
    if (this.destroyed || this.rafId !== null || typeof requestAnimationFrame !== 'function') {
      return;
    }
    this.lastTickTime = this.getCurrentTime();
    const tick = (): void => {
      if (this.destroyed || !this.state.playing) {
        this.rafId = null;
        return;
      }
      this.checkRegionLoop();
      this.emitTime(this.getCurrentTime());
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopTicker(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  getState(): MediaPlaybackState {
    return this.state;
  }

  getCurrentTime(): number {
    const t = this.element.currentTime;
    return Number.isFinite(t) && t >= 0 ? t : 0;
  }

  subscribe(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  subscribeTime(listener: TimeListener): () => void {
    this.timeListeners.add(listener);
    return () => {
      this.timeListeners.delete(listener);
    };
  }

  async play(): Promise<void> {
    if (this.destroyed) return;
    this.lastTickTime = this.getCurrentTime();
    await this.element.play();
  }

  pause(): void {
    if (this.destroyed) return;
    this.element.pause();
  }

  async toggle(): Promise<void> {
    if (this.state.playing) {
      this.pause();
    } else {
      await this.play();
    }
  }

  seek(time: number): void {
    if (this.destroyed) return;
    const duration = this.state.duration;
    const target =
      duration > 0 ? clamp(time, 0, duration) : Math.max(0, Number.isFinite(time) ? time : 0);
    this.element.currentTime = target;
    this.lastTickTime = target;
    this.emitTime(target);
  }

  setVolume(volume: number): void {
    if (this.destroyed) return;
    const clamped = clamp(volume, 0, 1);
    this.element.volume = clamped;
    if (clamped > 0 && this.element.muted) {
      this.element.muted = false;
    }
    this.patchState({ volume: this.element.volume, muted: this.element.muted });
  }

  setMuted(muted: boolean): void {
    if (this.destroyed) return;
    this.element.muted = muted;
    this.patchState({ muted: this.element.muted });
  }

  setPlaybackRate(rate: number): void {
    if (this.destroyed) return;
    const clamped = clamp(rate, 0.25, 4);
    this.element.playbackRate = clamped;
    this.patchState({ playbackRate: this.element.playbackRate });
  }

  setLoop(loop: boolean | TimeRange): void {
    if (this.destroyed) return;
    this.element.loop = loop === true;
    this.patchState({ loop });
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stopTicker();
    for (const cleanup of this.cleanupHandlers) {
      cleanup();
    }
    this.cleanupHandlers.length = 0;
    if (this.ownsElement) {
      this.element.pause();
      this.element.removeAttribute('src');
      if (typeof this.element.load === 'function') {
        this.element.load();
      }
    }
    this.stateListeners.clear();
    this.timeListeners.clear();
  }
}

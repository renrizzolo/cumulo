export type MediaStatus = 'idle' | 'loading' | 'ready' | 'buffering' | 'error';

export interface TimeRange {
  readonly start: number;
  readonly end: number;
}

export interface MediaPlaybackState {
  readonly status: MediaStatus;
  readonly playing: boolean;
  readonly duration: number;
  readonly volume: number;
  readonly muted: boolean;
  readonly playbackRate: number;
  readonly loop: boolean | TimeRange;
  readonly buffered: readonly TimeRange[];
  readonly error: Error | null;
}

export type StateListener = () => void;
export type TimeListener = (time: number) => void;

/**
 * Framework-agnostic audio/media playback engine contract.
 *
 * Splits coarse transport state (`getState` + `subscribe`, suitable for React's
 * `useSyncExternalStore`) from high-frequency playback time (`getCurrentTime` +
 * `subscribeTime`) so playheads and waveforms animate at 60fps without re-rendering React trees.
 */
export interface MediaPlaybackEngine {
  /** Returns the current immutable coarse transport state snapshot. */
  getState(): MediaPlaybackState;
  /** Returns the latest playback position in seconds. */
  getCurrentTime(): number;
  /** Subscribes to coarse transport state changes (playing, duration, volume, buffered, etc.). */
  subscribe(listener: StateListener): () => void;
  /** Subscribes to high-frequency time updates (rAF during playback + immediate on seek). */
  subscribeTime(listener: TimeListener): () => void;
  /** Starts or resumes playback. */
  play(): Promise<void>;
  /** Pauses playback. */
  pause(): void;
  /** Toggles between playing and paused states. */
  toggle(): Promise<void>;
  /** Seeks to `time` in seconds (clamped to `[0, duration]`). */
  seek(time: number): void;
  /** Sets output volume in `[0, 1]`. */
  setVolume(volume: number): void;
  /** Sets mute state. */
  setMuted(muted: boolean): void;
  /** Sets playback rate (e.g. `0.5`–`4`). */
  setPlaybackRate(rate: number): void;
  /** Enables/disables full-track loop or loops a specific `[start, end]` range. */
  setLoop(loop: boolean | TimeRange): void;
  /** Releases listeners, timers, and owned audio resources. */
  destroy(): void;
}

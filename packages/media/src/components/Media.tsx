'use client';

import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { HtmlAudioEngine } from '../engine/htmlAudioEngine.js';
import type {
  MediaPlaybackEngine,
  MediaPlaybackState,
  TimeListener,
  TimeRange,
} from '../engine/types.js';

const IDLE_STATE: MediaPlaybackState = {
  status: 'idle',
  playing: false,
  duration: 0,
  volume: 1,
  muted: false,
  playbackRate: 1,
  loop: false,
  buffered: [],
  error: null,
};

const NOOP_UNSUB = (): void => {};

export interface MediaContextValue {
  /** Current coarse playback state (`status`, `playing`, `duration`, `volume`, `muted`, `playbackRate`, `loop`, `buffered`, `error`). */
  state: MediaPlaybackState;
  /** Active `MediaPlaybackEngine` instance, or `null` when idle/uninitialized. */
  engine: MediaPlaybackEngine | null;
  /** Returns the latest playback time in seconds without subscribing to React re-renders. */
  getCurrentTime: () => number;
  /** High-frequency 60fps time subscription channel (for playhead, waveform, and timecode DOM updates). */
  subscribeTime: (listener: TimeListener) => () => void;
  play: () => Promise<void>;
  pause: () => void;
  toggle: () => Promise<void>;
  seek: (time: number) => void;
  setVolume: (volume: number) => void;
  setMuted: (muted: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  setLoop: (loop: boolean | TimeRange) => void;
}

const MediaContext = createContext<MediaContextValue | null>(null);

/**
 * Returns the nearest `Media` context value, throwing if called outside `Media.Root`.
 */
export function useMedia(): MediaContextValue {
  const ctx = use(MediaContext);
  if (!ctx) {
    throw new Error('useMedia must be used within a Media.Root');
  }
  return ctx;
}

/**
 * Returns the nearest `Media` context value, or `null` when outside `Media.Root`.
 */
export function useOptionalMedia(): MediaContextValue | null {
  return use(MediaContext);
}

/**
 * Opt-in React state hook for reading the current playback time with throttling.
 * Prefer `useMedia().subscribeTime` for 60fps visual elements (`Waveform`, `Timeline.Playhead`).
 */
export function useMediaTime(throttleMs = 250): number {
  const media = useMedia();
  const [time, setTime] = useState((): number => media.getCurrentTime());
  const lastEmitRef = useRef(0);

  useEffect(() => {
    return media.subscribeTime((nextTime) => {
      const now = performance.now();
      if (now - lastEmitRef.current >= throttleMs) {
        lastEmitRef.current = now;
        setTime(nextTime);
      }
    });
  }, [media, throttleMs]);

  return time;
}

export interface MediaRootProps {
  /**
   * Custom or pre-constructed `MediaPlaybackEngine` (e.g. `HtmlAudioEngine` or `WebAudioBufferEngine`).
   * Takes precedence over `element` and `src`.
   */
  engine?: MediaPlaybackEngine | null;
  /**
   * Externally managed `HTMLMediaElement` (e.g. `<audio>` attached to `hls.js` or native Safari HLS).
   * Ignored when `engine` is provided.
   */
  element?: HTMLMediaElement | null;
  /**
   * Audio URL to play via an automatically managed `HtmlAudioEngine`.
   * Ignored when `engine` or `element` is provided.
   */
  src?: string;
  /** Preload hint when using `src`. @default 'metadata' */
  preload?: 'none' | 'metadata' | 'auto';
  /** CORS mode when using `src`. */
  crossOrigin?: 'anonymous' | 'use-credentials';
  /** Initial volume in `[0, 1]` when creating an internal `HtmlAudioEngine`. @default 1 */
  initialVolume?: number;
  /** Initial playback rate when creating an internal `HtmlAudioEngine`. @default 1 */
  initialPlaybackRate?: number;
  children?: React.ReactNode;
}

function MediaRoot({
  engine: externalEngine,
  element,
  src,
  preload = 'metadata',
  crossOrigin,
  initialVolume = 1,
  initialPlaybackRate = 1,
  children,
}: MediaRootProps): React.ReactElement {
  const ownedEngine = useMemo((): MediaPlaybackEngine | null => {
    if (externalEngine !== undefined || typeof document === 'undefined') {
      return null;
    }
    if (element) {
      return new HtmlAudioEngine({
        element,
        initialVolume,
        initialPlaybackRate,
      });
    }
    if (src) {
      return new HtmlAudioEngine({
        src,
        preload,
        crossOrigin,
        initialVolume,
        initialPlaybackRate,
      });
    }
    return null;
  }, [externalEngine, element, src, preload, crossOrigin, initialVolume, initialPlaybackRate]);

  useEffect(() => {
    return () => {
      ownedEngine?.destroy();
    };
  }, [ownedEngine]);

  const activeEngine = externalEngine !== undefined ? externalEngine : ownedEngine;

  const subscribe = useCallback(
    (onStoreChange: () => void): (() => void) => {
      if (!activeEngine) return NOOP_UNSUB;
      return activeEngine.subscribe(onStoreChange);
    },
    [activeEngine],
  );

  const getSnapshot = useCallback((): MediaPlaybackState => {
    return activeEngine ? activeEngine.getState() : IDLE_STATE;
  }, [activeEngine]);

  const getServerSnapshot = useCallback((): MediaPlaybackState => IDLE_STATE, []);

  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const getCurrentTime = useCallback(
    (): number => (activeEngine ? activeEngine.getCurrentTime() : 0),
    [activeEngine],
  );

  const subscribeTime = useCallback(
    (listener: TimeListener): (() => void) => {
      if (!activeEngine) return NOOP_UNSUB;
      return activeEngine.subscribeTime(listener);
    },
    [activeEngine],
  );

  const play = useCallback(async (): Promise<void> => {
    await activeEngine?.play();
  }, [activeEngine]);

  const pause = useCallback((): void => {
    activeEngine?.pause();
  }, [activeEngine]);

  const toggle = useCallback(async (): Promise<void> => {
    await activeEngine?.toggle();
  }, [activeEngine]);

  const seek = useCallback(
    (time: number): void => {
      activeEngine?.seek(time);
    },
    [activeEngine],
  );

  const setVolume = useCallback(
    (volume: number): void => {
      activeEngine?.setVolume(volume);
    },
    [activeEngine],
  );

  const setMuted = useCallback(
    (muted: boolean): void => {
      activeEngine?.setMuted(muted);
    },
    [activeEngine],
  );

  const setPlaybackRate = useCallback(
    (rate: number): void => {
      activeEngine?.setPlaybackRate(rate);
    },
    [activeEngine],
  );

  const setLoop = useCallback(
    (loop: boolean | TimeRange): void => {
      activeEngine?.setLoop(loop);
    },
    [activeEngine],
  );

  const contextValue = useMemo(
    (): MediaContextValue => ({
      state,
      engine: activeEngine,
      getCurrentTime,
      subscribeTime,
      play,
      pause,
      toggle,
      seek,
      setVolume,
      setMuted,
      setPlaybackRate,
      setLoop,
    }),
    [
      state,
      activeEngine,
      getCurrentTime,
      subscribeTime,
      play,
      pause,
      toggle,
      seek,
      setVolume,
      setMuted,
      setPlaybackRate,
      setLoop,
    ],
  );

  return <MediaContext value={contextValue}>{children}</MediaContext>;
}

MediaRoot.displayName = 'Media.Root';

export { MediaRoot as Root };

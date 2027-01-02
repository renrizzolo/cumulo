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
  const { getCurrentTime, subscribeTime } = media;
  const [time, setTime] = useState((): number => getCurrentTime());
  const lastEmitRef = useRef(0);
  const trailingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingTimeRef = useRef<number | null>(null);

  useEffect(() => {
    const unsub = subscribeTime((nextTime) => {
      const now = performance.now();
      const elapsed = now - lastEmitRef.current;
      if (elapsed >= throttleMs) {
        if (trailingTimerRef.current !== null) {
          clearTimeout(trailingTimerRef.current);
          trailingTimerRef.current = null;
        }
        pendingTimeRef.current = null;
        lastEmitRef.current = now;
        setTime(nextTime);
      } else {
        pendingTimeRef.current = nextTime;
        if (trailingTimerRef.current === null) {
          trailingTimerRef.current = setTimeout(() => {
            trailingTimerRef.current = null;
            if (pendingTimeRef.current !== null) {
              lastEmitRef.current = performance.now();
              setTime(pendingTimeRef.current);
              pendingTimeRef.current = null;
            }
          }, throttleMs - elapsed);
        }
      }
    });
    return () => {
      unsub();
      if (trailingTimerRef.current !== null) {
        clearTimeout(trailingTimerRef.current);
        trailingTimerRef.current = null;
      }
    };
  }, [subscribeTime, throttleMs]);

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
  /** Initial volume in `[0, 1]` when creating an internal `HtmlAudioEngine`. */
  initialVolume?: number;
  /** Initial playback rate when creating an internal `HtmlAudioEngine`. */
  initialPlaybackRate?: number;
  children?: React.ReactNode;
}

function MediaRoot({
  engine: externalEngine,
  element,
  src,
  preload = 'metadata',
  crossOrigin,
  initialVolume,
  initialPlaybackRate,
  children,
}: MediaRootProps): React.ReactElement {
  const ownedEngineRef = useRef<MediaPlaybackEngine | null>(null);
  const ownedListenersRef = useRef(new Set<() => void>());
  const initialOptsRef = useRef({ initialVolume, initialPlaybackRate });

  useEffect(() => {
    initialOptsRef.current = { initialVolume, initialPlaybackRate };
  }, [initialVolume, initialPlaybackRate]);

  const subscribeOwned = useCallback((listener: () => void): (() => void) => {
    ownedListenersRef.current.add(listener);
    return () => {
      ownedListenersRef.current.delete(listener);
    };
  }, []);

  const getOwnedSnapshot = useCallback(
    (): MediaPlaybackEngine | null => ownedEngineRef.current,
    [],
  );
  const getOwnedServerSnapshot = useCallback((): MediaPlaybackEngine | null => null, []);
  const ownedEngine = useSyncExternalStore(
    subscribeOwned,
    getOwnedSnapshot,
    getOwnedServerSnapshot,
  );

  useEffect(() => {
    const notify = (): void => {
      for (const listener of ownedListenersRef.current) {
        listener();
      }
    };

    if (externalEngine !== undefined) {
      if (ownedEngineRef.current !== null) {
        ownedEngineRef.current = null;
        notify();
      }
      return;
    }

    let created: HtmlAudioEngine | null = null;
    if (element) {
      created = new HtmlAudioEngine({
        element,
        initialVolume: initialOptsRef.current.initialVolume,
        initialPlaybackRate: initialOptsRef.current.initialPlaybackRate,
      });
    } else if (src) {
      created = new HtmlAudioEngine({
        src,
        preload,
        crossOrigin,
        initialVolume: initialOptsRef.current.initialVolume,
        initialPlaybackRate: initialOptsRef.current.initialPlaybackRate,
      });
    }

    ownedEngineRef.current = created;
    notify();
    return () => {
      created?.destroy();
      if (ownedEngineRef.current === created) {
        ownedEngineRef.current = null;
      }
    };
  }, [externalEngine, element, src, preload, crossOrigin]);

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

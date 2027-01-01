import type {
  MediaPlaybackEngine,
  MediaPlaybackState,
  StateListener,
  TimeListener,
  TimeRange,
} from './types.js';

export interface WebAudioBufferEngineOptions {
  /** Decoded `AudioBuffer` to play. */
  buffer: AudioBuffer;
  /** Optional shared `AudioContext`. If omitted, a dedicated context is created and closed on `destroy()`. */
  audioContext?: AudioContext;
  /** Initial volume in `[0, 1]`. @default 1 */
  initialVolume?: number;
  /** Initial muted state. @default false */
  initialMuted?: boolean;
  /** Initial playback rate. @default 1 */
  initialPlaybackRate?: number;
  /** Initial loop setting. @default false */
  initialLoop?: boolean | TimeRange;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function isRangeLoop(loop: boolean | TimeRange): loop is TimeRange {
  return typeof loop === 'object';
}

/**
 * Sample-accurate `MediaPlaybackEngine` backed by Web Audio API (`AudioBufferSourceNode` + `GainNode`).
 *
 * Ideal for in-memory decoded audio buffers, synthesized demos, and gapless region looping.
 */
export class WebAudioBufferEngine implements MediaPlaybackEngine {
  private readonly buffer: AudioBuffer;
  private readonly ownsContext: boolean;
  private ctx: AudioContext | null;
  private gainNode: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private readonly stateListeners = new Set<StateListener>();
  private readonly timeListeners = new Set<TimeListener>();
  private rafId: number | null = null;
  private destroyed = false;

  /** Playback offset (in buffer seconds) where the current play session began. */
  private offsetSeconds = 0;
  /** `audioContext.currentTime` when the current play session began. */
  private startedAtContextTime = 0;
  private state: MediaPlaybackState;

  constructor(options: WebAudioBufferEngineOptions) {
    const {
      buffer,
      audioContext,
      initialVolume = 1,
      initialMuted = false,
      initialPlaybackRate = 1,
      initialLoop = false,
    } = options;

    this.buffer = buffer;
    this.ctx = audioContext ?? null;
    this.ownsContext = !audioContext;

    const duration = Number.isFinite(buffer.duration) ? buffer.duration : 0;
    this.state = {
      status: 'ready',
      playing: false,
      duration,
      volume: clamp(initialVolume, 0, 1),
      muted: initialMuted,
      playbackRate: clamp(initialPlaybackRate, 0.25, 4),
      loop: initialLoop,
      buffered: duration > 0 ? [{ start: 0, end: duration }] : [],
      error: null,
    };
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (!this.gainNode) {
      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = this.state.muted ? 0 : this.state.volume;
      this.gainNode.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private patchState(patch: Partial<MediaPlaybackState>): void {
    if (this.destroyed) return;
    this.state = { ...this.state, ...patch };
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

  private endedHandler: (() => void) | null = null;

  private stopSource(): void {
    if (this.sourceNode) {
      if (this.endedHandler) {
        this.sourceNode.removeEventListener('ended', this.endedHandler);
        this.endedHandler = null;
      }
      try {
        this.sourceNode.stop();
      } catch {
        // Ignore if source already stopped
      }
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
  }

  private startSource(fromSeconds: number): void {
    const ctx = this.ensureContext();
    const gain = this.gainNode;
    if (!gain) return;

    this.stopSource();
    const source = ctx.createBufferSource();
    source.buffer = this.buffer;
    source.playbackRate.value = this.state.playbackRate;

    const loop = this.state.loop;
    if (loop === true) {
      source.loop = true;
      source.loopStart = 0;
      source.loopEnd = this.state.duration;
    } else if (isRangeLoop(loop) && loop.end > loop.start) {
      source.loop = true;
      source.loopStart = clamp(loop.start, 0, this.state.duration);
      source.loopEnd = clamp(loop.end, 0, this.state.duration);
    } else {
      source.loop = false;
    }

    source.connect(gain);

    const clampedStart = clamp(fromSeconds, 0, this.state.duration);
    this.offsetSeconds = clampedStart;
    this.startedAtContextTime = ctx.currentTime;

    const handleEnded = (): void => {
      if (this.sourceNode !== source || this.destroyed) return;
      if (!source.loop) {
        this.sourceNode = null;
        this.endedHandler = null;
        this.offsetSeconds = 0;
        this.stopTicker();
        this.patchState({ playing: false });
        this.emitTime(0);
      }
    };

    this.endedHandler = handleEnded;
    source.addEventListener('ended', handleEnded);
    this.sourceNode = source;
    source.start(0, clampedStart);
  }

  private startTicker(): void {
    if (this.destroyed || this.rafId !== null || typeof requestAnimationFrame !== 'function') {
      return;
    }
    const tick = (): void => {
      if (this.destroyed || !this.state.playing) {
        this.rafId = null;
        return;
      }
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
    if (!this.state.playing || !this.ctx) {
      return this.offsetSeconds;
    }
    const elapsed = (this.ctx.currentTime - this.startedAtContextTime) * this.state.playbackRate;
    const raw = this.offsetSeconds + elapsed;
    const loop = this.state.loop;

    if (isRangeLoop(loop) && loop.end > loop.start) {
      const loopLen = loop.end - loop.start;
      if (raw >= loop.start) {
        return loop.start + ((raw - loop.start) % loopLen);
      }
    }

    if (loop === true && this.state.duration > 0) {
      return raw % this.state.duration;
    }

    return clamp(raw, 0, this.state.duration);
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
    if (this.destroyed || this.state.playing) return;
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    const loop = this.state.loop;
    let startAt = this.offsetSeconds;
    if (isRangeLoop(loop) && (startAt < loop.start || startAt >= loop.end)) {
      startAt = loop.start;
    } else if (startAt >= this.state.duration) {
      startAt = 0;
    }
    this.startSource(startAt);
    this.patchState({ playing: true });
    this.startTicker();
  }

  pause(): void {
    if (this.destroyed || !this.state.playing) return;
    this.offsetSeconds = this.getCurrentTime();
    this.stopSource();
    this.stopTicker();
    this.patchState({ playing: false });
    this.emitTime(this.offsetSeconds);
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
    const clamped = clamp(time, 0, this.state.duration);
    this.offsetSeconds = clamped;
    if (this.state.playing) {
      this.startSource(clamped);
    }
    this.emitTime(clamped);
  }

  setVolume(volume: number): void {
    if (this.destroyed) return;
    const clamped = clamp(volume, 0, 1);
    const muted = clamped > 0 ? false : this.state.muted;
    if (this.gainNode) {
      this.gainNode.gain.value = muted ? 0 : clamped;
    }
    this.patchState({ volume: clamped, muted });
  }

  setMuted(muted: boolean): void {
    if (this.destroyed) return;
    if (this.gainNode) {
      this.gainNode.gain.value = muted ? 0 : this.state.volume;
    }
    this.patchState({ muted });
  }

  setPlaybackRate(rate: number): void {
    if (this.destroyed) return;
    const clamped = clamp(rate, 0.25, 4);
    if (this.state.playing) {
      this.offsetSeconds = this.getCurrentTime();
      if (this.ctx) {
        this.startedAtContextTime = this.ctx.currentTime;
      }
      if (this.sourceNode) {
        this.sourceNode.playbackRate.value = clamped;
      }
    }
    this.patchState({ playbackRate: clamped });
  }

  setLoop(loop: boolean | TimeRange): void {
    if (this.destroyed) return;
    this.patchState({ loop });
    if (this.state.playing) {
      let target = this.getCurrentTime();
      if (
        isRangeLoop(loop) &&
        loop.end > loop.start &&
        (target < loop.start || target >= loop.end)
      ) {
        target = loop.start;
      }
      this.startSource(target);
      this.emitTime(target);
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stopTicker();
    this.stopSource();
    if (this.gainNode) {
      this.gainNode.disconnect();
      this.gainNode = null;
    }
    if (this.ownsContext && this.ctx) {
      void this.ctx.close();
    }
    this.ctx = null;
    this.stateListeners.clear();
    this.timeListeners.clear();
  }
}

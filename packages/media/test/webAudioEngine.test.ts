import { afterEach, describe, expect, it, vi } from 'vitest';

import { WebAudioBufferEngine } from '../src/engine/webAudioEngine.js';

function createMockAudioBuffer(duration = 60): AudioBuffer {
  return {
    duration,
    length: duration * 44100,
    numberOfChannels: 1,
    sampleRate: 44100,
    getChannelData: () => new Float32Array(0),
    copyFromChannel: () => {},
    copyToChannel: () => {},
  };
}

interface MockSource {
  buffer: AudioBuffer | null;
  loop: boolean;
  loopStart: number;
  loopEnd: number;
  playbackRate: { value: number };
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  connect: ReturnType<typeof vi.fn>;
  triggerEnded: () => void;
}

function installMockAudioContext(options: { resumeDeferred?: boolean } = {}) {
  let currentTime = 0;
  let state: AudioContextState = options.resumeDeferred ? 'suspended' : 'running';
  let resolveResume: (() => void) | null = null;
  const createdSources: MockSource[] = [];
  let createdContexts = 0;

  const gainNode = {
    gain: { value: 1 },
    connect: vi.fn(),
    disconnect: vi.fn(),
  };

  class MockAudioContext {
    constructor() {
      createdContexts += 1;
    }
    get currentTime(): number {
      return currentTime;
    }
    get state(): AudioContextState {
      return state;
    }
    destination = {};
    createGain = vi.fn(() => gainNode);
    createBufferSource = vi.fn(() => {
      const endedListeners = new Set<() => void>();
      const source: MockSource & {
        addEventListener: ReturnType<typeof vi.fn>;
        removeEventListener: ReturnType<typeof vi.fn>;
      } = {
        buffer: null,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        playbackRate: { value: 1 },
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        addEventListener: vi.fn((event: string, fn: () => void) => {
          if (event === 'ended') endedListeners.add(fn);
        }),
        removeEventListener: vi.fn((event: string, fn: () => void) => {
          if (event === 'ended') endedListeners.delete(fn);
        }),
        triggerEnded: () => {
          for (const fn of endedListeners) fn();
        },
      };
      createdSources.push(source);
      return source;
    });
    resume = vi.fn(() => {
      if (options.resumeDeferred) {
        return new Promise<void>((resolve) => {
          resolveResume = () => {
            state = 'running';
            resolve();
          };
        });
      }
      state = 'running';
      return Promise.resolve();
    });
    close = vi.fn(() => {
      state = 'closed';
      return Promise.resolve();
    });
  }

  vi.stubGlobal('AudioContext', MockAudioContext);

  return {
    setTime: (t: number) => {
      currentTime = t;
    },
    resolveResume: () => resolveResume?.(),
    createdSources,
    getCreatedContexts: () => createdContexts,
  };
}

describe('WebAudioBufferEngine', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not leak a new AudioContext or start playback if destroy() runs while awaiting ctx.resume()', async () => {
    const buffer = createMockAudioBuffer(30);
    const mock = installMockAudioContext({ resumeDeferred: true });
    const engine = new WebAudioBufferEngine({ buffer });

    const playPromise = engine.play();
    engine.destroy();
    mock.resolveResume();
    await playPromise;

    expect(mock.getCreatedContexts()).toBe(1);
    expect(mock.createdSources).toHaveLength(0);
    expect(engine.getState().playing).toBe(false);
  });

  it('clamps out-of-bounds loop ranges consistently between AudioBufferSourceNode and getCurrentTime()', async () => {
    const buffer = createMockAudioBuffer(60);
    const mock = installMockAudioContext();
    const engine = new WebAudioBufferEngine({
      buffer,
      initialLoop: { start: 50, end: 80 },
    });

    engine.seek(52);
    await engine.play();

    expect(mock.createdSources).toHaveLength(1);
    expect(mock.createdSources[0].loop).toBe(true);
    expect(mock.createdSources[0].loopStart).toBe(50);
    expect(mock.createdSources[0].loopEnd).toBe(60);

    mock.setTime(10); // 52 + 10 = 62 -> wraps into [50, 60] at 52
    expect(engine.getCurrentTime()).toBeCloseTo(52, 5);

    engine.destroy();
  });

  it('preserves duration at natural track end and disconnects the source node', async () => {
    const buffer = createMockAudioBuffer(25);
    const mock = installMockAudioContext();
    const engine = new WebAudioBufferEngine({ buffer });
    const timeSpy = vi.fn();
    engine.subscribeTime(timeSpy);

    await engine.play();
    mock.createdSources[0].triggerEnded();

    expect(engine.getState().playing).toBe(false);
    expect(engine.getCurrentTime()).toBe(25);
    expect(timeSpy).toHaveBeenLastCalledWith(25);
    expect(mock.createdSources[0].disconnect).toHaveBeenCalled();

    engine.destroy();
  });
});

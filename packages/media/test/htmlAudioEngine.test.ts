import { describe, expect, it, vi } from 'vitest';

import { HtmlAudioEngine } from '../src/engine/htmlAudioEngine.js';

describe('HtmlAudioEngine', () => {
  it('binds to an externally managed HTMLAudioElement without destroying its src on cleanup', async () => {
    const audio = document.createElement('audio');
    audio.src = 'https://example.com/stream.m3u8';
    Object.defineProperty(audio, 'duration', { value: 180, configurable: true });
    const playMock = vi.spyOn(audio, 'play').mockImplementation(async () => {
      audio.dispatchEvent(new Event('play'));
      audio.dispatchEvent(new Event('playing'));
    });
    const pauseMock = vi.spyOn(audio, 'pause').mockImplementation(() => {
      audio.dispatchEvent(new Event('pause'));
    });

    const engine = new HtmlAudioEngine({ element: audio });
    const stateSpy = vi.fn();
    const timeSpy = vi.fn();
    engine.subscribe(stateSpy);
    engine.subscribeTime(timeSpy);

    audio.dispatchEvent(new Event('loadedmetadata'));
    expect(engine.getState().duration).toBe(180);
    expect(engine.getState().status).toBe('ready');

    await engine.play();
    expect(playMock).toHaveBeenCalledTimes(1);
    expect(engine.getState().playing).toBe(true);

    engine.seek(42);
    expect(engine.getCurrentTime()).toBe(42);
    expect(timeSpy).toHaveBeenCalledWith(42);

    engine.setVolume(0.6);
    expect(engine.getState().volume).toBeCloseTo(0.6);
    engine.setPlaybackRate(1.5);
    expect(engine.getState().playbackRate).toBe(1.5);
    engine.setLoop({ start: 10, end: 20 });
    expect(engine.getState().loop).toEqual({ start: 10, end: 20 });

    engine.pause();
    expect(pauseMock).toHaveBeenCalledTimes(1);
    expect(engine.getState().playing).toBe(false);

    engine.destroy();
    // External element keeps its src (important for hls.js / caller-owned elements)
    expect(audio.getAttribute('src')).toBe('https://example.com/stream.m3u8');
    expect(stateSpy).toHaveBeenCalled();
  });

  it('allows playing freely outside an active loop range without jumping to loop.start', async () => {
    const audio = document.createElement('audio');
    Object.defineProperty(audio, 'duration', { value: 60, configurable: true });
    vi.spyOn(audio, 'play').mockImplementation(async () => {
      audio.dispatchEvent(new Event('play'));
      audio.dispatchEvent(new Event('playing'));
    });

    const engine = new HtmlAudioEngine({ element: audio });
    audio.dispatchEvent(new Event('loadedmetadata'));
    engine.setLoop({ start: 10, end: 20 });

    // Start playing before the loop — should NOT jump to 10
    engine.seek(3);
    await engine.play();
    expect(engine.getCurrentTime()).toBe(3);

    // Seek past the loop — should stay at 35 without being pulled back
    engine.seek(35);
    expect(engine.getCurrentTime()).toBe(35);

    engine.destroy();
  });
});

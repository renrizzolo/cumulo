import '@testing-library/jest-dom/vitest';
import * as Timeline from '@cumulo/core/components/Timeline';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import * as Media from '../src/components/Media.js';
import * as Transport from '../src/components/Transport.js';
import { Waveform } from '../src/components/Waveform.js';
import type {
  MediaPlaybackEngine,
  MediaPlaybackState,
  StateListener,
  TimeListener,
  TimeRange,
} from '../src/engine/types.js';
import { normalizePeaks } from '../src/waveform/peaks.js';

function createMockEngine(initial: Partial<MediaPlaybackState> = {}): {
  engine: MediaPlaybackEngine;
  emitTime: (t: number) => void;
  seekSpy: ReturnType<typeof vi.fn>;
  setVolumeSpy: ReturnType<typeof vi.fn>;
  toggleSpy: ReturnType<typeof vi.fn>;
  setMutedSpy: ReturnType<typeof vi.fn>;
  setLoopSpy: ReturnType<typeof vi.fn>;
} {
  let currentTime = 0;
  let state: MediaPlaybackState = {
    status: 'ready',
    playing: false,
    duration: 120,
    volume: 0.8,
    muted: false,
    playbackRate: 1,
    loop: false,
    buffered: [{ start: 0, end: 60 }],
    error: null,
    ...initial,
  };
  const stateListeners = new Set<StateListener>();
  const timeListeners = new Set<TimeListener>();

  const update = (patch: Partial<MediaPlaybackState>): void => {
    state = { ...state, ...patch };
    for (const l of stateListeners) l();
  };

  const emitTime = (t: number): void => {
    currentTime = t;
    for (const l of timeListeners) l(t);
  };

  const seekSpy = vi.fn((t: number) => emitTime(Math.max(0, Math.min(state.duration, t))));
  const setVolumeSpy = vi.fn((v: number) =>
    update({ volume: v, muted: v === 0 ? state.muted : false }),
  );
  const toggleSpy = vi.fn(async () => update({ playing: !state.playing }));
  const setMutedSpy = vi.fn((m: boolean) => update({ muted: m }));
  const setLoopSpy = vi.fn((loop: boolean | TimeRange) => update({ loop }));

  const engine: MediaPlaybackEngine = {
    getState: () => state,
    getCurrentTime: () => currentTime,
    subscribe: (l) => {
      stateListeners.add(l);
      return () => stateListeners.delete(l);
    },
    subscribeTime: (l) => {
      timeListeners.add(l);
      return () => timeListeners.delete(l);
    },
    play: vi.fn(async () => update({ playing: true })),
    pause: vi.fn(() => update({ playing: false })),
    toggle: toggleSpy,
    seek: seekSpy,
    setVolume: setVolumeSpy,
    setMuted: setMutedSpy,
    setPlaybackRate: vi.fn((r: number) => update({ playbackRate: r })),
    setLoop: setLoopSpy,
    destroy: vi.fn(),
  };

  return { engine, emitTime, seekSpy, setVolumeSpy, toggleSpy, setMutedSpy, setLoopSpy };
}

describe('Media + Transport + Waveform', () => {
  it('wires playback transport controls and timeline zoom controls with proper ARIA states', async () => {
    const user = userEvent.setup();
    const { engine, seekSpy } = createMockEngine();
    const peaks = normalizePeaks([0.2, 0.5, 0.9, 0.3, 0.7], { duration: 120 });

    render(
      <Media.Root engine={engine}>
        <Timeline.Root
          duration={120}
          subscribeTime={(listener) => engine.subscribeTime(listener)}
          onSeek={(time) => engine.seek(time)}
        >
          <Timeline.Viewport>
            <Timeline.Track>
              <Waveform peaks={peaks} />
              <Timeline.Scrubber />
            </Timeline.Track>
          </Timeline.Viewport>
          <Transport.Root>
            <Transport.SkipButton direction="back" seconds={10} />
            <Transport.PlayButton />
            <Transport.SkipButton direction="forward" seconds={10} />
            <Transport.Time mode="elapsed-duration" />
            <Transport.LoopButton />
            <Transport.PlaybackRate />
            <Transport.Volume />
            <Transport.ZoomControls />
          </Transport.Root>
        </Timeline.Root>
      </Media.Root>,
    );

    // Canvas is decorative (aria-hidden) while native range scrubber handles accessibility
    const canvas = document.querySelector('canvas');
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new Error('Expected Waveform to render a canvas element');
    }
    expect(canvas).toHaveAttribute('aria-hidden', 'true');

    // Play/Pause button swaps accessible label without redundant aria-pressed
    const playBtn = screen.getByRole('button', { name: 'Play' });
    expect(playBtn).not.toHaveAttribute('aria-pressed');
    await user.click(playBtn);
    const pauseBtn = screen.getByRole('button', { name: 'Pause' });
    expect(pauseBtn).not.toHaveAttribute('aria-pressed');

    // Skip forward 10s
    await user.click(screen.getByRole('button', { name: 'Skip forward 10 seconds' }));
    expect(seekSpy).toHaveBeenCalledWith(10);

    // Loop toggle uses static label + aria-pressed
    const loopBtn = screen.getByRole('button', { name: 'Loop' });
    expect(loopBtn).toHaveAttribute('aria-pressed', 'false');
    await user.click(loopBtn);
    expect(loopBtn).toHaveAttribute('aria-pressed', 'true');

    // Playback rate cycle (1x -> 1.25x)
    const rateBtn = screen.getByRole('button', { name: 'Playback speed 1x' });
    await user.click(rateBtn);
    expect(screen.getByRole('button', { name: 'Playback speed 1.25x' })).toBeInTheDocument();

    // Volume mute toggle uses static label + aria-pressed
    const muteBtn = screen.getByRole('button', { name: 'Mute' });
    expect(muteBtn).toHaveAttribute('aria-pressed', 'false');
    await user.click(muteBtn);
    expect(muteBtn).toHaveAttribute('aria-pressed', 'true');

    // Zoom in enables zoom out & reset zoom
    const zoomOutBtn = screen.getByRole('button', { name: 'Zoom out' });
    const resetZoomBtn = screen.getByRole('button', { name: 'Reset zoom' });
    expect(zoomOutBtn).toBeDisabled();
    expect(resetZoomBtn).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(zoomOutBtn).toBeEnabled();
    expect(resetZoomBtn).toBeEnabled();
  });

  it('unmutes on first click when volume is 0 and works under React.StrictMode with src', async () => {
    const user = userEvent.setup();
    const { engine, setVolumeSpy } = createMockEngine({ volume: 0, muted: false });

    render(
      <Media.Root engine={engine}>
        <Transport.Root>
          <Transport.Volume />
        </Transport.Root>
      </Media.Root>,
    );

    const muteBtn = screen.getByRole('button', { name: 'Mute' });
    expect(muteBtn).toHaveAttribute('aria-pressed', 'true');
    await user.click(muteBtn);
    expect(setVolumeSpy).toHaveBeenCalledWith(0.5);
    expect(muteBtn).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps owned HtmlAudioEngine alive under React.StrictMode', async () => {
    const { StrictMode } = await import('react');
    const user = userEvent.setup();

    render(
      <StrictMode>
        <Media.Root src="https://example.com/track.mp3">
          <Transport.Root>
            <Transport.LoopButton />
          </Transport.Root>
        </Media.Root>
      </StrictMode>,
    );

    const loopBtn = screen.getByRole('button', { name: 'Loop' });
    expect(loopBtn).toBeEnabled();
    await user.click(loopBtn);
    expect(loopBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('supports opt-in global transport shortcuts while ignoring editable fields and buttons', async () => {
    const user = userEvent.setup();
    const { engine, seekSpy, toggleSpy, setMutedSpy, setLoopSpy } = createMockEngine();
    render(
      <Media.Root engine={engine}>
        <Transport.Root shortcuts="global">
          <Transport.PlayButton />
        </Transport.Root>
        <input aria-label="Note" />
      </Media.Root>,
    );

    await user.keyboard(' ');
    expect(toggleSpy).toHaveBeenCalledTimes(1);

    await user.keyboard('m');
    expect(setMutedSpy).toHaveBeenLastCalledWith(true);

    await user.keyboard('l');
    expect(setLoopSpy).toHaveBeenLastCalledWith(true);

    await user.keyboard('.');
    expect(seekSpy).toHaveBeenLastCalledWith(5);

    await user.click(screen.getByRole('textbox', { name: 'Note' }));
    await user.keyboard(' m');
    expect(toggleSpy).toHaveBeenCalledTimes(1);
    expect(setMutedSpy).toHaveBeenCalledTimes(1);
  });

  it('sets loop in/out points at the playhead with [ and ]', async () => {
    const user = userEvent.setup();
    const { engine, emitTime, setLoopSpy } = createMockEngine();
    render(
      <Media.Root engine={engine}>
        <Transport.Root shortcuts="global" />
      </Media.Root>,
    );
    act(() => emitTime(10));
    await user.keyboard('[[');
    expect(setLoopSpy).toHaveBeenLastCalledWith({ start: 10, end: 120 });
    act(() => emitTime(30));
    await user.keyboard(']');
    expect(setLoopSpy).toHaveBeenLastCalledWith({ start: 10, end: 30 });
  });

  it('does not handle shortcuts by default', async () => {
    const user = userEvent.setup();
    const { engine, toggleSpy, setMutedSpy } = createMockEngine();
    render(
      <Media.Root engine={engine}>
        <Transport.Root />
      </Media.Root>,
    );
    await user.keyboard(' m');
    expect(toggleSpy).not.toHaveBeenCalled();
    expect(setMutedSpy).not.toHaveBeenCalled();
  });
});

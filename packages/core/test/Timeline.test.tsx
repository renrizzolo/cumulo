import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import * as Timeline from '../src/components/Timeline.js';
import { useTimeline } from '../src/components/Timeline.js';

function WidthControl(): React.ReactElement {
  const { setViewportWidth } = useTimeline();
  return (
    <>
      <button type="button" onClick={() => setViewportWidth(500)}>
        Measure
      </button>
      <button type="button" onClick={() => setViewportWidth(0)}>
        Unmeasure
      </button>
    </>
  );
}

describe('Timeline', () => {
  it('renders an accessible native range scrubber with formatted aria-valuetext and keyboard stepping', async () => {
    const user = userEvent.setup();
    const onSeek = vi.fn();

    render(
      <Timeline.Root duration={120} defaultCurrentTime={30} onSeek={onSeek}>
        <Timeline.Viewport>
          <Timeline.Ruler />
          <Timeline.Track>
            <Timeline.Scrubber step={1} largeStep={10} />
            <Timeline.Playhead />
          </Timeline.Track>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    const slider = screen.getByRole('slider', { name: 'Seek timeline' });
    if (!(slider instanceof HTMLInputElement)) {
      throw new Error('Expected Timeline.Scrubber to render an HTMLInputElement');
    }

    expect(slider.type).toBe('range');
    expect(slider).toHaveAttribute('aria-valuetext', '30 of 120');

    fireEvent.change(slider, { target: { value: '45' } });
    expect(onSeek).toHaveBeenCalledWith(45);

    slider.focus();
    await user.keyboard('{PageUp}');
    expect(onSeek).toHaveBeenLastCalledWith(55);
  });

  it('supports roving focus, selection, and hover sync across markers', async () => {
    const user = userEvent.setup();
    const onSeek = vi.fn();
    const onActiveItemChange = vi.fn();
    const onHoveredItemChange = vi.fn();

    render(
      <Timeline.Root
        duration={100}
        onSeek={onSeek}
        onActiveItemChange={onActiveItemChange}
        onHoveredItemChange={onHoveredItemChange}
      >
        <Timeline.Viewport>
          <Timeline.Track>
            <Timeline.Marker id="m1" time={10} aria-label="Intro comment">
              1
            </Timeline.Marker>
            <Timeline.Marker id="m2" time={40} aria-label="Chorus comment">
              2
            </Timeline.Marker>
            <Timeline.Marker id="m3" time={80} aria-label="Outro comment">
              3
            </Timeline.Marker>
          </Timeline.Track>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    const m1 = screen.getByRole('button', { name: 'Intro comment' });
    const m2 = screen.getByRole('button', { name: 'Chorus comment' });

    await user.hover(m1);
    expect(onHoveredItemChange).toHaveBeenCalledWith('m1');

    await user.click(m1);
    expect(onActiveItemChange).toHaveBeenCalledWith('m1');
    expect(onSeek).toHaveBeenCalledWith(10);
    expect(m1).toHaveAttribute('aria-pressed', 'true');

    await user.keyboard('{ArrowRight}');
    expect(m2).toHaveFocus();
  });

  it('culls markers and regions outside the visible zoomed range', () => {
    render(
      <Timeline.Root duration={100} range={{ start: 30, end: 60 }}>
        <Timeline.Viewport>
          <Timeline.Track>
            <Timeline.Region id="r-hidden" start={0} end={20} interactive aria-label="Hidden" />
            <Timeline.Region id="r-visible" start={35} end={50} interactive aria-label="Visible" />
            <Timeline.Marker id="m-hidden" time={10} aria-label="Hidden marker" />
            <Timeline.Marker id="m-visible" time={45} aria-label="Visible marker" />
          </Timeline.Track>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    expect(screen.queryByRole('button', { name: 'Hidden' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Visible' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hidden marker' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Visible marker' })).toBeInTheDocument();
  });

  it('renders minimap slider and supports keyboard panning', async () => {
    const user = userEvent.setup();
    const onRangeChange = vi.fn();

    render(
      <Timeline.Root
        duration={100}
        defaultRange={{ start: 20, end: 40 }}
        onRangeChange={onRangeChange}
      >
        <Timeline.Minimap />
      </Timeline.Root>,
    );

    const minimapSlider = screen.getByRole('slider', { name: 'Visible timeline window' });
    minimapSlider.focus();
    await user.keyboard('{ArrowRight}');
    expect(onRangeChange).toHaveBeenCalledWith({ start: 22, end: 42 });
  });

  it('previews scrub during pointermove and commits onSeek once on pointerup, while emitting hover time on hover', () => {
    const onSeek = vi.fn();
    const onScrubStart = vi.fn();
    const onScrubEnd = vi.fn();
    const hoverListener = vi.fn();

    function HoverObserver(): null {
      const { subscribeHoverTime } = Timeline.useTimeline();
      React.useEffect(() => subscribeHoverTime(hoverListener), [subscribeHoverTime]);
      return null;
    }

    render(
      <Timeline.Root
        duration={100}
        defaultCurrentTime={10}
        onSeek={onSeek}
        onScrubStart={onScrubStart}
        onScrubEnd={onScrubEnd}
      >
        <HoverObserver />
        <Timeline.Viewport>
          <Timeline.Track>
            <Timeline.Scrubber />
          </Timeline.Track>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    const slider = screen.getByRole('slider', { name: 'Seek timeline' });
    const scrubber = slider.parentElement;
    if (!(scrubber instanceof HTMLDivElement)) {
      throw new Error('Expected scrubber wrapper div');
    }

    vi.spyOn(scrubber, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 200,
      bottom: 40,
      width: 200,
      height: 40,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    // Hovering emits hover time without seeking
    fireEvent.pointerMove(scrubber, { clientX: 100, pointerId: 1 });
    expect(hoverListener).toHaveBeenLastCalledWith(50);
    expect(onSeek).not.toHaveBeenCalled();

    fireEvent.pointerLeave(scrubber);
    expect(hoverListener).toHaveBeenLastCalledWith(null);

    // Dragging previews without committing onSeek until pointerup
    fireEvent.pointerDown(scrubber, { button: 0, clientX: 40, pointerId: 1 });
    expect(onScrubStart).toHaveBeenCalledTimes(1);
    expect(onSeek).not.toHaveBeenCalled();

    fireEvent.pointerMove(scrubber, { clientX: 120, pointerId: 1 });
    expect(onSeek).not.toHaveBeenCalled();

    fireEvent.pointerUp(scrubber, { clientX: 160, pointerId: 1 });
    expect(onSeek).toHaveBeenCalledTimes(1);
    expect(onSeek).toHaveBeenCalledWith(80);
    expect(onScrubEnd).toHaveBeenCalledWith(80);
  });

  it('resizes the minimap range when dragging the start handle instead of panning', () => {
    const onRangeChange = vi.fn();

    render(
      <Timeline.Root
        duration={100}
        defaultRange={{ start: 20, end: 80 }}
        onRangeChange={onRangeChange}
      >
        <Timeline.Minimap />
      </Timeline.Root>,
    );

    const minimap = screen.getByRole('region', { name: 'Timeline overview' });
    const startHandle = minimap.querySelector('[data-minimap-handle="start"]');
    if (!(startHandle instanceof HTMLDivElement)) {
      throw new Error('Expected start resize handle');
    }

    vi.spyOn(minimap, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 200,
      bottom: 40,
      width: 200,
      height: 40,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fireEvent.pointerDown(startHandle, { button: 0, clientX: 40, pointerId: 1 });
    fireEvent.pointerMove(startHandle, { clientX: 60, pointerId: 1 });
    fireEvent.pointerUp(startHandle, { clientX: 60, pointerId: 1 });

    // Start moved +10s (20px / 200px * 100s) while end remained fixed at 80s
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 30, end: 80 });
  });

  it('centers the visible range around playback time when followPlayback is enabled', () => {
    const onRangeChange = vi.fn();
    let emitTime: ((t: number) => void) | null = null;

    render(
      <Timeline.Root
        duration={100}
        defaultRange={{ start: 0, end: 20 }}
        followPlayback
        subscribeTime={(listener) => {
          emitTime = listener;
          return () => {
            emitTime = null;
          };
        }}
        onRangeChange={onRangeChange}
      >
        <Timeline.Viewport>
          <Timeline.Ruler />
          <Timeline.Track>
            <Timeline.Playhead />
          </Timeline.Track>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    if (!emitTime) {
      throw new Error('Expected subscribeTime listener to be registered');
    }
    const emit: (t: number) => void = emitTime;
    act(() => {
      emit(50);
    });

    // 20s window centered around 50s => [40, 60]
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 40, end: 60 });
  });

  it('pauses followPlayback during minimap pointer interaction and resumes after pointer release', () => {
    const onRangeChange = vi.fn();
    let emitTime: ((t: number) => void) | null = null;

    render(
      <Timeline.Root
        duration={100}
        defaultRange={{ start: 0, end: 20 }}
        followPlayback
        subscribeTime={(listener) => {
          emitTime = listener;
          return () => {
            emitTime = null;
          };
        }}
        onRangeChange={onRangeChange}
      >
        <Timeline.Minimap />
      </Timeline.Root>,
    );

    const minimapSlider = screen.getByRole('slider', { name: 'Visible timeline window' });
    if (!emitTime) {
      throw new Error('Expected subscribeTime listener to be registered');
    }
    const emit: (t: number) => void = emitTime;

    // Hold pointer down on minimap window: followPlayback should pause
    fireEvent.pointerDown(minimapSlider, { button: 0, clientX: 20, pointerId: 1 });
    act(() => {
      emit(50);
    });
    expect(onRangeChange).not.toHaveBeenCalled();

    // Release pointer: subsequent ticks should resume centering
    fireEvent.pointerUp(window, { clientX: 20, pointerId: 1 });
    act(() => {
      emit(60);
    });
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 50, end: 70 });
  });

  it('centers and drags the minimap preview window when clicking on the outer minimap track', () => {
    const onRangeChange = vi.fn();

    render(
      <Timeline.Root
        duration={100}
        defaultRange={{ start: 0, end: 20 }}
        onRangeChange={onRangeChange}
      >
        <Timeline.Minimap />
      </Timeline.Root>,
    );

    const minimap = screen.getByRole('region', { name: 'Timeline overview' });
    vi.spyOn(minimap, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 200,
      bottom: 40,
      width: 200,
      height: 40,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    // Click at 50% (100px => 50s): 20s window centers to [40, 60]
    fireEvent.pointerDown(minimap, { button: 0, clientX: 100, pointerId: 1 });
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 40, end: 60 });

    // Drag to 75% (150px => 75s): 20s window moves to [65, 85]
    fireEvent.pointerMove(minimap, { clientX: 150, pointerId: 1 });
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 65, end: 85 });

    fireEvent.pointerUp(minimap, { clientX: 150, pointerId: 1 });
  });

  it('selects a range without seeking when dragging with Alt/Option or in selectionMode', () => {
    const onSeek = vi.fn();
    const onSelectionEnd = vi.fn();

    render(
      <Timeline.Root duration={100} onSeek={onSeek} onSelectionEnd={onSelectionEnd}>
        <Timeline.Viewport>
          <Timeline.Track>
            <Timeline.Selection />
            <Timeline.Scrubber />
          </Timeline.Track>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    const slider = screen.getByRole('slider', { name: 'Seek timeline' });
    const scrubber = slider.parentElement;
    if (!(scrubber instanceof HTMLDivElement)) {
      throw new Error('Expected scrubber wrapper div');
    }

    vi.spyOn(scrubber, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 200,
      bottom: 40,
      width: 200,
      height: 40,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fireEvent.pointerDown(scrubber, { button: 0, clientX: 40, altKey: true, pointerId: 1 });
    fireEvent.pointerMove(scrubber, { clientX: 120, altKey: true, pointerId: 1 });
    expect(document.querySelector('[data-timeline-selection]')).toBeInTheDocument();

    fireEvent.pointerUp(scrubber, { clientX: 120, altKey: true, pointerId: 1 });
    expect(onSeek).not.toHaveBeenCalled();
    expect(onSelectionEnd).toHaveBeenCalledWith({ start: 20, end: 60 });
  });

  it('renders calendar-style stacked lanes in Timeline.Lanes', () => {
    const onSelect = vi.fn();

    render(
      <Timeline.Root duration={100}>
        <Timeline.Viewport>
          <Timeline.Lanes laneCount={2} laneHeight={24} laneGap={4} paddingY={6}>
            <Timeline.Region
              id="r1"
              start={10}
              end={50}
              lane={0}
              interactive
              aria-label="First range"
              onSelect={onSelect}
            >
              First range
            </Timeline.Region>
            <Timeline.Region
              id="r2"
              start={20}
              end={60}
              lane={1}
              interactive
              aria-label="Second range"
              onSelect={onSelect}
            >
              Second range
            </Timeline.Region>
          </Timeline.Lanes>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    const first = screen.getByRole('button', { name: 'First range' });
    const second = screen.getByRole('button', { name: 'Second range' });
    expect(first).toHaveAttribute('data-timeline-lane', '0');
    expect(second).toHaveAttribute('data-timeline-lane', '1');

    fireEvent.click(second);
    expect(onSelect).toHaveBeenCalledWith('r2', { start: 20, end: 60 });
  });

  it('pans the zoomed timeline without seeking when holding Space and dragging on the scrubber', () => {
    const onSeek = vi.fn();
    const onRangeChange = vi.fn();

    render(
      <Timeline.Root
        duration={100}
        defaultRange={{ start: 20, end: 60 }}
        onSeek={onSeek}
        onRangeChange={onRangeChange}
      >
        <Timeline.Viewport data-testid="space-pan-viewport">
          <Timeline.Track>
            <Timeline.Scrubber />
          </Timeline.Track>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    const viewport = screen.getByTestId('space-pan-viewport');
    Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: 400 });
    viewport.dispatchEvent(new Event('resize'));

    const slider = screen.getByRole('slider', { name: 'Seek timeline' });
    const scrubber = slider.parentElement;
    if (!(scrubber instanceof HTMLDivElement)) {
      throw new Error('Expected scrubber wrapper div');
    }

    // Hover scrubber, hold Space, and drag left by 50px
    fireEvent.pointerEnter(scrubber);
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(scrubber).toHaveAttribute('data-pan-mode', 'true');

    fireEvent.pointerDown(scrubber, { button: 0, clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(scrubber, { clientX: 50, pointerId: 1 });
    fireEvent.pointerUp(scrubber, { clientX: 50, pointerId: 1 });
    fireEvent.keyUp(window, { key: ' ', code: 'Space' });

    expect(onSeek).not.toHaveBeenCalled();
    expect(scrubber).not.toHaveAttribute('data-pan-mode');
  });

  it('renders draggable and resizable Cubase-style loop locators inside Timeline.Ruler', () => {
    const onRangeChange = vi.fn();

    render(
      <Timeline.Root duration={100} defaultRange={{ start: 0, end: 100 }}>
        <Timeline.Viewport>
          <Timeline.Ruler>
            <Timeline.LoopRange start={20} end={60} active onRangeChange={onRangeChange} />
          </Timeline.Ruler>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    const loopRange = document.querySelector('[data-timeline-loop-range]');
    const startLocator = document.querySelector('[data-timeline-loop-locator="start"]');
    const endLocator = document.querySelector('[data-timeline-loop-locator="end"]');
    if (
      !(loopRange instanceof HTMLDivElement) ||
      !(startLocator instanceof HTMLSpanElement) ||
      !(endLocator instanceof HTMLSpanElement) ||
      !(loopRange.parentElement instanceof HTMLDivElement)
    ) {
      throw new Error('Expected loop range and start/end locators inside ruler');
    }

    expect(loopRange).toHaveAttribute('data-active', 'true');
    expect(loopRange).toHaveAttribute('data-interactive', 'true');

    vi.spyOn(loopRange.parentElement, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 200,
      bottom: 32,
      width: 200,
      height: 32,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    // Drag bar +20px (+10s on 200px width for 100s span) => [30, 70]
    fireEvent.pointerDown(loopRange, { button: 0, clientX: 60, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 80, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: 80, pointerId: 1 });
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 30, end: 70 });

    // Resize start locator +10px (+5s) => [25, 60]
    fireEvent.pointerDown(startLocator, { button: 0, clientX: 40, pointerId: 2 });
    fireEvent.pointerMove(window, { clientX: 50, pointerId: 2 });
    fireEvent.pointerUp(window, { clientX: 50, pointerId: 2 });
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 25, end: 60 });

    // Resize end locator +20px (+10s) => [20, 70]
    fireEvent.pointerDown(endLocator, { button: 0, clientX: 120, pointerId: 3 });
    fireEvent.pointerMove(window, { clientX: 140, pointerId: 3 });
    fireEvent.pointerUp(window, { clientX: 140, pointerId: 3 });
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 20, end: 70 });
  });

  it('supports keyboard move and edge resize on both Timeline.LoopRange and Timeline.Minimap', async () => {
    const user = userEvent.setup();
    const onLoopChange = vi.fn();
    const onRangeChange = vi.fn();

    render(
      <Timeline.Root
        duration={100}
        defaultRange={{ start: 20, end: 40 }}
        onRangeChange={onRangeChange}
      >
        <Timeline.Viewport>
          <Timeline.Ruler>
            <Timeline.LoopRange start={25} end={35} active onRangeChange={onLoopChange} />
          </Timeline.Ruler>
        </Timeline.Viewport>
        <Timeline.Minimap />
      </Timeline.Root>,
    );

    const loopBar = screen.getByRole('slider', { name: 'Loop range' });
    loopBar.focus();
    await user.keyboard('{ArrowRight}');
    expect(onLoopChange).toHaveBeenLastCalledWith({ start: 26, end: 36 });

    const loopStart = screen.getByRole('slider', { name: 'Loop start' });
    loopStart.focus();
    await user.keyboard('{ArrowLeft}');
    expect(onLoopChange).toHaveBeenLastCalledWith({ start: 24, end: 35 });

    const minimapEnd = screen.getByRole('slider', { name: 'Resize visible end' });
    minimapEnd.focus();
    await user.keyboard('{ArrowRight}');
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 20, end: 42 });
  });

  it('releases drag cleanly and resumes followPlayback when dragging loop start past the left zoomed edge', () => {
    const onRangeChange = vi.fn();
    let emitTime: ((t: number) => void) | null = null;

    function StatefulLoop(): React.ReactElement {
      const [loop, setLoop] = React.useState({ start: 22, end: 30 });
      return (
        <Timeline.Root
          duration={100}
          defaultRange={{ start: 20, end: 40 }}
          followPlayback
          subscribeTime={(listener) => {
            emitTime = listener;
            return () => {
              emitTime = null;
            };
          }}
          onRangeChange={onRangeChange}
        >
          <Timeline.Viewport>
            <Timeline.Ruler>
              <Timeline.LoopRange
                start={loop.start}
                end={loop.end}
                active
                onRangeChange={setLoop}
              />
            </Timeline.Ruler>
          </Timeline.Viewport>
        </Timeline.Root>
      );
    }

    render(<StatefulLoop />);

    const loopRange = document.querySelector('[data-timeline-loop-range]');
    const startLocator = document.querySelector('[data-timeline-loop-locator="start"]');
    if (
      !(loopRange instanceof HTMLDivElement) ||
      !(startLocator instanceof HTMLSpanElement) ||
      !(loopRange.parentElement instanceof HTMLDivElement)
    ) {
      throw new Error('Expected loop range and start locator');
    }

    vi.spyOn(loopRange.parentElement, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 200,
      bottom: 32,
      width: 200,
      height: 32,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    // Drag start locator past the left edge (20s -> 15s), which unmounts the start flag mid-drag
    fireEvent.pointerDown(startLocator, { button: 0, clientX: 20, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: -50, pointerId: 1 });
    expect(document.querySelector('[data-timeline-loop-locator="start"]')).not.toBeInTheDocument();

    // Releasing pointer on window ends dragging cleanly and resumes followPlayback
    fireEvent.pointerUp(window, { clientX: -50, pointerId: 1 });
    expect(loopRange).toHaveAttribute('data-dragging', 'false');

    if (!emitTime) {
      throw new Error('Expected subscribeTime listener');
    }
    const emit: (t: number) => void = emitTime;
    act(() => {
      emit(60);
    });
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 50, end: 70 });
  });

  it('does not pan the zoomed timeline when dragging the loop bar or locators past the ruler threshold', () => {
    const onViewportRangeChange = vi.fn();
    const onLoopChange = vi.fn();

    render(
      <Timeline.Root
        duration={100}
        defaultRange={{ start: 20, end: 40 }}
        onRangeChange={onViewportRangeChange}
      >
        <Timeline.Viewport>
          <Timeline.Ruler>
            <Timeline.LoopRange start={24} end={32} active onRangeChange={onLoopChange} />
          </Timeline.Ruler>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    const loopRange = document.querySelector('[data-timeline-loop-range]');
    const startLocator = document.querySelector('[data-timeline-loop-locator="start"]');
    if (
      !(loopRange instanceof HTMLDivElement) ||
      !(startLocator instanceof HTMLSpanElement) ||
      !(loopRange.parentElement instanceof HTMLDivElement)
    ) {
      throw new Error('Expected loop range and start locator inside ruler');
    }

    const ruler = loopRange.parentElement;
    vi.spyOn(ruler, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 200,
      bottom: 32,
      width: 200,
      height: 32,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    // Drag start locator by 30px (well past ruler's 4px drag threshold), firing pointermove on ruler/window
    fireEvent.pointerDown(startLocator, { button: 0, clientX: 40, pointerId: 1 });
    fireEvent.pointerMove(ruler, { clientX: 70, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: 70, pointerId: 1 });

    expect(onLoopChange).toHaveBeenLastCalledWith({ start: 27, end: 32 });
    expect(onViewportRangeChange).not.toHaveBeenCalled();

    // Drag loop bar itself by 20px, firing pointermove on ruler/window
    fireEvent.pointerDown(loopRange, { button: 0, clientX: 80, pointerId: 2 });
    fireEvent.pointerMove(ruler, { clientX: 100, pointerId: 2 });
    fireEvent.pointerUp(window, { clientX: 100, pointerId: 2 });

    expect(onLoopChange).toHaveBeenLastCalledWith({ start: 26, end: 34 });
    expect(onViewportRangeChange).not.toHaveBeenCalled();
  });

  it('renders generic decimal ticks by default and supports custom getTicks and formatTick', () => {
    const { rerender } = render(
      <Timeline.Root duration={10000} maxZoom={5000} range={{ start: 1000, end: 1500 }}>
        <Timeline.Viewport>
          <Timeline.Ruler />
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    expect(screen.getByText('1000')).toBeInTheDocument();
    expect(screen.getByText('1100')).toBeInTheDocument();
    expect(screen.getByText('1500')).toBeInTheDocument();

    rerender(
      <Timeline.Root duration={100} maxZoom={5000} range={{ start: 10, end: 11 }}>
        <Timeline.Viewport>
          <Timeline.Ruler />
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    expect(screen.getByText('10')).toBeInTheDocument();
    expect(screen.getByText('10.2')).toBeInTheDocument();
    expect(screen.getByText('11')).toBeInTheDocument();

    rerender(
      <Timeline.Root duration={42} range={{ start: 0, end: 14 }}>
        <Timeline.Viewport>
          <Timeline.Ruler
            getTicks={({ start, end }) => [
              { value: start, major: true, label: 'Week 1' },
              { value: 7, major: true, label: 'Week 2' },
              { value: 3.5, major: false },
              { value: end, major: true },
            ]}
            formatTick={(v) => `Day ${v}`}
          />
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    expect(screen.getByText('Week 1')).toBeInTheDocument();
    expect(screen.getByText('Week 2')).toBeInTheDocument();
    expect(screen.getByText('Day 14')).toBeInTheDocument();
  });

  it('prevents cursor seek after releasing a loop drag over the ruler and supports Ctrl/Cmd+click (In) and Alt+click (Out)', () => {
    const onSeek = vi.fn();
    const onLoopChange = vi.fn();
    const onSetRangeStart = vi.fn();
    const onSetRangeEnd = vi.fn();

    render(
      <Timeline.Root duration={100} defaultRange={{ start: 0, end: 100 }} onSeek={onSeek}>
        <Timeline.Viewport>
          <Timeline.Ruler onSetRangeStart={onSetRangeStart} onSetRangeEnd={onSetRangeEnd}>
            <Timeline.LoopRange start={20} end={60} active onRangeChange={onLoopChange} />
          </Timeline.Ruler>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    const loopRange = document.querySelector('[data-timeline-loop-range]');
    const startLocator = document.querySelector('[data-timeline-loop-locator="start"]');
    if (
      !(loopRange instanceof HTMLDivElement) ||
      !(startLocator instanceof HTMLSpanElement) ||
      !(loopRange.parentElement instanceof HTMLDivElement)
    ) {
      throw new Error('Expected loop range and start locator inside ruler');
    }

    const ruler = loopRange.parentElement;
    vi.spyOn(ruler, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 200,
      bottom: 32,
      width: 200,
      height: 32,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    // Drag start locator and release on ruler, followed by browser's synthetic click on ruler
    fireEvent.pointerDown(startLocator, { button: 0, clientX: 40, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 60, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: 60, pointerId: 1 });
    fireEvent.click(ruler, { clientX: 60 });
    expect(onLoopChange).toHaveBeenLastCalledWith({ start: 30, end: 60 });
    expect(onSeek).not.toHaveBeenCalled();

    // Ctrl+pointerdown and drag anywhere (including inside loopRange) moves range start without seeking
    fireEvent.pointerDown(loopRange, { button: 0, clientX: 50, ctrlKey: true, pointerId: 2 });
    expect(onSetRangeStart).toHaveBeenLastCalledWith(25);
    fireEvent.pointerMove(window, { clientX: 70, ctrlKey: true, pointerId: 2 });
    expect(onSetRangeStart).toHaveBeenLastCalledWith(35);
    fireEvent.pointerUp(window, { clientX: 70, ctrlKey: true, pointerId: 2 });
    fireEvent.click(ruler, { clientX: 70, ctrlKey: true });
    expect(onLoopChange).toHaveBeenCalledTimes(1); // did not trigger bar move
    expect(onSeek).not.toHaveBeenCalled();

    // Alt+pointerdown and drag anywhere (including inside loopRange) moves range end without seeking
    fireEvent.pointerDown(loopRange, { button: 0, clientX: 90, altKey: true, pointerId: 3 });
    expect(onSetRangeEnd).toHaveBeenLastCalledWith(45);
    fireEvent.pointerMove(window, { clientX: 150, altKey: true, pointerId: 3 });
    expect(onSetRangeEnd).toHaveBeenLastCalledWith(75);
    fireEvent.pointerUp(window, { clientX: 150, altKey: true, pointerId: 3 });
    fireEvent.click(ruler, { clientX: 150, altKey: true });
    expect(onLoopChange).toHaveBeenCalledTimes(1); // did not trigger bar move
    expect(onSeek).not.toHaveBeenCalled();
  });

  it('clamps LoopRange and Minimap resize to max(time minimum, pixel minimum)', () => {
    const onLoopChange = vi.fn();
    const onRangeChange = vi.fn();

    const { rerender } = render(
      <Timeline.Root duration={100} range={{ start: 0, end: 100 }} onRangeChange={onRangeChange}>
        <Timeline.Viewport>
          <Timeline.Ruler>
            <Timeline.LoopRange
              start={20}
              end={60}
              minSpan={5}
              active
              onRangeChange={onLoopChange}
            />
          </Timeline.Ruler>
        </Timeline.Viewport>
        <Timeline.Minimap minSpan={2} />
      </Timeline.Root>,
    );

    const loopRange = document.querySelector('[data-timeline-loop-range]');
    const startLocator = document.querySelector('[data-timeline-loop-locator="start"]');
    const minimap = screen.getByRole('region', { name: 'Timeline overview' });
    const minimapStart = screen.getByRole('slider', { name: 'Resize visible start' });
    if (
      !(loopRange instanceof HTMLDivElement) ||
      !(startLocator instanceof HTMLSpanElement) ||
      !(loopRange.parentElement instanceof HTMLDivElement)
    ) {
      throw new Error('Expected loop range and start locator inside ruler');
    }

    const ruler = loopRange.parentElement;
    const mockRect = {
      left: 0,
      top: 0,
      right: 200,
      bottom: 32,
      width: 200,
      height: 32,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    };
    vi.spyOn(ruler, 'getBoundingClientRect').mockReturnValue(mockRect);
    vi.spyOn(minimap, 'getBoundingClientRect').mockReturnValue(mockRect);

    // Zoomed out (100s across 200px): pixel min for LoopRange (28px) is 14s > time min (5s)
    fireEvent.pointerDown(startLocator, { button: 0, clientX: 40, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 120, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: 120, pointerId: 1 });
    expect(onLoopChange).toHaveBeenLastCalledWith({ start: 46, end: 60 });

    // Zoomed out (100s across 200px): pixel min for Minimap (24px) is 12s > time min (2s)
    fireEvent.pointerDown(minimapStart, { button: 0, clientX: 0, pointerId: 2 });
    fireEvent.pointerMove(window, { clientX: 200, pointerId: 2 });
    fireEvent.pointerUp(window, { clientX: 200, pointerId: 2 });
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 88, end: 100 });

    // Zoomed in (10s across 200px): pixel min for LoopRange (28px) is 1.4s < time min (5s)
    rerender(
      <Timeline.Root duration={100} range={{ start: 20, end: 30 }} onRangeChange={onRangeChange}>
        <Timeline.Viewport>
          <Timeline.Ruler>
            <Timeline.LoopRange
              start={21}
              end={29}
              minSpan={5}
              active
              onRangeChange={onLoopChange}
            />
          </Timeline.Ruler>
        </Timeline.Viewport>
        <Timeline.Minimap minSpan={2} />
      </Timeline.Root>,
    );

    const zoomedStartLocator = document.querySelector('[data-timeline-loop-locator="start"]');
    if (!(zoomedStartLocator instanceof HTMLSpanElement)) {
      throw new Error('Expected zoomed start locator');
    }
    fireEvent.pointerDown(zoomedStartLocator, { button: 0, clientX: 20, pointerId: 3 });
    fireEvent.pointerMove(window, { clientX: 180, pointerId: 3 });
    fireEvent.pointerUp(window, { clientX: 180, pointerId: 3 });
    expect(onLoopChange).toHaveBeenLastCalledWith({ start: 24, end: 29 });
  });

  it('clears initial percentage left style on Playhead once viewport width is measured', () => {
    render(
      <Timeline.Root duration={200} defaultCurrentTime={128}>
        <WidthControl />
        <Timeline.Viewport>
          <Timeline.Track>
            <Timeline.Playhead data-testid="playhead" />
          </Timeline.Track>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    const playhead = screen.getByTestId('playhead');

    // Initially viewportWidth is 0 in JSDOM, so playhead uses percentage left
    expect(playhead.style.left).toBe('64%');
    expect(playhead.style.transform).toBe('');

    // Once viewportWidth is measured, left must be cleared so it does not stack with translate3d
    fireEvent.click(screen.getByRole('button', { name: 'Measure' }));
    expect(playhead.style.left).toBe('');
    expect(playhead.style.transform).toBe('translate3d(320px, 0px, 0px)');

    // Transitioning back to unmeasured width restores percentage left and clears transform
    fireEvent.click(screen.getByRole('button', { name: 'Unmeasure' }));
    expect(playhead.style.left).toBe('64%');
    expect(playhead.style.transform).toBe('');
  });

  it('pans zoomed Timeline.Lanes on empty-space drag by default and ignores interactive regions', () => {
    const onRangeChange = vi.fn();
    const { rerender } = render(
      <Timeline.Root duration={100} range={{ start: 20, end: 40 }} onRangeChange={onRangeChange}>
        <WidthControl />
        <Timeline.Viewport>
          <Timeline.Lanes laneCount={1}>
            <Timeline.Region id="r1" start={24} end={30} lane={0} interactive>
              Task
            </Timeline.Region>
          </Timeline.Lanes>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    // Measure viewportWidth to 500px via WidthControl (20 units across 500px => -50px delta pans +2 units)
    fireEvent.click(screen.getByRole('button', { name: 'Measure' }));

    const lanes = document.querySelector('[data-timeline-lanes]');
    const region = document.querySelector('[data-timeline-region-id="r1"]');
    if (!(lanes instanceof HTMLDivElement) || !(region instanceof HTMLButtonElement)) {
      throw new Error('Expected Timeline.Lanes and interactive Timeline.Region');
    }

    // Dragging on empty lane space pans
    fireEvent.pointerDown(lanes, { button: 0, clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(lanes, { clientX: 50, pointerId: 1 });
    fireEvent.pointerUp(lanes, { clientX: 50, pointerId: 1 });
    expect(onRangeChange).toHaveBeenCalledWith({ start: 22, end: 42 });

    onRangeChange.mockClear();

    // Dragging starting on an interactive region must NOT pan lanes
    fireEvent.pointerDown(region, { button: 0, clientX: 60, pointerId: 2 });
    fireEvent.pointerMove(lanes, { clientX: 10, pointerId: 2 });
    fireEvent.pointerUp(lanes, { clientX: 10, pointerId: 2 });
    expect(onRangeChange).not.toHaveBeenCalled();

    // Opting out via panOnDrag={false} disables lane drag panning
    rerender(
      <Timeline.Root duration={100} range={{ start: 20, end: 40 }} onRangeChange={onRangeChange}>
        <WidthControl />
        <Timeline.Viewport>
          <Timeline.Lanes laneCount={1} panOnDrag={false}>
            <Timeline.Region id="r1" start={24} end={30} lane={0} interactive>
              Task
            </Timeline.Region>
          </Timeline.Lanes>
        </Timeline.Viewport>
      </Timeline.Root>,
    );
    fireEvent.pointerDown(lanes, { button: 0, clientX: 100, pointerId: 3 });
    fireEvent.pointerMove(lanes, { clientX: 50, pointerId: 3 });
    fireEvent.pointerUp(lanes, { clientX: 50, pointerId: 3 });
    expect(onRangeChange).not.toHaveBeenCalled();
  });

  it('supports enabling movable and resizable independently on Timeline.Region', () => {
    const onRegionRange = vi.fn();
    const onSelect = vi.fn();

    render(
      <Timeline.Root duration={100} range={{ start: 0, end: 100 }}>
        <Timeline.Viewport>
          <Timeline.Lanes laneCount={2}>
            <Timeline.Region
              id="move-only"
              start={10}
              end={30}
              lane={0}
              interactive
              movable
              onSelect={onSelect}
              onRangeChange={onRegionRange}
            >
              Move only
            </Timeline.Region>
            <Timeline.Region
              id="resize-only"
              start={40}
              end={60}
              lane={1}
              resizable
              minSpan={5}
              onRangeChange={onRegionRange}
            >
              Resize only
            </Timeline.Region>
          </Timeline.Lanes>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    const lanes = document.querySelector('[data-timeline-lanes]');
    const moveOnly = document.querySelector('[data-timeline-region-id="move-only"]');
    const resizeOnly = document.querySelector('[data-timeline-region-id="resize-only"]');
    if (
      !(lanes instanceof HTMLDivElement) ||
      !(moveOnly instanceof HTMLDivElement) ||
      !(resizeOnly instanceof HTMLDivElement)
    ) {
      throw new Error('Expected lanes and regions');
    }

    vi.spyOn(lanes, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 200,
      bottom: 60,
      width: 200,
      height: 60,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    // Move-only has no resize handles
    expect(moveOnly.querySelector('[data-timeline-region-handle]')).toBeNull();
    // Moving 20px (10 units) moves range from 10..30 to 20..40 and suppresses select click
    fireEvent.pointerDown(moveOnly, { button: 0, clientX: 40, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 60, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: 60, pointerId: 1 });
    fireEvent.click(moveOnly);
    expect(onRegionRange).toHaveBeenLastCalledWith('move-only', { start: 20, end: 40 });
    expect(onSelect).not.toHaveBeenCalled();

    // Clean click without drag still triggers onSelect
    fireEvent.pointerDown(moveOnly, { button: 0, clientX: 40, pointerId: 2 });
    fireEvent.pointerUp(window, { clientX: 40, pointerId: 2 });
    fireEvent.click(moveOnly);
    expect(onSelect).toHaveBeenCalledTimes(1);

    onRegionRange.mockClear();

    // Resize-only ignores body move drags
    fireEvent.pointerDown(resizeOnly, { button: 0, clientX: 100, pointerId: 3 });
    fireEvent.pointerMove(window, { clientX: 140, pointerId: 3 });
    fireEvent.pointerUp(window, { clientX: 140, pointerId: 3 });
    expect(onRegionRange).not.toHaveBeenCalled();

    // Resize-only end handle resizes end edge
    const endHandle = resizeOnly.querySelector('[data-timeline-region-handle="end"]');
    if (!(endHandle instanceof HTMLSpanElement)) {
      throw new Error('Expected resize-only end handle');
    }
    fireEvent.pointerDown(endHandle, { button: 0, clientX: 120, pointerId: 4 });
    fireEvent.pointerMove(window, { clientX: 150, pointerId: 4 });
    fireEvent.pointerUp(window, { clientX: 150, pointerId: 4 });
    expect(onRegionRange).toHaveBeenLastCalledWith('resize-only', { start: 40, end: 75 });
  });

  it('does not show selection mode or start selection on Alt when no Timeline.Selection is mounted', () => {
    const onSelectionChange = vi.fn();
    const onSeek = vi.fn();

    render(
      <Timeline.Root duration={100} onSeek={onSeek} onSelectionChange={onSelectionChange}>
        <Timeline.Viewport>
          <Timeline.Track>
            <Timeline.Scrubber />
          </Timeline.Track>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    const scrubber = document.querySelector('[data-timeline-scrubber]');
    if (!(scrubber instanceof HTMLDivElement)) {
      throw new Error('Expected Timeline.Scrubber');
    }

    vi.spyOn(scrubber, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 200,
      bottom: 40,
      width: 200,
      height: 40,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fireEvent.keyDown(window, { key: 'Alt' });
    expect(scrubber).not.toHaveAttribute('data-selection-mode', 'true');

    fireEvent.pointerDown(scrubber, { button: 0, clientX: 40, altKey: true, pointerId: 1 });
    fireEvent.pointerMove(scrubber, { clientX: 120, altKey: true, pointerId: 1 });
    fireEvent.pointerUp(scrubber, { clientX: 120, altKey: true, pointerId: 1 });
    expect(onSelectionChange).not.toHaveBeenCalled();
    expect(onSeek).toHaveBeenCalledWith(60);
  });

  it('renders interactive track Timeline.Region as a clickable header tab paired with a full-height backdrop', () => {
    const onSelect = vi.fn();

    render(
      <Timeline.Root duration={32} range={{ start: 0, end: 32 }}>
        <Timeline.Viewport>
          <Timeline.Track>
            <Timeline.Region
              id="sec-intro"
              start={0}
              end={8}
              intent="info"
              interactive
              onSelect={onSelect}
            >
              Intro
            </Timeline.Region>
            <Timeline.Scrubber />
          </Timeline.Track>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    const backdrop = document.querySelector('[data-timeline-region-backdrop="sec-intro"]');
    const tab = screen.getByRole('button', { name: 'Intro' });
    if (!(backdrop instanceof HTMLDivElement)) {
      throw new Error('Expected region backdrop element');
    }

    expect(backdrop).toHaveAttribute('aria-hidden', 'true');
    expect(backdrop).toHaveAttribute('data-active', 'false');

    fireEvent.pointerEnter(tab);
    expect(backdrop).toHaveAttribute('data-hovered', 'true');

    fireEvent.click(tab);
    expect(onSelect).toHaveBeenCalledWith('sec-intro', { start: 0, end: 8 });
    expect(tab).toHaveAttribute('aria-pressed', 'true');
    expect(backdrop).toHaveAttribute('data-active', 'true');
  });

  it('does not capture pointer or pan when pressing interactive or movable regions inside zoomed Lanes', () => {
    const onRangeChange = vi.fn();
    const onRegionRange = vi.fn();
    const onSelect = vi.fn();

    render(
      <Timeline.Root duration={100} range={{ start: 0, end: 50 }} onRangeChange={onRangeChange}>
        <WidthControl />
        <Timeline.Viewport>
          <Timeline.Lanes laneCount={2}>
            <Timeline.Region
              id="other-comment"
              start={5}
              end={15}
              lane={0}
              interactive
              onSelect={onSelect}
              aria-label="Other comment"
            >
              Other
            </Timeline.Region>
            <Timeline.Region
              id="own-comment"
              start={20}
              end={35}
              lane={1}
              interactive
              movable
              resizable
              onRangeChange={onRegionRange}
              onSelect={onSelect}
              aria-label="Own comment"
            >
              Own
            </Timeline.Region>
          </Timeline.Lanes>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Measure' }));

    const lanes = document.querySelector('[data-timeline-lanes]');
    const otherRegion = screen.getByRole('button', { name: 'Other comment' });
    const ownRegion = screen.getByRole('slider', { name: 'Own comment' });
    if (!(lanes instanceof HTMLDivElement)) {
      throw new Error('Expected Timeline.Lanes');
    }

    const lanesCaptureSpy = vi.fn();
    Object.defineProperty(lanes, 'setPointerCapture', {
      configurable: true,
      value: lanesCaptureSpy,
    });

    vi.spyOn(lanes, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 500,
      bottom: 64,
      width: 500,
      height: 64,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    // Pressing and clicking an interactive non-movable region must not trigger lanes pointer capture
    fireEvent.pointerDown(otherRegion, { button: 0, clientX: 80, pointerId: 1 });
    expect(lanesCaptureSpy).not.toHaveBeenCalled();
    fireEvent.pointerMove(otherRegion, { clientX: 140, pointerId: 1 });
    fireEvent.pointerUp(otherRegion, { clientX: 140, pointerId: 1 });
    expect(onRangeChange).not.toHaveBeenCalled();
    fireEvent.click(otherRegion);
    expect(onSelect).toHaveBeenCalledWith('other-comment', { start: 5, end: 15 });

    // Dragging a movable region must not trigger lanes pointer capture or pan the timeline
    fireEvent.pointerDown(ownRegion, { button: 0, clientX: 250, pointerId: 2 });
    expect(lanesCaptureSpy).not.toHaveBeenCalled();
    fireEvent.pointerMove(window, { clientX: 300, pointerId: 2 });
    fireEvent.pointerUp(window, { clientX: 300, pointerId: 2 });
    expect(onRangeChange).not.toHaveBeenCalled();
    expect(onRegionRange).toHaveBeenLastCalledWith('own-comment', { start: 25, end: 40 });
  });

  it('syncs hover time when hovering Ruler and optionally when hovering Lanes', () => {
    const hoverListener = vi.fn();
    function HoverObserver(): null {
      const { subscribeHoverTime } = useTimeline();
      React.useEffect(() => subscribeHoverTime(hoverListener), [subscribeHoverTime]);
      return null;
    }

    const { rerender } = render(
      <Timeline.Root duration={100} range={{ start: 0, end: 100 }}>
        <HoverObserver />
        <Timeline.Viewport>
          <Timeline.Ruler data-testid="ruler" />
          <Timeline.Lanes laneCount={1}>
            <Timeline.Region id="r1" start={10} end={30} lane={0} aria-label="R1" />
          </Timeline.Lanes>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    const rulerEl = screen.getByTestId('ruler');
    const lanes = document.querySelector('[data-timeline-lanes]');
    if (!(lanes instanceof HTMLDivElement)) {
      throw new Error('Expected Timeline.Lanes');
    }

    const rect = {
      left: 0,
      top: 0,
      right: 200,
      bottom: 32,
      width: 200,
      height: 32,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    };
    vi.spyOn(rulerEl, 'getBoundingClientRect').mockReturnValue(rect);
    vi.spyOn(lanes, 'getBoundingClientRect').mockReturnValue(rect);

    // Ruler always updates and clears hover time
    fireEvent.pointerMove(rulerEl, { clientX: 50 });
    expect(hoverListener).toHaveBeenLastCalledWith(25);
    fireEvent.pointerLeave(rulerEl);
    expect(hoverListener).toHaveBeenLastCalledWith(null);

    // Lanes do not update hover time by default
    hoverListener.mockClear();
    fireEvent.pointerMove(lanes, { clientX: 100 });
    expect(hoverListener).not.toHaveBeenCalled();

    // Lanes update and clear hover time when syncHover is enabled
    rerender(
      <Timeline.Root duration={100} range={{ start: 0, end: 100 }}>
        <HoverObserver />
        <Timeline.Viewport>
          <Timeline.Ruler data-testid="ruler" />
          <Timeline.Lanes laneCount={1} syncHover>
            <Timeline.Region id="r1" start={10} end={30} lane={0} aria-label="R1" />
          </Timeline.Lanes>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    const syncedLanes = document.querySelector('[data-timeline-lanes]');
    if (!(syncedLanes instanceof HTMLDivElement)) {
      throw new Error('Expected synced Timeline.Lanes');
    }
    vi.spyOn(syncedLanes, 'getBoundingClientRect').mockReturnValue(rect);

    fireEvent.pointerMove(syncedLanes, { clientX: 150 });
    expect(hoverListener).toHaveBeenLastCalledWith(75);
    fireEvent.pointerLeave(syncedLanes);
    expect(hoverListener).toHaveBeenLastCalledWith(null);
  });

  it('Timeline.HoverLine follows the hover time and formats its label', () => {
    render(
      <Timeline.Root duration={100} range={{ start: 0, end: 100 }}>
        <Timeline.Viewport>
          <Timeline.Ruler data-testid="ruler" />
          <Timeline.HoverLine showLabel formatLabel={(t) => `t=${t}`} data-testid="hover-line" />
        </Timeline.Viewport>
      </Timeline.Root>,
    );
    const ruler = screen.getByTestId('ruler');
    const line = screen.getByTestId('hover-line');
    vi.spyOn(ruler, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 200,
      bottom: 32,
      width: 200,
      height: 32,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    expect(line).toHaveStyle({ visibility: 'hidden' });
    fireEvent.pointerMove(ruler, { clientX: 50 });
    expect(line).toHaveStyle({ visibility: 'visible' });
    expect(line).toHaveTextContent('t=25');
    fireEvent.pointerLeave(ruler);
    expect(line).toHaveStyle({ visibility: 'hidden' });
  });

  it('snaps hover and scrub times to the snap grid unless Shift is held', () => {
    const onSeek = vi.fn();
    const hoverListener = vi.fn();
    function HoverObserver(): null {
      const { subscribeHoverTime } = useTimeline();
      React.useEffect(() => subscribeHoverTime(hoverListener), [subscribeHoverTime]);
      return null;
    }
    render(
      <Timeline.Root duration={100} range={{ start: 0, end: 100 }} snap={5} onSeek={onSeek}>
        <HoverObserver />
        <Timeline.Viewport>
          <Timeline.Ruler data-testid="ruler" />
        </Timeline.Viewport>
      </Timeline.Root>,
    );
    const ruler = screen.getByTestId('ruler');
    vi.spyOn(ruler, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 200,
      bottom: 32,
      width: 200,
      height: 32,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fireEvent.pointerMove(ruler, { clientX: 54 }); // raw 27 -> 25
    expect(hoverListener).toHaveBeenLastCalledWith(25);
    fireEvent.pointerMove(ruler, { clientX: 54, shiftKey: true });
    expect(hoverListener).toHaveBeenLastCalledWith(27);
  });

  it('clears the selection with Escape', () => {
    const onSelectionChange = vi.fn();
    render(
      <Timeline.Root
        duration={100}
        selection={{ start: 10, end: 30 }}
        onSelectionChange={onSelectionChange}
      >
        <Timeline.Viewport>
          <Timeline.Scrubber />
          <Timeline.Selection />
        </Timeline.Viewport>
      </Timeline.Root>,
    );
    const selectionEl = document.querySelector('[data-timeline-selection]');
    if (!(selectionEl instanceof HTMLElement)) throw new Error('Expected Timeline.Selection');
    fireEvent.keyDown(selectionEl, { key: 'Escape' });
    expect(onSelectionChange).toHaveBeenCalledWith(null);
  });

  it('zooms to selection with Z and resets zoom with Shift+Z', () => {
    const onRangeChange = vi.fn();
    render(
      <Timeline.Root
        duration={100}
        defaultRange={{ start: 0, end: 100 }}
        selection={{ start: 20, end: 40 }}
        onRangeChange={onRangeChange}
      >
        <Timeline.Viewport>
          <Timeline.Scrubber />
          <Timeline.Selection />
        </Timeline.Viewport>
      </Timeline.Root>,
    );
    const scrubber = screen.getByRole('slider');
    fireEvent.keyDown(scrubber, { key: 'z' });
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 20, end: 40 });
    fireEvent.keyDown(scrubber, { key: 'Z', shiftKey: true });
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 0, end: 100 });
  });

  it('renders floating selection actions without triggering scrubber seek on click', () => {
    const onSeek = vi.fn();
    const onAction = vi.fn();
    render(
      <Timeline.Root duration={100} selection={{ start: 20, end: 50 }} onSeek={onSeek}>
        <Timeline.Viewport>
          <Timeline.Scrubber />
          <Timeline.Selection>
            <button type="button" onClick={onAction}>
              Comment
            </button>
          </Timeline.Selection>
        </Timeline.Viewport>
      </Timeline.Root>,
    );
    const toolbar = screen.getByRole('toolbar', { name: 'Selection actions' });
    expect(toolbar).toBeInTheDocument();
    const btn = screen.getByRole('button', { name: 'Comment' });
    fireEvent.pointerDown(btn, { button: 0, pointerId: 1 });
    fireEvent.click(btn);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onSeek).not.toHaveBeenCalled();
  });

  it('ignores pointer/drag/hover events from popover content inside Lanes while staying interactive inside an outer dialog', () => {
    const onRangeChange = vi.fn();
    const onLoopClick = vi.fn();
    const hoverListener = vi.fn();
    function HoverObserver(): null {
      const { subscribeHoverTime } = useTimeline();
      React.useEffect(() => subscribeHoverTime(hoverListener), [subscribeHoverTime]);
      return null;
    }

    render(
      <dialog open aria-label="Outer dialog">
        <Timeline.Root duration={100} range={{ start: 0, end: 50 }} onRangeChange={onRangeChange}>
          <WidthControl />
          <HoverObserver />
          <Timeline.Viewport>
            <Timeline.Lanes laneCount={1} syncHover>
              <Timeline.Region id="r1" start={10} end={30} lane={0} aria-label="R1" />
              <div popover="auto" aria-label="Comment popover">
                <button type="button" onClick={onLoopClick}>
                  Loop
                </button>
              </div>
            </Timeline.Lanes>
          </Timeline.Viewport>
        </Timeline.Root>
      </dialog>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Measure' }));

    const lanes = document.querySelector('[data-timeline-lanes]');
    const loopButton = screen.getByRole('button', { name: 'Loop', hidden: true });
    if (!(lanes instanceof HTMLDivElement)) {
      throw new Error('Expected Timeline.Lanes');
    }

    const lanesCaptureSpy = vi.fn();
    Object.defineProperty(lanes, 'setPointerCapture', {
      configurable: true,
      value: lanesCaptureSpy,
    });
    vi.spyOn(lanes, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 500,
      bottom: 40,
      width: 500,
      height: 40,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    // Prime hover time on empty lanes so we verify moving into the popover clears it
    fireEvent.pointerMove(lanes, { clientX: 250 });
    expect(hoverListener).toHaveBeenLastCalledWith(25);

    // Interacting inside popover content inside Lanes must not capture, pan, or move hover
    fireEvent.pointerDown(loopButton, { button: 0, clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(loopButton, { clientX: 200, pointerId: 1 });
    fireEvent.pointerUp(loopButton, { clientX: 200, pointerId: 1 });
    fireEvent.click(loopButton);
    expect(lanesCaptureSpy).not.toHaveBeenCalled();
    expect(onRangeChange).not.toHaveBeenCalled();
    expect(hoverListener).toHaveBeenLastCalledWith(null);
    expect(onLoopClick).toHaveBeenCalledTimes(1);

    // Dragging empty lane space still pans even though the Timeline is inside an outer dialog
    fireEvent.pointerDown(lanes, { button: 0, clientX: 200, pointerId: 2 });
    fireEvent.pointerMove(lanes, { clientX: 150, pointerId: 2 });
    fireEvent.pointerUp(lanes, { clientX: 150, pointerId: 2 });
    expect(lanesCaptureSpy).toHaveBeenCalledWith(2);
    expect(onRangeChange).toHaveBeenCalled();
  });

  it('supports global keyboard shortcuts without focusing the timeline while ignoring inputs and browser zoom', () => {
    const onSeek = vi.fn();
    const onRangeChange = vi.fn();

    render(
      <div>
        <button type="button">Play</button>
        <input type="text" aria-label="Comment input" />
        <input type="range" aria-label="Volume" min={0} max={100} defaultValue={50} />
        <Timeline.Root
          duration={100}
          defaultCurrentTime={20}
          keyboardShortcuts="global"
          onSeek={onSeek}
          onRangeChange={onRangeChange}
        >
          <Timeline.Viewport>
            <Timeline.Track>
              <Timeline.Scrubber step={2} largeStep={10} />
            </Timeline.Track>
          </Timeline.Viewport>
        </Timeline.Root>
      </div>,
    );

    // Works globally on document.body / plain button without tabbing into the timeline
    const playBtn = screen.getByRole('button', { name: 'Play' });
    playBtn.focus();
    fireEvent.keyDown(playBtn, { key: '+' });
    expect(onRangeChange).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(playBtn, { key: 'ArrowRight' });
    expect(onSeek).toHaveBeenLastCalledWith(22);

    fireEvent.keyDown(playBtn, { key: 'ArrowRight', shiftKey: true });
    expect(onSeek).toHaveBeenLastCalledWith(32);

    fireEvent.keyDown(playBtn, { key: '0' });
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 0, end: 100 });

    // Does not hijack browser Ctrl/Cmd + zoom
    const rangeCallsBefore = onRangeChange.mock.calls.length;
    fireEvent.keyDown(playBtn, { key: '+', ctrlKey: true });
    fireEvent.keyDown(playBtn, { key: '-', metaKey: true });
    expect(onRangeChange).toHaveBeenCalledTimes(rangeCallsBefore);

    // Does not hijack typing in text inputs
    const textInput = screen.getByRole('textbox', { name: 'Comment input' });
    textInput.focus();
    const seekCallsBefore = onSeek.mock.calls.length;
    fireEvent.keyDown(textInput, { key: '+' });
    fireEvent.keyDown(textInput, { key: 'ArrowRight' });
    expect(onRangeChange).toHaveBeenCalledTimes(rangeCallsBefore);
    expect(onSeek).toHaveBeenCalledTimes(seekCallsBefore);

    // Does not hijack arrow keys on external sliders (e.g. Volume)
    const volumeSlider = screen.getByRole('slider', { name: 'Volume' });
    volumeSlider.focus();
    fireEvent.keyDown(volumeSlider, { key: 'ArrowRight' });
    expect(onSeek).toHaveBeenCalledTimes(seekCallsBefore);
  });

  it('still invokes onSeek(0) when subscribeTime advances past 0 and the user seeks back to 0', () => {
    let listener: ((time: number) => void) | null = null;
    const subscribeTime = (fn: (time: number) => void): (() => void) => {
      listener = fn;
      return () => {
        listener = null;
      };
    };
    const onSeek = vi.fn();

    render(
      <Timeline.Root
        duration={100}
        subscribeTime={subscribeTime}
        keyboardShortcuts="global"
        onSeek={onSeek}
      >
        <Timeline.Viewport>
          <Timeline.Track>
            <Timeline.Scrubber />
          </Timeline.Track>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    // Advance imperative time to 15s without changing React currentTime (still 0)
    act(() => {
      listener?.(15);
    });

    // Pressing Home seeks back to 0 and must still fire onSeek(0)
    fireEvent.keyDown(window, { key: 'Home' });
    expect(onSeek).toHaveBeenCalledWith(0);
  });

  it('pans only when the cursor reaches either inset edge when followPlayback="keepInBounds"', () => {
    let listener: ((time: number) => void) | null = null;
    const subscribeTime = (fn: (time: number) => void): (() => void) => {
      listener = fn;
      return () => {
        listener = null;
      };
    };
    const onRangeChange = vi.fn();

    render(
      <Timeline.Root
        duration={100}
        defaultRange={{ start: 20, end: 60 }}
        subscribeTime={subscribeTime}
        followPlayback="keepInBounds"
        followInsetPx={20}
        onRangeChange={onRangeChange}
      >
        <Timeline.Viewport data-testid="keep-bounds-viewport">
          <Timeline.Track>
            <Timeline.Playhead />
          </Timeline.Track>
        </Timeline.Viewport>
      </Timeline.Root>,
    );

    // Default fallback inset when viewportWidth === 0 is 5% of span (40 * 0.05 = 2) -> inner bounds [22, 58]
    act(() => {
      listener?.(40);
    });
    expect(onRangeChange).not.toHaveBeenCalled();

    act(() => {
      listener?.(57);
    });
    expect(onRangeChange).not.toHaveBeenCalled();

    // Crossing right inset edge (58): pans right so 59 sits at inset 2 from right edge -> [21, 61]
    act(() => {
      listener?.(59);
    });
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 21, end: 61 });

    // Moving back inside [23, 59] does not pan
    const callsAfterRight = onRangeChange.mock.calls.length;
    act(() => {
      listener?.(30);
    });
    expect(onRangeChange).toHaveBeenCalledTimes(callsAfterRight);

    // Crossing left inset edge (23): pans left so 20 sits at inset 2 from left edge -> [18, 58]
    act(() => {
      listener?.(20);
    });
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 18, end: 58 });
  });
});

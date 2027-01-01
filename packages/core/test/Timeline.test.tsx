import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import * as Timeline from '../src/components/Timeline.js';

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
    expect(slider).toHaveAttribute('aria-valuetext', '0:30 of 2:00');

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
});

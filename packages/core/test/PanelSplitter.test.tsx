import { fireEvent, render, screen } from '@testing-library/react';
import React, { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import { PanelSplitter, type PanelSplitterEdge } from '../src/components/PanelSplitter.js';
import * as Sidebar from '../src/components/Sidebar.js';

function dispatchPointer(
  target: Element,
  type: string,
  options: { clientX?: number; clientY?: number; pointerId?: number; button?: number } = {},
): void {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, {
    clientX: { value: options.clientX ?? 0 },
    clientY: { value: options.clientY ?? 0 },
    pointerId: { value: options.pointerId ?? 1 },
    button: { value: options.button ?? 0 },
  });
  fireEvent(target, event);
}

function StandaloneSplitterHarness({
  edge = 'end',
  initialWidth = 280,
  minWidth = 200,
  maxWidth = 400,
  onResizeStart,
  onResizeEnd,
}: {
  edge?: PanelSplitterEdge;
  initialWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  onResizeStart?: (args: { initialWidth: number }) => void;
  onResizeEnd?: (args: { initialWidth: number; finalWidth: number }) => void;
}) {
  const [width, setWidth] = useState(initialWidth);

  return (
    <div>
      <span data-testid="width-readout">{width}</span>
      <PanelSplitter
        label="Resize pane"
        edge={edge}
        width={width}
        defaultWidth={initialWidth}
        minWidth={minWidth}
        maxWidth={maxWidth}
        onResize={setWidth}
        onResizeStart={onResizeStart}
        onResizeEnd={onResizeEnd}
      />
    </div>
  );
}

function RenderCounter({ onRender }: { onRender: () => void }): React.JSX.Element {
  onRender();
  return <span>Nav content</span>;
}

describe('PanelSplitter component', () => {
  it('exposes accessible separator semantics and resizes via keyboard arrows, Shift, Home, End, and Enter', () => {
    const onResizeStart = vi.fn();
    const onResizeEnd = vi.fn();

    render(
      <StandaloneSplitterHarness
        edge="end"
        initialWidth={280}
        minWidth={200}
        maxWidth={400}
        onResizeStart={onResizeStart}
        onResizeEnd={onResizeEnd}
      />,
    );

    const separator = screen.getByRole('separator', { name: 'Resize pane' });
    expect(separator).toHaveAttribute('aria-orientation', 'vertical');
    expect(separator).toHaveAttribute('aria-valuenow', '280');
    expect(separator).toHaveAttribute('aria-valuemin', '200');
    expect(separator).toHaveAttribute('aria-valuemax', '400');

    // ArrowRight widens an 'end' edge panel by 16px
    fireEvent.keyDown(separator, { key: 'ArrowRight' });
    expect(screen.getByTestId('width-readout')).toHaveTextContent('296');
    expect(separator).toHaveAttribute('aria-valuenow', '296');
    expect(onResizeStart).toHaveBeenCalledWith({ initialWidth: 280 });
    expect(onResizeEnd).toHaveBeenCalledWith({ initialWidth: 280, finalWidth: 296 });

    // Shift+ArrowLeft narrows by 48px
    fireEvent.keyDown(separator, { key: 'ArrowLeft', shiftKey: true });
    expect(screen.getByTestId('width-readout')).toHaveTextContent('248');

    // Home jumps to minWidth, End jumps to maxWidth
    fireEvent.keyDown(separator, { key: 'Home' });
    expect(screen.getByTestId('width-readout')).toHaveTextContent('200');

    fireEvent.keyDown(separator, { key: 'End' });
    expect(screen.getByTestId('width-readout')).toHaveTextContent('400');

    // Enter resets to defaultWidth (280) and reports accurate finalWidth
    onResizeEnd.mockClear();
    fireEvent.keyDown(separator, { key: 'Enter' });
    expect(screen.getByTestId('width-readout')).toHaveTextContent('280');
    expect(onResizeEnd).toHaveBeenCalledWith({ initialWidth: 400, finalWidth: 280 });
  });

  it('inverts resize direction for start-edge splitters (right-side panels)', () => {
    render(<StandaloneSplitterHarness edge="start" initialWidth={300} />);

    const separator = screen.getByRole('separator', { name: 'Resize pane' });

    // Dragging/pressing ArrowLeft widens a right-side panel
    fireEvent.keyDown(separator, { key: 'ArrowLeft' });
    expect(screen.getByTestId('width-readout')).toHaveTextContent('316');

    // ArrowRight narrows a right-side panel
    fireEvent.keyDown(separator, { key: 'ArrowRight' });
    expect(screen.getByTestId('width-readout')).toHaveTextContent('300');
  });

  it('preserves end/start resize directions for endInset and startInset edges', () => {
    const { unmount } = render(<StandaloneSplitterHarness edge="endInset" initialWidth={280} />);

    const endInsetSeparator = screen.getByRole('separator', { name: 'Resize pane' });
    expect(endInsetSeparator).toHaveAttribute('data-edge', 'endInset');

    fireEvent.keyDown(endInsetSeparator, { key: 'ArrowRight' });
    expect(screen.getByTestId('width-readout')).toHaveTextContent('296');

    dispatchPointer(endInsetSeparator, 'pointerdown', { clientX: 296, pointerId: 1 });
    dispatchPointer(endInsetSeparator, 'pointermove', { clientX: 320, pointerId: 1 });
    dispatchPointer(endInsetSeparator, 'pointerup', { clientX: 320, pointerId: 1 });
    expect(screen.getByTestId('width-readout')).toHaveTextContent('320');

    unmount();

    render(<StandaloneSplitterHarness edge="startInset" initialWidth={300} />);

    const startInsetSeparator = screen.getByRole('separator', { name: 'Resize pane' });
    expect(startInsetSeparator).toHaveAttribute('data-edge', 'startInset');

    fireEvent.keyDown(startInsetSeparator, { key: 'ArrowLeft' });
    expect(screen.getByTestId('width-readout')).toHaveTextContent('316');

    dispatchPointer(startInsetSeparator, 'pointerdown', { clientX: 300, pointerId: 2 });
    dispatchPointer(startInsetSeparator, 'pointermove', { clientX: 280, pointerId: 2 });
    dispatchPointer(startInsetSeparator, 'pointerup', { clientX: 280, pointerId: 2 });
    expect(screen.getByTestId('width-readout')).toHaveTextContent('336');
  });

  it('resizes via pointer drag, clamps & deduplicates bounds, and restores initial width on cancel', () => {
    const onResizeStart = vi.fn();
    const onResizeEnd = vi.fn();
    const onResize = vi.fn();

    render(
      <PanelSplitter
        label="Resize pane"
        edge="end"
        width={260}
        minWidth={200}
        maxWidth={340}
        onResize={onResize}
        onResizeStart={onResizeStart}
        onResizeEnd={onResizeEnd}
      />,
    );

    const separator = screen.getByRole('separator', { name: 'Resize pane' });

    // Pointer drag +40px -> 300px
    dispatchPointer(separator, 'pointerdown', { clientX: 260, pointerId: 1 });
    dispatchPointer(separator, 'pointermove', { clientX: 300, pointerId: 1 });
    expect(separator).toHaveAttribute('data-resizing', 'true');
    expect(onResize).toHaveBeenCalledTimes(1);
    expect(onResize).toHaveBeenLastCalledWith(300);

    // Overshoot past maxWidth repeatedly -> clamps at 340 and deduplicates redundant commits
    dispatchPointer(separator, 'pointermove', { clientX: 600, pointerId: 1 });
    dispatchPointer(separator, 'pointermove', { clientX: 650, pointerId: 1 });
    expect(onResize).toHaveBeenCalledTimes(2);
    expect(onResize).toHaveBeenLastCalledWith(340);

    dispatchPointer(separator, 'pointerup', { clientX: 650, pointerId: 1 });
    expect(separator).not.toHaveAttribute('data-resizing');
    expect(onResizeStart).toHaveBeenCalledWith({ initialWidth: 260 });
    expect(onResizeEnd).toHaveBeenCalledWith({ initialWidth: 260, finalWidth: 340 });

    // Pointer cancel restores width from drag start (260)
    onResize.mockClear();
    dispatchPointer(separator, 'pointerdown', { clientX: 260, pointerId: 2 });
    dispatchPointer(separator, 'pointermove', { clientX: 220, pointerId: 2 });
    expect(onResize).toHaveBeenLastCalledWith(220);

    dispatchPointer(separator, 'pointercancel', { clientX: 220, pointerId: 2 });
    expect(onResize).toHaveBeenLastCalledWith(260);
  });

  it('integrates with Sidebar.Root, updates width on drag/double-click, and hides when sidebar is collapsed', () => {
    const onWidthChange = vi.fn();

    render(
      <Sidebar.Root
        defaultWidth={240}
        minWidth={180}
        maxWidth={360}
        onWidthChange={onWidthChange}
        data-testid="sidebar"
      >
        <Sidebar.Header title="Workspace">
          <Sidebar.Toggle />
        </Sidebar.Header>
        <Sidebar.Body>Nav</Sidebar.Body>
        <PanelSplitter label="Resize sidebar" />
      </Sidebar.Root>,
    );

    const separator = screen.getByRole('separator', { name: 'Resize sidebar' });
    expect(separator).toHaveAttribute('aria-valuenow', '240');
    expect(separator).toHaveAttribute('data-edge', 'end');

    dispatchPointer(separator, 'pointerdown', { clientX: 240, pointerId: 1 });
    dispatchPointer(separator, 'pointermove', { clientX: 290, pointerId: 1 });
    dispatchPointer(separator, 'pointerup', { clientX: 290, pointerId: 1 });

    expect(onWidthChange).toHaveBeenLastCalledWith(290);
    expect(separator).toHaveAttribute('aria-valuenow', '290');

    // Double-click resets back to defaultWidth (240)
    fireEvent.doubleClick(separator);
    expect(onWidthChange).toHaveBeenLastCalledWith(240);
    expect(separator).toHaveAttribute('aria-valuenow', '240');

    // Collapsing the sidebar hides the splitter
    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(screen.queryByRole('separator', { name: 'Resize sidebar' })).not.toBeInTheDocument();

    // Expanding restores it
    fireEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(screen.getByRole('separator', { name: 'Resize sidebar' })).toBeInTheDocument();
  });

  it('live-updates uncontrolled panel DOM width during pointermove without re-rendering children until pointerup', () => {
    const onBodyRender = vi.fn();

    render(
      <Sidebar.Root defaultWidth={240} minWidth={180} maxWidth={360} data-testid="sidebar">
        <Sidebar.Body>
          <RenderCounter onRender={onBodyRender} />
        </Sidebar.Body>
        <PanelSplitter label="Resize uncontrolled sidebar" />
      </Sidebar.Root>,
    );

    const sidebar = screen.getByTestId('sidebar');
    const separator = screen.getByRole('separator', { name: 'Resize uncontrolled sidebar' });

    dispatchPointer(separator, 'pointerdown', { clientX: 240, pointerId: 1 });
    dispatchPointer(separator, 'pointermove', { clientX: 250, pointerId: 1 });
    const rendersAfterStart = onBodyRender.mock.calls.length;

    // Subsequent pointermove events update DOM directly without re-rendering Sidebar children
    dispatchPointer(separator, 'pointermove', { clientX: 270, pointerId: 1 });
    dispatchPointer(separator, 'pointermove', { clientX: 300, pointerId: 1 });
    expect(onBodyRender.mock.calls.length).toBe(rendersAfterStart);
    expect(sidebar.style.getPropertyValue('--sidebar-width')).toBe('300px');
    expect(separator).toHaveAttribute('aria-valuenow', '300');

    dispatchPointer(separator, 'pointerup', { clientX: 300, pointerId: 1 });
    expect(separator).toHaveAttribute('aria-valuenow', '300');
  });

  it('hides tooltip on pointer drag and does not reopen it on release', () => {
    render(
      <Sidebar.Root defaultWidth={240} minWidth={180} maxWidth={360}>
        <Sidebar.Body>Nav</Sidebar.Body>
        <PanelSplitter label="Resize with tooltip" tooltip="Drag to resize" />
      </Sidebar.Root>,
    );

    const separator = screen.getByRole('separator', { name: 'Resize with tooltip' });
    const tooltip = screen.getByRole('tooltip', { hidden: true });

    // Hover opens tooltip
    fireEvent.pointerEnter(separator);
    expect(tooltip).toHaveAttribute('data-state', 'open');

    // Grab, focus, drag, and release -> tooltip stays closed and handle is blurred
    dispatchPointer(separator, 'pointerdown', { clientX: 240, pointerId: 1 });
    fireEvent.focus(separator);
    expect(tooltip).toHaveAttribute('data-state', 'closed');

    dispatchPointer(separator, 'pointermove', { clientX: 280, pointerId: 1 });
    expect(tooltip).toHaveAttribute('data-state', 'closed');

    dispatchPointer(separator, 'pointerup', { clientX: 280, pointerId: 1 });
    expect(tooltip).toHaveAttribute('data-state', 'closed');
    expect(document.activeElement).not.toBe(separator);
  });
});

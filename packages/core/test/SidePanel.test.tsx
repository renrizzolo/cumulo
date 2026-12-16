import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React, { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import { PanelSplitter } from '../src/components/PanelSplitter.js';
import * as SidePanel from '../src/components/SidePanel.js';
import { useSidePanel } from '../src/components/SidePanel.js';

function SidePanelConsumerOutside() {
  useSidePanel();
  return null;
}

function ControlledPanelHarness() {
  const [open, setOpen] = useState(true);
  return (
    <div>
      <button type="button" onClick={() => setOpen((prev) => !prev)}>
        Toggle panel
      </button>
      <SidePanel.Root
        slot="aside"
        label="AI Assistant"
        open={open}
        onOpenChange={setOpen}
        defaultWidth={320}
        minWidth={240}
        maxWidth={500}
        data-testid="aside-panel"
      >
        <SidePanel.Header title="Assistant" onClose={() => setOpen(false)} />
        <SidePanel.Body>Chat stream</SidePanel.Body>
        <PanelSplitter label="Resize assistant" />
      </SidePanel.Root>
    </div>
  );
}

function FocusHarness() {
  const [open, setOpen] = useState(true);
  const [focusKey, setFocusKey] = useState(0);
  const [item, setItem] = useState('A');

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          setItem('A');
          setOpen(true);
          setFocusKey((n) => n + 1);
        }}
      >
        Inspect A
      </button>
      <button
        type="button"
        onClick={() => {
          setItem('B');
          setOpen(true);
          setFocusKey((n) => n + 1);
        }}
      >
        Inspect B
      </button>
      <SidePanel.Root
        label="Inspector"
        open={open}
        onOpenChange={setOpen}
        focusOnOpen
        focusKey={focusKey}
      >
        <SidePanel.Header title={`Item ${item}`} showClose />
        <SidePanel.Body>Details for {item}</SidePanel.Body>
      </SidePanel.Root>
    </div>
  );
}

describe('SidePanel component', () => {
  it('throws when useSidePanel is called outside SidePanel.Root', () => {
    expect(() => render(<SidePanelConsumerOutside />)).toThrowError(
      'useSidePanel must be used within a SidePanel.Root',
    );
  });

  it('closes via SidePanel.Close in uncontrolled mode and sets aria-hidden when closed', async () => {
    const user = userEvent.setup();
    const handleOpenChange = vi.fn();

    render(
      <SidePanel.Root
        label="Inspector"
        defaultOpen
        onOpenChange={handleOpenChange}
        data-testid="panel"
      >
        <SidePanel.Header title="Details" showClose />
        <SidePanel.Body>Inspector body</SidePanel.Body>
        <SidePanel.Footer>Footer actions</SidePanel.Footer>
      </SidePanel.Root>,
    );

    const panel = screen.getByRole('complementary', { name: 'Inspector' });
    expect(panel).toHaveAttribute('data-state', 'open');
    expect(panel).toHaveAttribute('data-slot', 'panel');

    await user.click(screen.getByRole('button', { name: 'Close panel' }));

    expect(handleOpenChange).toHaveBeenCalledWith(false);
    expect(panel).toHaveAttribute('data-state', 'closed');
    expect(panel).toHaveAttribute('aria-hidden', 'true');
  });

  it('retains user-resized width across controlled close and reopen cycles', async () => {
    const user = userEvent.setup();

    render(<ControlledPanelHarness />);

    const panel = screen.getByTestId('aside-panel');
    expect(panel).toHaveAttribute('data-slot', 'aside');

    const splitter = screen.getByRole('separator', { name: 'Resize assistant' });
    expect(splitter).toHaveAttribute('aria-valuenow', '320');
    expect(splitter).toHaveAttribute('data-edge', 'start');

    // Widen right-edge aside panel by pressing ArrowLeft twice (+32px -> 352)
    fireEvent.keyDown(splitter, { key: 'ArrowLeft' });
    fireEvent.keyDown(splitter, { key: 'ArrowLeft' });
    expect(splitter).toHaveAttribute('aria-valuenow', '352');

    // Close via header close button
    await user.click(screen.getByRole('button', { name: 'Close panel' }));
    expect(panel).toHaveAttribute('data-state', 'closed');
    expect(screen.queryByRole('separator', { name: 'Resize assistant' })).not.toBeInTheDocument();

    // Reopen -> resized width (352) is preserved
    await user.click(screen.getByRole('button', { name: 'Toggle panel' }));
    expect(panel).toHaveAttribute('data-state', 'open');
    expect(screen.getByRole('separator', { name: 'Resize assistant' })).toHaveAttribute(
      'aria-valuenow',
      '352',
    );
  });

  it('dismisses an overlay SidePanel when Escape is pressed while focused inside', () => {
    const handleOpenChange = vi.fn();

    render(
      <SidePanel.Root
        type="overlay"
        defaultOpen
        onOpenChange={handleOpenChange}
        label="Overlay panel"
        data-testid="overlay-panel"
      >
        <SidePanel.Header title="Overlay" />
        <SidePanel.Body>
          <button type="button" data-testid="inside-btn">
            Action
          </button>
        </SidePanel.Body>
      </SidePanel.Root>,
    );

    const panel = screen.getByTestId('overlay-panel');
    expect(panel).toHaveAttribute('data-type', 'overlay');

    const insideBtn = screen.getByTestId('inside-btn');
    insideBtn.focus();
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(handleOpenChange).toHaveBeenCalledWith(false);
    expect(panel).toHaveAttribute('data-state', 'closed');
  });

  it('closes an uncontrolled SidePanel when SidePanel.Header provides an onClose callback', async () => {
    const user = userEvent.setup();
    const handleHeaderClose = vi.fn();
    const handleOpenChange = vi.fn();

    render(
      <SidePanel.Root defaultOpen onOpenChange={handleOpenChange} data-testid="uncontrolled-panel">
        <SidePanel.Header title="Inspector" onClose={handleHeaderClose} />
        <SidePanel.Body>Body</SidePanel.Body>
      </SidePanel.Root>,
    );

    const panel = screen.getByTestId('uncontrolled-panel');
    expect(panel).toHaveAttribute('data-state', 'open');

    await user.click(screen.getByRole('button', { name: 'Close panel' }));

    expect(handleHeaderClose).toHaveBeenCalledTimes(1);
    expect(handleOpenChange).toHaveBeenCalledTimes(1);
    expect(handleOpenChange).toHaveBeenCalledWith(false);
    expect(panel).toHaveAttribute('data-state', 'closed');
  });

  it('aligns SidePanel.Header height to top-nav by default in slot="aside" and honors overrides', () => {
    render(
      <>
        <SidePanel.Root slot="aside" label="Aside" defaultOpen>
          <SidePanel.Header title="Assistant" data-testid="aside-header" />
          <SidePanel.Header title="Compact" height="auto" data-testid="aside-header-auto" />
        </SidePanel.Root>
        <SidePanel.Root slot="panel" label="Panel" defaultOpen>
          <SidePanel.Header title="Inspector" data-testid="panel-header" />
          <SidePanel.Header title="Aligned" height="top-nav" data-testid="panel-header-aligned" />
          <SidePanel.Header title="Tall" height="xl" data-testid="panel-header-xl" />
        </SidePanel.Root>
      </>,
    );

    expect(screen.getByTestId('aside-header')).toHaveAttribute('data-height', 'top-nav');
    expect(screen.getByTestId('aside-header-auto')).toHaveAttribute('data-height', 'auto');
    expect(screen.getByTestId('panel-header')).toHaveAttribute('data-height', 'auto');
    expect(screen.getByTestId('panel-header-aligned')).toHaveAttribute('data-height', 'top-nav');
    expect(screen.getByTestId('panel-header-xl')).toHaveAttribute('data-height', 'xl');
  });

  it('moves focus into SidePanel on open and focusKey changes without stealing focus on mount, and restores focus on close', async () => {
    const rafSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        cb(performance.now());
        return 1;
      });

    try {
      const user = userEvent.setup();

      render(<FocusHarness />);

      const inspectA = screen.getByRole('button', { name: 'Inspect A' });
      const inspectB = screen.getByRole('button', { name: 'Inspect B' });
      const closeBtn = screen.getByRole('button', { name: 'Close panel' });

      // Initial mount with open={true} must not steal focus
      expect(closeBtn).not.toHaveFocus();

      // Inspecting item B while panel is already open moves focus into the panel
      await user.click(inspectB);
      expect(closeBtn).toHaveFocus();

      // Closing the panel restores focus back to Inspect B (not document.body)
      await user.click(closeBtn);
      expect(inspectB).toHaveFocus();

      // Opening the closed panel from Inspect A moves focus in and restores to Inspect A on close
      await user.click(inspectA);
      expect(closeBtn).toHaveFocus();

      await user.click(closeBtn);
      expect(inspectA).toHaveFocus();
    } finally {
      rafSpy.mockRestore();
    }
  });
});

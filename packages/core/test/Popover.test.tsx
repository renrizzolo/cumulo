import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

import * as Popover from '../src/components/Popover.js';

describe('Popover Component', () => {
  let hidePopoverMock: ReturnType<typeof vi.fn<() => void>>;
  let togglePopoverMock: ReturnType<typeof vi.fn<() => boolean>>;
  let popoverStyle: HTMLStyleElement;

  beforeEach(() => {
    hidePopoverMock = vi.fn<() => void>();
    togglePopoverMock = vi.fn<() => boolean>();
    HTMLElement.prototype.showPopover = vi.fn<() => void>();
    HTMLElement.prototype.hidePopover = hidePopoverMock;
    HTMLElement.prototype.togglePopover = togglePopoverMock;

    popoverStyle = document.createElement('style');
    popoverStyle.textContent = '[popover][data-state="open"] { display: block; }';
    document.head.appendChild(popoverStyle);
  });

  afterEach(() => {
    popoverStyle.remove();
  });

  it('renders popover trigger and content', () => {
    render(
      <Popover.Root>
        <Popover.Trigger data-testid="trigger">Toggle Popover</Popover.Trigger>
        <Popover.Content data-testid="content">
          <p>Popover content text</p>
          <Popover.Close data-testid="close">Close</Popover.Close>
        </Popover.Content>
      </Popover.Root>,
    );

    const trigger = screen.getByTestId('trigger');
    const content = screen.getByTestId('content');

    expect(content).toBeInTheDocument();
    expect(content.getAttribute('popover')).toBe('auto');
    expect(trigger.getAttribute('popovertarget')).toBe(content.id);

    fireEvent.click(trigger);
    expect(togglePopoverMock).toHaveBeenCalled();
  });

  it('links trigger and content via anchor-name and position-anchor', () => {
    render(
      <Popover.Root id="test-anchor">
        <Popover.Trigger data-testid="trigger">Open</Popover.Trigger>
        <Popover.Content data-testid="content">Menu</Popover.Content>
      </Popover.Root>,
    );

    const trigger = screen.getByTestId('trigger');
    const content = screen.getByTestId('content');

    expect(trigger.getAttribute('style')).toContain('anchor-name: --popover-test-anchor');
    expect(content.getAttribute('style')).toContain('position-anchor: --popover-test-anchor');
  });

  it('closes on tab out by default when reaching the last element', () => {
    render(
      <Popover.Root defaultOpen>
        <Popover.Content data-testid="content" closeOnTabOut>
          <button data-testid="btn-1">Action 1</button>
          <button data-testid="btn-2">Action 2</button>
        </Popover.Content>
      </Popover.Root>,
    );

    const btn2 = screen.getByTestId('btn-2');
    btn2.focus();

    fireEvent.keyDown(screen.getByTestId('content'), { key: 'Tab', shiftKey: false });
    expect(hidePopoverMock).toHaveBeenCalled();
  });

  it('loops focus when loopFocus is true', () => {
    render(
      <Popover.Root defaultOpen>
        <Popover.Content data-testid="content" loopFocus>
          <button data-testid="btn-1">Action 1</button>
          <button data-testid="btn-2">Action 2</button>
        </Popover.Content>
      </Popover.Root>,
    );

    const btn1 = screen.getByTestId('btn-1');
    const btn2 = screen.getByTestId('btn-2');

    btn2.focus();
    fireEvent.keyDown(screen.getByTestId('content'), { key: 'Tab', shiftKey: false });
    expect(document.activeElement).toBe(btn1);

    fireEvent.keyDown(screen.getByTestId('content'), { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(btn2);
  });

  it('closes when tabbing backwards from the trigger while open', () => {
    render(
      <Popover.Root defaultOpen>
        <Popover.Trigger data-testid="trigger">Open Popover</Popover.Trigger>
        <Popover.Content data-testid="content">
          <button>Content Button</button>
        </Popover.Content>
      </Popover.Root>,
    );

    const trigger = screen.getByTestId('trigger');
    trigger.focus();

    fireEvent.keyDown(trigger, { key: 'Tab', shiftKey: true });
    expect(hidePopoverMock).toHaveBeenCalled();
  });

  it('renders content with tabIndex="-1" by default so clicks inside do not escape to outer focusable containers', () => {
    render(
      <Popover.Root defaultOpen>
        <Popover.Trigger data-testid="trigger">Open Popover</Popover.Trigger>
        <Popover.Content data-testid="content">
          <p>Popover content</p>
        </Popover.Content>
      </Popover.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content).toHaveAttribute('tabindex', '-1');
  });

  it('defaults surface level to 0 and propagates explicit or inherited levels', () => {
    const { rerender } = render(
      <Popover.Root defaultOpen>
        <Popover.Trigger data-testid="trigger">Open Popover</Popover.Trigger>
        <Popover.Content data-testid="content">
          <p>Default Level</p>
        </Popover.Content>
      </Popover.Root>,
    );

    expect(screen.getByTestId('content')).toHaveAttribute('data-level', '0');

    rerender(
      <Popover.Root defaultOpen level={1}>
        <Popover.Trigger data-testid="trigger">Open Popover</Popover.Trigger>
        <Popover.Content data-testid="content">
          <p>Level 1 from Root</p>
        </Popover.Content>
      </Popover.Root>,
    );

    expect(screen.getByTestId('content')).toHaveAttribute('data-level', '1');

    rerender(
      <Popover.Root defaultOpen level={1}>
        <Popover.Trigger data-testid="trigger">Open Popover</Popover.Trigger>
        <Popover.Content data-testid="content" level={2}>
          <p>Level 2 override on Content</p>
        </Popover.Content>
      </Popover.Root>,
    );

    expect(screen.getByTestId('content')).toHaveAttribute('data-level', '2');

    rerender(
      <Popover.Root defaultOpen level="inherit">
        <Popover.Trigger data-testid="trigger">Open Popover</Popover.Trigger>
        <Popover.Content data-testid="content">
          <p>Inherited Level</p>
        </Popover.Content>
      </Popover.Root>,
    );

    expect(screen.getByTestId('content')).toHaveAttribute('data-level', 'inherit');
  });

  it('does not steal focus back to Popover.Trigger when dismissed by clicking an outside element', async () => {
    const user = userEvent.setup();

    function TestHarness() {
      const [open, setOpen] = React.useState(false);
      return (
        <div>
          <button type="button" data-testid="outside-btn">
            Outside Button
          </button>
          <Popover.Root open={open} onOpenChange={setOpen}>
            <Popover.Trigger data-testid="trigger" onClick={() => setOpen((prev) => !prev)}>
              Open Popover
            </Popover.Trigger>
            <Popover.Content data-testid="content">
              <button type="button" data-testid="inside-btn">
                Inside Action
              </button>
            </Popover.Content>
          </Popover.Root>
        </div>
      );
    }

    render(<TestHarness />);

    const trigger = screen.getByTestId('trigger');
    const content = screen.getByTestId('content');
    const insideBtn = screen.getByTestId('inside-btn');
    const outsideBtn = screen.getByTestId('outside-btn');

    // Open via trigger click so previousFocusRef captures trigger
    await user.click(trigger);
    expect(content).toHaveAttribute('data-state', 'open');
    insideBtn.focus();
    expect(document.activeElement).toBe(insideBtn);

    // Dismissing by clicking an outside element must keep focus on outsideBtn
    await user.click(outsideBtn);
    expect(content).toHaveAttribute('data-state', 'closed');
    expect(document.activeElement).toBe(outsideBtn);
    expect(document.activeElement).not.toBe(trigger);

    // Re-open and dismiss with Escape: focus must restore to trigger
    await user.click(trigger);
    expect(content).toHaveAttribute('data-state', 'open');
    insideBtn.focus();
    await user.keyboard('{Escape}');
    expect(content).toHaveAttribute('data-state', 'closed');
    expect(document.activeElement).toBe(trigger);
  });
});

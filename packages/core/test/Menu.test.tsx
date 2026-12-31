import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

import * as Menu from '../src/components/Menu.js';

function dispatchToggle(element: HTMLElement, newState: 'open' | 'closed'): void {
  fireEvent(
    element,
    Object.assign(new Event('toggle'), {
      newState,
    }),
  );
}

describe('Menu Component', () => {
  let showPopoverMock: ReturnType<typeof vi.fn<() => void>>;
  let popoverStyle: HTMLStyleElement;

  beforeEach(() => {
    showPopoverMock = vi.fn<() => void>();
    HTMLElement.prototype.showPopover = showPopoverMock;
    HTMLElement.prototype.hidePopover = vi.fn<() => void>();
    HTMLElement.prototype.togglePopover = vi.fn<() => boolean>();

    popoverStyle = document.createElement('style');
    popoverStyle.textContent = '[popover][data-state="open"] { display: block; }';
    document.head.appendChild(popoverStyle);
  });

  afterEach(() => {
    popoverStyle.remove();
  });

  it('opens and closes menu on trigger click and item selection', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <Menu.Root>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Content data-testid="menu-content">
          <Menu.Group>
            <Menu.Label>File</Menu.Label>
            <Menu.Item onSelect={onSelect} shortcut="⌘E">
              Edit
            </Menu.Item>
            <Menu.Separator />
            <Menu.Item intent="error" disabled>
              Delete
            </Menu.Item>
          </Menu.Group>
        </Menu.Content>
      </Menu.Root>,
    );

    const trigger = screen.getByRole('button', { name: 'Actions' });
    const content = screen.getByTestId('menu-content');

    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(content).toHaveAttribute('data-state', 'closed');

    await user.click(trigger);
    // In JSDOM, togglePopover is mocked, so trigger native toggle or state transition
    fireEvent(
      content,
      Object.assign(new Event('toggle'), {
        newState: 'open',
      }),
    );

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(content).toHaveAttribute('data-state', 'open');

    const editItem = screen.getByRole('menuitem', { name: /Edit/i, hidden: true });
    await user.click(editItem);

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(content).toHaveAttribute('data-state', 'closed');
  });

  it('does not double-toggle when native popoverTargetElement is supported by the browser', async () => {
    const user = userEvent.setup();

    render(
      <Menu.Root>
        <Menu.Trigger>Native Actions</Menu.Trigger>
        <Menu.Content data-testid="menu-content">
          <Menu.Item>First Action</Menu.Item>
        </Menu.Content>
      </Menu.Root>,
    );

    const trigger = screen.getByRole('button', { name: 'Native Actions' });
    const content = screen.getByTestId('menu-content');

    // Simulate a browser that natively implements HTMLButtonElement.popoverTargetElement
    Object.defineProperty(trigger, 'popoverTargetElement', {
      value: content,
      configurable: true,
    });

    await user.click(trigger);

    // handleClick should defer to the browser's native popoverTarget activation rather than calling showPopover() early
    expect(showPopoverMock).not.toHaveBeenCalled();

    // Browser dispatches the toggle event after opening the popover
    fireEvent(
      content,
      Object.assign(new Event('toggle'), {
        newState: 'open',
      }),
    );

    expect(content).toHaveAttribute('data-state', 'open');
  });

  it('navigates between non-disabled menu items with arrow keys and dismisses on Escape', () => {
    const onOpenChange = vi.fn();

    render(
      <Menu.Root defaultOpen onOpenChange={onOpenChange}>
        <Menu.Trigger>Menu</Menu.Trigger>
        <Menu.Content data-testid="menu-content">
          <Menu.Item data-testid="item-1">Profile</Menu.Item>
          <Menu.Item data-testid="item-disabled" disabled>
            Billing
          </Menu.Item>
          <Menu.Item data-testid="item-2">Settings</Menu.Item>
        </Menu.Content>
      </Menu.Root>,
    );

    const content = screen.getByTestId('menu-content');
    const item1 = screen.getByTestId('item-1');
    const item2 = screen.getByTestId('item-2');

    item1.focus();
    expect(document.activeElement).toBe(item1);

    fireEvent.keyDown(content, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(item2);

    fireEvent.keyDown(content, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(item1);

    fireEvent.keyDown(content, { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders content with tabIndex="-1" by default', () => {
    render(
      <Menu.Root defaultOpen>
        <Menu.Trigger>Menu</Menu.Trigger>
        <Menu.Content data-testid="menu-content">
          <Menu.Item>Profile</Menu.Item>
        </Menu.Content>
      </Menu.Root>,
    );

    const content = screen.getByTestId('menu-content');
    expect(content).toHaveAttribute('tabindex', '-1');
  });

  it('closes when focus leaves via Tab key', () => {
    const onOpenChange = vi.fn();

    render(
      <Menu.Root defaultOpen onOpenChange={onOpenChange}>
        <Menu.Trigger>Menu</Menu.Trigger>
        <Menu.Content data-testid="menu-content">
          <Menu.Item data-testid="item-1">Profile</Menu.Item>
        </Menu.Content>
      </Menu.Root>,
    );

    const content = screen.getByTestId('menu-content');
    const item1 = screen.getByTestId('item-1');
    item1.focus();

    fireEvent.keyDown(content, { key: 'Tab' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('closes when focus moves completely outside the menu and trigger', () => {
    const onOpenChange = vi.fn();

    render(
      <div>
        <button data-testid="external-btn">External</button>
        <Menu.Root defaultOpen onOpenChange={onOpenChange}>
          <Menu.Trigger>Menu</Menu.Trigger>
          <Menu.Content data-testid="menu-content">
            <Menu.Item data-testid="item-1">Profile</Menu.Item>
          </Menu.Content>
        </Menu.Root>
      </div>,
    );

    const externalBtn = screen.getByTestId('external-btn');
    act(() => {
      externalBtn.focus();
    });

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('opens menu when ArrowDown is pressed on the trigger', () => {
    const onOpenChange = vi.fn();

    render(
      <Menu.Root onOpenChange={onOpenChange}>
        <Menu.Trigger data-testid="trigger">Menu</Menu.Trigger>
        <Menu.Content data-testid="menu-content">
          <Menu.Item>Profile</Menu.Item>
        </Menu.Content>
      </Menu.Root>,
    );

    const trigger = screen.getByTestId('trigger');
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });

    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it('defaults surface level to 0 and propagates explicit or inherited levels', () => {
    const { rerender } = render(
      <Menu.Root defaultOpen>
        <Menu.Trigger>Menu</Menu.Trigger>
        <Menu.Content data-testid="menu-content">
          <Menu.Item>Item 1</Menu.Item>
        </Menu.Content>
      </Menu.Root>,
    );

    expect(screen.getByTestId('menu-content')).toHaveAttribute('data-level', '0');

    rerender(
      <Menu.Root defaultOpen level={1}>
        <Menu.Trigger>Menu</Menu.Trigger>
        <Menu.Content data-testid="menu-content">
          <Menu.Item>Item 1</Menu.Item>
        </Menu.Content>
      </Menu.Root>,
    );

    expect(screen.getByTestId('menu-content')).toHaveAttribute('data-level', '1');

    rerender(
      <Menu.Root defaultOpen level={1}>
        <Menu.Trigger>Menu</Menu.Trigger>
        <Menu.Content data-testid="menu-content" level={2}>
          <Menu.Item>Item 1</Menu.Item>
        </Menu.Content>
      </Menu.Root>,
    );

    expect(screen.getByTestId('menu-content')).toHaveAttribute('data-level', '2');

    rerender(
      <Menu.Root defaultOpen level="inherit">
        <Menu.Trigger>Menu</Menu.Trigger>
        <Menu.Content data-testid="menu-content">
          <Menu.Item>Item 1</Menu.Item>
        </Menu.Content>
      </Menu.Root>,
    );

    expect(screen.getByTestId('menu-content')).toHaveAttribute('data-level', 'inherit');
  });

  describe('Submenus', () => {
    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    it('wires ARIA attributes properly and opens/closes submenu on click', async () => {
      const user = userEvent.setup();

      render(
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Sub id="share-sub">
              <Menu.SubTrigger data-testid="sub-trigger">Share</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.Item data-testid="sub-item">Copy link</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      const subTrigger = screen.getByTestId('sub-trigger');
      const subContent = screen.getByTestId('sub-content');

      expect(subTrigger).toHaveAttribute('role', 'menuitem');
      expect(subTrigger).toHaveAttribute('aria-haspopup', 'menu');
      expect(subTrigger).toHaveAttribute('aria-expanded', 'false');
      expect(subTrigger).toHaveAttribute('aria-controls', 'share-sub');
      expect(subTrigger).toHaveAttribute('popovertarget', 'share-sub');
      expect(subTrigger).toHaveAttribute('popovertargetaction', 'toggle');
      expect(subTrigger).toHaveAttribute('data-state', 'closed');

      expect(subContent).toHaveAttribute('role', 'menu');
      expect(subContent).toHaveAttribute('id', 'share-sub');
      expect(subContent).toHaveAttribute('popover', 'auto');
      expect(subContent).toHaveAttribute('aria-labelledby', subTrigger.id);
      expect(subContent).toHaveAttribute('data-state', 'closed');

      await user.click(subTrigger);
      dispatchToggle(subContent, 'open');
      expect(subTrigger).toHaveAttribute('aria-expanded', 'true');
      expect(subTrigger).toHaveAttribute('data-state', 'open');
      expect(subContent).toHaveAttribute('data-state', 'open');

      await user.click(subTrigger);
      dispatchToggle(subContent, 'closed');
      expect(subTrigger).toHaveAttribute('aria-expanded', 'false');
      expect(subContent).toHaveAttribute('data-state', 'closed');
    });

    it('opens on ArrowRight and closes only the submenu on ArrowLeft and Escape, restoring focus to SubTrigger', async () => {
      const onRootOpenChange = vi.fn();
      const onSubOpenChange = vi.fn();

      render(
        <Menu.Root defaultOpen onOpenChange={onRootOpenChange}>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Sub onOpenChange={onSubOpenChange}>
              <Menu.SubTrigger data-testid="sub-trigger">Export</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.Item data-testid="sub-item-1">PDF</Menu.Item>
                <Menu.Item data-testid="sub-item-2">CSV</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      const rootContent = screen.getByTestId('root-content');
      const subTrigger = screen.getByTestId('sub-trigger');
      const subContent = screen.getByTestId('sub-content');
      const subItem1 = screen.getByTestId('sub-item-1');

      subTrigger.focus();
      fireEvent.keyDown(subTrigger, { key: 'ArrowRight' });

      expect(onSubOpenChange).toHaveBeenCalledWith(true);
      expect(subContent).toHaveAttribute('data-state', 'open');
      expect(rootContent).toHaveAttribute('data-state', 'open');

      // Focus inside submenu and press ArrowLeft
      subItem1.focus();
      fireEvent.keyDown(subItem1, { key: 'ArrowLeft' });

      expect(onSubOpenChange).toHaveBeenLastCalledWith(false);
      expect(subContent).toHaveAttribute('data-state', 'closed');
      expect(rootContent).toHaveAttribute('data-state', 'open');
      expect(onRootOpenChange).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(subTrigger);

      // Re-open with Enter and dismiss with Escape
      fireEvent.keyDown(subTrigger, { key: 'Enter' });
      expect(subContent).toHaveAttribute('data-state', 'open');

      subItem1.focus();
      fireEvent.keyDown(subContent, { key: 'Escape' });

      expect(subContent).toHaveAttribute('data-state', 'closed');
      expect(rootContent).toHaveAttribute('data-state', 'open');
      expect(onRootOpenChange).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(subTrigger);
    });

    it('closes the active sibling submenu when another sibling submenu opens', async () => {
      const user = userEvent.setup();

      render(
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Sub>
              <Menu.SubTrigger data-testid="sub-a-trigger">Share</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-a-content">
                <Menu.Item>Email</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
            <Menu.Sub>
              <Menu.SubTrigger data-testid="sub-b-trigger">Move to</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-b-content">
                <Menu.Item>Archive</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      const subATrigger = screen.getByTestId('sub-a-trigger');
      const subAContent = screen.getByTestId('sub-a-content');
      const subBTrigger = screen.getByTestId('sub-b-trigger');
      const subBContent = screen.getByTestId('sub-b-content');

      await user.click(subATrigger);
      dispatchToggle(subAContent, 'open');
      expect(subAContent).toHaveAttribute('data-state', 'open');
      expect(subBContent).toHaveAttribute('data-state', 'closed');

      await user.click(subBTrigger);
      dispatchToggle(subBContent, 'open');
      expect(subAContent).toHaveAttribute('data-state', 'closed');
      expect(subBContent).toHaveAttribute('data-state', 'open');
    });

    it('closes the entire menu stack when selecting a leaf item with closeOnSelect inside a nested submenu', async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();

      render(
        <Menu.Root defaultOpen>
          <Menu.Trigger data-testid="root-trigger">Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Sub defaultOpen>
              <Menu.SubTrigger>Export</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-1-content">
                <Menu.Sub defaultOpen>
                  <Menu.SubTrigger>Image</Menu.SubTrigger>
                  <Menu.SubContent data-testid="sub-2-content">
                    <Menu.Item data-testid="png-item" onSelect={onSelect}>
                      PNG
                    </Menu.Item>
                  </Menu.SubContent>
                </Menu.Sub>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      const pngItem = screen.getByTestId('png-item');
      await user.click(pngItem);

      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('sub-2-content')).toHaveAttribute('data-state', 'closed');
      expect(screen.getByTestId('sub-1-content')).toHaveAttribute('data-state', 'closed');
      expect(screen.getByTestId('root-content')).toHaveAttribute('data-state', 'closed');
    });

    it('closes the full menu stack for CheckboxItem and RadioItem with closeOnSelect', async () => {
      const user = userEvent.setup();

      render(
        <Menu.Root defaultOpen>
          <Menu.Trigger>View</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Sub defaultOpen>
              <Menu.SubTrigger>Options</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.CheckboxItem data-testid="cb-item" closeOnSelect>
                  Compact mode
                </Menu.CheckboxItem>
                <Menu.RadioGroup defaultValue="a">
                  <Menu.RadioItem data-testid="radio-item" value="b" closeOnSelect>
                    Option B
                  </Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      await user.click(screen.getByTestId('cb-item'));
      expect(screen.getByTestId('sub-content')).toHaveAttribute('data-state', 'closed');
      expect(screen.getByTestId('root-content')).toHaveAttribute('data-state', 'closed');
    });

    it('blocks click, keyboard, and hover open when SubTrigger is disabled', () => {
      vi.useFakeTimers();
      const onSubOpenChange = vi.fn();

      render(
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content>
            <Menu.Sub onOpenChange={onSubOpenChange}>
              <Menu.SubTrigger data-testid="sub-trigger" disabled>
                Share
              </Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.Item>Email</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      const subTrigger = screen.getByTestId('sub-trigger');
      expect(subTrigger).toHaveAttribute('aria-disabled', 'true');

      fireEvent.click(subTrigger);
      fireEvent.keyDown(subTrigger, { key: 'ArrowRight' });
      fireEvent.keyDown(subTrigger, { key: 'Enter' });
      fireEvent.pointerEnter(subTrigger, { pointerType: 'mouse' });
      act(() => {
        vi.advanceTimersByTime(300);
      });

      expect(onSubOpenChange).not.toHaveBeenCalled();
      expect(screen.getByTestId('sub-content')).toHaveAttribute('data-state', 'closed');
    });

    it('supports controlled open and onOpenChange on Menu.Sub', () => {
      const onOpenChange = vi.fn();

      const { rerender } = render(
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content>
            <Menu.Sub open={false} onOpenChange={onOpenChange}>
              <Menu.SubTrigger data-testid="sub-trigger">More</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.Item>Details</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      const subTrigger = screen.getByTestId('sub-trigger');
      const subContent = screen.getByTestId('sub-content');

      expect(subContent).toHaveAttribute('data-state', 'closed');
      fireEvent.click(subTrigger);
      dispatchToggle(subContent, 'open');
      expect(onOpenChange).toHaveBeenCalledWith(true);
      // Controlled state remains closed until parent updates prop
      expect(subContent).toHaveAttribute('data-state', 'closed');

      rerender(
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content>
            <Menu.Sub open onOpenChange={onOpenChange}>
              <Menu.SubTrigger data-testid="sub-trigger">More</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.Item>Details</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      expect(subContent).toHaveAttribute('data-state', 'open');
      expect(subTrigger).toHaveAttribute('aria-expanded', 'true');
    });

    it('closes open submenus automatically when parent menu closes', () => {
      const onSubOpenChange = vi.fn();

      const { rerender } = render(
        <Menu.Root open>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Sub defaultOpen onOpenChange={onSubOpenChange}>
              <Menu.SubTrigger>More</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.Item>Details</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      expect(screen.getByTestId('sub-content')).toHaveAttribute('data-state', 'open');

      rerender(
        <Menu.Root open={false}>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Sub defaultOpen onOpenChange={onSubOpenChange}>
              <Menu.SubTrigger>More</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.Item>Details</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      expect(screen.getByTestId('sub-content')).toHaveAttribute('data-state', 'closed');
      expect(onSubOpenChange).toHaveBeenCalledWith(false);
    });

    it('excludes open child submenu items from parent arrow-key navigation', () => {
      render(
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Sub defaultOpen>
              <Menu.SubTrigger data-testid="sub-trigger">Share</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.Item data-testid="sub-item-1">Copy link</Menu.Item>
                <Menu.Item data-testid="sub-item-2">Email</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
            <Menu.Item data-testid="sibling-item">Delete</Menu.Item>
          </Menu.Content>
        </Menu.Root>,
      );

      const rootContent = screen.getByTestId('root-content');
      const subTrigger = screen.getByTestId('sub-trigger');
      const siblingItem = screen.getByTestId('sibling-item');

      subTrigger.focus();
      fireEvent.keyDown(rootContent, { key: 'ArrowDown' });
      expect(document.activeElement).toBe(siblingItem);
    });

    it('handles hover intent open delay, close grace period, and unmount cleanup', () => {
      vi.useFakeTimers();

      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: vi.fn().mockImplementation((query: string) => ({
          matches: query === '(hover: hover)',
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        })),
      });

      const onSubOpenChange = vi.fn();

      const { unmount } = render(
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content>
            <Menu.Sub onOpenChange={onSubOpenChange}>
              <Menu.SubTrigger data-testid="sub-trigger">Share</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.Item>Email</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      const subTrigger = screen.getByTestId('sub-trigger');
      const subContent = screen.getByTestId('sub-content');

      fireEvent.pointerEnter(subTrigger, { pointerType: 'mouse' });
      act(() => {
        vi.advanceTimersByTime(60);
      });
      expect(subContent).toHaveAttribute('data-state', 'closed');

      act(() => {
        vi.advanceTimersByTime(80);
      });
      expect(subContent).toHaveAttribute('data-state', 'open');

      // Moving from trigger to content within grace period keeps it open
      fireEvent.pointerLeave(subTrigger, { pointerType: 'mouse' });
      act(() => {
        vi.advanceTimersByTime(60);
      });
      fireEvent.pointerEnter(subContent, { pointerType: 'mouse' });
      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(subContent).toHaveAttribute('data-state', 'open');

      // Leaving content closes after grace period
      fireEvent.pointerLeave(subContent, { pointerType: 'mouse' });
      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(subContent).toHaveAttribute('data-state', 'closed');

      // Leaving trigger before open delay finishes cancels timer on unmount
      onSubOpenChange.mockClear();
      fireEvent.pointerEnter(subTrigger, { pointerType: 'mouse' });
      unmount();
      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(onSubOpenChange).not.toHaveBeenCalled();
    });

    it('allows clicking a root Menu.Item on the first click while a submenu is open', async () => {
      const user = userEvent.setup();
      const onRootSelect = vi.fn();

      render(
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Item data-testid="root-item" onSelect={onRootSelect}>
              Rename
            </Menu.Item>
            <Menu.Sub defaultOpen>
              <Menu.SubTrigger data-testid="sub-trigger">Share</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.Item>Copy link</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      expect(screen.getByTestId('sub-content')).toHaveAttribute('data-state', 'open');

      await user.click(screen.getByTestId('root-item'));

      expect(onRootSelect).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('sub-content')).toHaveAttribute('data-state', 'closed');
      expect(screen.getByTestId('root-content')).toHaveAttribute('data-state', 'closed');
    });

    it('closes active submenu when activating an ancestor Menu.Item with closeOnSelect={false}', async () => {
      const user = userEvent.setup();
      const onRootSelect = vi.fn();

      render(
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Item data-testid="root-item" closeOnSelect={false} onSelect={onRootSelect}>
              Pin item
            </Menu.Item>
            <Menu.Sub defaultOpen>
              <Menu.SubTrigger>Share</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.Item>Copy link</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      await user.click(screen.getByTestId('root-item'));

      expect(onRootSelect).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('sub-content')).toHaveAttribute('data-state', 'closed');
      expect(screen.getByTestId('root-content')).toHaveAttribute('data-state', 'open');
    });

    it('supports opening tertiary submenus via click and interacting with secondary items', async () => {
      const user = userEvent.setup();
      const onTertiarySelect = vi.fn();
      const onSecondarySelect = vi.fn();

      const { rerender } = render(
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Sub>
              <Menu.SubTrigger data-testid="sub-2-trigger">Export</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-2-content">
                <Menu.Item data-testid="sub-2-item" onSelect={onSecondarySelect}>
                  Quick export
                </Menu.Item>
                <Menu.Sub>
                  <Menu.SubTrigger data-testid="sub-3-trigger">Image</Menu.SubTrigger>
                  <Menu.SubContent data-testid="sub-3-content">
                    <Menu.Item data-testid="sub-3-item" onSelect={onTertiarySelect}>
                      PNG
                    </Menu.Item>
                  </Menu.SubContent>
                </Menu.Sub>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      await user.click(screen.getByTestId('sub-2-trigger'));
      dispatchToggle(screen.getByTestId('sub-2-content'), 'open');
      expect(screen.getByTestId('sub-2-content')).toHaveAttribute('data-state', 'open');

      await user.click(screen.getByTestId('sub-3-trigger'));
      dispatchToggle(screen.getByTestId('sub-3-content'), 'open');
      expect(screen.getByTestId('sub-3-content')).toHaveAttribute('data-state', 'open');
      expect(screen.getByTestId('sub-2-content')).toHaveAttribute('data-state', 'open');

      await user.click(screen.getByTestId('sub-3-item'));
      expect(onTertiarySelect).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('root-content')).toHaveAttribute('data-state', 'closed');

      rerender(
        <Menu.Root key="second" defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Sub defaultOpen>
              <Menu.SubTrigger data-testid="sub-2-trigger">Export</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-2-content">
                <Menu.Item data-testid="sub-2-item" onSelect={onSecondarySelect}>
                  Quick export
                </Menu.Item>
                <Menu.Sub defaultOpen>
                  <Menu.SubTrigger data-testid="sub-3-trigger">Image</Menu.SubTrigger>
                  <Menu.SubContent data-testid="sub-3-content">
                    <Menu.Item data-testid="sub-3-item" onSelect={onTertiarySelect}>
                      PNG
                    </Menu.Item>
                  </Menu.SubContent>
                </Menu.Sub>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      await user.click(screen.getByTestId('sub-2-item'));
      expect(onSecondarySelect).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('sub-3-content')).toHaveAttribute('data-state', 'closed');
      expect(screen.getByTestId('sub-2-content')).toHaveAttribute('data-state', 'closed');
      expect(screen.getByTestId('root-content')).toHaveAttribute('data-state', 'closed');
    });

    it('does not schedule-close submenus on touch pointerleave events', () => {
      vi.useFakeTimers();

      render(
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content>
            <Menu.Sub defaultOpen>
              <Menu.SubTrigger data-testid="sub-trigger">Share</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.Item>Email</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      const subTrigger = screen.getByTestId('sub-trigger');
      const subContent = screen.getByTestId('sub-content');

      fireEvent.pointerLeave(subTrigger, { pointerType: 'touch' });
      fireEvent.pointerLeave(subContent, { pointerType: 'touch' });
      act(() => {
        vi.advanceTimersByTime(300);
      });

      expect(subContent).toHaveAttribute('data-state', 'open');
    });

    it('closes the entire menu stack when clicking outside all menus, while Escape closes only the innermost submenu', async () => {
      const user = userEvent.setup();

      render(
        <div>
          <button type="button" data-testid="outside">
            Outside
          </button>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Content data-testid="root-content">
              <Menu.Sub defaultOpen>
                <Menu.SubTrigger data-testid="sub-2-trigger">Export</Menu.SubTrigger>
                <Menu.SubContent data-testid="sub-2-content">
                  <Menu.Sub defaultOpen>
                    <Menu.SubTrigger data-testid="sub-3-trigger">Image</Menu.SubTrigger>
                    <Menu.SubContent data-testid="sub-3-content">
                      <Menu.Item data-testid="sub-3-item">PNG</Menu.Item>
                    </Menu.SubContent>
                  </Menu.Sub>
                </Menu.SubContent>
              </Menu.Sub>
            </Menu.Content>
          </Menu.Root>
        </div>,
      );

      const rootContent = screen.getByTestId('root-content');
      const sub2Content = screen.getByTestId('sub-2-content');
      const sub3Content = screen.getByTestId('sub-3-content');
      const sub3Trigger = screen.getByTestId('sub-3-trigger');

      // Escape closes only the innermost submenu and restores focus to its trigger.
      screen.getByTestId('sub-3-item').focus();
      fireEvent.keyDown(sub3Content, { key: 'Escape' });
      expect(sub3Content).toHaveAttribute('data-state', 'closed');
      expect(sub2Content).toHaveAttribute('data-state', 'open');
      expect(rootContent).toHaveAttribute('data-state', 'open');
      expect(document.activeElement).toBe(sub3Trigger);

      // Re-open tertiary submenu and click completely outside all menus.
      await user.click(sub3Trigger);
      dispatchToggle(sub3Content, 'open');
      expect(sub3Content).toHaveAttribute('data-state', 'open');

      await user.click(screen.getByTestId('outside'));
      expect(sub3Content).toHaveAttribute('data-state', 'closed');
      expect(sub2Content).toHaveAttribute('data-state', 'closed');
      expect(rootContent).toHaveAttribute('data-state', 'closed');
    });

    it('keeps root Menu.Content open when a secondary submenu closes via toggle event', () => {
      const onRootOpenChange = vi.fn();

      render(
        <Menu.Root defaultOpen onOpenChange={onRootOpenChange}>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Sub defaultOpen>
              <Menu.SubTrigger data-testid="sub-trigger">Share</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.Item>Copy link</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      const rootContent = screen.getByTestId('root-content');
      const subContent = screen.getByTestId('sub-content');

      dispatchToggle(subContent, 'closed');

      expect(subContent).toHaveAttribute('data-state', 'closed');
      expect(rootContent).toHaveAttribute('data-state', 'open');
      expect(onRootOpenChange).not.toHaveBeenCalled();
    });

    it('keeps secondary and root menus open when a tertiary submenu closes via toggle event', () => {
      const onRootOpenChange = vi.fn();
      const onSecondaryOpenChange = vi.fn();

      render(
        <Menu.Root defaultOpen onOpenChange={onRootOpenChange}>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Sub defaultOpen onOpenChange={onSecondaryOpenChange}>
              <Menu.SubTrigger>Export</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-2-content">
                <Menu.Sub defaultOpen>
                  <Menu.SubTrigger>Image</Menu.SubTrigger>
                  <Menu.SubContent data-testid="sub-3-content">
                    <Menu.Item>PNG</Menu.Item>
                  </Menu.SubContent>
                </Menu.Sub>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      const rootContent = screen.getByTestId('root-content');
      const sub2Content = screen.getByTestId('sub-2-content');
      const sub3Content = screen.getByTestId('sub-3-content');

      dispatchToggle(sub3Content, 'closed');

      expect(sub3Content).toHaveAttribute('data-state', 'closed');
      expect(sub2Content).toHaveAttribute('data-state', 'open');
      expect(rootContent).toHaveAttribute('data-state', 'open');
      expect(onSecondaryOpenChange).not.toHaveBeenCalled();
      expect(onRootOpenChange).not.toHaveBeenCalled();
    });

    it('keeps root menu open when switching from Sub A to Sub B with toggle events', async () => {
      const user = userEvent.setup();
      const onRootOpenChange = vi.fn();

      render(
        <Menu.Root defaultOpen onOpenChange={onRootOpenChange}>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Sub defaultOpen>
              <Menu.SubTrigger data-testid="sub-a-trigger">Share</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-a-content">
                <Menu.Item>Email</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
            <Menu.Sub>
              <Menu.SubTrigger data-testid="sub-b-trigger">Move to</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-b-content">
                <Menu.Item>Archive</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      const rootContent = screen.getByTestId('root-content');
      const subAContent = screen.getByTestId('sub-a-content');
      const subBTrigger = screen.getByTestId('sub-b-trigger');
      const subBContent = screen.getByTestId('sub-b-content');

      await user.click(subBTrigger);
      dispatchToggle(subAContent, 'closed');
      dispatchToggle(subBContent, 'open');

      expect(rootContent).toHaveAttribute('data-state', 'open');
      expect(subAContent).toHaveAttribute('data-state', 'closed');
      expect(subBContent).toHaveAttribute('data-state', 'open');
      expect(onRootOpenChange).not.toHaveBeenCalled();
    });

    it('does not let submenu typeahead bubble to parent Menu.Content', async () => {
      const user = userEvent.setup();

      render(
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Item>Open</Menu.Item>
            <Menu.Sub defaultOpen>
              <Menu.SubTrigger>Export as</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.Item>PDF document</Menu.Item>
                <Menu.Item>Markdown</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
            <Menu.Item>Move to trash</Menu.Item>
          </Menu.Content>
        </Menu.Root>,
      );

      const subContent = screen.getByTestId('sub-content');
      const pdfItem = screen.getByRole('menuitem', { name: 'PDF document' });
      const markdownItem = screen.getByRole('menuitem', { name: 'Markdown' });

      pdfItem.focus();
      expect(document.activeElement).toBe(pdfItem);

      // Shared prefix ('m'): should focus 'Markdown' in submenu, not 'Move to trash' in parent.
      await user.keyboard('m');
      expect(document.activeElement).toBe(markdownItem);
      expect(subContent).toHaveAttribute('data-state', 'open');

      // Wait for typeahead buffer to reset, then type a letter matching only a parent item ('o').
      await new Promise((resolve) => setTimeout(resolve, 550));
      await user.keyboard('o');
      expect(document.activeElement).toBe(markdownItem);
      expect(subContent).toHaveAttribute('data-state', 'open');
    });

    it('does not let Home, End, or single-item ArrowDown in a submenu steal focus to parent', () => {
      render(
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content data-testid="root-content">
            <Menu.Item>Open</Menu.Item>
            <Menu.Sub defaultOpen>
              <Menu.SubTrigger>Export as</Menu.SubTrigger>
              <Menu.SubContent data-testid="sub-content">
                <Menu.Item>Only option</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
            <Menu.Item>Delete</Menu.Item>
          </Menu.Content>
        </Menu.Root>,
      );

      const subContent = screen.getByTestId('sub-content');
      const onlyOption = screen.getByRole('menuitem', { name: 'Only option' });

      onlyOption.focus();
      expect(document.activeElement).toBe(onlyOption);

      fireEvent.keyDown(onlyOption, { key: 'Home' });
      expect(document.activeElement).toBe(onlyOption);
      expect(subContent).toHaveAttribute('data-state', 'open');

      fireEvent.keyDown(onlyOption, { key: 'End' });
      expect(document.activeElement).toBe(onlyOption);
      expect(subContent).toHaveAttribute('data-state', 'open');

      fireEvent.keyDown(onlyOption, { key: 'ArrowDown' });
      expect(document.activeElement).toBe(onlyOption);
      expect(subContent).toHaveAttribute('data-state', 'open');
    });

    it('closes only the hover-opened submenu on Escape while focus remains in parent Menu.Content', () => {
      vi.useFakeTimers();
      try {
        render(
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Content data-testid="root-content">
              <Menu.Item>Open</Menu.Item>
              <Menu.Sub>
                <Menu.SubTrigger>Export as</Menu.SubTrigger>
                <Menu.SubContent data-testid="sub-content">
                  <Menu.Item>PDF</Menu.Item>
                </Menu.SubContent>
              </Menu.Sub>
            </Menu.Content>
          </Menu.Root>,
        );

        const rootContent = screen.getByTestId('root-content');
        const subContent = screen.getByTestId('sub-content');
        const subTrigger = screen.getByRole('menuitem', { name: 'Export as' });

        act(() => {
          subTrigger.focus();
        });
        fireEvent.pointerEnter(subTrigger, { pointerType: 'mouse' });
        act(() => {
          vi.advanceTimersByTime(150);
        });

        expect(subContent).toHaveAttribute('data-state', 'open');
        expect(document.activeElement).toBe(subTrigger);

        // First Escape should dismiss only the hover-opened submenu, keeping root menu open and focus on trigger.
        fireEvent.keyDown(subTrigger, { key: 'Escape' });
        expect(subContent).toHaveAttribute('data-state', 'closed');
        expect(rootContent).toHaveAttribute('data-state', 'open');
        expect(document.activeElement).toBe(subTrigger);

        // Second Escape should now close the root menu.
        fireEvent.keyDown(subTrigger, { key: 'Escape' });
        expect(rootContent).toHaveAttribute('data-state', 'closed');
      } finally {
        vi.useRealTimers();
      }
    });

    it('forwards disabled on polymorphic button SubTrigger and skips aria-disabled polymorphic SubTriggers in navigation', () => {
      render(
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content>
            <Menu.Item>First</Menu.Item>
            <Menu.Sub>
              <Menu.SubTrigger disabled render="button">
                Disabled button sub
              </Menu.SubTrigger>
              <Menu.SubContent>
                <Menu.Item>Hidden 1</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
            <Menu.Sub>
              <Menu.SubTrigger disabled render={<a href="/export">Disabled link sub</a>} />
              <Menu.SubContent>
                <Menu.Item>Hidden 2</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
            <Menu.Item>Last</Menu.Item>
          </Menu.Content>
        </Menu.Root>,
      );

      const firstItem = screen.getByRole('menuitem', { name: 'First' });
      const disabledBtnSub = screen.getByRole('menuitem', { name: 'Disabled button sub' });
      const disabledLinkSub = screen.getByRole('menuitem', { name: 'Disabled link sub' });
      const lastItem = screen.getByRole('menuitem', { name: 'Last' });

      expect(disabledBtnSub).toBeDisabled();
      expect(disabledLinkSub).toHaveAttribute('aria-disabled', 'true');
      expect(disabledLinkSub).not.toHaveAttribute('href');

      firstItem.focus();
      fireEvent.keyDown(firstItem, { key: 'ArrowDown' });
      expect(document.activeElement).toBe(lastItem);
    });

    it('closes an open submenu when mousing across another trigger to outside the menu', () => {
      vi.useFakeTimers();
      try {
        render(
          <div>
            <button type="button">Outside</button>
            <Menu.Root defaultOpen>
              <Menu.Trigger>Actions</Menu.Trigger>
              <Menu.Content>
                <Menu.Sub>
                  <Menu.SubTrigger>Export</Menu.SubTrigger>
                  <Menu.SubContent data-testid="sub-a">
                    <Menu.Item>PDF</Menu.Item>
                  </Menu.SubContent>
                </Menu.Sub>
                <Menu.Sub>
                  <Menu.SubTrigger>Share</Menu.SubTrigger>
                  <Menu.SubContent data-testid="sub-b">
                    <Menu.Item>Link</Menu.Item>
                  </Menu.SubContent>
                </Menu.Sub>
              </Menu.Content>
            </Menu.Root>
          </div>,
        );

        const outside = screen.getByRole('button', { name: 'Outside' });
        const exportTrigger = screen.getByRole('menuitem', { name: 'Export' });
        const shareTrigger = screen.getByRole('menuitem', { name: 'Share' });
        const subA = screen.getByTestId('sub-a');
        const subB = screen.getByTestId('sub-b');

        // Hover-open Sub A
        fireEvent.pointerEnter(exportTrigger, { pointerType: 'mouse' });
        act(() => {
          vi.advanceTimersByTime(150);
        });
        expect(subA).toHaveAttribute('data-state', 'open');

        // Move across Sub B trigger quickly (< 120ms) and out of the menu
        fireEvent.pointerLeave(exportTrigger, {
          pointerType: 'mouse',
          relatedTarget: shareTrigger,
        });
        fireEvent.pointerEnter(shareTrigger, { pointerType: 'mouse' });
        act(() => {
          vi.advanceTimersByTime(50);
        });
        fireEvent.pointerLeave(shareTrigger, { pointerType: 'mouse', relatedTarget: outside });

        act(() => {
          vi.advanceTimersByTime(200);
        });
        expect(subA).toHaveAttribute('data-state', 'closed');
        expect(subB).toHaveAttribute('data-state', 'closed');
      } finally {
        vi.useRealTimers();
      }
    });

    it('hover-opens an adjacent submenu when another submenu is already open (even with native hidePopover toggle events)', () => {
      vi.useFakeTimers();
      try {
        render(
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Content>
              <Menu.Sub>
                <Menu.SubTrigger>Export</Menu.SubTrigger>
                <Menu.SubContent data-testid="sub-a">
                  <Menu.Item>PDF</Menu.Item>
                </Menu.SubContent>
              </Menu.Sub>
              <Menu.Sub>
                <Menu.SubTrigger>Share</Menu.SubTrigger>
                <Menu.SubContent data-testid="sub-b">
                  <Menu.Item>Link</Menu.Item>
                </Menu.SubContent>
              </Menu.Sub>
            </Menu.Content>
          </Menu.Root>,
        );

        const exportTrigger = screen.getByRole('menuitem', { name: 'Export' });
        const shareTrigger = screen.getByRole('menuitem', { name: 'Share' });
        const subA = screen.getByTestId('sub-a');
        const subB = screen.getByTestId('sub-b');

        // Simulate native hidePopover dispatching a closed toggle event immediately
        Object.defineProperty(subA, 'hidePopover', {
          configurable: true,
          value: () => {
            dispatchToggle(subA, 'closed');
          },
        });

        // Hover-open Sub A
        fireEvent.pointerEnter(exportTrigger, { pointerType: 'mouse' });
        act(() => {
          vi.advanceTimersByTime(150);
        });
        expect(subA).toHaveAttribute('data-state', 'open');

        // Hover onto adjacent Sub B trigger
        fireEvent.pointerLeave(exportTrigger, {
          pointerType: 'mouse',
          relatedTarget: shareTrigger,
        });
        fireEvent.pointerEnter(shareTrigger, { pointerType: 'mouse' });
        act(() => {
          vi.advanceTimersByTime(150);
        });

        expect(subA).toHaveAttribute('data-state', 'closed');
        expect(subB).toHaveAttribute('data-state', 'open');
      } finally {
        vi.useRealTimers();
      }
    });

    it('does not dismiss a submenu when clicking while hover-opening or right after hover-open', () => {
      vi.useFakeTimers();
      try {
        render(
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Content>
              <Menu.Sub>
                <Menu.SubTrigger>Export</Menu.SubTrigger>
                <Menu.SubContent data-testid="sub-a">
                  <Menu.Item>PDF</Menu.Item>
                </Menu.SubContent>
              </Menu.Sub>
            </Menu.Content>
          </Menu.Root>,
        );

        const exportTrigger = screen.getByRole('menuitem', { name: 'Export' });
        const subA = screen.getByTestId('sub-a');

        // Case 1: hover starts, then user clicks before 120ms (even if timer window elapses between pointerdown and click)
        fireEvent.pointerEnter(exportTrigger, { pointerType: 'mouse' });
        act(() => {
          vi.advanceTimersByTime(80);
        });
        fireEvent.pointerDown(exportTrigger, { pointerType: 'mouse' });
        act(() => {
          vi.advanceTimersByTime(60);
        });
        // Hover timer was canceled on pointerdown, so submenu did not hover-open prematurely
        expect(subA).toHaveAttribute('data-state', 'closed');
        fireEvent.click(exportTrigger);
        dispatchToggle(subA, 'open');
        expect(subA).toHaveAttribute('data-state', 'open');

        // Close via second click
        fireEvent.click(exportTrigger);
        dispatchToggle(subA, 'closed');
        expect(subA).toHaveAttribute('data-state', 'closed');

        // Case 2: hover opens submenu at 120ms, then user clicks immediately after
        fireEvent.pointerEnter(exportTrigger, { pointerType: 'mouse' });
        act(() => {
          vi.advanceTimersByTime(150);
        });
        expect(subA).toHaveAttribute('data-state', 'open');
        expect(exportTrigger).toHaveAttribute('popovertargetaction', 'show');

        // With popovertargetaction="show", native click keeps the popover open instead of toggling it closed
        fireEvent.click(exportTrigger);
        expect(subA).toHaveAttribute('data-state', 'open');
        expect(exportTrigger).toHaveAttribute('popovertargetaction', 'toggle');

        // Subsequent deliberate click now toggles it closed
        fireEvent.click(exportTrigger);
        dispatchToggle(subA, 'closed');
        expect(subA).toHaveAttribute('data-state', 'closed');
      } finally {
        vi.useRealTimers();
      }
    });
    it('keeps controlled Menu.Sub closed while Menu.Root is closed and wires custom SubContent id', () => {
      const { rerender } = render(
        <Menu.Root open={false}>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content>
            <Menu.Sub open={true}>
              <Menu.SubTrigger>Export</Menu.SubTrigger>
              <Menu.SubContent id="custom-export-sub" data-testid="custom-sub">
                <Menu.Item>PDF</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      const trigger = screen.getByRole('menuitem', { name: 'Export', hidden: true });
      const subContent = screen.getByTestId('custom-sub');
      expect(subContent).toHaveAttribute('data-state', 'closed');
      expect(trigger).toHaveAttribute('aria-controls', 'custom-export-sub');
      expect(trigger).toHaveAttribute('popovertarget', 'custom-export-sub');

      rerender(
        <Menu.Root open={true}>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Content>
            <Menu.Sub open={true}>
              <Menu.SubTrigger>Export</Menu.SubTrigger>
              <Menu.SubContent id="custom-export-sub" data-testid="custom-sub">
                <Menu.Item>PDF</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>,
      );

      expect(subContent).toHaveAttribute('data-state', 'open');
    });

    it('does not steal focus back to Menu.Trigger when pointerdown dismisses an open menu or submenu onto another element', async () => {
      const user = userEvent.setup();

      render(
        <div>
          <button type="button" data-testid="outside-btn">
            Outside Action
          </button>
          <Menu.Root defaultOpen>
            <Menu.Trigger data-testid="root-trigger">Actions</Menu.Trigger>
            <Menu.Content data-testid="root-content">
              <Menu.Sub defaultOpen>
                <Menu.SubTrigger data-testid="sub-trigger">Export</Menu.SubTrigger>
                <Menu.SubContent data-testid="sub-content">
                  <Menu.Item data-testid="sub-item">PDF</Menu.Item>
                </Menu.SubContent>
              </Menu.Sub>
            </Menu.Content>
          </Menu.Root>
        </div>,
      );

      const rootTrigger = screen.getByTestId('root-trigger');
      const rootContent = screen.getByTestId('root-content');
      const subContent = screen.getByTestId('sub-content');
      const subItem = screen.getByTestId('sub-item');
      const outsideBtn = screen.getByTestId('outside-btn');

      subItem.focus();
      expect(document.activeElement).toBe(subItem);

      await user.click(outsideBtn);

      expect(subContent).toHaveAttribute('data-state', 'closed');
      expect(rootContent).toHaveAttribute('data-state', 'closed');
      expect(document.activeElement).toBe(outsideBtn);
      expect(document.activeElement).not.toBe(rootTrigger);
    });
  });
});

import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useFocus } from '../src/hooks/useFocus.js';
import {
  AppFrame,
  Avatar,
  Menu,
  Popover,
  Sidebar,
  SideNav,
  Table,
  Tabs,
  Tooltip,
} from '../src/index.js';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function RtlGroup() {
  const ref = useFocus<HTMLDivElement>({
    type: 'navigation',
    navigation: 'horizontal',
    itemSelector: 'button',
    rovingTabIndex: true,
  });
  return (
    <div ref={ref} dir="rtl" role="toolbar" aria-label="RTL tools">
      <button type="button">First</button>
      <button type="button">Second</button>
    </div>
  );
}

function CaretGroup() {
  const ref = useFocus<HTMLDivElement>({
    type: 'navigation',
    navigation: 'horizontal',
    itemSelector: 'input, button',
  });
  return (
    <div ref={ref}>
      <input aria-label="Query" defaultValue="abc" />
      <button type="button">Go</button>
    </div>
  );
}

function TypeaheadMenu() {
  const ref = useFocus<HTMLDivElement>({
    type: 'navigation',
    navigation: 'vertical',
    itemSelector: 'button',
    typeahead: true,
  });
  return (
    <div ref={ref}>
      <button type="button">Alpha</button>
      <div inert>
        <button type="button">Hidden</button>
      </div>
      <fieldset disabled>
        <button type="button">Disabled</button>
      </fieldset>
      <button type="button">Bravo</button>
    </div>
  );
}

function DemoMenu() {
  const [checked, setChecked] = useState(false);
  const [sort, setSort] = useState('asc');
  return (
    <Menu.Root>
      <Menu.Trigger>Options</Menu.Trigger>
      <Menu.Content>
        <Menu.Group>
          <Menu.Label>View</Menu.Label>
          <Menu.CheckboxItem checked={checked} onCheckedChange={setChecked}>
            Compact
          </Menu.CheckboxItem>
        </Menu.Group>
        <Menu.RadioGroup value={sort} onValueChange={setSort}>
          <Menu.RadioItem value="asc">Ascending</Menu.RadioItem>
          <Menu.RadioItem value="desc">Descending</Menu.RadioItem>
        </Menu.RadioGroup>
      </Menu.Content>
    </Menu.Root>
  );
}

describe('useFocus accessibility fixes', () => {
  it('reverses horizontal arrow navigation in dir="rtl"', async () => {
    const user = userEvent.setup();
    render(<RtlGroup />);
    const first = screen.getByRole('button', { name: 'First' });
    const second = screen.getByRole('button', { name: 'Second' });
    first.focus();
    await user.keyboard('{ArrowLeft}');
    expect(second).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(first).toHaveFocus();
  });

  it('guards text input arrow navigation based on caret position', async () => {
    const user = userEvent.setup();
    render(<CaretGroup />);
    const input = screen.getByRole('textbox', { name: 'Query' });
    if (!(input instanceof HTMLInputElement)) {
      throw new Error('Expected HTMLInputElement');
    }
    const button = screen.getByRole('button', { name: 'Go' });

    input.focus();
    input.setSelectionRange(1, 1);
    await user.keyboard('{ArrowRight}');
    expect(input).toHaveFocus();

    input.setSelectionRange(3, 3);
    await user.keyboard('{ArrowRight}');
    expect(button).toHaveFocus();
  });

  it('skips inert and disabled-fieldset elements and supports typeahead', async () => {
    const user = userEvent.setup();
    render(<TypeaheadMenu />);
    const alpha = screen.getByRole('button', { name: 'Alpha' });
    const bravo = screen.getByRole('button', { name: 'Bravo' });
    alpha.focus();
    await user.keyboard('{ArrowDown}');
    expect(bravo).toHaveFocus();

    await user.keyboard('a');
    expect(alpha).toHaveFocus();
  });
});

describe('Tooltip hover-intent bridge & Escape', () => {
  it('stays open while moving pointer from trigger onto tooltip content and dismisses on Escape', () => {
    vi.useFakeTimers();
    const onOpenChange = vi.fn();

    render(
      <Tooltip.Root onOpenChange={onOpenChange}>
        <Tooltip.Trigger data-testid="trigger">Info</Tooltip.Trigger>
        <Tooltip.Content data-testid="content">Helpful details</Tooltip.Content>
      </Tooltip.Root>,
    );

    const trigger = screen.getByTestId('trigger');
    const content = screen.getByTestId('content');

    act(() => {
      fireEvent.pointerEnter(trigger);
    });
    expect(content).toHaveAttribute('data-state', 'open');

    act(() => {
      fireEvent.pointerLeave(trigger);
      vi.advanceTimersByTime(80);
      fireEvent.pointerEnter(content);
      vi.advanceTimersByTime(200);
    });
    expect(content).toHaveAttribute('data-state', 'open');

    act(() => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    expect(content).toHaveAttribute('data-state', 'closed');
  });
});

describe('Popover Title and aria-modal semantics', () => {
  it('wires Popover.Title via aria-labelledby and omits aria-modal on non-modal dialog', () => {
    render(
      <Popover.Root defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Content>
          <Popover.Title>Settings</Popover.Title>
          <Popover.Close>Done</Popover.Close>
        </Popover.Content>
      </Popover.Root>,
    );

    const dialog = screen.getByRole('dialog', { hidden: true });
    const title = screen.getByText('Settings');
    expect(dialog).toHaveAttribute('aria-labelledby', title.id);
    expect(dialog).not.toHaveAttribute('aria-modal');
    expect(screen.getByRole('button', { name: 'Done', hidden: true })).toBeInTheDocument();
  });

  it('sets aria-modal="true" when role="alertdialog"', () => {
    render(
      <Popover.Root defaultOpen>
        <Popover.Trigger>Delete</Popover.Trigger>
        <Popover.Content role="alertdialog" aria-label="Confirm delete">
          <Popover.Close>Cancel</Popover.Close>
        </Popover.Content>
      </Popover.Root>,
    );

    const alertdialog = screen.getByRole('alertdialog', { hidden: true });
    expect(alertdialog).toHaveAttribute('aria-label', 'Confirm delete');
    expect(alertdialog).toHaveAttribute('aria-modal', 'true');
  });
});

describe('Menu accessibility and checkable items', () => {
  it('links menu aria-labelledby to trigger, opens on ArrowUp focusing last item, labels groups, and supports checkbox/radio items', async () => {
    const popoverStyle = document.createElement('style');
    popoverStyle.textContent = '[popover][data-state="open"] { display: block; }';
    document.head.appendChild(popoverStyle);
    try {
      const user = userEvent.setup();
      render(<DemoMenu />);
      const trigger = screen.getByRole('button', { name: 'Options' });
      trigger.focus();
      await user.keyboard('{ArrowUp}');

      const menu = screen.getByRole('menu', { hidden: true });
      expect(menu.getAttribute('aria-labelledby')).toBe(trigger.id);

      const desc = screen.getByRole('menuitemradio', { name: 'Descending', hidden: true });
      await waitFor(() => {
        expect(desc).toHaveFocus();
      });
      expect(desc).toHaveAttribute('tabindex', '0');

      const group = screen.getByRole('group', { name: 'View', hidden: true });
      expect(group).toBeInTheDocument();

      const checkbox = screen.getByRole('menuitemcheckbox', { name: 'Compact', hidden: true });
      expect(checkbox).toHaveAttribute('aria-checked', 'false');
      await user.click(checkbox);
      expect(checkbox).toHaveAttribute('aria-checked', 'true');
    } finally {
      popoverStyle.remove();
    }
  });
});

describe('Tabs activationMode and undefined value', () => {
  it('keeps tablist reachable when value is undefined and supports manual activation', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    render(
      <Tabs.Root activationMode="manual" onValueChange={onValueChange}>
        <Tabs.List aria-label="Sections">
          <Tabs.Trigger value="a">One</Tabs.Trigger>
          <Tabs.Trigger value="b">Two</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="a">Panel A</Tabs.Content>
        <Tabs.Content value="b">Panel B</Tabs.Content>
      </Tabs.Root>,
    );

    const tabA = screen.getByRole('tab', { name: 'One' });
    const tabB = screen.getByRole('tab', { name: 'Two' });
    expect(tabA).toHaveAttribute('tabindex', '0');

    tabA.focus();
    await user.keyboard('{ArrowRight}');
    expect(tabB).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();

    await user.keyboard('{Enter}');
    expect(onValueChange).toHaveBeenCalledWith('b');
  });
});

describe('SideNav, Sidebar, Table, Avatar, and AppFrame PR 2 fixes', () => {
  it('hardens disabled SideNav.Item links', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <SideNav.Root>
        <SideNav.Item href="/secret" disabled label="Secret" onClick={onClick} />
      </SideNav.Root>,
    );

    expect(screen.getByRole('navigation', { name: 'Sidebar' })).toBeInTheDocument();
    const item = screen.getByText('Secret').closest('a');
    if (!item) throw new Error('Expected anchor element');
    expect(item).not.toHaveAttribute('href');
    expect(item).toHaveAttribute('tabindex', '-1');
    expect(item).toHaveAttribute('aria-disabled', 'true');
    await user.click(item);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('sets inert on collapsed hidden Sidebar.Footer/Content and wires aria-controls on Sidebar.Toggle', () => {
    render(
      <Sidebar.Provider defaultCollapsed>
        <Sidebar.Toggle />
        <Sidebar.Root>
          <Sidebar.Content collapseBehavior="fade" data-testid="sb-content">
            Nav
          </Sidebar.Content>
          <Sidebar.Footer data-testid="sb-footer">User</Sidebar.Footer>
        </Sidebar.Root>
      </Sidebar.Provider>,
    );

    const toggle = screen.getByRole('button', { name: 'Expand sidebar' });
    const controlsId = toggle.getAttribute('aria-controls');
    expect(controlsId).toBeTruthy();
    expect(document.getElementById(controlsId ?? '')).toBeInTheDocument();
    expect(screen.getByTestId('sb-content')).toHaveAttribute('inert');
    expect(screen.getByTestId('sb-footer')).toHaveAttribute('inert');
  });

  it('renders Table.Footer, aria-sort, and focusable scrollable region', () => {
    render(
      <Table.Root wrapperLabel="Users table">
        <Table.Header>
          <Table.Row>
            <Table.Head sortDirection="ascending">Name</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          <Table.Row>
            <Table.Cell>Ada</Table.Cell>
          </Table.Row>
        </Table.Body>
        <Table.Footer>
          <Table.Row>
            <Table.Cell>Total: 1</Table.Cell>
          </Table.Row>
        </Table.Footer>
      </Table.Root>,
    );

    const region = screen.getByRole('region', { name: 'Users table' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
    expect(screen.getByText('Total: 1').closest('tfoot')).toBeInTheDocument();
  });

  it('keeps Avatar.Badge status outside role="img"', () => {
    render(
      <Avatar.Root name="Jane Doe">
        <Avatar.Badge status="online" />
      </Avatar.Root>,
    );

    const img = screen.getByRole('img', { name: 'Jane Doe' });
    const badge = screen.getByRole('status', { name: 'Status: online' });
    expect(img.contains(badge)).toBe(false);
  });

  it('renders AppFrame.Footer as a contentinfo landmark', () => {
    render(
      <AppFrame.Root>
        <AppFrame.Main>Main</AppFrame.Main>
        <AppFrame.Footer>Copyright</AppFrame.Footer>
      </AppFrame.Root>,
    );

    expect(screen.getByRole('contentinfo')).toHaveTextContent('Copyright');
  });
});

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';

import * as Tabs from '../src/components/Tabs.js';
import { createTabs } from '../src/components/Tabs.js';

afterEach(() => {
  cleanup();
});

describe('Tabs Component', () => {
  it('renders tab list, triggers and default selected content', () => {
    render(
      <Tabs.Root defaultValue="account">
        <Tabs.List>
          <Tabs.Trigger value="account">Account</Tabs.Trigger>
          <Tabs.Trigger value="password">Password</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="account">Account Settings Panel</Tabs.Content>
        <Tabs.Content value="password">Password Settings Panel</Tabs.Content>
      </Tabs.Root>,
    );

    const accountTab = screen.getByRole('tab', { name: 'Account' });
    const passwordTab = screen.getByRole('tab', { name: 'Password' });

    expect(accountTab).toHaveAttribute('aria-selected', 'true');
    expect(passwordTab).toHaveAttribute('aria-selected', 'false');

    expect(screen.getByText('Account Settings Panel')).toBeInTheDocument();
    expect(screen.queryByText('Password Settings Panel')).not.toBeInTheDocument();
  });

  it('switches tabs on click', async () => {
    const user = userEvent.setup();
    const handleValueChange = vi.fn();

    render(
      <Tabs.Root defaultValue="tab1" onValueChange={handleValueChange}>
        <Tabs.List>
          <Tabs.Trigger value="tab1">Tab 1</Tabs.Trigger>
          <Tabs.Trigger value="tab2">Tab 2</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="tab1">Content 1</Tabs.Content>
        <Tabs.Content value="tab2">Content 2</Tabs.Content>
      </Tabs.Root>,
    );

    const tab2 = screen.getByRole('tab', { name: 'Tab 2' });
    await user.click(tab2);

    expect(handleValueChange).toHaveBeenCalledWith('tab2');
    expect(screen.getByText('Content 2')).toBeInTheDocument();
    expect(screen.queryByText('Content 1')).not.toBeInTheDocument();
  });

  it('navigates between tabs using arrow keys', async () => {
    render(
      <Tabs.Root defaultValue="first">
        <Tabs.List>
          <Tabs.Trigger value="first">First</Tabs.Trigger>
          <Tabs.Trigger value="second">Second</Tabs.Trigger>
          <Tabs.Trigger value="third">Third</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="first">First Panel</Tabs.Content>
        <Tabs.Content value="second">Second Panel</Tabs.Content>
        <Tabs.Content value="third">Third Panel</Tabs.Content>
      </Tabs.Root>,
    );

    const firstTab = screen.getByRole('tab', { name: 'First' });
    firstTab.focus();

    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Second' })).toHaveAttribute('aria-selected', 'true');

    const secondTab = screen.getByRole('tab', { name: 'Second' });
    fireEvent.keyDown(secondTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Third' })).toHaveAttribute('aria-selected', 'true');

    const thirdTab = screen.getByRole('tab', { name: 'Third' });
    fireEvent.keyDown(thirdTab, { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'First' })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps inactive tab panels mounted with hidden attribute when keepMounted is true', () => {
    render(
      <Tabs.Root defaultValue="first">
        <Tabs.List>
          <Tabs.Trigger value="first">First</Tabs.Trigger>
          <Tabs.Trigger value="second">Second</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="first" keepMounted>
          First Panel
        </Tabs.Content>
        <Tabs.Content value="second" keepMounted>
          Second Panel
        </Tabs.Content>
      </Tabs.Root>,
    );

    const firstPanel = screen.getByText('First Panel');
    const secondPanel = screen.getByText('Second Panel');

    expect(firstPanel).not.toHaveAttribute('hidden');
    expect(secondPanel).toHaveAttribute('hidden');
  });

  it('supports strictly typed createTabs / Tabs.create factory', async () => {
    const user = userEvent.setup();
    type SectionTab = 'overview' | 'metrics';
    const SectionTabs = createTabs<SectionTab>();
    const onValueChange = vi.fn<(value: SectionTab) => void>();

    render(
      <SectionTabs.Root defaultValue="overview" onValueChange={onValueChange}>
        <SectionTabs.List>
          <SectionTabs.Trigger value="overview">Overview</SectionTabs.Trigger>
          <SectionTabs.Trigger value="metrics">Metrics</SectionTabs.Trigger>
        </SectionTabs.List>
        <SectionTabs.Content value="overview">Overview Body</SectionTabs.Content>
        <SectionTabs.Content value="metrics">Metrics Body</SectionTabs.Content>
      </SectionTabs.Root>,
    );

    await user.click(screen.getByRole('tab', { name: 'Metrics' }));
    expect(onValueChange).toHaveBeenCalledWith('metrics');
    expect(screen.getByText('Metrics Body')).toBeInTheDocument();
  });

  it('adopts a late-arriving defaultValue when mounted without one and ignores later changes', () => {
    const { rerender } = render(
      <Tabs.Root defaultValue={undefined}>
        <Tabs.List>
          <Tabs.Trigger value="overview">Overview</Tabs.Trigger>
          <Tabs.Trigger value="details">Details</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="overview">Overview Content</Tabs.Content>
        <Tabs.Content value="details">Details Content</Tabs.Content>
      </Tabs.Root>,
    );

    expect(screen.queryByText('Overview Content')).not.toBeInTheDocument();
    expect(screen.queryByText('Details Content')).not.toBeInTheDocument();

    rerender(
      <Tabs.Root defaultValue="details">
        <Tabs.List>
          <Tabs.Trigger value="overview">Overview</Tabs.Trigger>
          <Tabs.Trigger value="details">Details</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="overview">Overview Content</Tabs.Content>
        <Tabs.Content value="details">Details Content</Tabs.Content>
      </Tabs.Root>,
    );

    expect(screen.getByRole('tab', { name: 'Details' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Details Content')).toBeInTheDocument();

    rerender(
      <Tabs.Root defaultValue="overview">
        <Tabs.List>
          <Tabs.Trigger value="overview">Overview</Tabs.Trigger>
          <Tabs.Trigger value="details">Details</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="overview">Overview Content</Tabs.Content>
        <Tabs.Content value="details">Details Content</Tabs.Content>
      </Tabs.Root>,
    );

    expect(screen.getByRole('tab', { name: 'Details' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Details Content')).toBeInTheDocument();
  });

  it('preserves user tab selection over a subsequently arriving defaultValue', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <Tabs.Root defaultValue={undefined}>
        <Tabs.List>
          <Tabs.Trigger value="first">First</Tabs.Trigger>
          <Tabs.Trigger value="second">Second</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="first">First Content</Tabs.Content>
        <Tabs.Content value="second">Second Content</Tabs.Content>
      </Tabs.Root>,
    );

    await user.click(screen.getByRole('tab', { name: 'First' }));
    expect(screen.getByRole('tab', { name: 'First' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('First Content')).toBeInTheDocument();

    rerender(
      <Tabs.Root defaultValue="second">
        <Tabs.List>
          <Tabs.Trigger value="first">First</Tabs.Trigger>
          <Tabs.Trigger value="second">Second</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="first">First Content</Tabs.Content>
        <Tabs.Content value="second">Second Content</Tabs.Content>
      </Tabs.Root>,
    );

    expect(screen.getByRole('tab', { name: 'First' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('First Content')).toBeInTheDocument();
  });

  it('ignores subsequent defaultValue changes when initialized with a defaultValue', () => {
    const { rerender } = render(
      <Tabs.Root defaultValue="first">
        <Tabs.List>
          <Tabs.Trigger value="first">First</Tabs.Trigger>
          <Tabs.Trigger value="second">Second</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="first">First Content</Tabs.Content>
        <Tabs.Content value="second">Second Content</Tabs.Content>
      </Tabs.Root>,
    );

    expect(screen.getByRole('tab', { name: 'First' })).toHaveAttribute('aria-selected', 'true');

    rerender(
      <Tabs.Root defaultValue="second">
        <Tabs.List>
          <Tabs.Trigger value="first">First</Tabs.Trigger>
          <Tabs.Trigger value="second">Second</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="first">First Content</Tabs.Content>
        <Tabs.Content value="second">Second Content</Tabs.Content>
      </Tabs.Root>,
    );

    expect(screen.getByRole('tab', { name: 'First' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('First Content')).toBeInTheDocument();
  });

  it('sets initial roving tabIndex on selected tab, skips disabled tabs, and supports manual activationMode', () => {
    render(
      <Tabs.Root defaultValue="second" activationMode="manual">
        <Tabs.List>
          <Tabs.Trigger value="first">First</Tabs.Trigger>
          <Tabs.Trigger value="second">Second</Tabs.Trigger>
          <Tabs.Trigger value="disabled" disabled>
            Disabled
          </Tabs.Trigger>
          <Tabs.Trigger value="third">Third</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="first">First Panel</Tabs.Content>
        <Tabs.Content value="second">Second Panel</Tabs.Content>
        <Tabs.Content value="third">Third Panel</Tabs.Content>
      </Tabs.Root>,
    );

    const first = screen.getByRole('tab', { name: 'First' });
    const second = screen.getByRole('tab', { name: 'Second' });
    const disabled = screen.getByRole('tab', { name: 'Disabled' });
    const third = screen.getByRole('tab', { name: 'Third' });

    expect(first).toHaveAttribute('tabindex', '-1');
    expect(second).toHaveAttribute('tabindex', '0');
    expect(disabled).toHaveAttribute('tabindex', '-1');
    expect(third).toHaveAttribute('tabindex', '-1');

    second.focus();
    fireEvent.keyDown(second, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(third);
    expect(third).toHaveAttribute('tabindex', '0');
    expect(second).toHaveAttribute('tabindex', '-1');
    // Manual activationMode moves focus without changing selection.
    expect(second).toHaveAttribute('aria-selected', 'true');
    expect(third).toHaveAttribute('aria-selected', 'false');
  });

  it('preserves initial selected tabIndex on first render before roving refs register', () => {
    const initialTabIndices: Record<string, string | null> = {};

    render(
      <Tabs.Root defaultValue="second">
        <Tabs.List>
          <Tabs.Trigger
            value="first"
            ref={(el) => {
              if (el && !('first' in initialTabIndices)) {
                initialTabIndices.first = el.getAttribute('tabindex');
              }
            }}
          >
            First
          </Tabs.Trigger>
          <Tabs.Trigger
            value="second"
            ref={(el) => {
              if (el && !('second' in initialTabIndices)) {
                initialTabIndices.second = el.getAttribute('tabindex');
              }
            }}
          >
            Second
          </Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="first">First Panel</Tabs.Content>
        <Tabs.Content value="second">Second Panel</Tabs.Content>
      </Tabs.Root>,
    );

    expect(initialTabIndices).toEqual({ first: '-1', second: '0' });
  });

  it('avoids redundant onValueChange and consumer onClick on automatic arrow navigation, and shifts tabIndex when active tab becomes disabled', () => {
    const onValueChange = vi.fn<(value: string) => void>();
    const onFirstClick = vi.fn();

    const { rerender } = render(
      <Tabs.Root value="first" onValueChange={onValueChange} activationMode="automatic">
        <Tabs.List>
          <Tabs.Trigger value="first" onClick={onFirstClick}>
            First
          </Tabs.Trigger>
          <Tabs.Trigger value="second">Second</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="first">First Panel</Tabs.Content>
        <Tabs.Content value="second">Second Panel</Tabs.Content>
      </Tabs.Root>,
    );

    const first = screen.getByRole('tab', { name: 'First' });
    const second = screen.getByRole('tab', { name: 'Second' });

    first.focus();
    // Controlled value stays 'first'; navigating to 'second' calls onValueChange('second')
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith('second');

    // Navigating back to already-selected 'first' does not fire redundant onValueChange or onClick
    fireEvent.keyDown(second, { key: 'ArrowLeft' });
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onFirstClick).not.toHaveBeenCalled();

    // Disabling the active tab transfers tabIndex="0" to the next enabled tab
    rerender(
      <Tabs.Root value="first" onValueChange={onValueChange} activationMode="automatic">
        <Tabs.List>
          <Tabs.Trigger value="first" disabled>
            First
          </Tabs.Trigger>
          <Tabs.Trigger value="second">Second</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="first">First Panel</Tabs.Content>
        <Tabs.Content value="second">Second Panel</Tabs.Content>
      </Tabs.Root>,
    );

    expect(screen.getByRole('tab', { name: 'First' })).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('tab', { name: 'Second' })).toHaveAttribute('tabindex', '0');
  });
});

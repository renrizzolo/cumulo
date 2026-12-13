import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import * as Sidebar from '../src/components/Sidebar.js';
import { SidebarContext, type SidebarContextValue } from '../src/components/Sidebar.js';
import * as SideNav from '../src/components/SideNav.js';

const mockSidebarContext: SidebarContextValue = {
  type: 'push',
  collapsed: false,
  visuallyCollapsed: false,
  setCollapsed: vi.fn(),
  toggleCollapsed: vi.fn(),
  position: 'left',
  hoverBehaviour: 'none',
  variant: 'docked',
  hoverTargetProps: {
    onPointerEnter: vi.fn(),
    onPointerLeave: vi.fn(),
  },
};

const renderWithContext = (ui: React.ReactElement) =>
  render(<SidebarContext value={mockSidebarContext}>{ui}</SidebarContext>);

describe('SideNav component', () => {
  it('renders link when href is provided, button otherwise', () => {
    renderWithContext(
      <SideNav.Root>
        <SideNav.Item href="/dashboard" label="Dashboard" />
        <SideNav.Item label="Settings" />
      </SideNav.Root>,
    );

    const link = screen.getByRole('link', { name: 'Dashboard' });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/dashboard');

    const button = screen.getByRole('button', { name: 'Settings' });
    expect(button).toBeInTheDocument();
  });

  it('renders title tooltip attribute on item when sidebar is collapsed', () => {
    render(
      <Sidebar.Root variant="docked" position="left" hoverBehaviour="none" defaultCollapsed>
        <SideNav.Root>
          <SideNav.Item icon={<span data-testid="icon">icon</span>} label="Collapsed Nav Item" />
        </SideNav.Root>
      </Sidebar.Root>,
    );

    const item = screen.getByRole('button');
    expect(item).toHaveAttribute('title', 'Collapsed Nav Item');
  });

  it('renders floating tooltip when hoverBehaviour="tooltip"', () => {
    render(
      <Sidebar.Root variant="docked" position="left" defaultCollapsed hoverBehaviour="tooltip">
        <SideNav.Root>
          <SideNav.Item label="Item with Auto Tooltip" />
        </SideNav.Root>
      </Sidebar.Root>,
    );

    const tooltip = screen.getByRole('tooltip', { hidden: true });
    expect(tooltip).toBeInTheDocument();
    expect(tooltip).toHaveTextContent('Item with Auto Tooltip');
  });

  it('supports collapsible SideNav.Group with toggle interactions', async () => {
    const user = userEvent.setup();
    const handleOpenChange = vi.fn();

    renderWithContext(
      <SideNav.Root>
        <SideNav.Group
          collapsible
          defaultOpen={true}
          title="Section"
          onOpenChange={handleOpenChange}
        >
          <SideNav.Item label="Nested Item 1" />
          <SideNav.Item label="Nested Item 2" />
        </SideNav.Group>
      </SideNav.Root>,
    );

    const trigger = screen.getByRole('button', { name: /section/i });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await user.click(trigger);

    expect(handleOpenChange).toHaveBeenCalledWith(false);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('supports compound subcomponents: SideNav.GroupTrigger and SideNav.GroupContent', async () => {
    const user = userEvent.setup();
    const handleOpenChange = vi.fn();

    renderWithContext(
      <SideNav.Root>
        <SideNav.Group collapsible defaultOpen={false} onOpenChange={handleOpenChange}>
          <SideNav.GroupTrigger badge={<span data-testid="badge">3</span>}>
            Compound Section
          </SideNav.GroupTrigger>
          <SideNav.GroupContent>
            <SideNav.Item label="Item A" />
          </SideNav.GroupContent>
        </SideNav.Group>
      </SideNav.Root>,
    );

    const trigger = screen.getByRole('button', { name: /compound section/i });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByTestId('badge')).toHaveTextContent('3');

    await user.click(trigger);

    expect(handleOpenChange).toHaveBeenCalledWith(true);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Item A' })).toBeInTheDocument();
  });

  it('renders standalone without an enclosing Sidebar.Provider or Sidebar.Root', () => {
    render(
      <SideNav.Root aria-label="Standalone navigation">
        <SideNav.Group title="Overview" collapsible>
          <SideNav.Item href="/dashboard" label="Dashboard" active />
        </SideNav.Group>
      </SideNav.Root>,
    );

    expect(screen.getByRole('navigation', { name: 'Standalone navigation' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
  });
});

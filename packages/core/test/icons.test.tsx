import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as Alert from '../src/components/Alert.js';
import * as Avatar from '../src/components/Avatar.js';
import { Checkbox } from '../src/components/Checkbox.js';
import { Details } from '../src/components/Details.js';
import { Icon } from '../src/components/Icon.js';
import * as Select from '../src/components/Select.js';
import * as Sidebar from '../src/components/Sidebar.js';
import * as SideNav from '../src/components/SideNav.js';
import * as SidePanel from '../src/components/SidePanel.js';
import { ThemeToggle } from '../src/components/ThemeToggle.js';
import { getIcon, registerIcons, resetIcons, type IconComponent } from '../src/icons.js';
import { themeStore } from '../src/theme/theme.js';

function createMarkerIcon(testId: string): IconComponent {
  return function MarkerIcon({ 'aria-hidden': ariaHidden }): React.JSX.Element {
    return (
      <svg data-testid={testId} viewBox="0 0 24 24" aria-hidden={ariaHidden}>
        <circle cx="12" cy="12" r="10" />
      </svg>
    );
  };
}

describe('icon registry (@cumulo/core/icons)', () => {
  afterEach(() => {
    resetIcons();
  });

  it('merges partial registrations and resets cleanly', () => {
    const CustomCheck = createMarkerIcon('custom-check');
    const CustomClose = createMarkerIcon('custom-close');
    const FallbackIcon = createMarkerIcon('fallback');

    expect(getIcon('check')).toBeUndefined();
    expect(getIcon('check', FallbackIcon)).toBe(FallbackIcon);

    registerIcons({ check: CustomCheck });
    expect(getIcon('check')).toBe(CustomCheck);
    expect(getIcon('close')).toBeUndefined();

    registerIcons({ close: CustomClose });
    expect(getIcon('check')).toBe(CustomCheck);
    expect(getIcon('close')).toBe(CustomClose);

    resetIcons();
    expect(getIcon('check')).toBeUndefined();
    expect(getIcon('close')).toBeUndefined();
  });
});

describe('Icon component', () => {
  afterEach(() => {
    resetIcons();
  });

  it('renders a registered icon by semantic name and falls back when unregistered', () => {
    const FallbackClose = createMarkerIcon('fallback-close');
    const CustomClose = createMarkerIcon('registered-close');

    const { rerender, container } = render(<Icon name="close" />);
    expect(container.firstChild).toBeNull();

    rerender(<Icon name="close" fallback={FallbackClose} />);
    expect(screen.getByTestId('fallback-close')).toBeInTheDocument();

    registerIcons({ close: CustomClose });
    rerender(<Icon name="close" fallback={FallbackClose} />);
    expect(screen.getByTestId('registered-close')).toBeInTheDocument();
  });

  it('wraps arbitrary children and handles decorative vs labeled accessibility', () => {
    const { container, rerender } = render(
      <Icon>
        <svg data-testid="child-svg" viewBox="0 0 24 24" />
      </Icon>,
    );

    const wrapper = container.firstElementChild;
    if (!(wrapper instanceof HTMLSpanElement)) {
      throw new Error('Expected Icon wrapper to be HTMLSpanElement');
    }
    expect(wrapper).toHaveAttribute('aria-hidden', 'true');
    expect(wrapper).not.toHaveAttribute('role');
    expect(screen.getByTestId('child-svg')).toBeInTheDocument();

    rerender(
      <Icon label="Search">
        <svg data-testid="child-svg" viewBox="0 0 24 24" />
      </Icon>,
    );
    expect(screen.getByRole('img', { name: 'Search' })).toBeInTheDocument();
    expect(wrapper).not.toHaveAttribute('aria-hidden');
  });
});

describe('core component icon overrides', () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    themeStore.setMode('light');
  });

  afterEach(() => {
    resetIcons();
    vi.restoreAllMocks();
  });

  it('uses registered icons across Alert, Avatar, Checkbox, Details, Select, SideNav, SidePanel, Sidebar, and ThemeToggle', () => {
    registerIcons({
      info: createMarkerIcon('icon-info'),
      success: createMarkerIcon('icon-success'),
      warning: createMarkerIcon('icon-warning'),
      error: createMarkerIcon('icon-error'),
      user: createMarkerIcon('icon-user'),
      check: createMarkerIcon('icon-check'),
      indeterminate: createMarkerIcon('icon-indeterminate'),
      chevronRight: createMarkerIcon('icon-chevron-right'),
      chevronDown: createMarkerIcon('icon-chevron-down'),
      close: createMarkerIcon('icon-close'),
      sidebarCollapseLeft: createMarkerIcon('icon-sidebar-collapse-left'),
      sidebarExpandLeft: createMarkerIcon('icon-sidebar-expand-left'),
      sidebarCollapseRight: createMarkerIcon('icon-sidebar-collapse-right'),
      sidebarExpandRight: createMarkerIcon('icon-sidebar-expand-right'),
      sun: createMarkerIcon('icon-sun'),
      moon: createMarkerIcon('icon-moon'),
      system: createMarkerIcon('icon-system'),
    });

    render(
      <div>
        <Alert.Root intent="info">
          <Alert.Icon />
        </Alert.Root>
        <Alert.Root intent="success">
          <Alert.Icon />
        </Alert.Root>
        <Alert.Root intent="warning">
          <Alert.Icon />
        </Alert.Root>
        <Alert.Root intent="error">
          <Alert.Icon />
        </Alert.Root>

        <Avatar.Root>
          <Avatar.Fallback />
        </Avatar.Root>

        <Checkbox checked readOnly aria-label="Checked" />
        <Checkbox indeterminate aria-label="Indeterminate" />

        <Details summary="More details">Content</Details>

        <Select.Root aria-label="Choices">
          <Select.Option value="a">A</Select.Option>
        </Select.Root>

        <SideNav.Root aria-label="Nav">
          <SideNav.Group collapsible title="Group">
            <SideNav.Item label="Item" />
          </SideNav.Group>
        </SideNav.Root>

        <SidePanel.Root open>
          <SidePanel.Close />
        </SidePanel.Root>

        <Sidebar.Provider defaultCollapsed={false}>
          <Sidebar.Toggle />
        </Sidebar.Provider>
        <Sidebar.Provider defaultCollapsed={true}>
          <Sidebar.Toggle />
        </Sidebar.Provider>
        <Sidebar.Provider position="right" defaultCollapsed={false}>
          <Sidebar.Toggle />
        </Sidebar.Provider>
        <Sidebar.Provider position="right" defaultCollapsed={true}>
          <Sidebar.Toggle />
        </Sidebar.Provider>

        <ThemeToggle />
      </div>,
    );

    expect(screen.getByTestId('icon-info')).toBeInTheDocument();
    expect(screen.getByTestId('icon-success')).toBeInTheDocument();
    expect(screen.getByTestId('icon-warning')).toBeInTheDocument();
    expect(screen.getByTestId('icon-error')).toBeInTheDocument();
    expect(screen.getByTestId('icon-user')).toBeInTheDocument();
    expect(screen.getByTestId('icon-check')).toBeInTheDocument();
    expect(screen.getByTestId('icon-indeterminate')).toBeInTheDocument();
    expect(screen.getAllByTestId('icon-chevron-right')).toHaveLength(2);
    expect(screen.getByTestId('icon-chevron-down')).toBeInTheDocument();
    expect(screen.getByTestId('icon-close')).toBeInTheDocument();
    expect(screen.getByTestId('icon-sidebar-collapse-left')).toBeInTheDocument();
    expect(screen.getByTestId('icon-sidebar-expand-left')).toBeInTheDocument();
    expect(screen.getByTestId('icon-sidebar-collapse-right')).toBeInTheDocument();
    expect(screen.getByTestId('icon-sidebar-expand-right')).toBeInTheDocument();
    expect(screen.getByTestId('icon-sun')).toBeInTheDocument();
  });

  it('prefers per-instance overrides over registered icons', () => {
    registerIcons({
      info: createMarkerIcon('registered-info'),
      close: createMarkerIcon('registered-close'),
      sun: createMarkerIcon('registered-sun'),
    });

    render(
      <div>
        <Alert.Root intent="info">
          <Alert.Icon>
            <svg data-testid="override-alert-icon" viewBox="0 0 24 24" />
          </Alert.Icon>
        </Alert.Root>
        <SidePanel.Root open>
          <SidePanel.Close>
            <svg data-testid="override-close-icon" viewBox="0 0 24 24" />
          </SidePanel.Close>
        </SidePanel.Root>
        <ThemeToggle
          iconMap={{ light: <svg data-testid="override-theme-icon" viewBox="0 0 24 24" /> }}
        />
      </div>,
    );

    expect(screen.getByTestId('override-alert-icon')).toBeInTheDocument();
    expect(screen.queryByTestId('registered-info')).not.toBeInTheDocument();
    expect(screen.getByTestId('override-close-icon')).toBeInTheDocument();
    expect(screen.queryByTestId('registered-close')).not.toBeInTheDocument();
    expect(screen.getByTestId('override-theme-icon')).toBeInTheDocument();
    expect(screen.queryByTestId('registered-sun')).not.toBeInTheDocument();
  });
});

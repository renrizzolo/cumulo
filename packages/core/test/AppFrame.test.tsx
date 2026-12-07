import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import * as AppFrame from '../src/components/AppFrame.js';
import { useAppFrame } from '../src/components/AppFrame.js';
import { Panel } from '../src/components/Panel.js';
import { PanelSplitter } from '../src/components/PanelSplitter.js';
import * as Sidebar from '../src/components/Sidebar.js';
import * as SideNav from '../src/components/SideNav.js';
import * as SidePanel from '../src/components/SidePanel.js';
import * as TopNav from '../src/components/TopNav.js';

function OutsideAppFrameConsumer() {
  useAppFrame();
  return null;
}

describe('AppFrame component', () => {
  it('throws when useAppFrame is called outside AppFrame.Root', () => {
    expect(() => render(<OutsideAppFrameConsumer />)).toThrowError(
      'useAppFrame must be used within an AppFrame.Root',
    );
  });

  it('renders without crashing with default auto height and top-nav layout', () => {
    render(<AppFrame.Root data-testid="frame">Frame Content</AppFrame.Root>);
    const frame = screen.getByTestId('frame');
    expect(frame).toBeInTheDocument();
    expect(frame).toHaveAttribute('data-height', 'auto');
    expect(frame).toHaveAttribute('data-layout', 'top-nav');
  });

  it('renders AppFrame.Main as a main landmark by default and supports custom `as`', () => {
    const { rerender } = render(
      <AppFrame.Root>
        <AppFrame.Main>Content</AppFrame.Main>
      </AppFrame.Root>,
    );
    expect(screen.getByRole('main')).toHaveTextContent('Content');

    rerender(
      <AppFrame.Root>
        <AppFrame.Main as="div" data-testid="main">
          Content
        </AppFrame.Main>
      </AppFrame.Root>,
    );
    expect(screen.queryByRole('main')).not.toBeInTheDocument();
    expect(screen.getByTestId('main').tagName).toBe('DIV');
  });

  it('automatically coordinates Sidebar.Toggle inside TopNav with Sidebar.Root without an extra Sidebar.Provider', async () => {
    const user = userEvent.setup();
    render(
      <AppFrame.Root defaultSidebarCollapsed={false}>
        <TopNav.Root>
          <TopNav.Start sideNavToggle={<Sidebar.Toggle />} />
        </TopNav.Root>
        <Sidebar.Root data-testid="sidebar">
          <Sidebar.Body>
            <SideNav.Root>
              <SideNav.Item label="Home" />
            </SideNav.Root>
          </Sidebar.Body>
        </Sidebar.Root>
        <AppFrame.Main>Main</AppFrame.Main>
      </AppFrame.Root>,
    );

    const sidebar = screen.getByTestId('sidebar');
    const toggle = screen.getByRole('button', { name: 'Collapse sidebar' });

    expect(sidebar).toHaveAttribute('data-collapsed', 'false');
    await user.click(toggle);
    expect(sidebar).toHaveAttribute('data-collapsed', 'true');
    expect(toggle).toHaveAttribute('aria-label', 'Expand sidebar');
  });

  it('toggles Sidebar via Ctrl+[ shortcut when sidebarShortcut is enabled and ignores inputs & open dialogs', () => {
    const canToggle = vi.fn(() => true);

    render(
      <AppFrame.Root sidebarShortcut canToggleSidebarWithShortcut={canToggle}>
        <Sidebar.Root data-testid="sidebar">
          <Sidebar.Body>Nav</Sidebar.Body>
        </Sidebar.Root>
        <AppFrame.Main>
          <input aria-label="Search field" />
        </AppFrame.Main>
      </AppFrame.Root>,
    );

    const sidebar = screen.getByTestId('sidebar');
    expect(sidebar).toHaveAttribute('data-collapsed', 'false');

    // Ctrl+[ toggles sidebar
    fireEvent.keyDown(window, { key: '[', ctrlKey: true });
    expect(sidebar).toHaveAttribute('data-collapsed', 'true');

    // Ignored when focused inside an input
    const input = screen.getByLabelText('Search field');
    input.focus();
    fireEvent.keyDown(input, { key: '[', ctrlKey: true });
    expect(sidebar).toHaveAttribute('data-collapsed', 'true');
    input.blur();

    // Ignored when guard returns false
    canToggle.mockReturnValue(false);
    fireEvent.keyDown(window, { key: '[', ctrlKey: true });
    expect(sidebar).toHaveAttribute('data-collapsed', 'true');

    // Works again when guard returns true
    canToggle.mockReturnValue(true);
    fireEvent.keyDown(window, { key: '[', metaKey: true });
    expect(sidebar).toHaveAttribute('data-collapsed', 'false');
  });

  it('registers ordered skip links for all mounted regions when skipLinks is enabled', () => {
    render(
      <AppFrame.Root skipLinks skipLinksLabel="Jump to section">
        <AppFrame.Banner>Announcement</AppFrame.Banner>
        <TopNav.Root>
          <TopNav.Start>Acme</TopNav.Start>
        </TopNav.Root>
        <Sidebar.Root>
          <Sidebar.Body>Nav</Sidebar.Body>
        </Sidebar.Root>
        <AppFrame.Main>
          <AppFrame.StickyHeader>Page Header</AppFrame.StickyHeader>
          Body
        </AppFrame.Main>
        <SidePanel.Root slot="panel" label="Inspector" open>
          <SidePanel.Body>Details</SidePanel.Body>
        </SidePanel.Root>
        <SidePanel.Root slot="aside" label="Assistant" open>
          <SidePanel.Body>Chat</SidePanel.Body>
        </SidePanel.Root>
      </AppFrame.Root>,
    );

    const skipNav = screen.getByRole('navigation', { name: 'Jump to section' });
    const links = within(skipNav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Banner',
      'Top navigation',
      'Sidebar navigation',
      'Main content',
      'Inspector',
      'Assistant',
    ]);

    const mainEl = screen.getByRole('main');
    expect(mainEl).toHaveAttribute('tabindex', '-1');
    fireEvent.click(within(skipNav).getByRole('link', { name: 'Main content' }));
    expect(document.activeElement).toBe(mainEl);
  });

  it('composes full application structure with Banner, TopNav, Sidebar, Main, StickyHeader, Panels, and PanelSplitters', () => {
    render(
      <AppFrame.Root data-testid="app-frame">
        <AppFrame.Banner data-testid="banner">Notice</AppFrame.Banner>
        <TopNav.Root data-testid="top-nav">
          <TopNav.Start sideNavToggle={<Sidebar.Toggle />} />
        </TopNav.Root>
        <Sidebar.Root variant="docked" position="left" hoverBehaviour="none" data-testid="sidebar">
          <Panel divider="bottom" data-testid="sidebar-header">
            <Sidebar.Toggle />
          </Panel>
          <Panel scrollbar="thin" data-testid="sidebar-nav-panel">
            <SideNav.Root aria-label="App navigation">
              <SideNav.Item label="Dashboard" />
            </SideNav.Root>
          </Panel>
          <PanelSplitter label="Resize sidebar" />
        </Sidebar.Root>
        <AppFrame.Main data-testid="main-content">
          <AppFrame.StickyHeader data-testid="sticky-header">Dashboard</AppFrame.StickyHeader>
          <Panel scrollbar="thin" data-testid="main-scrollable">
            Main Application Content
          </Panel>
        </AppFrame.Main>
        <SidePanel.Root slot="panel" label="Details" data-testid="details-panel">
          <SidePanel.Header title="Details" />
          <SidePanel.Body>Detail body</SidePanel.Body>
          <PanelSplitter label="Resize details" />
        </SidePanel.Root>
      </AppFrame.Root>,
    );

    expect(screen.getByTestId('banner')).toBeInTheDocument();
    expect(screen.getByTestId('top-nav')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar')).toBeInTheDocument();
    expect(screen.getByTestId('main-content').tagName).toBe('MAIN');
    expect(screen.getByTestId('sticky-header')).toBeInTheDocument();
    expect(screen.getByTestId('details-panel')).toBeInTheDocument();
    expect(screen.getByRole('separator', { name: 'Resize sidebar' })).toBeInTheDocument();
    expect(screen.getByRole('separator', { name: 'Resize details' })).toBeInTheDocument();
  });

  it('isolates nested AppFrame and Sidebar instances inside AppFrame.Main from the outer Sidebar.Provider', async () => {
    const user = userEvent.setup();

    render(
      <Sidebar.Provider>
        <AppFrame.Root>
          <Sidebar.Root data-testid="outer-sidebar">
            <Sidebar.Body>Outer Nav</Sidebar.Body>
          </Sidebar.Root>
          <AppFrame.Main>
            {/* A toggle directly inside AppFrame.Main still controls the outer sidebar */}
            <Sidebar.Toggle collapseLabel="Collapse outer" expandLabel="Expand outer" />

            {/* Nested AppFrame.Root gets its own isolated Sidebar.Provider */}
            <AppFrame.Root>
              <TopNav.Root>
                <TopNav.Start
                  sideNavToggle={
                    <Sidebar.Toggle
                      collapseLabel="Collapse nested frame"
                      expandLabel="Expand nested frame"
                    />
                  }
                />
              </TopNav.Root>
              <Sidebar.Root data-testid="nested-frame-sidebar">
                <Sidebar.Body>Nested Frame Nav</Sidebar.Body>
              </Sidebar.Root>
              <AppFrame.Main as="div">Nested Content</AppFrame.Main>
            </AppFrame.Root>

            {/* Standalone Sidebar.Root inside AppFrame.Main gets its own isolated Sidebar.Provider */}
            <Sidebar.Root data-testid="nested-standalone-sidebar">
              <Sidebar.Header title="Local">
                <Sidebar.Toggle collapseLabel="Collapse local" expandLabel="Expand local" />
              </Sidebar.Header>
              <Sidebar.Body>Local Nav</Sidebar.Body>
            </Sidebar.Root>
          </AppFrame.Main>
        </AppFrame.Root>
      </Sidebar.Provider>,
    );

    const outerSidebar = screen.getByTestId('outer-sidebar');
    const nestedFrameSidebar = screen.getByTestId('nested-frame-sidebar');
    const nestedStandaloneSidebar = screen.getByTestId('nested-standalone-sidebar');

    expect(outerSidebar).toHaveAttribute('data-collapsed', 'false');
    expect(nestedFrameSidebar).toHaveAttribute('data-collapsed', 'false');
    expect(nestedStandaloneSidebar).toHaveAttribute('data-collapsed', 'false');

    // Toggling the nested AppFrame's sidebar does NOT affect the outer or local sidebars
    await user.click(screen.getByRole('button', { name: 'Collapse nested frame' }));
    expect(nestedFrameSidebar).toHaveAttribute('data-collapsed', 'true');
    expect(outerSidebar).toHaveAttribute('data-collapsed', 'false');
    expect(nestedStandaloneSidebar).toHaveAttribute('data-collapsed', 'false');

    // Toggling the local standalone sidebar does NOT affect the outer sidebar
    await user.click(screen.getByRole('button', { name: 'Collapse local' }));
    expect(nestedStandaloneSidebar).toHaveAttribute('data-collapsed', 'true');
    expect(outerSidebar).toHaveAttribute('data-collapsed', 'false');

    // Toggling the direct AppFrame.Main toggle still collapses the outer sidebar
    await user.click(screen.getByRole('button', { name: 'Collapse outer' }));
    expect(outerSidebar).toHaveAttribute('data-collapsed', 'true');
  });

  it('excludes closed SidePanels, 0px collapsed Sidebars, and nested Main regions from skip links', () => {
    const { rerender } = render(
      <AppFrame.Root skipLinks skipLinksLabel="Jump to">
        <Sidebar.Root collapsed collapsedWidth="0px">
          <Sidebar.Body>Hidden Nav</Sidebar.Body>
        </Sidebar.Root>
        <AppFrame.Main>
          <Sidebar.Root>
            <Sidebar.Body>Nested Local Nav</Sidebar.Body>
          </Sidebar.Root>
        </AppFrame.Main>
        <SidePanel.Root slot="panel" label="Inspector" open={false}>
          <SidePanel.Body>Closed Details</SidePanel.Body>
        </SidePanel.Root>
      </AppFrame.Root>,
    );

    const skipNav = screen.getByRole('navigation', { name: 'Jump to' });
    expect(
      within(skipNav)
        .getAllByRole('link')
        .map((l) => l.textContent),
    ).toEqual(['Main content']);

    rerender(
      <AppFrame.Root skipLinks skipLinksLabel="Jump to">
        <Sidebar.Root collapsed={false} collapsedWidth="0px">
          <Sidebar.Body>Visible Nav</Sidebar.Body>
        </Sidebar.Root>
        <AppFrame.Main>Body</AppFrame.Main>
        <SidePanel.Root slot="panel" label="Inspector" open>
          <SidePanel.Body>Open Details</SidePanel.Body>
        </SidePanel.Root>
      </AppFrame.Root>,
    );

    expect(
      within(skipNav)
        .getAllByRole('link')
        .map((l) => l.textContent),
    ).toEqual(['Sidebar navigation', 'Main content', 'Inspector']);
  });

  it('does not sync topNavHeight onto AppFrame.Root when TopNav has sticky={false}', () => {
    render(
      <AppFrame.Root data-testid="frame">
        <TopNav.Root sticky={false} height={56} data-testid="top-nav">
          <TopNav.Start>Brand</TopNav.Start>
        </TopNav.Root>
        <AppFrame.Main>Content</AppFrame.Main>
      </AppFrame.Root>,
    );

    const topNav = screen.getByTestId('top-nav');
    const frame = screen.getByTestId('frame');
    expect(topNav).toHaveAttribute('data-sticky', 'false');
    expect(frame.style.getPropertyValue('--app-frame-top-nav-height')).toBe('');
  });
});

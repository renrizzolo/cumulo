import * as AppFrame from '@cumulo/core/components/AppFrame';
import { PanelSplitter } from '@cumulo/core/components/PanelSplitter';
import * as Sidebar from '@cumulo/core/components/Sidebar';
import * as SidePanel from '@cumulo/core/components/SidePanel';
import * as TopNav from '@cumulo/core/components/TopNav';
import { style } from '@cumulo/css';
import React from 'react';

const containedWrapperStyle = style({
  height: '420px',
  width: '100%',
});

const tallContentStyle = style({
  height: '1600px',
});

const bannerContentStyle = style({
  height: '36px',
  display: 'flex',
  alignItems: 'center',
});

const tallTopNavStyle = style(
  TopNav.topNavContract.$set({
    height: '64px',
  }),
);

export function AppFrameStickyFixture({
  height = 'auto',
  layout = 'top-nav',
  tallTopNav = false,
  panelType = 'push',
  sidebarType = 'push',
}: {
  height?: 'auto' | 'full';
  layout?: 'top-nav' | 'sidebar';
  tallTopNav?: boolean;
  panelType?: 'push' | 'overlay';
  sidebarType?: 'push' | 'overlay';
}): React.JSX.Element {
  const frame = (
    <AppFrame.Root height={height} layout={layout} data-testid="app-frame">
      <AppFrame.Banner data-testid="banner">
        <div className={bannerContentStyle.className}>Notice banner</div>
      </AppFrame.Banner>
      <TopNav.Root
        className={tallTopNav ? tallTopNavStyle.className : undefined}
        data-testid="top-nav"
      >
        <TopNav.Start sideNavToggle={<Sidebar.Toggle />}>
          <TopNav.Brand>App</TopNav.Brand>
        </TopNav.Start>
      </TopNav.Root>
      <Sidebar.Root
        type={sidebarType}
        defaultWidth={220}
        minWidth={160}
        maxWidth={360}
        data-testid="sidebar"
      >
        {layout === 'sidebar' && (
          <Sidebar.Header bordered padding="sm" title="Workspace" data-testid="sidebar-header" />
        )}
        <Sidebar.Body>Sidebar body</Sidebar.Body>
        <PanelSplitter label="Resize sidebar" tooltip="Drag to resize" />
      </Sidebar.Root>
      <AppFrame.Main data-testid="main">
        <AppFrame.StickyHeader data-testid="sticky-header">
          Sticky Page Header
        </AppFrame.StickyHeader>
        <div className={tallContentStyle.className}>Long page body</div>
      </AppFrame.Main>
      <SidePanel.Root
        slot="panel"
        type={panelType}
        defaultWidth={260}
        minWidth={180}
        maxWidth={400}
        label="Inspector"
        data-testid="side-panel"
      >
        <SidePanel.Header title="Inspector" data-testid="side-panel-header" />
        <SidePanel.Body>Inspector body</SidePanel.Body>
        <PanelSplitter label="Resize inspector" />
      </SidePanel.Root>
      <SidePanel.Root
        slot="aside"
        defaultWidth={240}
        minWidth={180}
        maxWidth={360}
        label="Assistant"
        data-testid="aside-panel"
      >
        <SidePanel.Header
          title="Assistant"
          description="Full-height aside"
          showClose
          data-testid="aside-header"
        />
        <SidePanel.Body>Assistant body</SidePanel.Body>
        <PanelSplitter label="Resize assistant" />
      </SidePanel.Root>
    </AppFrame.Root>
  );

  if (height === 'full') {
    return <div className={containedWrapperStyle.className}>{frame}</div>;
  }

  return frame;
}

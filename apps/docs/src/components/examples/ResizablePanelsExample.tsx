'use client';

import * as AppFrame from '@cumulo/core/components/AppFrame';
import { Badge } from '@cumulo/core/components/Badge';
import { Heading } from '@cumulo/core/components/Heading';
import { Kbd } from '@cumulo/core/components/Kbd';
import { PanelSplitter } from '@cumulo/core/components/PanelSplitter';
import * as Sidebar from '@cumulo/core/components/Sidebar';
import * as SideNav from '@cumulo/core/components/SideNav';
import * as SidePanel from '@cumulo/core/components/SidePanel';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Text } from '@cumulo/core/components/Text';
import * as TopNav from '@cumulo/core/components/TopNav';
import { vars } from '@cumulo/core/contract';
import { style } from '@cumulo/css';
import React, { useState } from 'react';

const frameContainerStyle = style({
  height: '340px',
  width: '100%',
});

const mainBodyStyle = style({
  padding: vars.spacing.md,
});

export function ResizablePanelsExample(): React.JSX.Element {
  const [sidebarWidth, setSidebarWidth] = useState(190);
  const [panelWidth, setPanelWidth] = useState(230);
  const [lastCommit, setLastCommit] = useState('Drag a border or use keyboard arrows');

  return (
    <div className={frameContainerStyle.className}>
      <AppFrame.Root height="full" mainMinWidth={180}>
        <TopNav.Root>
          <TopNav.Start sideNavToggle={<Sidebar.Toggle />}>
            <TopNav.Brand>Resizable Shell</TopNav.Brand>
          </TopNav.Start>
          <TopNav.End>
            <Badge variant="outline" size="xs">
              Sidebar: {sidebarWidth}px
            </Badge>
            <Badge variant="outline" size="xs">
              Panel: {panelWidth}px
            </Badge>
          </TopNav.End>
        </TopNav.Root>

        <Sidebar.Root
          width={sidebarWidth}
          defaultWidth={190}
          minWidth={140}
          maxWidth={300}
          onWidthChange={setSidebarWidth}
        >
          <Sidebar.Body padding="sm">
            <SideNav.Root aria-label="Resizable navigation">
              <SideNav.Item label="Files" active />
              <SideNav.Item label="Search" />
              <SideNav.Item label="Source Control" />
            </SideNav.Root>
          </Sidebar.Body>
          <PanelSplitter
            label="Resize sidebar"
            tooltip="Drag or double-click to reset"
            onResizeEnd={({ initialWidth, finalWidth }) =>
              setLastCommit(`Sidebar resized ${initialWidth}px → ${finalWidth}px`)
            }
          />
        </Sidebar.Root>

        <AppFrame.Main as="div">
          <VStack gap="sm" className={mainBodyStyle.className}>
            <Heading as="h4" size="sm">
              Drag-to-resize with PanelSplitter
            </Heading>
            <Text size="xs" color="muted">
              Drag the inner edge of either panel, or focus a splitter and press{' '}
              <Kbd size="xs">←</Kbd> / <Kbd size="xs">→</Kbd> (hold <Kbd size="xs">Shift</Kbd> for
              larger steps), <Kbd size="xs">Home</Kbd> / <Kbd size="xs">End</Kbd> for limits, or
              double-click / <Kbd size="xs">Enter</Kbd> to reset.
            </Text>
            <HStack gap="xs" align="center">
              <Badge variant="secondary" size="xs">
                Last resize
              </Badge>
              <Text size="xs" color="subtle">
                {lastCommit}
              </Text>
            </HStack>
          </VStack>
        </AppFrame.Main>

        <SidePanel.Root
          slot="panel"
          width={panelWidth}
          defaultWidth={230}
          minWidth={170}
          maxWidth={320}
          onWidthChange={setPanelWidth}
          label="Properties panel"
        >
          <SidePanel.Header title="Properties" description={`${panelWidth}px wide`} />
          <SidePanel.Body padding="sm">
            <Text size="xs" color="muted">
              Space sharing inside AppFrame ensures Main never collapses below its minimum width
              when resizing adjacent panels.
            </Text>
          </SidePanel.Body>
          <PanelSplitter
            label="Resize properties panel"
            tooltip="Drag or double-click to reset"
            onResizeEnd={({ initialWidth, finalWidth }) =>
              setLastCommit(`SidePanel resized ${initialWidth}px → ${finalWidth}px`)
            }
          />
        </SidePanel.Root>
      </AppFrame.Root>
    </div>
  );
}

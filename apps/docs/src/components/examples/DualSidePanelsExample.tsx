'use client';

import * as AppFrame from '@cumulo/core/components/AppFrame';
import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import * as ButtonGroup from '@cumulo/core/components/ButtonGroup';
import { Heading } from '@cumulo/core/components/Heading';
import { PanelSplitter } from '@cumulo/core/components/PanelSplitter';
import * as SidePanel from '@cumulo/core/components/SidePanel';
import type { SidePanelType } from '@cumulo/core/components/SidePanel';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Text } from '@cumulo/core/components/Text';
import * as TopNav from '@cumulo/core/components/TopNav';
import { vars } from '@cumulo/core/contract';
import { style } from '@cumulo/css';
import React, { useState } from 'react';

const PanelTypeGroup = ButtonGroup.create<SidePanelType>();

const frameContainerStyle = style({
  height: '360px',
  width: '100%',
});

const mainBodyStyle = style({
  padding: vars.spacing.md,
});

export function DualSidePanelsExample(): React.JSX.Element {
  const [panelOpen, setPanelOpen] = useState(true);
  const [asideOpen, setAsideOpen] = useState(true);
  const [panelType, setPanelType] = useState<SidePanelType>('push');

  return (
    <VStack gap="sm" width="full">
      <HStack justify="between" align="center" wrap="wrap" gap="sm">
        <HStack gap="xs" align="center">
          <Button
            size="xs"
            variant={panelOpen ? 'secondary' : 'outline'}
            onClick={() => setPanelOpen((prev) => !prev)}
          >
            {panelOpen ? 'Close Inspector' : 'Open Inspector'}
          </Button>
          <Button
            size="xs"
            variant={asideOpen ? 'primary' : 'outline'}
            onClick={() => setAsideOpen((prev) => !prev)}
          >
            {asideOpen ? 'Close Aside' : 'Open Aside'}
          </Button>
        </HStack>

        <PanelTypeGroup.Root value={panelType} onValueChange={setPanelType} size="xs">
          <PanelTypeGroup.Item value="push">Inline (push)</PanelTypeGroup.Item>
          <PanelTypeGroup.Item value="overlay">Overlay</PanelTypeGroup.Item>
        </PanelTypeGroup.Root>
      </HStack>

      <div className={frameContainerStyle.className}>
        <AppFrame.Root height="full" mainMinWidth={160}>
          <TopNav.Root>
            <TopNav.Start>
              <TopNav.Brand>Dual Panels</TopNav.Brand>
            </TopNav.Start>
            <TopNav.End>
              <Badge variant="outline" size="xs">
                {panelType}
              </Badge>
            </TopNav.End>
          </TopNav.Root>

          <AppFrame.Main as="div">
            <VStack gap="sm" className={mainBodyStyle.className}>
              <Heading as="h4" size="sm">
                Two coordinated trailing slots
              </Heading>
              <Text size="xs" color="muted">
                <code>slot=&quot;panel&quot;</code> sits beside Main below TopNav, while{' '}
                <code>slot=&quot;aside&quot;</code> spans the full trailing edge alongside both
                TopNav and Main. Resize either panel, close it, and reopen it to see its width
                preserved.
              </Text>
            </VStack>
          </AppFrame.Main>

          <SidePanel.Root
            slot="panel"
            type={panelType}
            open={panelOpen}
            onOpenChange={setPanelOpen}
            defaultWidth={210}
            minWidth={170}
            maxWidth={300}
            label="Inspector panel"
          >
            <SidePanel.Header title="Inspector" description='slot="panel"' showClose />
            <SidePanel.Body padding="sm">
              <Text size="xs" color="muted">
                Docked below TopNav for contextual item details, filters, or metadata.
              </Text>
            </SidePanel.Body>
            <PanelSplitter label="Resize inspector panel" />
          </SidePanel.Root>

          <SidePanel.Root
            slot="aside"
            type={panelType}
            open={asideOpen}
            onOpenChange={setAsideOpen}
            defaultWidth={210}
            minWidth={170}
            maxWidth={300}
            level={1}
            label="Assistant aside"
          >
            <SidePanel.Header title="Assistant" description='slot="aside"' showClose />
            <SidePanel.Body padding="sm">
              <Text size="xs" color="muted">
                Spans full height alongside TopNav and Main for persistent chat or activity feeds.
              </Text>
            </SidePanel.Body>
            <PanelSplitter label="Resize assistant aside" />
          </SidePanel.Root>
        </AppFrame.Root>
      </div>
    </VStack>
  );
}

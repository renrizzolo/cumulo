'use client';

import * as AppFrame from '@cumulo/core/components/AppFrame';
import { appFrameContract } from '@cumulo/core/components/AppFrame';
import { Badge } from '@cumulo/core/components/Badge';
import * as Card from '@cumulo/core/components/Card';
import { Heading } from '@cumulo/core/components/Heading';
import { Panel } from '@cumulo/core/components/Panel';
import * as Sidebar from '@cumulo/core/components/Sidebar';
import * as SideNav from '@cumulo/core/components/SideNav';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Text } from '@cumulo/core/components/Text';
import * as TopNav from '@cumulo/core/components/TopNav';
import { vars } from '@cumulo/core/contract';
import { style } from '@cumulo/css';
import React from 'react';

const frameContainerStyle = style({
  height: '380px',
  width: '100%',
});

const stickySectionPillStyle = style({
  position: 'sticky',
  top: `calc(${appFrameContract.topOffset} + 48px)`,
  zIndex: 5,
  backgroundColor: vars.surface.bg.x1,
  padding: `${vars.spacing['2xs']} ${vars.spacing.sm}`,
  borderRadius: vars.radius.md,
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: vars.surface.border,
});

const SECTIONS = [
  { id: 'overview', title: '1. Overview', items: 4 },
  { id: 'architecture', title: '2. Sticky offsets', items: 4 },
  { id: 'scrolling', title: '3. Independent sidebar scroll', items: 4 },
];

export function StickyContentExample(): React.JSX.Element {
  return (
    <div className={frameContainerStyle.className}>
      <AppFrame.Root height="full">
        <TopNav.Root translucent>
          <TopNav.Start sideNavToggle={<Sidebar.Toggle />}>
            <TopNav.Brand>Sticky Demo</TopNav.Brand>
          </TopNav.Start>
          <TopNav.End>
            <Badge variant="secondary" size="xs">
              Scroll down ↓
            </Badge>
          </TopNav.End>
        </TopNav.Root>

        <Sidebar.Root defaultWidth={170}>
          <Sidebar.Body padding="sm">
            <SideNav.Root aria-label="Document outline">
              <SideNav.Group title="Sections">
                {SECTIONS.map((section, index) => (
                  <SideNav.Item key={section.id} label={section.title} active={index === 0} />
                ))}
              </SideNav.Group>
            </SideNav.Root>
          </Sidebar.Body>
        </Sidebar.Root>

        <AppFrame.Main as="div">
          <AppFrame.StickyHeader translucent padding="sm">
            <HStack justify="between" align="center">
              <Heading as="h3" size="sm">
                Sticky Page Header
              </Heading>
              <Text size="xs" color="subtle">
                Sticks automatically below TopNav
              </Text>
            </HStack>
          </AppFrame.StickyHeader>

          <Panel padding="md">
            <VStack gap="md">
              {SECTIONS.map((section) => (
                <VStack key={section.id} gap="sm">
                  <div className={stickySectionPillStyle.className}>
                    <Text size="xs" weight="semibold">
                      {section.title} (custom sticky sub-header)
                    </Text>
                  </div>
                  {Array.from({ length: section.items }, (_, idx) => (
                    <Card.Root key={idx} padding="sm">
                      <Text size="xs" color="muted">
                        Scrollable content block {idx + 1} inside {section.title}. Because AppFrame
                        never traps overflow on the root shell, both built-in sticky headers and
                        custom position: sticky elements stay pinned as you scroll.
                      </Text>
                    </Card.Root>
                  ))}
                </VStack>
              ))}
            </VStack>
          </Panel>
        </AppFrame.Main>
      </AppFrame.Root>
    </div>
  );
}

'use client';

import * as AppFrame from '@cumulo/core/components/AppFrame';
import type { AppFrameLayout } from '@cumulo/core/components/AppFrame';
import * as ButtonGroup from '@cumulo/core/components/ButtonGroup';
import { Heading } from '@cumulo/core/components/Heading';
import * as Sidebar from '@cumulo/core/components/Sidebar';
import * as SideNav from '@cumulo/core/components/SideNav';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Text } from '@cumulo/core/components/Text';
import * as TopNav from '@cumulo/core/components/TopNav';
import { vars } from '@cumulo/core/contract';
import { style } from '@cumulo/css';
import React, { useState } from 'react';

const LayoutModeGroup = ButtonGroup.create<AppFrameLayout>();

const frameContainerStyle = style({
  height: '320px',
  width: '100%',
});

const mainBodyStyle = style({
  padding: vars.spacing.md,
});

export function LayoutModesExample(): React.JSX.Element {
  const [layout, setLayout] = useState<AppFrameLayout>('top-nav');

  return (
    <VStack gap="sm" width="full">
      <HStack justify="between" align="center" wrap="wrap" gap="sm">
        <Text size="xs" color="muted">
          Switch the grid arrangement between top-nav-first and full-height sidebar:
        </Text>
        <LayoutModeGroup.Root value={layout} onValueChange={setLayout} size="xs">
          <LayoutModeGroup.Item value="top-nav">layout=&quot;top-nav&quot;</LayoutModeGroup.Item>
          <LayoutModeGroup.Item value="sidebar">layout=&quot;sidebar&quot;</LayoutModeGroup.Item>
        </LayoutModeGroup.Root>
      </HStack>

      <div className={frameContainerStyle.className}>
        <AppFrame.Root height="full" layout={layout}>
          <TopNav.Root>
            <TopNav.Start sideNavToggle={<Sidebar.Toggle />}>
              <TopNav.Brand>{layout === 'top-nav' ? 'Top-Nav Layout' : 'Workspace'}</TopNav.Brand>
            </TopNav.Start>
            <TopNav.End>
              <Text size="xs" color="subtle">
                {layout}
              </Text>
            </TopNav.End>
          </TopNav.Root>

          <Sidebar.Root defaultWidth={170}>
            {layout === 'sidebar' && (
              <Sidebar.Header
                bordered
                padding="sm"
                title={
                  <Text size="sm" weight="semibold">
                    Acme
                  </Text>
                }
              />
            )}
            <Sidebar.Body padding="sm">
              <SideNav.Root aria-label="Layout demo navigation">
                <SideNav.Item label="Overview" active />
                <SideNav.Item label="Activity" />
                <SideNav.Item label="Settings" />
              </SideNav.Root>
            </Sidebar.Body>
          </Sidebar.Root>

          <AppFrame.Main as="div">
            <VStack gap="sm" className={mainBodyStyle.className}>
              <Heading as="h4" size="sm">
                {layout === 'top-nav'
                  ? 'Top navigation spans full width'
                  : 'Sidebar spans full height'}
              </Heading>
              <Text size="xs" color="muted">
                {layout === 'top-nav'
                  ? 'With layout="top-nav" (default), TopNav sits above Sidebar and Main, matching Jira, Confluence, and Atlassian navigation layouts.'
                  : 'With layout="sidebar", Sidebar extends from top to bottom while TopNav sits above Main, matching Linear or documentation layouts.'}
              </Text>
            </VStack>
          </AppFrame.Main>
        </AppFrame.Root>
      </div>
    </VStack>
  );
}

'use client';

import { Button } from '@cumulo/core/components/Button';
import { Heading } from '@cumulo/core/components/Heading';
import { Icon } from '@cumulo/core/components/Icon';
import { Panel } from '@cumulo/core/components/Panel';
import * as Sidebar from '@cumulo/core/components/Sidebar';
import * as SideNav from '@cumulo/core/components/SideNav';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Text } from '@cumulo/core/components/Text';
import {
  BookmarkIcon,
  Cog6ToothIcon,
  InformationCircleIcon,
  Squares2X2Icon,
} from '@heroicons/react/24/outline';
import { BookmarkIcon as BookmarkSolidIcon } from '@heroicons/react/24/solid';
import React, { useState } from 'react';

export function DualSidebarExample(): React.JSX.Element {
  const [isPinned, setIsPinned] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  return (
    <HStack align="stretch" width="full" style={{ position: 'relative', minHeight: 250 }}>
      {/* Container coordinating hover and focus across both tiers */}

      {/* Tier 1: Permanent Slim Primary Rail */}
      <Sidebar.Root
        variant="docked"
        defaultCollapsed
        hoverBehaviour="tooltip"
        width="var(--theme-size-lg)"
        collapsedWidth="var(--theme-size-lg)"
        onPointerEnter={() => setIsHovered(true)}
        onPointerLeave={() => setIsHovered(false)}
        onFocus={() => setIsHovered(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setIsHovered(false);
          }
        }}
        style={{ height: 'auto' }}
      >
        <Panel padding="xs" style={{ alignItems: 'center' }}>
          <SideNav.Root aria-label="Primary rail">
            <SideNav.Item
              icon={
                <Icon size="xs">
                  <Squares2X2Icon />
                </Icon>
              }
              label="Dashboard"
              active
            />
            <SideNav.Item
              icon={
                <Icon size="xs">
                  <InformationCircleIcon />
                </Icon>
              }
              label="Issues"
            />
            <SideNav.Item
              icon={
                <Icon size="xs">
                  <Cog6ToothIcon />
                </Icon>
              }
              label="Settings"
            />
          </SideNav.Root>
        </Panel>
      </Sidebar.Root>

      {/* Tier 2: Secondary Contextual Sidebar (Overlay or Push depending on Pin state) */}
      <Sidebar.Root
        hoverBehaviour="expand"
        type={isPinned ? 'push' : 'overlay'}
        variant="docked"
        collapsed={isPinned ? false : !isHovered}
        width="200px"
        collapsedWidth="0px"
        style={isPinned ? undefined : { left: '48px' }}
      >
        <Panel padding="sm" divider="bottom">
          <Sidebar.Header
            title={
              <Heading as="h4" size="sm">
                Issues
              </Heading>
            }
          >
            <Button
              size="xs"
              variant={isPinned ? 'primary' : 'ghost'}
              onClick={() => setIsPinned((prev) => !prev)}
              aria-label={isPinned ? 'Unpin sidebar' : 'Pin sidebar'}
            >
              <Icon size="xs">{isPinned ? <BookmarkSolidIcon /> : <BookmarkIcon />}</Icon>
            </Button>
          </Sidebar.Header>
        </Panel>
        <Panel scrollbar="thin" padding="sm">
          <SideNav.Root aria-label="Secondary navigation">
            <SideNav.Item label="All Issues" active />
            <SideNav.Item label="Assigned to Me" />
            <SideNav.Item label="Bookmarked" />
            <SideNav.Item label="History" />
          </SideNav.Root>
        </Panel>
      </Sidebar.Root>

      {/* Main Content Area */}
      <Panel flex={1} padding="md" scrollbar="thin">
        <VStack gap="sm">
          <Heading as="h4" size="md">
            Dashboard Content
          </Heading>
          <Text size="sm">
            Mode: <strong>{isPinned ? 'Pinned (Push)' : 'Unpinned (Overlay)'}</strong>
          </Text>
          <Text size="sm" color="subtle">
            {isPinned
              ? 'The secondary sidebar is pinned in layout flow, pushing page content.'
              : 'Hover or focus rail items to expand the secondary overlay sidebar without shifting layout.'}
          </Text>
        </VStack>
      </Panel>
    </HStack>
  );
}

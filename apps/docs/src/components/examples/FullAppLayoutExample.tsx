'use client';

import * as Alert from '@cumulo/core/components/Alert';
import * as AppFrame from '@cumulo/core/components/AppFrame';
import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import * as Card from '@cumulo/core/components/Card';
import { Heading } from '@cumulo/core/components/Heading';
import { Input } from '@cumulo/core/components/Input';
import { Panel } from '@cumulo/core/components/Panel';
import { PanelSplitter } from '@cumulo/core/components/PanelSplitter';
import * as Sidebar from '@cumulo/core/components/Sidebar';
import * as SideNav from '@cumulo/core/components/SideNav';
import * as SidePanel from '@cumulo/core/components/SidePanel';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Text } from '@cumulo/core/components/Text';
import * as TopNav from '@cumulo/core/components/TopNav';
import { style } from '@cumulo/css';
import React, { useState } from 'react';

import { ExampleFrame } from './ExampleFrame.tsx';

const bannerBarStyle = style({
  borderRadius: 0,
  borderInline: 'none',
  borderTop: 'none',
});

interface IssueItem {
  id: string;
  title: string;
  status: string;
  assignee: string;
  summary: string;
}

const ISSUES: IssueItem[] = [
  {
    id: 'CML-101',
    title: 'Consolidate AppFrame grid slots',
    status: 'In Progress',
    assignee: 'Maya Chen',
    summary: 'Replace overflow-hidden flexbox shell with sticky-compatible CSS Grid areas.',
  },
  {
    id: 'CML-102',
    title: 'Add TopNav Start, Middle, and End slots',
    status: 'In Review',
    assignee: 'Sam Patel',
    summary: 'Provide semantic top navigation primitives with automatic AppFrame height sync.',
  },
  {
    id: 'CML-103',
    title: 'Support drag-to-resize via PanelSplitter',
    status: 'Done',
    assignee: 'Alex Rivera',
    summary: 'Pointer capture dragging, keyboard arrow resizing, and double-click width reset.',
  },
  {
    id: 'CML-104',
    title: 'Add inspector and full-height aside panels',
    status: 'In Progress',
    assignee: 'Jordan Lee',
    summary: 'Support both content-height panel and full-height aside slots with width retention.',
  },
  {
    id: 'CML-105',
    title: 'Verify sticky headers across height modes',
    status: 'Todo',
    assignee: 'Maya Chen',
    summary: 'Ensure AppFrame.StickyHeader sticks below Banner and TopNav when scrolling.',
  },
  {
    id: 'CML-106',
    title: 'Keyboard shortcut and skip links support',
    status: 'Done',
    assignee: 'Sam Patel',
    summary: 'Ctrl+[ toggles sidebar; skip links jump directly to mounted layout regions.',
  },
];

export function FullAppLayoutExample(): React.JSX.Element {
  const [showBanner, setShowBanner] = useState(true);
  const [selectedIssue, setSelectedIssue] = useState<IssueItem>(ISSUES[0]);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [inspectFocusKey, setInspectFocusKey] = useState(0);
  const [assistantOpen, setAssistantOpen] = useState(false);

  return (
    <ExampleFrame height="xl">
      <AppFrame.Root height="full" mainMinWidth={200} sidebarShortcut skipLinks>
        {showBanner && (
          <AppFrame.Banner>
            <Alert.Root intent="info" variant="secondary" className={bannerBarStyle.className}>
              <HStack justify="between" align="center" width="full" gap="sm">
                <Text size="xs">
                  Release v2.4 ships sticky AppFrame layouts and drag-to-resize panels.
                </Text>
                <Button size="xs" variant="ghost" onClick={() => setShowBanner(false)}>
                  Dismiss
                </Button>
              </HStack>
            </Alert.Root>
          </AppFrame.Banner>
        )}

        <TopNav.Root>
          <TopNav.Start sideNavToggle={<Sidebar.Toggle />}>
            <TopNav.Brand>Cumulo</TopNav.Brand>
          </TopNav.Start>

          <TopNav.Middle maxWidth="sm">
            <Input size="sm" placeholder="Search issues..." aria-label="Search issues" />
          </TopNav.Middle>

          <TopNav.End>
            <Button
              size="xs"
              variant={inspectorOpen ? 'secondary' : 'ghost'}
              onClick={() => setInspectorOpen((prev) => !prev)}
            >
              Details
            </Button>
            <Button
              size="xs"
              variant={assistantOpen ? 'primary' : 'ghost'}
              onClick={() => setAssistantOpen((prev) => !prev)}
            >
              Assistant
            </Button>
          </TopNav.End>
        </TopNav.Root>

        <Sidebar.Root variant="floating" defaultWidth={190} minWidth={150} maxWidth={280}>
          <Sidebar.Body padding="sm">
            <SideNav.Root aria-label="Workspace navigation">
              <SideNav.Group title="Planning">
                <SideNav.Item label="Sprint Board" active />
                <SideNav.Item label="Backlog" badge={<Badge size="xs">6</Badge>} />
                <SideNav.Item label="Roadmap" />
              </SideNav.Group>
              <SideNav.Group title="Views">
                <SideNav.Item label="Releases" />
                <SideNav.Item label="Reports" />
              </SideNav.Group>
            </SideNav.Root>
          </Sidebar.Body>
          <Sidebar.Footer bordered padding="sm">
            <Text size="xs" color="subtle">
              Drag right edge to resize
            </Text>
          </Sidebar.Footer>
          <PanelSplitter label="Resize workspace sidebar" tooltip="Drag to resize" />
        </Sidebar.Root>

        <AppFrame.Main as="div" scrollbar="thin">
          <AppFrame.StickyHeader bordered={false} padding="sm">
            <HStack justify="between" align="center" gap="sm" wrap="wrap">
              <HStack gap="xs" align="center">
                <Heading as="h3" size="sm">
                  Sprint Board
                </Heading>
                <Badge variant="secondary" size="xs">
                  {ISSUES.length} issues
                </Badge>
              </HStack>
              {!showBanner && (
                <Button size="xs" variant="ghost" onClick={() => setShowBanner(true)}>
                  Show banner
                </Button>
              )}
            </HStack>
          </AppFrame.StickyHeader>
          <Panel padding="sm">
            <VStack gap="sm">
              {ISSUES.map((issue) => (
                <Card.Root
                  key={issue.id}
                  padding="sm"
                  level={selectedIssue.id === issue.id ? 1 : 0}
                >
                  <VStack gap="sm">
                    <HStack justify="between" align="center" gap="sm">
                      <HStack gap="xs" align="center">
                        <Text size="xs" color="subtle" weight="semibold">
                          {issue.id}
                        </Text>
                        <Text size="sm" weight="medium">
                          {issue.title}
                        </Text>
                      </HStack>
                      <Button
                        size="xs"
                        variant={
                          selectedIssue.id === issue.id && inspectorOpen ? 'secondary' : 'ghost'
                        }
                        onClick={() => {
                          setSelectedIssue(issue);
                          setInspectorOpen(true);
                          // Increment the focus key to force the panel to re-focus
                          // as it may already be open.
                          setInspectFocusKey((n) => n + 1);
                        }}
                      >
                        Inspect
                      </Button>
                    </HStack>
                    <Text size="xs" color="muted">
                      {issue.summary}
                    </Text>
                  </VStack>
                </Card.Root>
              ))}
            </VStack>
          </Panel>
        </AppFrame.Main>

        <SidePanel.Root
          slot="panel"
          open={inspectorOpen}
          onOpenChange={setInspectorOpen}
          focusOnOpen
          focusKey={inspectFocusKey}
          defaultWidth={240}
          minWidth={190}
          maxWidth={340}
          label="Issue details"
        >
          <SidePanel.Header title={selectedIssue.id} description={selectedIssue.status} showClose />
          <SidePanel.Body padding="sm">
            <VStack gap="sm">
              <Heading as="h4" size="xs">
                {selectedIssue.title}
              </Heading>
              <Text size="xs" color="muted">
                {selectedIssue.summary}
              </Text>
              <Text size="xs" color="subtle">
                Assignee: {selectedIssue.assignee}
              </Text>
            </VStack>
          </SidePanel.Body>
          <PanelSplitter
            label="Resize issue details panel"
            tooltip="Drag to resize"
            edge="startInset"
          />
        </SidePanel.Root>

        <SidePanel.Root
          slot="aside"
          open={assistantOpen}
          onOpenChange={setAssistantOpen}
          focusOnOpen
          defaultWidth={240}
          minWidth={200}
          maxWidth={340}
          level={1}
          label="AI Assistant"
        >
          <SidePanel.Header title="Assistant" description="Full-height aside" showClose />
          <SidePanel.Body padding="sm">
            <VStack gap="sm">
              <Text size="xs" color="muted">
                This panel uses <code>slot="aside"</code>, spanning alongside both TopNav and Main
                below the banner.
              </Text>
              <Card.Root padding="sm" level={0}>
                <Text size="xs">
                  Summary for {selectedIssue.id}: assigned to {selectedIssue.assignee} (
                  {selectedIssue.status}).
                </Text>
              </Card.Root>
            </VStack>
          </SidePanel.Body>
          <SidePanel.Footer padding="sm">
            <Input size="sm" placeholder="Ask about this sprint..." aria-label="Ask assistant" />
          </SidePanel.Footer>
          <PanelSplitter label="Resize assistant panel" tooltip="Drag to resize" />
        </SidePanel.Root>
      </AppFrame.Root>
    </ExampleFrame>
  );
}

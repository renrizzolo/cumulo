'use client';

import { Badge } from '@cumulo/core/components/Badge';
import { Heading } from '@cumulo/core/components/Heading';
import { Panel } from '@cumulo/core/components/Panel';
import { PanelSplitter } from '@cumulo/core/components/PanelSplitter';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import { Text } from '@cumulo/core/components/Text';
import { style } from '@cumulo/css';
import React, { useState } from 'react';

const splitContainerStyle = style({
  minHeight: '220px',
  width: '100%',
  overflow: 'hidden',
});

const leftPaneStyle = style({
  position: 'relative',
  flexShrink: 0,
});

const DEFAULT_PANE_WIDTH = 240;

export function StandaloneSplitterExample(): React.JSX.Element {
  const [paneWidth, setPaneWidth] = useState(DEFAULT_PANE_WIDTH);

  return (
    <Surface level={0} radius="lg" bordered className={splitContainerStyle.className}>
      <HStack align="stretch" width="full" gap="none" className={splitContainerStyle.className}>
        <Panel
          divider="right"
          padding="md"
          className={leftPaneStyle.className}
          style={{ width: `${paneWidth}px` }}
        >
          <VStack gap="sm">
            <HStack justify="between" align="center">
              <Heading as="h4" size="xs">
                Editor pane
              </Heading>
              <Badge variant="outline" size="xs">
                {paneWidth}px
              </Badge>
            </HStack>
            <Text size="xs" color="muted">
              Standalone PanelSplitter works outside Sidebar or SidePanel by passing width,
              defaultWidth, minWidth, maxWidth, and onResize directly.
            </Text>
          </VStack>
          <PanelSplitter
            label="Resize editor pane"
            edge="end"
            width={paneWidth}
            defaultWidth={DEFAULT_PANE_WIDTH}
            minWidth={160}
            maxWidth={420}
            onResize={setPaneWidth}
            tooltip="Drag to resize · Double-click to reset"
          />
        </Panel>

        <Panel flex={1} padding="md">
          <VStack gap="sm">
            <Heading as="h4" size="xs">
              Live preview pane
            </Heading>
            <Text size="xs" color="muted">
              Fills the remaining width dynamically as the splitter is dragged or adjusted with
              keyboard arrow keys.
            </Text>
          </VStack>
        </Panel>
      </HStack>
    </Surface>
  );
}

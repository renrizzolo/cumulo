'use client';

import { Badge } from '@cumulo/core/components/Badge';
import { Heading } from '@cumulo/core/components/Heading';
import { PanelSplitter } from '@cumulo/core/components/PanelSplitter';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import { Text } from '@cumulo/core/components/Text';
import { vars } from '@cumulo/core/contract';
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
  borderRightWidth: 1,
  borderRightStyle: 'solid',
  borderRightColor: vars.surface.border,
  padding: vars.spacing.md,
  boxSizing: 'border-box',
});

const rightPaneStyle = style({
  flex: 1,
  minWidth: 0,
  padding: vars.spacing.md,
  boxSizing: 'border-box',
});

const DEFAULT_PANE_WIDTH = 240;

export function StandaloneSplitterExample(): React.JSX.Element {
  const [paneWidth, setPaneWidth] = useState(DEFAULT_PANE_WIDTH);

  return (
    <Surface level={0} radius="lg" bordered className={splitContainerStyle.className}>
      <HStack align="stretch" width="full" gap="none" className={splitContainerStyle.className}>
        <div className={leftPaneStyle.className} style={{ width: `${paneWidth}px` }}>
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
              minWidth, maxWidth, and onResize directly.
            </Text>
          </VStack>
          <PanelSplitter
            label="Resize editor pane"
            edge="end"
            width={paneWidth}
            minWidth={160}
            maxWidth={420}
            onResize={setPaneWidth}
            onResetWidth={() => setPaneWidth(DEFAULT_PANE_WIDTH)}
            tooltip="Drag to resize · Double-click to reset"
          />
        </div>

        <div className={rightPaneStyle.className}>
          <VStack gap="sm">
            <Heading as="h4" size="xs">
              Live preview pane
            </Heading>
            <Text size="xs" color="muted">
              Fills the remaining width dynamically as the splitter is dragged or adjusted with
              keyboard arrow keys.
            </Text>
          </VStack>
        </div>
      </HStack>
    </Surface>
  );
}

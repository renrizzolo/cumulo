'use client';

import { AppFrameContext } from '@cumulo/core/components/AppFrame';
import { Button } from '@cumulo/core/components/Button';
import * as ButtonGroup from '@cumulo/core/components/ButtonGroup';
import * as Collapsible from '@cumulo/core/components/Collapsible';
import { Icon } from '@cumulo/core/components/Icon';
import { Panel } from '@cumulo/core/components/Panel';
import { Shimmer } from '@cumulo/core/components/Shimmer';
import { SidebarContext } from '@cumulo/core/components/Sidebar';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import { Text } from '@cumulo/core/components/Text';
import { vars } from '@cumulo/core/contract';
import { recipe, style } from '@cumulo/css';
import React, { useState } from 'react';

export interface ComponentPreviewClientProps {
  title?: string;
  description?: string;
  frame?: boolean;
  frameless?: boolean;
  loading?: boolean;
  stretch?: boolean;
  code: React.ReactNode;
  defaultLevel?: 0 | 1 | 2;
  children: React.ReactNode;
}

const previewCanvasRecipe = recipe(
  {
    base: {
      minHeight: '160px',
      resize: 'horizontal',
      containerType: 'inline-size',
      alignSelf: 'center',
      overflow: 'auto',
      position: 'relative',
      width: '100%',
      maxWidth: '100%',
    },
    variants: {
      frameless: {
        false: {
          justifyContent: 'center',
          alignItems: 'center',
          padding: `${vars.spacing.xl} ${vars.spacing.lg}`,
          '@media': {
            '(max-width: 768px)': {
              padding: `${vars.spacing.md} ${vars.spacing.sm}`,
            },
          },
        },
        true: {
          justifyContent: 'flex-start',
          alignItems: 'stretch',
          padding: 0,
          borderRadius: 0,
        },
      },
    },
    defaultVariants: {
      frameless: false,
    },
  },
  'canvas',
);

const previewTitleBarStyle = style(
  {
    paddingBlock: vars.spacing.sm,
    paddingInline: vars.spacing.lg,
  },
  'preview-title-bar',
);

const toolbarFooterRecipe = recipe(
  {
    base: {
      gap: vars.spacing.sm,
    },
    variants: {
      frameless: {
        false: {
          paddingBlock: vars.spacing.xs,
          paddingInline: vars.spacing.md,
          borderTop: `1px solid ${vars.surface.border}`,
          backgroundColor: vars.surface.bg.x1,
          '@media': {
            '(max-width: 768px)': {
              paddingInline: vars.spacing.sm,
            },
          },
        },
        true: {
          paddingTop: vars.spacing.sm,
        },
      },
    },
    defaultVariants: {
      frameless: false,
    },
  },
  'preview-toolbar',
);

const codeInnerRecipe = recipe(
  {
    base: {
      display: 'block',
      width: '100%',
      minWidth: 0,
    },
    variants: {
      frameless: {
        false: {
          paddingInline: vars.spacing.xs,
          paddingBottom: vars.spacing.xs,
          backgroundColor: vars.surface.bg.x1,
        },
        true: {
          marginTop: vars.spacing.md,
        },
      },
    },
    defaultVariants: {
      frameless: false,
    },
  },
  'preview-code-inner',
);

const previewSurfaceRecipe = recipe(
  {
    variants: {
      frameless: {
        false: {
          padding: 0,
        },
        true: {
          padding: 0,
          borderRadius: 0,
        },
      },
      stretch: {
        true: {
          minHeight: 0,
          width: '100%',
        },
      },
    },
    defaultVariants: {
      frameless: false,
    },
  },
  'preview-surface',
);

const SurfaceLevelGroup = ButtonGroup.create<'0' | '1' | '2'>();
const LEVEL_TO_VALUE: Record<0 | 1 | 2, '0' | '1' | '2'> = { 0: '0', 1: '1', 2: '2' };
const VALUE_TO_LEVEL: Record<'0' | '1' | '2', 0 | 1 | 2> = { '0': 0, '1': 1, '2': 2 };

export function ComponentPreviewClient({
  title,
  code,
  defaultLevel = 0,
  frame,
  frameless = false,
  loading = false,
  stretch = false,
  children,
}: ComponentPreviewClientProps): React.JSX.Element {
  const [level, setLevel] = useState<0 | 1 | 2>(defaultLevel);
  const [showCode, setShowCode] = useState(false);

  return (
    <>
      <Surface
        level={0}
        bordered={!frameless}
        overflow="hidden"
        radius={frameless ? 'none' : 'xl'}
        flex={stretch ? 1 : undefined}
        className={previewSurfaceRecipe({ frameless, stretch })}
      >
        {/* Preview Canvas Area */}
        <VStack gap="none" flex={stretch ? 1 : undefined}>
          {title ? (
            <div className={previewTitleBarStyle.className}>
              <Text size="xs" weight="medium" color="muted">
                {title}
              </Text>
            </div>
          ) : null}

          <Surface
            level={frameless ? 0 : level}
            flex={1}
            bordered={false}
            radius="none"
            aria-busy={loading || undefined}
            className={previewCanvasRecipe({ frameless })}
          >
            <AppFrameContext value={null}>
              <SidebarContext value={null}>
                {frame ? (
                  <Panel flex={1} width="full" divider>
                    {children}
                  </Panel>
                ) : (
                  children
                )}
              </SidebarContext>
            </AppFrameContext>
            <Shimmer active={loading} />
          </Surface>

          <Collapsible.Root open={showCode} onOpenChange={setShowCode}>
            {/* Toolbar Controls */}
            <HStack
              wrap="wrap"
              justify={frameless ? 'end' : 'between'}
              align="center"
              gap="sm"
              className={toolbarFooterRecipe({ frameless })}
            >
              {/* Surface Level Switcher */}
              {!frameless ? (
                <HStack gap="xs" align="center">
                  <Text type="label" size="xs" color="muted">
                    Surface
                  </Text>
                  <SurfaceLevelGroup.Root
                    value={LEVEL_TO_VALUE[level]}
                    onValueChange={(val) => setLevel(VALUE_TO_LEVEL[val])}
                    size="xs"
                  >
                    <SurfaceLevelGroup.Item value="0">Canvas</SurfaceLevelGroup.Item>
                    <SurfaceLevelGroup.Item value="1">Surface</SurfaceLevelGroup.Item>
                    <SurfaceLevelGroup.Item value="2">Elevated</SurfaceLevelGroup.Item>
                  </SurfaceLevelGroup.Root>
                </HStack>
              ) : null}

              {/* Code Actions */}
              <Collapsible.Trigger
                render={
                  <Button
                    size="xs"
                    variant={showCode ? 'secondary' : 'ghost'}
                    icon={<Icon name="code" />}
                  />
                }
              >
                {showCode ? 'Hide Code' : 'View Code'}
              </Collapsible.Trigger>
            </HStack>

            {/* Animated Code Panel */}
            <Collapsible.Content>
              <div className={codeInnerRecipe({ frameless })}>{code}</div>
            </Collapsible.Content>
          </Collapsible.Root>
        </VStack>
      </Surface>
    </>
  );
}

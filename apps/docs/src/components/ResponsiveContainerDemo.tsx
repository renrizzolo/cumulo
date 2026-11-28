'use client';

import { Badge } from '@cumulo/core/components/Badge';
import * as ButtonGroup from '@cumulo/core/components/ButtonGroup';
import { Heading } from '@cumulo/core/components/Heading';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import { Text } from '@cumulo/core/components/Text';
import { vars } from '@cumulo/core/contract';
import { cx, defineBreakpoints, recipe, style } from '@cumulo/css';
import React, { useState } from 'react';

const cardBreakpoints = defineBreakpoints({
  cardMd: '@container demo-card (min-width: 440px)',
  cardLg: '@container demo-card (min-width: 620px)',
});

const cardContainerRecipe = recipe(
  {
    base: {
      containerType: 'inline-size',
      containerName: 'demo-card',
      width: '100%',
      marginInline: 'auto',
      transition: `max-width ${vars.duration.normal} ${vars.ease.default}`,
    },
    variants: {
      previewWidth: {
        narrow: { maxWidth: '320px' },
        medium: { maxWidth: '480px' },
        wide: { maxWidth: '100%' },
      },
    },
    defaultVariants: {
      previewWidth: 'medium',
    },
  },
  'docs-cq-frame',
);

const adaptiveCardRecipe = recipe(
  {
    breakpoints: cardBreakpoints,
    responsiveVariants: ['layout', 'density'],
    base: {
      display: 'grid',
      gap: vars.spacing.sm,
      borderRadius: vars.radius.lg,
      border: `1px solid ${vars.surface.border}`,
      backgroundColor: vars.surface.bg.DEFAULT,
    },
    variants: {
      layout: {
        stacked: {
          gridTemplateColumns: '1fr',
        },
        split: {
          gridTemplateColumns: 'minmax(0, 1fr) auto',
          alignItems: 'center',
        },
        wide: {
          gridTemplateColumns: 'auto minmax(0, 1fr) auto',
          alignItems: 'center',
        },
      },
      density: {
        compact: {
          padding: vars.spacing.sm,
        },
        comfortable: {
          padding: vars.spacing.md,
        },
        spacious: {
          padding: vars.spacing.lg,
        },
      },
    },
    defaultVariants: {
      layout: 'stacked',
      density: 'compact',
    },
  },
  'docs-cq-card',
);

const statusOrbStyle = style({
  width: vars.size.sm,
  height: vars.size.sm,
  borderRadius: vars.radius.full,
  backgroundColor: vars.primary.subtle,
  border: `1px solid ${vars.primary.border}`,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: vars.primary.DEFAULT,
  fontSize: vars.font.size.xs,
  fontWeight: vars.font.weight.semibold,
  flexShrink: 0,
});

type PreviewWidth = 'narrow' | 'medium' | 'wide';

const WidthGroup = ButtonGroup.createButtonGroup<PreviewWidth>();

export function ResponsiveContainerDemo(): React.JSX.Element {
  const [previewWidth, setPreviewWidth] = useState<PreviewWidth>('medium');

  return (
    <VStack gap="md">
      <HStack gap="sm" align="center" justify="between" wrap="wrap">
        <Text size="sm" type="label">
          Container width
        </Text>
        <WidthGroup.Root
          value={previewWidth}
          onValueChange={(next): void => {
            if (next) {
              setPreviewWidth(next);
            }
          }}
          size="sm"
          aria-label="Preview container width"
        >
          <WidthGroup.Item value="narrow">320px (&lt; 440px)</WidthGroup.Item>
          <WidthGroup.Item value="medium">480px (≥ 440px)</WidthGroup.Item>
          <WidthGroup.Item value="wide">Full (≥ 620px)</WidthGroup.Item>
        </WidthGroup.Root>
      </HStack>

      <Surface level={1} padding="md" radius="lg">
        <Surface
          level={0}
          className={cardContainerRecipe({ previewWidth })}
          padding="none"
          radius="lg"
        >
          <Surface
            as="article"
            level={0}
            className={cx(
              adaptiveCardRecipe({
                layout: { initial: 'stacked', cardMd: 'split', cardLg: 'wide' },
                density: { initial: 'compact', cardMd: 'comfortable', cardLg: 'spacious' },
              }),
            )}
          >
            <span className={statusOrbStyle.className} aria-hidden="true">
              CQ
            </span>
            <VStack gap="sm">
              <Heading as="h4" size="sm">
                Container-aware deployment card
              </Heading>
              <Text size="sm">
                Switches between stacked, split, and 3-column wide layout based on its own container
                width — independent of the browser viewport.
              </Text>
            </VStack>
            <HStack gap="xs" align="center">
              <Badge intent="success" variant="secondary">
                Healthy
              </Badge>
              <Badge variant="outline">v1.4</Badge>
            </HStack>
          </Surface>
        </Surface>
      </Surface>
    </VStack>
  );
}

import { Badge } from '@cumulo/core/components/Badge';
import { Heading } from '@cumulo/core/components/Heading';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import { Text } from '@cumulo/core/components/Text';
import { vars } from '@cumulo/core/contract';
import { defineBreakpoints, recipe, style } from '@cumulo/css';
import React from 'react';

const cardBreakpoints = defineBreakpoints({
  cardMd: '@container demo-card (min-width: 440px)',
  cardLg: '@container demo-card (min-width: 620px)',
});

const cardContainerStyle = style({
  containerType: 'inline-size',
  containerName: 'demo-card',
  width: '100%',
});

const adaptiveCardRecipe = recipe(
  {
    layer: 'components',
    breakpoints: cardBreakpoints,
    responsiveVariants: ['layout', 'density'],
    base: {
      display: 'grid',
      gap: vars.spacing.sm,
      width: '100%',
      borderRadius: vars.radius.lg,
      border: `1px solid ${vars.surface.border}`,
      backgroundColor: vars.surface.bg.DEFAULT,
    },
    variants: {
      layout: {
        stacked: {
          gridTemplateColumns: 'minmax(0, 1fr)',
          gridTemplateAreas: '"icon" "body" "meta"',
          alignItems: 'start',
        },
        split: {
          gridTemplateColumns: 'auto minmax(0, 1fr)',
          gridTemplateAreas: '"icon body" "icon meta"',
          alignItems: 'start',
        },
        wide: {
          gridTemplateColumns: 'auto minmax(0, 1fr) auto',
          gridTemplateAreas: '"icon body meta"',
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
  gridArea: 'icon',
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

const cardBodyStyle = style({
  gridArea: 'body',
  minWidth: 0,
});

const cardMetaStyle = style({
  gridArea: 'meta',
});

export function ResponsiveContainerDemo(): React.JSX.Element {
  return (
    <Surface
      level={0}
      bordered={false}
      padding="none"
      width="full"
      className={cardContainerStyle.className}
    >
      <article
        className={adaptiveCardRecipe({
          layout: { initial: 'stacked', cardMd: 'split', cardLg: 'wide' },
          density: { initial: 'compact', cardMd: 'comfortable', cardLg: 'spacious' },
        })}
      >
        <span className={statusOrbStyle.className} aria-hidden="true">
          CQ
        </span>
        <VStack gap="sm" className={cardBodyStyle.className}>
          <Heading as="h4" size="sm">
            Container-aware deployment card
          </Heading>
          <Text size="sm">
            Switches between stacked, split, and 3-column wide layout based on its own container
            width — independent of the browser viewport.
          </Text>
        </VStack>
        <HStack gap="xs" align="center" wrap="wrap" className={cardMetaStyle.className}>
          <Badge intent="success" variant="secondary">
            Healthy
          </Badge>
          <Badge variant="outline">v1.4</Badge>
        </HStack>
      </article>
    </Surface>
  );
}

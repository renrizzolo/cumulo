'use client';

import { Badge, type BadgeProps } from '@cumulo/core/components/Badge';
import * as Carousel from '@cumulo/core/components/Carousel';
import { Heading } from '@cumulo/core/components/Heading';
import { HStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import { Text } from '@cumulo/core/components/Text';
import React from 'react';

interface FeatureSlide {
  badge: string;
  color: BadgeProps['color'];
  title: string;
  body: string;
}

const FEATURES: readonly FeatureSlide[] = [
  {
    badge: 'Tokens',
    color: 'blue',
    title: 'Semantic color scales',
    body: 'OKLCH palettes generate light and dark mode contrast.',
  },
  {
    badge: 'Zero Runtime',
    color: 'green',
    title: 'Static CSS extraction',
    body: 'Recipes and styles compile into ordered cascade layers at build time.',
  },
  {
    badge: 'Platform First',
    color: 'purple',
    title: 'Native scroll snap',
    body: 'Touch, wheel, and keyboard scrolling work without JS animation loops.',
  },
  {
    badge: 'Accessible',
    color: 'yellow',
    title: 'WCAG target sizes',
    body: 'Controls stay reachable with 24px+ hit targets and shape-coded dots.',
  },
];

export function BasicCarouselExample(): React.JSX.Element {
  return (
    <Carousel.Root aria-label="Highlighted features">
      <HStack justify="between" align="center" gap="sm">
        <Text size="sm" weight="medium">
          Highlighted features
        </Text>
        <HStack gap="xs" align="center">
          <Carousel.Prev />
          <Carousel.Next />
        </HStack>
      </HStack>
      <Carousel.Viewport>
        {FEATURES.map((item) => (
          <Carousel.Slide key={item.title}>
            <Surface level={1} bordered padding="lg" radius="lg" direction="column" gap="sm">
              <Badge color={item.color} size="xs">
                {item.badge}
              </Badge>
              <Heading as="h3" size="md">
                {item.title}
              </Heading>
              <Text size="sm" color="muted">
                {item.body}
              </Text>
            </Surface>
          </Carousel.Slide>
        ))}
      </Carousel.Viewport>
      <Carousel.Indicators />
    </Carousel.Root>
  );
}

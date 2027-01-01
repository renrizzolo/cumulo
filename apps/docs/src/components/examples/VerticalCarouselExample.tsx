'use client';

import { Badge, type BadgeProps } from '@cumulo/core/components/Badge';
import * as Carousel from '@cumulo/core/components/Carousel';
import { Heading } from '@cumulo/core/components/Heading';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import { Text } from '@cumulo/core/components/Text';
import { style } from '@cumulo/css';
import React from 'react';

const verticalHeightStyle = style({
  height: '180px',
});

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
];

export function VerticalCarouselExample(): React.JSX.Element {
  return (
    <Carousel.Root aria-label="Vertical highlights" orientation="vertical">
      <HStack gap="md" align="center" width="full">
        <Carousel.Viewport className={verticalHeightStyle.className}>
          {FEATURES.map((item) => (
            <Carousel.Slide key={item.title} className={verticalHeightStyle.className}>
              <Surface
                level={1}
                bordered
                padding="lg"
                radius="lg"
                direction="column"
                gap="sm"
                className={verticalHeightStyle.className}
              >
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
        <VStack gap="sm" align="center" flex="none">
          <Carousel.Prev />
          <Carousel.Indicators />
          <Carousel.Next />
        </VStack>
      </HStack>
    </Carousel.Root>
  );
}

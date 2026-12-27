'use client';

import { Badge } from '@cumulo/core/components/Badge';
import * as Card from '@cumulo/core/components/Card';
import * as Carousel from '@cumulo/core/components/Carousel';
import { Heading } from '@cumulo/core/components/Heading';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import { Text } from '@cumulo/core/components/Text';
import { style } from '@cumulo/css';
import React, { useState } from 'react';

const verticalViewportStyle = style({
  height: '180px',
});

const fullHeightSlideStyle = style({
  height: '180px',
});

const FEATURES = [
  {
    badge: 'Tokens',
    color: 'blue' as const,
    title: 'Semantic color scales',
    body: 'OKLCH palettes generate accessible light and dark mode contrast automatically.',
  },
  {
    badge: 'Zero Runtime',
    color: 'green' as const,
    title: 'Static CSS extraction',
    body: 'Recipes and styles compile at build time into ordered cascade layers.',
  },
  {
    badge: 'Platform First',
    color: 'purple' as const,
    title: 'Native scroll snap',
    body: 'Touch, wheel, and keyboard scrolling work smoothly without heavy JS animations.',
  },
  {
    badge: 'Accessible',
    color: 'yellow' as const,
    title: 'WCAG target sizes',
    body: 'Controls stay reachable with 24px+ hit targets, shape-coded dots, and live status.',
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

export function MultiSlideCarouselExample(): React.JSX.Element {
  return (
    <Carousel.Root aria-label="Release highlights" slidesPerView={2} gap="md" loop={false}>
      <HStack justify="between" align="center" gap="sm">
        <Text size="sm" weight="medium">
          Two slides per view
        </Text>
        <HStack gap="xs" align="center">
          <Carousel.Prev />
          <Carousel.Next />
        </HStack>
      </HStack>
      <Carousel.Viewport>
        {FEATURES.map((item) => (
          <Carousel.Slide key={item.title}>
            <Card.Root padding="md" level={1}>
              <Card.Body gap="sm">
                <Badge color={item.color} size="xs">
                  {item.badge}
                </Badge>
                <Heading as="h4" size="sm">
                  {item.title}
                </Heading>
                <Text size="xs" color="muted">
                  {item.body}
                </Text>
              </Card.Body>
            </Card.Root>
          </Carousel.Slide>
        ))}
      </Carousel.Viewport>
      <Carousel.Indicators />
    </Carousel.Root>
  );
}

export function FiniteCarouselExample(): React.JSX.Element {
  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <VStack gap="sm" width="full">
      <Carousel.Root
        aria-label="Onboarding steps"
        loop={false}
        activeIndex={activeIndex}
        onActiveIndexChange={setActiveIndex}
      >
        <HStack justify="between" align="center" gap="sm">
          <Badge variant="outline" size="xs">
            Step {activeIndex + 1} of 3
          </Badge>
          <HStack gap="xs" align="center">
            <Carousel.Prev />
            <Carousel.Next />
          </HStack>
        </HStack>
        <Carousel.Viewport>
          <Carousel.Slide>
            <Surface level={1} bordered padding="lg" radius="lg" direction="column" gap="sm">
              <Heading as="h3" size="md">
                1. Connect your repository
              </Heading>
              <Text size="sm" color="muted">
                Install @cumulo/core and @cumulo/css with your preferred package manager.
              </Text>
            </Surface>
          </Carousel.Slide>
          <Carousel.Slide>
            <Surface level={1} bordered padding="lg" radius="lg" direction="column" gap="sm">
              <Heading as="h3" size="md">
                2. Import theme tokens
              </Heading>
              <Text size="sm" color="muted">
                Include the prebuilt stylesheet once in your root layout entry.
              </Text>
            </Surface>
          </Carousel.Slide>
          <Carousel.Slide>
            <Surface level={1} bordered padding="lg" radius="lg" direction="column" gap="sm">
              <Heading as="h3" size="md">
                3. Compose primitives
              </Heading>
              <Text size="sm" color="muted">
                Build accessible interfaces using compound components and static vars tokens.
              </Text>
            </Surface>
          </Carousel.Slide>
        </Carousel.Viewport>
        <Carousel.Indicators />
      </Carousel.Root>
    </VStack>
  );
}

export function VerticalCarouselExample(): React.JSX.Element {
  return (
    <Carousel.Root aria-label="Vertical highlights" orientation="vertical">
      <HStack gap="md" align="center" width="full">
        <Carousel.Viewport className={verticalViewportStyle.className}>
          {FEATURES.slice(0, 3).map((item) => (
            <Carousel.Slide key={item.title} className={fullHeightSlideStyle.className}>
              <Surface
                level={1}
                bordered
                padding="lg"
                radius="lg"
                direction="column"
                gap="sm"
                className={fullHeightSlideStyle.className}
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

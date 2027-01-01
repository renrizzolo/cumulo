'use client';

import { Badge } from '@cumulo/core/components/Badge';
import * as Carousel from '@cumulo/core/components/Carousel';
import { Heading } from '@cumulo/core/components/Heading';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import { Text } from '@cumulo/core/components/Text';
import React, { useState } from 'react';

const STEPS = [
  {
    title: '1. Install packages',
    body: 'Add @cumulo/core and @cumulo/css with your package manager.',
  },
  {
    title: '2. Import theme tokens',
    body: 'Load @cumulo/core/theme.css once in your root layout.',
  },
  {
    title: '3. Compose primitives',
    body: 'Build interfaces with compound components and static vars tokens.',
  },
] as const;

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
            Step {activeIndex + 1} of {STEPS.length}
          </Badge>
          <HStack gap="xs" align="center">
            <Carousel.Prev />
            <Carousel.Next />
          </HStack>
        </HStack>
        <Carousel.Viewport>
          {STEPS.map((step) => (
            <Carousel.Slide key={step.title}>
              <Surface level={1} bordered padding="lg" radius="lg" direction="column" gap="sm">
                <Heading as="h3" size="md">
                  {step.title}
                </Heading>
                <Text size="sm" color="muted">
                  {step.body}
                </Text>
              </Surface>
            </Carousel.Slide>
          ))}
        </Carousel.Viewport>
        <Carousel.Indicators />
      </Carousel.Root>
    </VStack>
  );
}

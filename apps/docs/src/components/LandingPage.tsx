import { Bleed } from '@cumulo/core/components/Bleed';
import { ButtonAnchor } from '@cumulo/core/components/ButtonAnchor';
import * as Card from '@cumulo/core/components/Card';
import { Container } from '@cumulo/core/components/Container';
import { Divider } from '@cumulo/core/components/Divider';
import * as Grid from '@cumulo/core/components/Grid';
import { Heading } from '@cumulo/core/components/Heading';
import { Icon } from '@cumulo/core/components/Icon';
import { Link as CumuloLink } from '@cumulo/core/components/Link';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import { Text } from '@cumulo/core/components/Text';
import { vars } from '@cumulo/core/contract';
import { focusRingStyles } from '@cumulo/core/intents';
import { style } from '@cumulo/css';
import { ArrowRightIcon } from '@heroicons/react/24/outline';
import { Link as RouterLink } from '@renr/parcel-rsc-router';
import React from 'react';

import { COMPONENT_SECTIONS } from './componentCatalog';
import { ComponentIllustration } from './ComponentIllustrations';

const EASE_OUT_STRONG = 'cubic-bezier(0.23, 1, 0.32, 1)';

function toSectionId(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const heroContainerStyle = style({
  backgroundColor: vars.surface.bg.x1,
  paddingBlock: vars.spacing['2xl'],
});

const heroTitleStyle = style(
  {
    letterSpacing: '-0.03em',
    maxWidth: '24ch',
    lineHeight: vars.line.height.tight,
  },
  'landing-hero-title',
);

const heroLeadStyle = style(
  {
    maxWidth: '64ch',
  },
  'landing-hero-lead',
);

const countStyle = style(
  {
    fontVariantNumeric: 'tabular-nums',
  },
  'landing-count',
);

const tileLinkStyle = style(
  {
    ...focusRingStyles,
    display: 'block',
    width: '100%',
    borderRadius: vars.radius.lg,
    textDecoration: 'none',
  },
  'landing-tile-link',
);

const tileCardStyle = style(
  {
    transition: `transform 160ms ${EASE_OUT_STRONG}, border-color 150ms ease, box-shadow 180ms ${EASE_OUT_STRONG}`,
    selectors: {
      'a:hover &': {
        '@media': {
          '(hover: hover) and (pointer: fine)': {
            borderColor: vars.primary.border,
            boxShadow: vars.shadow['0'],
          },
        },
      },
      'a:active &': {
        transform: 'scale(0.98)',
        '@media': {
          '(prefers-reduced-motion: reduce)': {
            transform: 'none',
          },
        },
      },
    },
    '@media': {
      '(prefers-reduced-motion: reduce)': {
        transition: 'none',
      },
    },
  },
  'landing-tile-card',
);

const tileArrowStyle = style(
  {
    color: vars.surface.subtle,
    transition: `transform 180ms ${EASE_OUT_STRONG}, color 150ms ease`,
    selectors: {
      'a:hover &': {
        '@media': {
          '(hover: hover) and (pointer: fine)': {
            transform: 'translate3d(2px, 0, 0)',
            color: vars.surface.fg,
          },
          '(prefers-reduced-motion: reduce)': {
            transform: 'none',
          },
        },
      },
    },
    '@media': {
      '(prefers-reduced-motion: reduce)': {
        transition: 'none',
      },
    },
  },
  'landing-tile-arrow',
);

export function LandingPage(): React.JSX.Element {
  return (
    <VStack gap="2xl">
      <Bleed>
        <Container className={heroContainerStyle.className}>
          <VStack as="section" gap="xl" align="start">
            <Heading as="h1" size="3xl" weight="bold" className={heroTitleStyle.className}>
              Modern React UI primitives and type-safe CSS.
            </Heading>
            <Text type="lead" size="md" color="muted" className={heroLeadStyle.className}>
              Built on HTML5 dialogs, the Popover API, CSS Anchor Positioning, and Cascade Layers.
              Accessible out of the box and themeable in oklch.
            </Text>

            <HStack gap="sm" align="center" wrap="wrap">
              <ButtonAnchor
                variant="primary"
                intent="primary"
                render={<RouterLink to="/overview">Get started</RouterLink>}
              />
              <ButtonAnchor
                variant="secondary"

                render={<RouterLink to="/generative-ui">Generative UI</RouterLink>}
              />
              <ButtonAnchor
                variant="outline"
                render={<RouterLink to="/theme-builder">Theme builder</RouterLink>}
              />
            </HStack>
          </VStack>
        </Container>
      </Bleed>

      <HStack as="nav" aria-label="Component categories" gap="xs" wrap="wrap">
        {COMPONENT_SECTIONS.map((section) => (
          <ButtonAnchor
            variant="outline"
            size="xs"
            shape="round"
            key={section.title}
            href={`#${toSectionId(section.title)}`}
          >
            <span>{section.title}</span>
            <Text as="span" type="code" size="2xs" color="subtle" className={countStyle.className}>
              {section.items.length}
            </Text>
          </ButtonAnchor>
        ))}
      </HStack>

      <VStack gap="2xl">
        {COMPONENT_SECTIONS.map((section) => (
          <VStack as="section" id={toSectionId(section.title)} key={section.title} gap="lg">
            <HStack align="baseline" gap="xs">
              <Heading as="h2" size="lg" weight="semibold">
                {section.title}
              </Heading>
              <Text type="code" size="xs" color="subtle" className={countStyle.className}>
                {section.items.length}
              </Text>
            </HStack>

            <Grid.Root
              columns={{ initial: 1, sm: 2, lg: 3 }}
              gap={{
                sm: 'lg',
                initial: 'md',
              }}
            >
              {section.items.map((item) => (
                <Grid.Item key={item.path}>
                  <CumuloLink
                    render={<RouterLink to={item.path}>{null}</RouterLink>}
                    variant="plain"
                    className={tileLinkStyle.className}
                  >
                    <Card.Root
                      level={0}
                      padding="none"
                      gap="none"
                      className={tileCardStyle.className}
                    >
                      <Surface level={1} bordered={false} radius="none" padding="none">
                        <ComponentIllustration path={item.path} />
                      </Surface>
                      <Divider />
                      <Surface
                        level={0}
                        bordered={false}
                        radius="none"
                        direction="row"
                        justify="between"
                        align="center"
                        padding="sm"
                      >
                        <Text size="sm" weight="medium">
                          {item.label}
                        </Text>
                        <Icon size="xs" className={tileArrowStyle.className}>
                          <ArrowRightIcon />
                        </Icon>
                      </Surface>
                    </Card.Root>
                  </CumuloLink>
                </Grid.Item>
              ))}
            </Grid.Root>
          </VStack>
        ))}
      </VStack>
    </VStack>
  );
}

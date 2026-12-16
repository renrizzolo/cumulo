import { buttonRecipe } from '@cumulo/core/components/Button';
import * as Card from '@cumulo/core/components/Card';
import { Divider } from '@cumulo/core/components/Divider';
import * as Grid from '@cumulo/core/components/Grid';
import { Heading } from '@cumulo/core/components/Heading';
import { Icon } from '@cumulo/core/components/Icon';
import { Link as CumuloLink } from '@cumulo/core/components/Link';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import { Text } from '@cumulo/core/components/Text';
import { vars } from '@cumulo/core/contract';
import { cx, style } from '@cumulo/css';
import { ArrowRightIcon } from '@heroicons/react/24/outline';
import { Link as RouterLink } from '@renr/parcel-rsc-router';
import React from 'react';

import { COMPONENT_SECTIONS } from './componentCatalog';
import { ComponentIllustration } from './ComponentIllustrations';
import { Logo } from './Logo';

const ctaLinkStyle = style({ textDecoration: 'none' }, 'landing-cta-link');

const tileLinkStyle = style(
  {
    display: 'block',
    width: '100%',
    borderRadius: vars.radius.lg,
  },
  'landing-tile-link',
);

const tileCardStyle = style(
  {
    transition: `transform ${vars.duration.fast} ${vars.ease.default}, background-color ${vars.duration.fast} ${vars.ease.default}, border-color ${vars.duration.fast} ${vars.ease.default}`,
    selectors: {
      'a:hover &': {
        transform: 'scale(1.02)',
        backgroundColor: `color-mix(in oklch, ${vars.grey['500']} 10%, transparent)`,
        borderColor: vars.primary.border,
        '@media': {
          '(prefers-reduced-motion: reduce)': {
            transform: 'none',
          },
        },
      },
      'a:active &': {
        transform: vars.control.active.transform,
        '@media': {
          '(prefers-reduced-motion: reduce)': {
            transform: 'none',
          },
        },
      },
      'a:hover & > :not(hr)': {
        backgroundColor: 'transparent',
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

export function LandingPage(): React.JSX.Element {
  return (
    <VStack gap="2xl">
      <VStack as="section" gap="lg" align="start">
        <Logo size="xl" />
        <Text type="lead" size="md">
          Dependency-free React 19 components and zero-runtime CSS built on modern web platform
          standards.
        </Text>
        <HStack gap="sm" align="center" wrap="wrap">
          <RouterLink
            to="/overview"
            className={cx(
              buttonRecipe({ variant: 'primary', intent: 'primary', size: 'md' }),
              ctaLinkStyle.className,
            )}
          >
            Get started
          </RouterLink>
          <RouterLink
            to="/bundlers"
            className={cx(
              buttonRecipe({ variant: 'secondary', size: 'md' }),
              ctaLinkStyle.className,
            )}
          >
            Bundler setup
          </RouterLink>
          <RouterLink
            to="/theme-builder"
            className={cx(buttonRecipe({ variant: 'ghost', size: 'md' }), ctaLinkStyle.className)}
          >
            Theme builder
          </RouterLink>
        </HStack>
      </VStack>

      <Divider />

      <VStack gap="2xl">
        {COMPONENT_SECTIONS.map((section) => (
          <VStack as="section" key={section.title} gap="md">
            <HStack justify="between" align="baseline" gap="sm">
              <Heading as="h2" size="lg" weight="semibold">
                {section.title}
              </Heading>
              <Text type="code" size="xs" color="subtle">
                {section.items.length}
              </Text>
            </HStack>

            <Grid.Root columns={{ initial: 1, sm: 2, lg: 3 }} gap="md">
              {section.items.map((item) => (
                <Grid.Item key={item.path}>
                  <CumuloLink
                    as={RouterLink}
                    to={item.path}
                    variant="plain"
                    className={tileLinkStyle.className}
                  >
                    <Card.Root padding="none" gap="none" className={tileCardStyle.className}>
                      <Surface level={0} bordered={false} radius="none" padding="none">
                        <ComponentIllustration path={item.path} />
                      </Surface>
                      <Divider />
                      <Surface
                        level={1}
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
                        <Icon size="xs" color="subtle">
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

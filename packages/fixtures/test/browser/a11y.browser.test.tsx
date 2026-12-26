import * as Alert from '@cumulo/core/components/Alert';
import * as Avatar from '@cumulo/core/components/Avatar';
import { Badge } from '@cumulo/core/components/Badge';
import { Button, ButtonAnchor } from '@cumulo/core/components/Button';
import * as Card from '@cumulo/core/components/Card';
import { Checkbox } from '@cumulo/core/components/Checkbox';
import * as Collapsible from '@cumulo/core/components/Collapsible';
import * as DescriptionList from '@cumulo/core/components/DescriptionList';
import * as Dialog from '@cumulo/core/components/Dialog';
import * as Field from '@cumulo/core/components/Field';
import { Heading } from '@cumulo/core/components/Heading';
import { Input } from '@cumulo/core/components/Input';
import { Link } from '@cumulo/core/components/Link';
import * as Menu from '@cumulo/core/components/Menu';
import * as Popover from '@cumulo/core/components/Popover';
import * as RadioGroup from '@cumulo/core/components/RadioGroup';
import * as Select from '@cumulo/core/components/Select';
import * as Sidebar from '@cumulo/core/components/Sidebar';
import * as SideNav from '@cumulo/core/components/SideNav';
import { Slider } from '@cumulo/core/components/Slider';
import { Spinner } from '@cumulo/core/components/Spinner';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Switch } from '@cumulo/core/components/Switch';
import * as Table from '@cumulo/core/components/Table';
import * as Tabs from '@cumulo/core/components/Tabs';
import { Text } from '@cumulo/core/components/Text';
import * as Tooltip from '@cumulo/core/components/Tooltip';
import * as TopNav from '@cumulo/core/components/TopNav';
import axe from 'axe-core';
import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';

import '../../../core/src/theme.css';

declare module 'vitest/browser' {
  interface BrowserCommands {
    emulateMedia(media: {
      colorScheme?: 'light' | 'dark' | 'no-preference' | null;
      reducedMotion?: 'reduce' | 'no-preference' | null;
      forcedColors?: 'active' | 'none' | null;
    }): Promise<void>;
  }
}

const CUSTOM_THEMES_CSS = `
[data-theme='docs'] {
  --color-primary-base: oklch(60.6% 0.25 292.717);
  --color-success-base: oklch(72.3% 0.219 149.579);
  --color-warning-base: oklch(79.5% 0.184 86.047);
  --color-error-base: oklch(63.7% 0.237 25.331);
  --color-info-base: oklch(71.5% 0.143 215.221);
  --color-grey-base: oklch(62.755% 0.00498 78.111);
  --theme-line-height-normal: 1.5;
}

[data-theme='cloud'] {
  --color-primary-base: oklch(58.5% 0.233 255);
  --color-success-base: oklch(69.6% 0.17 162.48);
  --color-warning-base: oklch(76.9% 0.188 70.08);
  --color-error-base: oklch(63.7% 0.237 25.331);
  --color-info-base: oklch(68.5% 0.169 237.323);
  --color-grey-base: oklch(60% 0.01 255);
}
`;

const SOLID_INTENTS = ['primary', 'success', 'warning', 'error', 'info'] as const;
const THEMES = ['default', 'docs', 'cloud'] as const;
const COLOR_MODES = ['light', 'dark'] as const;

interface RgbColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parseColorToRgb(cssColor: string): RgbColor {
  const trimmed = cssColor.trim();
  const rgbMatch =
    /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[/,]\s*([\d.]+))?\s*\)$/.exec(trimmed);
  if (rgbMatch) {
    return {
      r: Number(rgbMatch[1]),
      g: Number(rgbMatch[2]),
      b: Number(rgbMatch[3]),
      a: rgbMatch[4] !== undefined ? Number(rgbMatch[4]) : 1,
    };
  }

  // Fallback for modern color spaces (oklch, color(), lab, etc.) via a 1x1 2D canvas.
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(`Unable to create 2D canvas context to parse color "${cssColor}"`);
  }
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = trimmed;
  ctx.fillRect(0, 0, 1, 1);
  const data = ctx.getImageData(0, 0, 1, 1).data;
  return {
    r: data[0] ?? 0,
    g: data[1] ?? 0,
    b: data[2] ?? 0,
    a: (data[3] ?? 255) / 255,
  };
}

function channelToLinear(value: number): number {
  const s = value / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(color: RgbColor): number {
  return (
    0.2126 * channelToLinear(color.r) +
    0.7152 * channelToLinear(color.g) +
    0.0722 * channelToLinear(color.b)
  );
}

function contrastRatio(fg: RgbColor, bg: RgbColor): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function parseMaxDurationSeconds(durationList: string): number {
  let maxSeconds = 0;
  for (const part of durationList.split(',')) {
    const token = part.trim();
    if (!token) continue;
    if (token.endsWith('ms')) {
      maxSeconds = Math.max(maxSeconds, Number.parseFloat(token) / 1000);
    } else if (token.endsWith('s')) {
      maxSeconds = Math.max(maxSeconds, Number.parseFloat(token));
    }
  }
  return maxSeconds;
}

function formatViolations(violations: axe.Result[]): string {
  return violations
    .map((v) => {
      const details = v.nodes
        .map((n) => `${n.target.join(' ')}${n.failureSummary ? ` (${n.failureSummary})` : ''}`)
        .join('; ');
      return `[${v.id}] (${v.impact ?? 'unknown'}) ${v.help}: ${details}`;
    })
    .join('\n');
}

function hasVisibleOutline(style: CSSStyleDeclaration | null): boolean {
  return (
    style !== null && style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) >= 2
  );
}

function waitForFrames(count = 3): Promise<void> {
  if (count <= 0) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  }).then(() => waitForFrames(count - 1));
}

async function waitForDelay(ms: number): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

function AxeKitchenSink(): React.JSX.Element {
  return (
    <main>
      <VStack gap="lg">
        <Heading as="h1">Cumulo Accessibility Audit</Heading>

        <TopNav.Root aria-label="Primary top navigation">
          <TopNav.Start>
            <TopNav.Brand href="#home">Cumulo</TopNav.Brand>
          </TopNav.Start>
          <TopNav.Nav aria-label="Top links">
            <TopNav.Item href="#overview" active>
              Overview
            </TopNav.Item>
            <TopNav.Item href="#tokens">Tokens</TopNav.Item>
          </TopNav.Nav>
          <TopNav.End>
            <Button size="sm" variant="outline">
              Sign in
            </Button>
          </TopNav.End>
        </TopNav.Root>

        <HStack gap="lg" align="start">
          <Sidebar.Root as="aside" aria-label="Section sidebar">
            <Sidebar.Header title="Navigation" />
            <Sidebar.Body>
              <SideNav.Root aria-label="Documentation navigation">
                <SideNav.Item href="#forms" active>
                  Forms
                </SideNav.Item>
                <SideNav.Item href="#data">Data Display</SideNav.Item>
              </SideNav.Root>
            </Sidebar.Body>
          </Sidebar.Root>

          <VStack gap="lg" flex={1}>
            <section aria-labelledby="forms-heading">
              <VStack gap="md">
                <Heading as="h2" id="forms-heading">
                  Forms
                </Heading>

                <Field.Root>
                  <Field.Label>Email address</Field.Label>
                  <Field.Input type="email" placeholder="you@example.com" />
                  <Field.Description>We will never share your email.</Field.Description>
                </Field.Root>

                <Field.Root invalid>
                  <Field.Label>Username</Field.Label>
                  <Field.Input type="text" defaultValue="ab" />
                  <Field.Error>Username must be at least 3 characters.</Field.Error>
                </Field.Root>

                <Field.Root>
                  <Field.Label>Bio</Field.Label>
                  <Field.Textarea placeholder="Tell us about yourself" />
                </Field.Root>

                <Field.Root>
                  <Field.Label>Country</Field.Label>
                  <Field.Select defaultValue="au">
                    <Select.Option value="au">Australia</Select.Option>
                    <Select.Option value="jp">Japan</Select.Option>
                  </Field.Select>
                </Field.Root>

                <HStack gap="md" align="center">
                  <HStack inline align="center" gap="xs">
                    <Checkbox id="axe-accept-terms" defaultChecked />
                    <label htmlFor="axe-accept-terms">Accept terms</label>
                  </HStack>
                  <HStack inline align="center" gap="xs">
                    <Switch id="axe-email-notifs" defaultChecked />
                    <label htmlFor="axe-email-notifs">Email notifications</label>
                  </HStack>
                </HStack>

                <Field.Root>
                  <Field.Label>Volume</Field.Label>
                  <Field.Slider defaultValue={40} min={0} max={100} />
                </Field.Root>

                <Field.Root>
                  <Field.Label>Preferred contact</Field.Label>
                  <Field.RadioGroup defaultValue="email">
                    <HStack inline align="center" gap="xs">
                      <RadioGroup.Item id="axe-contact-email" value="email" />
                      <label htmlFor="axe-contact-email">Email</label>
                    </HStack>
                    <HStack inline align="center" gap="xs">
                      <RadioGroup.Item id="axe-contact-sms" value="sms" />
                      <label htmlFor="axe-contact-sms">SMS</label>
                    </HStack>
                  </Field.RadioGroup>
                </Field.Root>
              </VStack>
            </section>

            <section aria-labelledby="actions-heading">
              <VStack gap="md">
                <Heading as="h2" id="actions-heading">
                  Actions and Feedback
                </Heading>

                <HStack gap="sm" wrap="wrap">
                  {SOLID_INTENTS.map((intent) => (
                    <Button key={intent} variant="primary" intent={intent}>
                      {intent}
                    </Button>
                  ))}
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="outline">Outline</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Button loading>Saving</Button>
                  <ButtonAnchor href="#action">Anchor Action</ButtonAnchor>
                </HStack>

                <HStack gap="sm" align="center">
                  <Badge intent="primary">New</Badge>
                  <Badge intent="success">Stable</Badge>
                  <Link href="#docs">Read documentation</Link>
                  <Spinner label="Loading data" />
                  <Avatar.Root>
                    <Avatar.Fallback>RR</Avatar.Fallback>
                  </Avatar.Root>
                </HStack>

                <Alert.Root intent="info">
                  <Alert.Content>
                    <Alert.Title>Heads up</Alert.Title>
                    <Alert.Description>
                      All tokens adapt automatically to dark mode.
                    </Alert.Description>
                  </Alert.Content>
                </Alert.Root>

                <Card.Root>
                  <Card.Header title="Card Title" description="Subtitle text" />
                  <Card.Body>
                    <Text>Accessible card body content.</Text>
                  </Card.Body>
                  <Card.Footer>
                    <Button size="sm">Continue</Button>
                  </Card.Footer>
                </Card.Root>

                <DescriptionList.Root>
                  <DescriptionList.Item>
                    <DescriptionList.Term>Status</DescriptionList.Term>
                    <DescriptionList.Description>Operational</DescriptionList.Description>
                  </DescriptionList.Item>
                </DescriptionList.Root>

                <Collapsible.Root defaultOpen>
                  <Collapsible.Trigger>Toggle details</Collapsible.Trigger>
                  <Collapsible.Content>
                    <Text>Collapsible details content.</Text>
                  </Collapsible.Content>
                </Collapsible.Root>
              </VStack>
            </section>

            <section aria-labelledby="data-heading">
              <VStack gap="md">
                <Heading as="h2" id="data-heading">
                  Navigation and Data
                </Heading>

                <Tabs.Root defaultValue="summary">
                  <Tabs.List aria-label="Project sections">
                    <Tabs.Trigger value="summary">Summary</Tabs.Trigger>
                    <Tabs.Trigger value="activity">Activity</Tabs.Trigger>
                    <Tabs.Trigger value="settings">Settings</Tabs.Trigger>
                  </Tabs.List>
                  <Tabs.Content value="summary">
                    <Text>Summary panel content.</Text>
                  </Tabs.Content>
                  <Tabs.Content value="activity">
                    <Text>Activity panel content.</Text>
                  </Tabs.Content>
                  <Tabs.Content value="settings">
                    <Text>Settings panel content.</Text>
                  </Tabs.Content>
                </Tabs.Root>

                <Table.Root>
                  <Table.Caption>Release status</Table.Caption>
                  <Table.Header>
                    <Table.Row>
                      <Table.Head scope="col">Package</Table.Head>
                      <Table.Head scope="col">State</Table.Head>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    <Table.Row>
                      <Table.Cell>@cumulo/core</Table.Cell>
                      <Table.Cell>Ready</Table.Cell>
                    </Table.Row>
                  </Table.Body>
                </Table.Root>
              </VStack>
            </section>

            <section aria-labelledby="overlays-heading">
              <VStack gap="md">
                <Heading as="h2" id="overlays-heading">
                  Overlays
                </Heading>
                <HStack gap="sm">
                  <Dialog.Root>
                    <Dialog.Trigger data-testid="open-dialog">Open dialog</Dialog.Trigger>
                    <Dialog.Content data-testid="audit-dialog">
                      <Dialog.Header>
                        <Dialog.Title>Confirm action</Dialog.Title>
                        <Dialog.Description>Are you sure you want to proceed?</Dialog.Description>
                      </Dialog.Header>
                      <Dialog.Body>
                        <Text>Dialog body content.</Text>
                      </Dialog.Body>
                      <Dialog.Footer>
                        <Dialog.Close>Cancel</Dialog.Close>
                      </Dialog.Footer>
                    </Dialog.Content>
                  </Dialog.Root>

                  <Popover.Root>
                    <Popover.Trigger data-testid="open-popover">Open popover</Popover.Trigger>
                    <Popover.Content data-testid="audit-popover">
                      <Popover.Title>Popover title</Popover.Title>
                      <Text>Popover details.</Text>
                      <Popover.Close>Close</Popover.Close>
                    </Popover.Content>
                  </Popover.Root>

                  <Menu.Root>
                    <Menu.Trigger data-testid="open-menu">Open menu</Menu.Trigger>
                    <Menu.Content data-testid="audit-menu">
                      <Menu.Item>Profile</Menu.Item>
                      <Menu.Item>Billing</Menu.Item>
                    </Menu.Content>
                  </Menu.Root>

                  <Tooltip.Root>
                    <Tooltip.Trigger data-testid="open-tooltip">Help</Tooltip.Trigger>
                    <Tooltip.Content data-testid="audit-tooltip">
                      Helpful tooltip text
                    </Tooltip.Content>
                  </Tooltip.Root>
                </HStack>
              </VStack>
            </section>
          </VStack>
        </HStack>
      </VStack>
    </main>
  );
}

function SolidIntentButtonsFixture(): React.JSX.Element {
  return (
    <HStack gap="sm">
      {SOLID_INTENTS.map((intent) => (
        <Button key={intent} variant="primary" intent={intent} data-testid={`solid-${intent}`}>
          {intent} button
        </Button>
      ))}
    </HStack>
  );
}

function ForcedColorsFixture(): React.JSX.Element {
  return (
    <VStack gap="md">
      <Button data-testid="fc-button">Focusable button</Button>
      <Input aria-label="Focusable input" data-testid="fc-input" />
      <HStack inline align="center" gap="xs">
        <Checkbox id="fc-checkbox-input" data-testid="fc-checkbox" />
        <label htmlFor="fc-checkbox-input">Focusable checkbox</label>
      </HStack>
      <HStack inline align="center" gap="xs">
        <Switch id="fc-switch-input" data-testid="fc-switch" />
        <label htmlFor="fc-switch-input">Focusable switch</label>
      </HStack>
    </VStack>
  );
}

function ReducedMotionFixture(): React.JSX.Element {
  return (
    <HStack gap="md" align="center">
      <Spinner label="Loading" data-testid="rm-spinner" />
      <Button data-testid="rm-button">Action</Button>
      <HStack inline align="center" gap="xs">
        <Switch id="rm-switch-input" data-testid="rm-switch" />
        <label htmlFor="rm-switch-input">Toggle</label>
      </HStack>
      <Sidebar.Root aria-label="Reduced motion sidebar" data-testid="rm-sidebar">
        <Sidebar.Body>
          <Text>Sidebar</Text>
        </Sidebar.Body>
      </Sidebar.Root>
    </HStack>
  );
}

function RtlFixture(): React.JSX.Element {
  return (
    <VStack gap="lg">
      <Tabs.Root defaultValue="one">
        <Tabs.List aria-label="RTL tabs">
          <Tabs.Trigger value="one" data-testid="rtl-tab-1">
            First
          </Tabs.Trigger>
          <Tabs.Trigger value="two" data-testid="rtl-tab-2">
            Second
          </Tabs.Trigger>
          <Tabs.Trigger value="three" data-testid="rtl-tab-3">
            Third
          </Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="one">One</Tabs.Content>
        <Tabs.Content value="two">Two</Tabs.Content>
        <Tabs.Content value="three">Three</Tabs.Content>
      </Tabs.Root>

      <HStack inline align="center" gap="xs">
        <Switch id="rtl-switch-input" defaultChecked data-testid="rtl-switch" />
        <label htmlFor="rtl-switch-input">RTL switch</label>
      </HStack>
      <Slider
        aria-label="RTL slider"
        defaultValue={25}
        min={0}
        max={100}
        data-testid="rtl-slider"
      />
    </VStack>
  );
}

function TooltipHoverPersistenceFixture(): React.JSX.Element {
  return (
    <HStack gap="md" align="center" style={{ padding: '80px' }}>
      <Tooltip.Root>
        <Tooltip.Trigger data-testid="tooltip-trigger">Hover me</Tooltip.Trigger>
        <Tooltip.Content data-testid="tooltip-content">Persistent tooltip content</Tooltip.Content>
      </Tooltip.Root>
    </HStack>
  );
}

describe('Accessibility Regression Gates (Browser)', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;
  let themeStyleEl: HTMLStyleElement | null = null;

  beforeEach(async () => {
    await page.viewport(1280, 900);
    themeStyleEl = document.createElement('style');
    themeStyleEl.id = 'cumulo-a11y-custom-themes';
    themeStyleEl.textContent = CUSTOM_THEMES_CSS;
    document.head.appendChild(themeStyleEl);

    container = document.createElement('div');
    container.id = 'root';
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    root?.unmount();
    root = null;
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
    container = null;
    if (themeStyleEl && themeStyleEl.parentNode) {
      themeStyleEl.parentNode.removeChild(themeStyleEl);
    }
    themeStyleEl = null;
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = '';
    document.documentElement.removeAttribute('dir');
    await commands.emulateMedia({
      colorScheme: null,
      reducedMotion: null,
      forcedColors: null,
    });
  });

  describe('axe-core WCAG 2.2 AA audit across themes and color modes', () => {
    for (const theme of THEMES) {
      for (const mode of COLOR_MODES) {
        it(`has zero violations in theme="${theme}" (${mode})`, async () => {
          if (!root || !container) throw new Error('Test root not initialized');
          document.documentElement.dataset.theme = theme;
          document.documentElement.style.colorScheme = mode;
          await commands.emulateMedia({ colorScheme: mode });

          root.render(<AxeKitchenSink />);
          await waitForFrames(4);

          const results = await axe.run(container, {
            runOnly: {
              type: 'tag',
              values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
            },
          });

          expect(results.violations, formatViolations(results.violations)).toEqual([]);
        });
      }
    }

    for (const mode of COLOR_MODES) {
      it(`has zero violations with Dialog, Popover, Menu, and Tooltip open in ${mode} mode`, async () => {
        if (!root || !container) throw new Error('Test root not initialized');
        document.documentElement.dataset.theme = 'default';
        document.documentElement.style.colorScheme = mode;
        await commands.emulateMedia({ colorScheme: mode });

        root.render(<AxeKitchenSink />);
        await waitForFrames(3);

        // Audit Popover open
        await page.getByTestId('open-popover').click();
        await expect
          .poll(() => {
            const el = page.getByTestId('audit-popover').element();
            return (
              el.getAttribute('data-state') === 'open' &&
              Number.parseFloat(window.getComputedStyle(el).opacity) === 1
            );
          })
          .toBe(true);
        const popoverResults = await axe.run(document.body, {
          runOnly: {
            type: 'tag',
            values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
          },
        });
        expect(popoverResults.violations, formatViolations(popoverResults.violations)).toEqual([]);
        await userEvent.keyboard('{Escape}');
        await waitForFrames(2);

        // Audit Menu open
        await page.getByTestId('open-menu').click();
        await expect
          .poll(() => {
            const el = page.getByTestId('audit-menu').element();
            return (
              el.getAttribute('data-state') === 'open' &&
              Number.parseFloat(window.getComputedStyle(el).opacity) === 1
            );
          })
          .toBe(true);
        const menuResults = await axe.run(document.body, {
          runOnly: {
            type: 'tag',
            values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
          },
        });
        expect(menuResults.violations, formatViolations(menuResults.violations)).toEqual([]);
        await userEvent.keyboard('{Escape}');
        await waitForFrames(2);

        // Audit Tooltip open
        await userEvent.hover(page.getByTestId('open-tooltip'));
        await expect
          .poll(() => {
            const el = page.getByTestId('audit-tooltip').element();
            return (
              el.getAttribute('data-state') === 'open' &&
              Number.parseFloat(window.getComputedStyle(el).opacity) === 1
            );
          })
          .toBe(true);
        const tooltipResults = await axe.run(document.body, {
          runOnly: {
            type: 'tag',
            values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
          },
        });
        expect(tooltipResults.violations, formatViolations(tooltipResults.violations)).toEqual([]);
        await userEvent.keyboard('{Escape}');
        await waitForFrames(2);

        // Audit Dialog open
        await page.getByTestId('open-dialog').click();
        await expect
          .poll(() => {
            const el = page.getByTestId('audit-dialog').element();
            return (
              el.getAttribute('data-state') === 'open' &&
              Number.parseFloat(window.getComputedStyle(el).opacity) === 1
            );
          })
          .toBe(true);
        const dialogResults = await axe.run(document.body, {
          runOnly: {
            type: 'tag',
            values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
          },
        });
        expect(dialogResults.violations, formatViolations(dialogResults.violations)).toEqual([]);
        await userEvent.keyboard('{Escape}');
      });
    }
  });

  describe('WCAG AA contrast on solid intent buttons', () => {
    for (const theme of THEMES) {
      for (const mode of COLOR_MODES) {
        it(`maintains >= 4.5:1 contrast ratio across all solid intents in theme="${theme}" (${mode})`, async () => {
          if (!root) throw new Error('Test root not initialized');
          document.documentElement.dataset.theme = theme;
          document.documentElement.style.colorScheme = mode;
          await commands.emulateMedia({ colorScheme: mode });

          root.render(<SolidIntentButtonsFixture />);
          await waitForFrames(4);

          for (const intent of SOLID_INTENTS) {
            const btnEl = page.getByTestId(`solid-${intent}`).element();
            const style = window.getComputedStyle(btnEl);
            const fg = parseColorToRgb(style.color);
            const bg = parseColorToRgb(style.backgroundColor);
            const ratio = contrastRatio(fg, bg);
            expect(
              ratio,
              `Expected solid intent "${intent}" in theme="${theme}" (${mode}) to have >= 4.5:1 contrast (got ${ratio.toFixed(2)}:1, fg=${style.color}, bg=${style.backgroundColor})`,
            ).toBeGreaterThanOrEqual(4.5);
          }
        });
      }
    }
  });

  it('keeps visible >= 2px focus outline under forced-colors: active', async () => {
    if (!root) throw new Error('Test root not initialized');
    await commands.emulateMedia({ forcedColors: 'active' });

    root.render(<ForcedColorsFixture />);
    await waitForFrames(3);

    const targets = ['fc-button', 'fc-input', 'fc-checkbox', 'fc-switch'] as const;
    await targets.reduce(async (prev, testId) => {
      await prev;
      await userEvent.tab();
      const active = document.activeElement;
      if (!(active instanceof HTMLElement)) {
        throw new Error(`Expected active element after Tab for ${testId}`);
      }
      expect(active).toBe(page.getByTestId(testId).element());
      const activeStyle = window.getComputedStyle(active);
      const parentStyle =
        active.parentElement instanceof HTMLElement
          ? window.getComputedStyle(active.parentElement)
          : null;
      expect(
        hasVisibleOutline(activeStyle) || hasVisibleOutline(parentStyle),
        `Expected visible >= 2px outline on ${testId} or its focus wrapper in forced-colors (active=${activeStyle.outlineWidth} ${activeStyle.outlineStyle}, parent=${parentStyle ? `${parentStyle.outlineWidth} ${parentStyle.outlineStyle}` : 'none'})`,
      ).toBe(true);
    }, Promise.resolve());
  });

  it('respects prefers-reduced-motion: reduce across animations and transitions', async () => {
    if (!root) throw new Error('Test root not initialized');
    await commands.emulateMedia({ reducedMotion: 'reduce' });

    root.render(<ReducedMotionFixture />);
    await waitForFrames(3);

    const buttonStyle = window.getComputedStyle(page.getByTestId('rm-button').element());
    expect(parseMaxDurationSeconds(buttonStyle.transitionDuration)).toBeLessThanOrEqual(0.01);

    const switchTrack = page.getByTestId('rm-switch').element().parentElement;
    if (!(switchTrack instanceof HTMLElement)) {
      throw new Error('Expected Switch track element for rm-switch');
    }
    const switchTrackStyle = window.getComputedStyle(switchTrack);
    expect(parseMaxDurationSeconds(switchTrackStyle.transitionDuration)).toBeLessThanOrEqual(0.01);

    const sidebarStyle = window.getComputedStyle(page.getByTestId('rm-sidebar').element());
    expect(parseMaxDurationSeconds(sidebarStyle.transitionDuration)).toBeLessThanOrEqual(0.01);

    const spinnerStyle = window.getComputedStyle(page.getByTestId('rm-spinner').element());
    // Spinner slows down rather than freezing completely (3s vs 0.75s default).
    expect(parseMaxDurationSeconds(spinnerStyle.animationDuration)).toBeGreaterThanOrEqual(2.5);
  });

  it('supports RTL arrow key navigation on Tabs and mirrors Switch/Slider geometry', async () => {
    if (!root) throw new Error('Test root not initialized');

    // Measure LTR positions first.
    document.documentElement.dir = 'ltr';
    root.render(<RtlFixture />);
    await waitForFrames(3);

    const switchEl = page.getByTestId('rtl-switch').element();
    const switchTrack = switchEl.parentElement;
    const switchThumb = switchTrack?.querySelector('span');
    if (!(switchTrack instanceof HTMLElement) || !(switchThumb instanceof HTMLElement)) {
      throw new Error('Expected Switch track and thumb elements');
    }
    const ltrSwitchTrackRect = switchTrack.getBoundingClientRect();
    const ltrSwitchThumbRect = switchThumb.getBoundingClientRect();
    const ltrSwitchCenterOffset =
      ltrSwitchThumbRect.left + ltrSwitchThumbRect.width / 2 - ltrSwitchTrackRect.left;
    // Checked switch thumb sits on the right half in LTR.
    expect(ltrSwitchCenterOffset).toBeGreaterThan(ltrSwitchTrackRect.width / 2);

    const sliderEl = page.getByTestId('rtl-slider').element();
    const sliderRoot = sliderEl.closest('[data-slider-root]');
    const sliderThumb = sliderRoot?.querySelector('[data-slider-thumb]');
    if (!(sliderRoot instanceof HTMLElement) || !(sliderThumb instanceof HTMLElement)) {
      throw new Error('Expected Slider root and thumb elements');
    }
    const ltrSliderRect = sliderRoot.getBoundingClientRect();
    const ltrSliderThumbRect = sliderThumb.getBoundingClientRect();
    const ltrSliderCenterOffset =
      ltrSliderThumbRect.left + ltrSliderThumbRect.width / 2 - ltrSliderRect.left;
    // defaultValue={25} sits on the left half in LTR.
    expect(ltrSliderCenterOffset).toBeLessThan(ltrSliderRect.width / 2);

    // Switch to RTL and re-verify Tabs arrow keys and mirrored track-relative geometry.
    document.documentElement.dir = 'rtl';
    await waitForFrames(3);

    const tab1 = page.getByTestId('rtl-tab-1').element();
    const tab2 = page.getByTestId('rtl-tab-2').element();
    if (!(tab1 instanceof HTMLElement) || !(tab2 instanceof HTMLElement)) {
      throw new Error('Expected Tabs triggers to be HTMLElement');
    }
    tab1.focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(tab2);

    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(tab1);

    // Checked switch thumb mirrors to the left half in RTL (poll until transform transition settles).
    await expect
      .poll(() => {
        const trackRect = switchTrack.getBoundingClientRect();
        const thumbRect = switchThumb.getBoundingClientRect();
        return thumbRect.left + thumbRect.width / 2 - trackRect.left < trackRect.width / 2;
      })
      .toBe(true);

    // defaultValue={25} mirrors to the right half in RTL.
    await expect
      .poll(() => {
        const trackRect = sliderRoot.getBoundingClientRect();
        const thumbRect = sliderThumb.getBoundingClientRect();
        return thumbRect.left + thumbRect.width / 2 - trackRect.left > trackRect.width / 2;
      })
      .toBe(true);
  });

  it('keeps Tooltip open when hovering its content and closes on Escape (WCAG 1.4.13)', async () => {
    if (!root) throw new Error('Test root not initialized');
    root.render(<TooltipHoverPersistenceFixture />);
    await waitForFrames(3);

    const trigger = page.getByTestId('tooltip-trigger');
    const content = page.getByTestId('tooltip-content');

    await userEvent.hover(trigger);
    await waitForFrames(3);
    expect(content.element().getAttribute('data-state')).toBe('open');

    await userEvent.hover(content);
    await waitForDelay(200);
    expect(content.element().getAttribute('data-state')).toBe('open');

    await userEvent.keyboard('{Escape}');
    await waitForFrames(3);
    expect(content.element().getAttribute('data-state')).toBe('closed');
  });
});

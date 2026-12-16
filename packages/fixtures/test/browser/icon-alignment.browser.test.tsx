import React from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { page } from 'vitest/browser';

import '../../../core/src/theme.css';
import * as Alert from '../../../core/src/components/Alert.js';
import * as DescriptionList from '../../../core/src/components/DescriptionList.js';
import { Icon } from '../../../core/src/components/Icon.js';
import * as List from '../../../core/src/components/List.js';
import { Text } from '../../../core/src/components/Text.js';

function SampleSvg(): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
    </svg>
  );
}

function getVerticalMid(el: Element): number {
  const rect = el.getBoundingClientRect();
  return (rect.top + rect.bottom) / 2;
}

function measureCapHeight(fontSizeCss: string): number {
  const probe = document.createElement('div');
  probe.style.position = 'absolute';
  probe.style.visibility = 'hidden';
  probe.style.fontSize = fontSizeCss;
  probe.style.height = '1cap';
  document.body.appendChild(probe);
  const height = probe.getBoundingClientRect().height;
  probe.remove();
  return height;
}

describe('Icon & Text-Box-Trim Optical Alignment Tests', () => {
  let rootEl: HTMLDivElement | null = null;

  beforeEach(() => {
    rootEl = document.createElement('div');
    rootEl.id = 'root';
    document.body.style.margin = '0';
    document.body.style.padding = '16px';
    document.body.appendChild(rootEl);
  });

  afterEach(async () => {
    await page.viewport(1280, 800);
    if (rootEl && rootEl.parentNode) {
      rootEl.parentNode.removeChild(rootEl);
    }
  });

  it('centers inline Icon vertically with cap-trimmed Text across icon sizes', async () => {
    if (!rootEl) throw new Error('Root not initialized');
    const root = createRoot(rootEl);
    root.render(
      <div>
        <Text size="sm" data-testid="inline-inherit-text">
          Inline{' '}
          <Icon size="inherit" data-testid="inline-inherit-icon">
            <SampleSvg />
          </Icon>{' '}
          inherits size
        </Text>
        <Text size="sm" data-testid="inline-sm-text">
          Inline{' '}
          <Icon size="sm" data-testid="inline-sm-icon">
            <SampleSvg />
          </Icon>{' '}
          explicit sm
        </Text>
      </div>,
    );

    await expect.element(page.getByTestId('inline-inherit-icon')).toBeVisible();

    const inheritText = page.getByTestId('inline-inherit-text').element();
    const inheritIcon = page.getByTestId('inline-inherit-icon').element();
    const smText = page.getByTestId('inline-sm-text').element();
    const smIcon = page.getByTestId('inline-sm-icon').element();

    expect(Math.abs(getVerticalMid(inheritIcon) - getVerticalMid(inheritText))).toBeLessThanOrEqual(
      1,
    );
    expect(Math.abs(getVerticalMid(smIcon) - getVerticalMid(smText))).toBeLessThanOrEqual(1);
  });

  it('centers Alert.Icon on the first line for both title+description and wrapping alerts', async () => {
    if (!rootEl) throw new Error('Root not initialized');
    const root = createRoot(rootEl);
    root.render(
      <div style={{ width: '320px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Alert.Root intent="info">
          <Alert.Icon data-testid="alert-multi-icon" />
          <Alert.Content>
            <Alert.Title data-testid="alert-multi-title">Approaching rate limit</Alert.Title>
            <Alert.Description>
              Your workspace has consumed 85% of its monthly API request quota.
            </Alert.Description>
          </Alert.Content>
        </Alert.Root>

        <Alert.Root intent="warning">
          <Alert.Icon data-testid="alert-wrap-icon" />
          <Alert.Content>
            <Alert.Description data-testid="alert-wrap-desc">
              This alert description intentionally wraps across multiple lines so we can verify the
              icon remains centered on the first line rather than drifting downward.
            </Alert.Description>
          </Alert.Content>
        </Alert.Root>
      </div>,
    );

    await expect.element(page.getByTestId('alert-multi-icon')).toBeVisible();

    const multiIcon = page.getByTestId('alert-multi-icon').element();
    const multiTitle = page.getByTestId('alert-multi-title').element();
    expect(Math.abs(getVerticalMid(multiIcon) - getVerticalMid(multiTitle))).toBeLessThanOrEqual(1);

    const wrapIcon = page.getByTestId('alert-wrap-icon').element();
    const wrapDesc = page.getByTestId('alert-wrap-desc').element();
    const descCapHeight = measureCapHeight(getComputedStyle(wrapDesc).fontSize);
    const firstLineMid = wrapDesc.getBoundingClientRect().top + descCapHeight / 2;

    expect(wrapDesc.getBoundingClientRect().height).toBeGreaterThan(descCapHeight * 2);
    expect(Math.abs(getVerticalMid(wrapIcon) - firstLineMid)).toBeLessThanOrEqual(1);
  });

  it('centers DescriptionList.Icon on the term cap-height while preserving dt/dd baseline alignment', async () => {
    if (!rootEl) throw new Error('Root not initialized');
    const root = createRoot(rootEl);
    root.render(
      <div style={{ width: '480px' }}>
        <DescriptionList.Root size="sm">
          <DescriptionList.Term
            data-testid="dl-term"
            icon={
              <Icon size="xs" data-testid="dl-icon">
                <SampleSvg />
              </Icon>
            }
          >
            Renewal Date
          </DescriptionList.Term>
          <DescriptionList.Description data-testid="dl-desc">
            November 1, 2026
          </DescriptionList.Description>
        </DescriptionList.Root>
      </div>,
    );

    await expect.element(page.getByTestId('dl-icon')).toBeVisible();

    const icon = page.getByTestId('dl-icon').element();
    const term = page.getByTestId('dl-term').element();
    const desc = page.getByTestId('dl-desc').element();

    expect(Math.abs(getVerticalMid(icon) - getVerticalMid(term))).toBeLessThanOrEqual(1);
    expect(
      Math.abs(term.getBoundingClientRect().bottom - desc.getBoundingClientRect().bottom),
    ).toBeLessThanOrEqual(1);
  });

  it('centers List.Icon on the first line for both single-line and wrapping List.Item content', async () => {
    if (!rootEl) throw new Error('Root not initialized');
    const root = createRoot(rootEl);
    root.render(
      <div style={{ width: '260px' }}>
        <List.Root variant="plain">
          <List.Item
            variant="icon"
            icon={
              <Icon size="xs" data-testid="list-single-icon">
                <SampleSvg />
              </Icon>
            }
          >
            <span data-testid="list-single-text">Single line item</span>
          </List.Item>
          <List.Item
            variant="icon"
            icon={
              <Icon size="xs" data-testid="list-wrap-icon">
                <SampleSvg />
              </Icon>
            }
          >
            <div data-testid="list-wrap-text">
              Multi line wrapping list item that spans multiple lines inside a narrow container
            </div>
          </List.Item>
        </List.Root>
      </div>,
    );

    await expect.element(page.getByTestId('list-single-icon')).toBeVisible();

    const singleIcon = page.getByTestId('list-single-icon').element();
    const singleContent = page.getByTestId('list-single-text').element().parentElement;
    if (!singleContent) throw new Error('Expected List.Content parent element');
    expect(
      Math.abs(getVerticalMid(singleIcon) - getVerticalMid(singleContent)),
    ).toBeLessThanOrEqual(1);

    const wrapIcon = page.getByTestId('list-wrap-icon').element();
    const wrapContent = page.getByTestId('list-wrap-text').element();
    const capHeight = measureCapHeight(getComputedStyle(wrapContent).fontSize);
    const firstLineMid = wrapContent.getBoundingClientRect().top + capHeight / 2;

    expect(wrapContent.getBoundingClientRect().height).toBeGreaterThan(capHeight * 2);
    expect(Math.abs(getVerticalMid(wrapIcon) - firstLineMid)).toBeLessThanOrEqual(1);
  });
});

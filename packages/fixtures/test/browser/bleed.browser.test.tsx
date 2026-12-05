import React from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { page } from 'vitest/browser';

import '../../../core/src/theme.css';
import { Bleed } from '../../../core/src/components/Bleed.js';
import { Container } from '../../../core/src/components/Container.js';
import { Flow } from '../../../core/src/components/Flow.js';

describe('Bleed & Container Browser Layout Tests', () => {
  let rootEl: HTMLDivElement | null = null;

  beforeEach(() => {
    rootEl = document.createElement('div');
    rootEl.id = 'root';
    document.body.style.margin = '0';
    document.body.appendChild(rootEl);
  });

  afterEach(async () => {
    await page.viewport(1280, 800);
    if (rootEl && rootEl.parentNode) {
      rootEl.parentNode.removeChild(rootEl);
    }
  });

  it('breaks out of Container bounds to match Container outer width without overflowing a parent column', async () => {
    if (!rootEl) throw new Error('Root not initialized');
    await page.viewport(1280, 800);

    const root = createRoot(rootEl);
    root.render(
      <div style={{ display: 'flex', width: '1200px' }}>
        <aside style={{ width: '240px', flexShrink: 0 }} data-testid="sidebar">
          Sidebar
        </aside>
        <main style={{ flex: 1, minWidth: 0 }} data-testid="main">
          <Container size="sm" padding="md" data-testid="container">
            <Flow>
              <Bleed as="header" contain data-testid="bleed-contained">
                <div data-testid="bleed-inner">Header content</div>
              </Bleed>
              <div data-testid="body-content">Body content</div>
              <Bleed data-testid="bleed-full">
                <div data-testid="bleed-full-inner">Edge to edge</div>
              </Bleed>
            </Flow>
          </Container>
        </main>
      </div>,
    );

    await expect.element(page.getByTestId('bleed-contained')).toBeVisible();

    const mainRect = page.getByTestId('main').element().getBoundingClientRect();
    const bleedContainedRect = page
      .getByTestId('bleed-contained')
      .element()
      .getBoundingClientRect();
    const bleedInnerRect = page.getByTestId('bleed-inner').element().getBoundingClientRect();
    const bodyRect = page.getByTestId('body-content').element().getBoundingClientRect();
    const bleedFullRect = page.getByTestId('bleed-full').element().getBoundingClientRect();
    const bleedFullInnerRect = page
      .getByTestId('bleed-full-inner')
      .element()
      .getBoundingClientRect();

    // Main column is 1200 - 240 = 960px wide, starting at x = 240
    expect(Math.round(mainRect.width)).toBe(960);
    expect(Math.round(mainRect.left)).toBe(240);

    // Bleed spans the full 960px main column without overlapping the sidebar
    expect(Math.round(bleedContainedRect.left)).toBe(Math.round(mainRect.left));
    expect(Math.round(bleedContainedRect.right)).toBe(Math.round(mainRect.right));
    expect(Math.round(bleedContainedRect.width)).toBe(960);

    // Bleed with contain={true} aligns its inner content pixel-for-pixel with Container's content column
    expect(Math.round(bleedInnerRect.left)).toBe(Math.round(bodyRect.left));
    expect(Math.round(bleedInnerRect.right)).toBe(Math.round(bodyRect.right));
    expect(Math.round(bleedInnerRect.width)).toBe(Math.round(bodyRect.width));

    // Bleed with contain={false} (default) stretches inner content edge-to-edge
    expect(Math.round(bleedFullRect.left)).toBe(Math.round(mainRect.left));
    expect(Math.round(bleedFullRect.width)).toBe(960);
    expect(Math.round(bleedFullInnerRect.left)).toBe(Math.round(mainRect.left));
    expect(Math.round(bleedFullInnerRect.width)).toBe(960);
  });

  it('supports partial breakout with size prop and size="full" Container', async () => {
    if (!rootEl) throw new Error('Root not initialized');
    await page.viewport(1400, 800);

    const root = createRoot(rootEl);
    root.render(
      <div style={{ width: '1400px' }}>
        <Container size="sm" padding="md">
          <Flow>
            <div data-testid="sm-body">Small body</div>
            <Bleed size="lg" contain data-testid="bleed-lg">
              <div data-testid="bleed-lg-inner">Aligned inside lg bleed</div>
            </Bleed>
          </Flow>
        </Container>
        <Container size="full" padding="lg">
          <Flow>
            <div data-testid="full-body">Full body</div>
            <Bleed contain data-testid="bleed-in-full">
              <div data-testid="bleed-in-full-inner">Aligned inside full container</div>
            </Bleed>
          </Flow>
        </Container>
      </div>,
    );

    await expect.element(page.getByTestId('bleed-lg')).toBeVisible();

    const smBodyRect = page.getByTestId('sm-body').element().getBoundingClientRect();
    const bleedLgRect = page.getByTestId('bleed-lg').element().getBoundingClientRect();
    const bleedLgInnerRect = page.getByTestId('bleed-lg-inner').element().getBoundingClientRect();

    // size="lg" is 1024px centered in 1400px -> left = (1400 - 1024) / 2 = 188px
    expect(Math.round(bleedLgRect.width)).toBe(1024);
    expect(Math.round(bleedLgRect.left)).toBe(188);
    // Inner content with contain={true} still aligns with Container size="sm"
    expect(Math.round(bleedLgInnerRect.left)).toBe(Math.round(smBodyRect.left));
    expect(Math.round(bleedLgInnerRect.width)).toBe(Math.round(smBodyRect.width));

    // Container size="full" padding="lg" (24px) + Bleed contain
    const fullBodyRect = page.getByTestId('full-body').element().getBoundingClientRect();
    const bleedInFullRect = page.getByTestId('bleed-in-full').element().getBoundingClientRect();
    const bleedInFullInnerRect = page
      .getByTestId('bleed-in-full-inner')
      .element()
      .getBoundingClientRect();

    expect(Math.round(bleedInFullRect.width)).toBe(1400);
    expect(Math.round(bleedInFullRect.left)).toBe(0);
    expect(Math.round(bleedInFullInnerRect.left)).toBe(Math.round(fullBodyRect.left));
    expect(Math.round(bleedInFullInnerRect.width)).toBe(Math.round(fullBodyRect.width));
  });

  it('preserves intrinsic width when Container is inside a shrink-to-fit flex child', async () => {
    if (!rootEl) throw new Error('Root not initialized');
    await page.viewport(1280, 800);

    const root = createRoot(rootEl);
    root.render(
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div data-testid="shrink-wrapper">
          <Container size="sm" padding="md" data-testid="shrink-container">
            <Bleed data-testid="shrink-bleed">
              <div>Content</div>
            </Bleed>
          </Container>
        </div>
      </div>,
    );

    await expect.element(page.getByTestId('shrink-bleed')).toBeVisible();

    const containerRect = page.getByTestId('shrink-container').element().getBoundingClientRect();
    const bleedRect = page.getByTestId('shrink-bleed').element().getBoundingClientRect();

    // Container size="sm" is 640px and must not collapse to 2 * padding (32px)
    expect(Math.round(containerRect.width)).toBe(640);
    expect(Math.round(bleedRect.width)).toBe(640);
  });
});

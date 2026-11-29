import React from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import '../../../core/src/theme.css';
import { CodeDisplayFixture } from '../../src/shared/CodeFixture.js';

describe('Code display mode browser behavior', () => {
  let container: HTMLDivElement | null = null;

  beforeEach(() => {
    container = document.createElement('div');
    container.id = 'root';
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
  });

  it('uses inline with cloned decorations by default and supports display="inline-block"', async () => {
    if (!container) throw new Error('Container not initialized');
    const root = createRoot(container);
    root.render(<CodeDisplayFixture />);

    const hostLocator = page.getByTestId('code-narrow-container');
    const defaultLocator = page.getByTestId('code-default');
    const inlineBlockLocator = page.getByTestId('code-inline-block');
    await expect.element(hostLocator).toBeVisible();
    await expect.element(defaultLocator).toBeVisible();
    await expect.element(inlineBlockLocator).toBeVisible();

    expect(window.getComputedStyle(hostLocator.element()).width).toBe('220px');

    const defaultEl = defaultLocator.element();
    const defaultStyle = window.getComputedStyle(defaultEl);
    expect(defaultStyle.display).toBe('inline');
    const decorationBreak =
      defaultStyle.getPropertyValue('box-decoration-break') ||
      defaultStyle.getPropertyValue('-webkit-box-decoration-break');
    expect(decorationBreak).toBe('clone');
    expect(defaultEl.getClientRects().length).toBeGreaterThan(1);

    const inlineBlockEl = inlineBlockLocator.element();
    const inlineBlockStyle = window.getComputedStyle(inlineBlockEl);
    expect(inlineBlockStyle.display).toBe('inline-block');
    expect(inlineBlockEl.getClientRects().length).toBe(1);
  });
});

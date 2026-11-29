import { style } from '@cumulo/css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import { Code } from '../../../core/src/components/Code.js';
import { Text } from '../../../core/src/components/Text.js';

import '../../../core/src/theme.css';

const narrowContainerStyle = style({
  width: '220px',
});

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

  it('uses inline-block by default and clones decorations across line fragments with display="inline"', async () => {
    if (!container) throw new Error('Container not initialized');
    const root = createRoot(container);
    root.render(
      <div className={narrowContainerStyle.className}>
        <Text>
          Default code:{' '}
          <Code data-testid="code-default">
            @cumulo/unplugin/vite --extract-css --inline-static-vars
          </Code>
        </Text>
        <Text>
          Inline code:{' '}
          <Code data-testid="code-inline" display="inline">
            @cumulo/unplugin/vite --extract-css --inline-static-vars
          </Code>
        </Text>
      </div>,
    );

    const defaultLocator = page.getByTestId('code-default');
    const inlineLocator = page.getByTestId('code-inline');
    await expect.element(defaultLocator).toBeVisible();
    await expect.element(inlineLocator).toBeVisible();

    const defaultEl = defaultLocator.element();
    const defaultStyle = window.getComputedStyle(defaultEl);
    expect(defaultStyle.display).toBe('inline-block');
    expect(defaultEl.getClientRects().length).toBe(1);

    const inlineEl = inlineLocator.element();
    const inlineStyle = window.getComputedStyle(inlineEl);
    expect(inlineStyle.display).toBe('inline');
    const decorationBreak =
      inlineStyle.getPropertyValue('box-decoration-break') ||
      inlineStyle.getPropertyValue('-webkit-box-decoration-break');
    expect(decorationBreak).toBe('clone');
    expect(inlineEl.getClientRects().length).toBeGreaterThan(1);
  });
});

import type { Spec } from '@json-render/react';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { generativeUiStore } from '../generative-ui/generativeUiStore';
import { GenerativeUiPlayground } from './GenerativeUiPlayground';

const SAMPLE_SPEC: Spec = {
  root: 'root',
  elements: {
    root: {
      type: 'Stack',
      props: { direction: 'column', gap: 'md' },
      children: ['title'],
    },
    title: {
      type: 'Heading',
      props: { text: 'Generated dashboard', level: 'h2' },
      children: [],
    },
  },
};

describe('GenerativeUiPlayground', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
    generativeUiStore.trigger.historyCleared();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    generativeUiStore.trigger.historyCleared();
  });

  it('renders cleanly through composeStarted, streamCompleted, and undo/redo without selector loops', () => {
    act(() => {
      root.render(<GenerativeUiPlayground />);
    });
    expect(container.textContent).toContain('Ready to compose');

    act(() => {
      generativeUiStore.trigger.composeStarted({
        prompt: 'Build a metrics dashboard',
        label: 'Metrics',
        clearPrompt: true,
      });
    });
    expect(container.textContent).toContain('Base prompt · Metrics');
    expect(container.textContent).toContain('Build a metrics dashboard');

    act(() => {
      generativeUiStore.trigger.streamCompleted({ rawSpec: SAMPLE_SPEC });
    });
    expect(container.textContent).toContain('Generated dashboard');

    act(() => {
      generativeUiStore.trigger.undo();
    });
    expect(container.textContent).toContain('Ready to compose');

    act(() => {
      generativeUiStore.trigger.redo();
    });
    expect(container.textContent).toContain('Generated dashboard');
  });
});

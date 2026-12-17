import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function blobStream(this: Blob): ReadableStream<Uint8Array<ArrayBuffer>> {
  return new ReadableStream({
    start: async (controller): Promise<void> => {
      const buffer = await this.arrayBuffer();
      controller.enqueue(new Uint8Array(buffer));
      controller.close();
    },
  });
}

vi.hoisted(() => {
  if (typeof Blob !== 'undefined' && typeof Blob.prototype.stream !== 'function') {
    Blob.prototype.stream = blobStream;
  }
});

import { PropsTable, type DocgenData } from './PropsTable';

describe('PropsTable', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('renders mapped-union props as a Shiki-highlighted union type with an expandable highlighted popover', async () => {
    const formatted =
      'ResponsiveValue<"baseline" | "center" | "end" | "start" | "stretch"> = {\n  initial?: "baseline" | "center" | "end" | "start" | "stretch";\n  sm?: "baseline" | "center" | "end" | "start" | "stretch";\n  md?: "baseline" | "center" | "end" | "start" | "stretch";\n}';
    const data: DocgenData = {
      name: 'Stack',
      props: {
        align: {
          name: 'align',
          required: false,
          defaultValue: { value: 'stretch' },
          description: 'Cross-axis alignment.',
          type: {
            name: 'ResponsiveValue<"baseline" | "center" | "end" | "start" | "stretch", DefaultBreakpointKey> | undefined',
            expanded: {
              kind: 'mapped-union',
              alias: 'ResponsiveValue',
              values: ['"baseline"', '"center"', '"end"', '"start"', '"stretch"'],
              valueType: '"baseline" | "center" | "end" | "start" | "stretch"',
              keys: ['initial', 'sm', 'md', 'lg', 'xl', '2xl'],
              formatted,
            },
          },
        },
      },
    };

    const element = await PropsTable({ data });
    act(() => {
      root.render(element);
    });

    // Main type cell renders union values, a `|` separator, and a code-formatted trigger
    const typeCell = container.querySelectorAll('tbody tr td')[1];
    if (!typeCell) {
      throw new Error('Expected type table cell');
    }
    const inlineCodes = Array.from(typeCell.querySelectorAll('code')).filter(
      (el) => el.closest('pre') === null && el.closest('button') === null,
    );
    expect(inlineCodes.map((el) => el.textContent)).toEqual([
      '"baseline" | "center" | "end" | "start" | "stretch"',
      '|',
    ]);
    expect(inlineCodes[0]?.querySelectorAll('span').length).toBeGreaterThan(1);

    const trigger = container.querySelector(
      'button[aria-label="Inspect ResponsiveValue type definition"]',
    );
    if (!(trigger instanceof HTMLButtonElement)) {
      throw new Error('Expected ResponsiveValue popover trigger button');
    }

    const triggerCode = trigger.querySelector('code');
    expect(triggerCode?.textContent).toBe('ResponsiveValue');
    expect(triggerCode?.querySelectorAll('span').length).toBeGreaterThan(0);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      trigger.click();
    });

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const popoverId = trigger.getAttribute('aria-controls');
    if (!popoverId) {
      throw new Error('Expected trigger to have aria-controls');
    }

    const popoverEl = document.getElementById(popoverId);
    if (!popoverEl) {
      throw new Error('Expected popover content element to exist');
    }

    expect(popoverEl.getAttribute('data-state')).toBe('open');
    const preCode = popoverEl.querySelector('pre code');
    expect(preCode?.textContent).toBe(formatted);
    expect(preCode?.querySelectorAll('span').length).toBeGreaterThan(1);
  });

  it('renders enum unions as a single highlighted type expression and expands aliased/object types', async () => {
    const data: DocgenData = {
      name: 'ThemeToggle',
      props: {
        variant: {
          name: 'variant',
          required: false,
          description: 'Visual style.',
          type: {
            name: 'enum',
            raw: '"x" | "y" | undefined',
            value: [{ value: '"x"' }, { value: '"y"' }, { value: 'undefined' }],
          },
        },
        iconMap: {
          name: 'iconMap',
          required: false,
          description: 'Custom icons per color mode.',
          type: {
            name: 'Partial<Record<ColorMode, ReactNode>> | undefined',
            expanded: {
              kind: 'object',
              formatted: '{\n  dark?: ReactNode;\n  light?: ReactNode;\n  system?: ReactNode;\n}',
            },
          },
        },
        simple: {
          name: 'simple',
          required: false,
          description: 'A simple boolean prop.',
          type: {
            name: 'boolean | undefined',
          },
        },
      },
    };

    const element = await PropsTable({ data });
    act(() => {
      root.render(element);
    });

    const rows = container.querySelectorAll('tbody tr');
    const variantTypeCell = rows[0]?.querySelectorAll('td')[1];
    const variantCodes = variantTypeCell?.querySelectorAll('code');
    expect(variantCodes).toHaveLength(1);
    expect(variantCodes?.[0]?.textContent).toBe('"x" | "y"');
    expect(variantCodes?.[0]?.querySelectorAll('span').length).toBeGreaterThan(1);

    // Simple prop does not render a popover trigger
    expect(container.textContent).toContain('boolean');
    expect(container.querySelectorAll('button')).toHaveLength(1);

    const trigger = container.querySelector(
      'button[aria-label="Inspect expanded type for Partial<Record<ColorMode, ReactNode>>"]',
    );
    if (!(trigger instanceof HTMLButtonElement)) {
      throw new Error('Expected expanded type trigger button');
    }

    act(() => {
      trigger.click();
    });

    const popoverId = trigger.getAttribute('aria-controls');
    if (!popoverId) {
      throw new Error('Expected trigger to have aria-controls');
    }

    const popoverEl = document.getElementById(popoverId);
    if (!popoverEl) {
      throw new Error('Expected popover content element to exist');
    }

    expect(popoverEl.getAttribute('data-state')).toBe('open');
    const preCode = popoverEl.querySelector('pre code');
    expect(preCode?.textContent).toBe(
      '{\n  dark?: ReactNode;\n  light?: ReactNode;\n  system?: ReactNode;\n}',
    );
    expect(preCode?.querySelectorAll('span').length).toBeGreaterThan(1);
  });
});

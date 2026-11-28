import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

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

  it('renders mapped-union ResponsiveValue props with inline literal chips and an expandable popover', () => {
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
              keys: ['2xl', 'initial', 'lg', 'md', 'sm', 'xl'],
              formatted:
                'type Value = "baseline" | "center" | "end" | "start" | "stretch";\n\nValue | {\n  "2xl"?: Value;\n  initial?: Value;\n  lg?: Value;\n  md?: Value;\n  sm?: Value;\n  xl?: Value;\n}',
            },
          },
        },
      },
    };

    act(() => {
      root.render(<PropsTable data={data} />);
    });

    // Scalar literals remain scannable inline
    const inlineCodes = Array.from(container.querySelectorAll('td code')).map(
      (el) => el.textContent,
    );
    for (const val of ['baseline', 'center', 'end', 'start', 'stretch']) {
      expect(inlineCodes).toContain(val);
    }

    const trigger = container.querySelector(
      'button[aria-label="Inspect ResponsiveValue type definition"]',
    );
    if (!(trigger instanceof HTMLButtonElement)) {
      throw new Error('Expected ResponsiveValue popover trigger button');
    }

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
    const codeText = popoverEl.querySelector('pre')?.textContent ?? '';
    expect(codeText).toContain('type Value = "baseline" | "center" | "end" | "start" | "stretch";');

    // Keys are ordered in ascending breakpoint order inside Cumulo docs
    const initialIdx = codeText.indexOf('initial?: Value;');
    const smIdx = codeText.indexOf('sm?: Value;');
    const mdIdx = codeText.indexOf('md?: Value;');
    const lgIdx = codeText.indexOf('lg?: Value;');
    const xlIdx = codeText.indexOf('xl?: Value;');
    const xxlIdx = codeText.indexOf('"2xl"?: Value;');
    expect(initialIdx).toBeGreaterThan(-1);
    expect(initialIdx).toBeLessThan(smIdx);
    expect(smIdx).toBeLessThan(mdIdx);
    expect(mdIdx).toBeLessThan(lgIdx);
    expect(lgIdx).toBeLessThan(xlIdx);
    expect(xlIdx).toBeLessThan(xxlIdx);
  });

  it('renders expanded popovers for non-responsive aliased and object types', () => {
    const data: DocgenData = {
      name: 'ThemeToggle',
      props: {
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

    act(() => {
      root.render(<PropsTable data={data} />);
    });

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
    expect(popoverEl.querySelector('pre')?.textContent).toBe(
      '{\n  dark?: ReactNode;\n  light?: ReactNode;\n  system?: ReactNode;\n}',
    );
  });
});

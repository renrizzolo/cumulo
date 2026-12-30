import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';

import * as ButtonGroup from '../src/components/ButtonGroup.js';
import { createButtonGroup } from '../src/components/ButtonGroup.js';

describe('ButtonGroup Component', () => {
  it('renders button group and items with proper roles and initial pressed state', () => {
    const { container } = render(
      <ButtonGroup.Root defaultValue="opt1">
        <ButtonGroup.Item value="opt1">Option 1</ButtonGroup.Item>
        <ButtonGroup.Item value="opt2">Option 2</ButtonGroup.Item>
      </ButtonGroup.Root>,
    );

    expect(container.firstChild).toHaveAttribute('data-orientation', 'horizontal');

    const opt1 = screen.getByRole('button', { name: 'Option 1' });
    const opt2 = screen.getByRole('button', { name: 'Option 2' });

    expect(opt1).toHaveAttribute('aria-pressed', 'true');
    expect(opt1).toHaveAttribute('data-state', 'active');
    expect(opt2).toHaveAttribute('aria-pressed', 'false');
    expect(opt2).toHaveAttribute('data-state', 'inactive');
  });

  it('changes selected state on click and fires onValueChange', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    render(
      <ButtonGroup.Root defaultValue="opt1" onValueChange={onValueChange}>
        <ButtonGroup.Item value="opt1">Option 1</ButtonGroup.Item>
        <ButtonGroup.Item value="opt2">Option 2</ButtonGroup.Item>
      </ButtonGroup.Root>,
    );

    const opt2 = screen.getByRole('button', { name: 'Option 2' });
    await user.click(opt2);

    expect(onValueChange).toHaveBeenCalledWith('opt2');
    expect(opt2).toHaveAttribute('aria-pressed', 'true');
    expect(opt2).toHaveAttribute('data-state', 'active');

    const opt1 = screen.getByRole('button', { name: 'Option 1' });
    expect(opt1).toHaveAttribute('aria-pressed', 'false');
  });

  it('respects disabled state on items', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    render(
      <ButtonGroup.Root defaultValue="opt1" onValueChange={onValueChange}>
        <ButtonGroup.Item value="opt1">Option 1</ButtonGroup.Item>
        <ButtonGroup.Item value="opt2" disabled>
          Option 2
        </ButtonGroup.Item>
      </ButtonGroup.Root>,
    );

    const opt2 = screen.getByRole('button', { name: 'Option 2' });
    expect(opt2).toBeDisabled();

    await user.click(opt2);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('supports controlled value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    const { rerender } = render(
      <ButtonGroup.Root value="opt1" onValueChange={onValueChange}>
        <ButtonGroup.Item value="opt1">Option 1</ButtonGroup.Item>
        <ButtonGroup.Item value="opt2">Option 2</ButtonGroup.Item>
      </ButtonGroup.Root>,
    );

    const opt1 = screen.getByRole('button', { name: 'Option 1' });
    const opt2 = screen.getByRole('button', { name: 'Option 2' });

    expect(opt1).toHaveAttribute('aria-pressed', 'true');
    expect(opt2).toHaveAttribute('aria-pressed', 'false');

    await user.click(opt2);
    expect(onValueChange).toHaveBeenCalledWith('opt2');

    rerender(
      <ButtonGroup.Root value="opt2" onValueChange={onValueChange}>
        <ButtonGroup.Item value="opt1">Option 1</ButtonGroup.Item>
        <ButtonGroup.Item value="opt2">Option 2</ButtonGroup.Item>
      </ButtonGroup.Root>,
    );

    expect(opt1).toHaveAttribute('aria-pressed', 'false');
    expect(opt2).toHaveAttribute('aria-pressed', 'true');
  });

  it('supports strictly typed createButtonGroup / ButtonGroup.create factory', async () => {
    const user = userEvent.setup();
    type ViewMode = 'list' | 'grid' | 'board';
    const ViewButtonGroup = createButtonGroup<ViewMode>();
    const onValueChange = vi.fn<(value: ViewMode) => void>();

    render(
      <ViewButtonGroup.Root defaultValue="list" onValueChange={onValueChange}>
        <ViewButtonGroup.Item value="list">List</ViewButtonGroup.Item>
        <ViewButtonGroup.Item value="grid">Grid</ViewButtonGroup.Item>
        <ViewButtonGroup.Item value="board">Board</ViewButtonGroup.Item>
      </ViewButtonGroup.Root>,
    );

    await user.click(screen.getByRole('button', { name: 'Grid' }));
    expect(onValueChange).toHaveBeenCalledWith('grid');
  });

  it('manages declarative roving tabIndex and arrow-key navigation skipping disabled items', () => {
    render(
      <ButtonGroup.Root defaultValue="opt2">
        <ButtonGroup.Item value="opt1">Option 1</ButtonGroup.Item>
        <ButtonGroup.Item value="opt2">Option 2</ButtonGroup.Item>
        <ButtonGroup.Item value="opt3" disabled>
          Option 3
        </ButtonGroup.Item>
        <ButtonGroup.Item value="opt4">Option 4</ButtonGroup.Item>
      </ButtonGroup.Root>,
    );

    const opt1 = screen.getByRole('button', { name: 'Option 1' });
    const opt2 = screen.getByRole('button', { name: 'Option 2' });
    const opt3 = screen.getByRole('button', { name: 'Option 3' });
    const opt4 = screen.getByRole('button', { name: 'Option 4' });

    expect(opt1).toHaveAttribute('tabindex', '-1');
    expect(opt2).toHaveAttribute('tabindex', '0');
    expect(opt3).toHaveAttribute('tabindex', '-1');
    expect(opt4).toHaveAttribute('tabindex', '-1');

    opt2.focus();
    fireEvent.keyDown(opt2, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(opt4);
    expect(opt4).toHaveAttribute('tabindex', '0');
    expect(opt2).toHaveAttribute('tabindex', '-1');

    fireEvent.keyDown(opt4, { key: 'Home' });
    expect(document.activeElement).toBe(opt1);
    expect(opt1).toHaveAttribute('tabindex', '0');
  });

  it('preserves initial selected tabIndex before roving refs register and shifts tabIndex when active item becomes disabled', () => {
    const initialTabIndices: Record<string, string | null> = {};

    const { rerender } = render(
      <ButtonGroup.Root defaultValue="opt2">
        <ButtonGroup.Item
          value="opt1"
          ref={(el) => {
            if (el && !('opt1' in initialTabIndices)) {
              initialTabIndices.opt1 = el.getAttribute('tabindex');
            }
          }}
        >
          Option 1
        </ButtonGroup.Item>
        <ButtonGroup.Item
          value="opt2"
          ref={(el) => {
            if (el && !('opt2' in initialTabIndices)) {
              initialTabIndices.opt2 = el.getAttribute('tabindex');
            }
          }}
        >
          Option 2
        </ButtonGroup.Item>
      </ButtonGroup.Root>,
    );

    expect(initialTabIndices).toEqual({ opt1: '-1', opt2: '0' });
    expect(screen.getByRole('button', { name: 'Option 2' })).toHaveAttribute('tabindex', '0');

    rerender(
      <ButtonGroup.Root defaultValue="opt2">
        <ButtonGroup.Item value="opt1">Option 1</ButtonGroup.Item>
        <ButtonGroup.Item value="opt2" disabled>
          Option 2
        </ButtonGroup.Item>
      </ButtonGroup.Root>,
    );

    expect(screen.getByRole('button', { name: 'Option 2' })).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('button', { name: 'Option 1' })).toHaveAttribute('tabindex', '0');
  });
});

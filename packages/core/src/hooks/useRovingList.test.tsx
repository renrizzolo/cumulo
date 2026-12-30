import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React, { useCallback } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useRovingList } from './useRovingList.js';

afterEach(cleanup);

interface TestItem {
  id: string;
  label: string;
  disabled?: boolean;
}

function TestList({
  items,
  orientation = 'vertical',
  loop = true,
  typeahead = false,
  fallbackActiveId,
  onNavigate,
}: {
  items: readonly TestItem[];
  orientation?: 'vertical' | 'horizontal' | 'both';
  loop?: boolean;
  typeahead?: boolean;
  fallbackActiveId?: string | null;
  onNavigate?: (id: string, element: HTMLElement) => void;
}) {
  const { activeId, setActiveId, registerItem, handleKeyDown, focusFirst, focusLast } =
    useRovingList({
      orientation,
      loop,
      typeahead,
      fallbackActiveId,
      onNavigate,
    });

  return (
    <div>
      <button type="button" onClick={() => focusFirst()}>
        Focus first
      </button>
      <button type="button" onClick={() => focusLast()}>
        Focus last
      </button>
      <div role="menu" tabIndex={-1} onKeyDown={handleKeyDown}>
        {items.map((item) => (
          <TestListItem
            key={item.id}
            item={item}
            isActive={activeId === item.id}
            onFocus={() => setActiveId(item.id)}
            registerItem={registerItem}
          />
        ))}
      </div>
    </div>
  );
}

function TestListItem({
  item,
  isActive,
  onFocus,
  registerItem,
}: {
  item: TestItem;
  isActive: boolean;
  onFocus: () => void;
  registerItem: (entry: { id: string; element: HTMLElement; disabled?: boolean }) => () => void;
}) {
  const ref = useCallback(
    (element: HTMLButtonElement | null): (() => void) | void => {
      if (!element) return;
      return registerItem({ id: item.id, element, disabled: item.disabled });
    },
    [item.disabled, item.id, registerItem],
  );

  return (
    <button
      ref={ref}
      type="button"
      role="menuitem"
      disabled={item.disabled}
      tabIndex={item.disabled ? -1 : isActive ? 0 : -1}
      onFocus={onFocus}
    >
      {item.label}
    </button>
  );
}

describe('useRovingList', () => {
  it('assigns declarative roving tabIndex, navigates with arrows/Home/End, and skips disabled items', () => {
    const onNavigate = vi.fn();
    render(
      <TestList
        items={[
          { id: 'a', label: 'Alpha' },
          { id: 'b', label: 'Beta', disabled: true },
          { id: 'c', label: 'Gamma' },
          { id: 'd', label: 'Delta' },
        ]}
        onNavigate={onNavigate}
      />,
    );

    const alpha = screen.getByRole('menuitem', { name: 'Alpha' });
    const beta = screen.getByRole('menuitem', { name: 'Beta' });
    const gamma = screen.getByRole('menuitem', { name: 'Gamma' });
    const delta = screen.getByRole('menuitem', { name: 'Delta' });

    expect(alpha).toHaveAttribute('tabindex', '0');
    expect(beta).toHaveAttribute('tabindex', '-1');
    expect(gamma).toHaveAttribute('tabindex', '-1');
    expect(delta).toHaveAttribute('tabindex', '-1');

    alpha.focus();
    fireEvent.keyDown(alpha, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(gamma);
    expect(gamma).toHaveAttribute('tabindex', '0');
    expect(alpha).toHaveAttribute('tabindex', '-1');
    expect(onNavigate).toHaveBeenCalledWith('c', gamma);

    fireEvent.keyDown(gamma, { key: 'End' });
    expect(document.activeElement).toBe(delta);

    fireEvent.keyDown(delta, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(alpha);

    fireEvent.keyDown(alpha, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(delta);

    fireEvent.keyDown(delta, { key: 'Home' });
    expect(document.activeElement).toBe(alpha);
  });

  it('supports typeahead matching and resets buffer after timeout', () => {
    vi.useFakeTimers();
    try {
      render(
        <TestList
          typeahead
          items={[
            { id: 'a', label: 'Apple' },
            { id: 'b', label: 'Apricot' },
            { id: 'c', label: 'Banana' },
          ]}
        />,
      );

      const apple = screen.getByRole('menuitem', { name: 'Apple' });
      const apricot = screen.getByRole('menuitem', { name: 'Apricot' });
      const banana = screen.getByRole('menuitem', { name: 'Banana' });

      apple.focus();
      fireEvent.keyDown(apple, { key: 'b' });
      expect(document.activeElement).toBe(banana);

      vi.advanceTimersByTime(550);
      fireEvent.keyDown(banana, { key: 'a' });
      expect(document.activeElement).toBe(apple);

      fireEvent.keyDown(apple, { key: 'p' });
      fireEvent.keyDown(apple, { key: 'r' });
      expect(document.activeElement).toBe(apricot);
    } finally {
      vi.useRealTimers();
    }
  });

  it('supports focusFirst, focusLast, and horizontal orientation', () => {
    render(
      <TestList
        orientation="horizontal"
        loop={false}
        items={[
          { id: 'a', label: 'One', disabled: true },
          { id: 'b', label: 'Two' },
          { id: 'c', label: 'Three' },
        ]}
      />,
    );

    const two = screen.getByRole('menuitem', { name: 'Two' });
    const three = screen.getByRole('menuitem', { name: 'Three' });

    fireEvent.click(screen.getByRole('button', { name: 'Focus last' }));
    expect(document.activeElement).toBe(three);

    // loop={false} stays on last item
    fireEvent.keyDown(three, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(three);

    fireEvent.keyDown(three, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(two);

    fireEvent.click(screen.getByRole('button', { name: 'Focus first' }));
    expect(document.activeElement).toBe(two);
  });

  it('supports empty-string fallbackActiveId and syncs when fallbackActiveId changes externally', () => {
    const items: readonly TestItem[] = [
      { id: 'first', label: 'First' },
      { id: '', label: 'Empty' },
      { id: 'third', label: 'Third' },
    ];
    const { rerender } = render(<TestList items={items} fallbackActiveId="" />);

    const first = screen.getByRole('menuitem', { name: 'First' });
    const empty = screen.getByRole('menuitem', { name: 'Empty' });
    const third = screen.getByRole('menuitem', { name: 'Third' });

    expect(first).toHaveAttribute('tabindex', '-1');
    expect(empty).toHaveAttribute('tabindex', '0');
    expect(third).toHaveAttribute('tabindex', '-1');

    // User moves focus manually to First
    empty.focus();
    fireEvent.keyDown(empty, { key: 'ArrowUp' });
    expect(first).toHaveAttribute('tabindex', '0');

    // External fallbackActiveId change resets tab stop to the newly selected item
    rerender(<TestList items={items} fallbackActiveId="third" />);
    expect(first).toHaveAttribute('tabindex', '-1');
    expect(third).toHaveAttribute('tabindex', '0');
  });

  it('skips hidden, aria-hidden, and inert items during keyboard and programmatic navigation', () => {
    render(
      <TestList
        items={[
          { id: 'a', label: 'Alpha' },
          { id: 'b', label: 'Beta' },
          { id: 'c', label: 'Gamma' },
          { id: 'd', label: 'Delta' },
        ]}
      />,
    );

    const alpha = screen.getByRole('menuitem', { name: 'Alpha' });
    const beta = screen.getByRole('menuitem', { name: 'Beta' });
    const gamma = screen.getByRole('menuitem', { name: 'Gamma' });
    const delta = screen.getByRole('menuitem', { name: 'Delta' });

    beta.style.display = 'none';
    gamma.setAttribute('aria-hidden', 'true');
    delta.setAttribute('inert', '');

    alpha.focus();
    fireEvent.keyDown(alpha, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(alpha);

    delta.removeAttribute('inert');
    fireEvent.keyDown(alpha, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(delta);

    fireEvent.click(screen.getByRole('button', { name: 'Focus last' }));
    expect(document.activeElement).toBe(delta);
  });
});

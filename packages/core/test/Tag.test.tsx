import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import * as Tag from '../src/components/Tag.js';

function assertNoNestedButtons(container: HTMLElement): void {
  const buttons = container.querySelectorAll('button');
  buttons.forEach((button) => {
    expect(button.querySelector('button')).toBeNull();
  });
}

function OrphanTagConsumer(): React.JSX.Element {
  Tag.useTagGroup();
  return <span />;
}

function DynamicTags(): React.JSX.Element {
  const [items, setItems] = React.useState(['alpha', 'beta', 'gamma']);
  return (
    <>
      <Tag.Group
        aria-label="Dynamic tags"
        onRemove={(removed) => setItems((prev) => prev.filter((item) => item !== removed))}
      >
        {items.map((item) => (
          <Tag.Item key={item} value={item} removable>
            {item}
          </Tag.Item>
        ))}
      </Tag.Group>
      <button type="button" onClick={() => setItems((prev) => [...prev, 'delta'])}>
        Add delta
      </button>
    </>
  );
}

describe('Tag and TagGroup', () => {
  it('renders a standalone static Tag.Item with optional icon', () => {
    render(<Tag.Item icon={<svg data-testid="tag-icon" />}>TypeScript</Tag.Item>);

    expect(screen.getByText('TypeScript')).toBeInTheDocument();
    expect(screen.getByTestId('tag-icon')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('supports standalone removable Tag.Item via click, Backspace, and Delete', async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();

    render(
      <Tag.Item removable onRemove={onRemove}>
        React
      </Tag.Item>,
    );

    const removeButton = screen.getByRole('button', { name: 'Remove React' });
    await user.click(removeButton);
    expect(onRemove).toHaveBeenCalledTimes(1);

    removeButton.focus();
    await user.keyboard('{Backspace}');
    expect(onRemove).toHaveBeenCalledTimes(2);

    await user.keyboard('{Delete}');
    expect(onRemove).toHaveBeenCalledTimes(3);
  });

  it('derives accessible remove labels and honors removeLabel override', () => {
    render(
      <>
        <Tag.Item removable>Alpha</Tag.Item>
        <Tag.Item removable removeLabel="Dismiss beta tag">
          Beta
        </Tag.Item>
        <Tag.Item removable>
          <span>Complex</span>
        </Tag.Item>
      </>,
    );

    expect(screen.getByRole('button', { name: 'Remove Alpha' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dismiss beta tag' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove tag' })).toBeInTheDocument();
  });

  it('supports standalone selectable Tag.Item in uncontrolled and controlled modes', async () => {
    const user = userEvent.setup();
    const onSelectedChange = vi.fn();

    const { rerender } = render(
      <Tag.Item defaultSelected={false} onSelectedChange={onSelectedChange}>
        Filters
      </Tag.Item>,
    );

    const button = screen.getByRole('button', { name: 'Filters' });
    expect(button).toHaveAttribute('aria-pressed', 'false');

    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(onSelectedChange).toHaveBeenCalledWith(true);

    onSelectedChange.mockClear();
    rerender(
      <Tag.Item selected={false} onSelectedChange={onSelectedChange}>
        Filters
      </Tag.Item>,
    );
    expect(button).toHaveAttribute('aria-pressed', 'false');

    await user.click(button);
    expect(onSelectedChange).toHaveBeenCalledWith(true);
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('never nests a button inside a button when selectable and removable', async () => {
    const user = userEvent.setup();
    const onSelectedChange = vi.fn();
    const onRemove = vi.fn();

    const { container } = render(
      <Tag.Item
        value="css"
        defaultSelected={false}
        onSelectedChange={onSelectedChange}
        removable
        onRemove={onRemove}
      >
        CSS
      </Tag.Item>,
    );

    assertNoNestedButtons(container);

    const selectButton = screen.getByRole('button', { name: 'CSS' });
    const removeButton = screen.getByRole('button', { name: 'Remove CSS' });

    await user.click(removeButton);
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onSelectedChange).not.toHaveBeenCalled();

    selectButton.focus();
    await user.keyboard('{Backspace}');
    expect(onRemove).toHaveBeenCalledTimes(2);
    expect(onSelectedChange).not.toHaveBeenCalled();
  });

  it('supports Tag.Group single selection (uncontrolled toggle and switch)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();

    render(
      <Tag.Group
        aria-label="Category"
        selectionMode="single"
        defaultValue="ui"
        onValueChange={onValueChange}
      >
        <Tag.Item value="ui">UI</Tag.Item>
        <Tag.Item value="api">API</Tag.Item>
        <Tag.Item value="docs">Docs</Tag.Item>
      </Tag.Group>,
    );

    const group = screen.getByRole('group', { name: 'Category' });
    expect(group).toBeInTheDocument();

    const ui = screen.getByRole('button', { name: 'UI' });
    const api = screen.getByRole('button', { name: 'API' });

    expect(ui).toHaveAttribute('aria-pressed', 'true');
    expect(api).toHaveAttribute('aria-pressed', 'false');

    await user.click(api);
    expect(onValueChange).toHaveBeenCalledWith('api');
    expect(ui).toHaveAttribute('aria-pressed', 'false');
    expect(api).toHaveAttribute('aria-pressed', 'true');

    await user.click(api);
    expect(onValueChange).toHaveBeenCalledWith('');
    expect(api).toHaveAttribute('aria-pressed', 'false');
  });

  it('supports Tag.Group single selection in controlled mode', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();

    const { rerender } = render(
      <Tag.Group selectionMode="single" value="ui" onValueChange={onValueChange}>
        <Tag.Item value="ui">UI</Tag.Item>
        <Tag.Item value="api">API</Tag.Item>
      </Tag.Group>,
    );

    const ui = screen.getByRole('button', { name: 'UI' });
    const api = screen.getByRole('button', { name: 'API' });

    await user.click(api);
    expect(onValueChange).toHaveBeenCalledWith('api');
    expect(ui).toHaveAttribute('aria-pressed', 'true');
    expect(api).toHaveAttribute('aria-pressed', 'false');

    rerender(
      <Tag.Group selectionMode="single" value="api" onValueChange={onValueChange}>
        <Tag.Item value="ui">UI</Tag.Item>
        <Tag.Item value="api">API</Tag.Item>
      </Tag.Group>,
    );
    expect(ui).toHaveAttribute('aria-pressed', 'false');
    expect(api).toHaveAttribute('aria-pressed', 'true');
  });

  it('supports Tag.Group multiple selection in uncontrolled and controlled modes', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string[]) => void>();

    const { rerender } = render(
      <Tag.Group selectionMode="multiple" defaultValue={['a']} onValueChange={onValueChange}>
        <Tag.Item value="a">A</Tag.Item>
        <Tag.Item value="b">B</Tag.Item>
        <Tag.Item value="c">C</Tag.Item>
      </Tag.Group>,
    );

    const a = screen.getByRole('button', { name: 'A' });
    const b = screen.getByRole('button', { name: 'B' });

    expect(a).toHaveAttribute('aria-pressed', 'true');
    expect(b).toHaveAttribute('aria-pressed', 'false');

    await user.click(b);
    expect(onValueChange).toHaveBeenLastCalledWith(['a', 'b']);
    expect(a).toHaveAttribute('aria-pressed', 'true');
    expect(b).toHaveAttribute('aria-pressed', 'true');

    await user.click(a);
    expect(onValueChange).toHaveBeenLastCalledWith(['b']);
    expect(a).toHaveAttribute('aria-pressed', 'false');
    expect(b).toHaveAttribute('aria-pressed', 'true');

    onValueChange.mockClear();
    rerender(
      <Tag.Group selectionMode="multiple" value={['c']} onValueChange={onValueChange}>
        <Tag.Item value="a">A</Tag.Item>
        <Tag.Item value="b">B</Tag.Item>
        <Tag.Item value="c">C</Tag.Item>
      </Tag.Group>,
    );

    const c = screen.getByRole('button', { name: 'C' });
    expect(c).toHaveAttribute('aria-pressed', 'true');
    await user.click(b);
    expect(onValueChange).toHaveBeenCalledWith(['c', 'b']);
    expect(b).toHaveAttribute('aria-pressed', 'false');
  });

  it('calls both per-item onRemove and group onRemove(value) without nesting buttons', async () => {
    const user = userEvent.setup();
    const onGroupRemove = vi.fn();
    const onItemRemove = vi.fn();

    const { container } = render(
      <Tag.Group selectionMode="multiple" defaultValue={['react']} onRemove={onGroupRemove}>
        <Tag.Item value="react" removable onRemove={onItemRemove}>
          React
        </Tag.Item>
        <Tag.Item value="vue" removable>
          Vue
        </Tag.Item>
      </Tag.Group>,
    );

    assertNoNestedButtons(container);

    await user.click(screen.getByRole('button', { name: 'Remove React' }));
    expect(onItemRemove).toHaveBeenCalledTimes(1);
    expect(onGroupRemove).toHaveBeenCalledWith('react');

    await user.click(screen.getByRole('button', { name: 'Remove Vue' }));
    expect(onGroupRemove).toHaveBeenCalledWith('vue');
  });

  it('guards selection and removal when group or item is disabled', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string[]) => void>();
    const onGroupRemove = vi.fn();
    const onItemRemove = vi.fn();

    const { rerender } = render(
      <Tag.Group selectionMode="multiple" onValueChange={onValueChange} onRemove={onGroupRemove}>
        <Tag.Item value="locked" disabled removable onRemove={onItemRemove}>
          Locked
        </Tag.Item>
        <Tag.Item value="open" removable>
          Open
        </Tag.Item>
      </Tag.Group>,
    );

    const lockedSelect = screen.getByRole('button', { name: 'Locked' });
    const lockedRemove = screen.getByRole('button', { name: 'Remove Locked' });
    expect(lockedSelect).toBeDisabled();
    expect(lockedRemove).toBeDisabled();

    await user.click(lockedSelect);
    await user.click(lockedRemove);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onItemRemove).not.toHaveBeenCalled();
    expect(onGroupRemove).not.toHaveBeenCalled();

    rerender(
      <Tag.Group
        selectionMode="multiple"
        disabled
        onValueChange={onValueChange}
        onRemove={onGroupRemove}
      >
        <Tag.Item value="open" removable onRemove={onItemRemove}>
          Open
        </Tag.Item>
      </Tag.Group>,
    );

    const openSelect = screen.getByRole('button', { name: 'Open' });
    const openRemove = screen.getByRole('button', { name: 'Remove Open' });
    expect(openSelect).toBeDisabled();
    expect(openRemove).toBeDisabled();

    await user.click(openSelect);
    await user.click(openRemove);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onItemRemove).not.toHaveBeenCalled();
    expect(onGroupRemove).not.toHaveBeenCalled();
  });

  it('supports horizontal roving arrow-key navigation inside Tag.Group', async () => {
    const user = userEvent.setup();

    render(
      <Tag.Group selectionMode="single" aria-label="Skills">
        <Tag.Item value="js">JS</Tag.Item>
        <Tag.Item value="ts">TS</Tag.Item>
        <Tag.Item value="css">CSS</Tag.Item>
      </Tag.Group>,
    );

    const js = screen.getByRole('button', { name: 'JS' });
    const ts = screen.getByRole('button', { name: 'TS' });
    const css = screen.getByRole('button', { name: 'CSS' });

    expect(js).toHaveAttribute('tabindex', '0');
    expect(ts).toHaveAttribute('tabindex', '-1');
    expect(css).toHaveAttribute('tabindex', '-1');

    await user.tab();
    expect(js).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(ts).toHaveFocus();
    expect(ts).toHaveAttribute('tabindex', '0');
    expect(js).toHaveAttribute('tabindex', '-1');

    await user.keyboard('{End}');
    expect(css).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(js).toHaveFocus();

    await user.keyboard('{ArrowLeft}');
    expect(css).toHaveFocus();

    await user.keyboard('{Home}');
    expect(js).toHaveFocus();
  });

  it('restores roving tabIndex and moves focus when removing or adding tags', async () => {
    const user = userEvent.setup();

    render(<DynamicTags />);

    const removeAlpha = screen.getByRole('button', { name: 'Remove alpha' });
    const removeBeta = screen.getByRole('button', { name: 'Remove beta' });
    const removeGamma = screen.getByRole('button', { name: 'Remove gamma' });

    expect(removeAlpha).toHaveAttribute('tabindex', '0');
    expect(removeBeta).toHaveAttribute('tabindex', '-1');
    expect(removeGamma).toHaveAttribute('tabindex', '-1');

    // Removing the first focused tag moves focus and tabindex="0" to the next tag
    await user.tab();
    expect(removeAlpha).toHaveFocus();
    await user.keyboard('{Backspace}');
    expect(screen.queryByRole('button', { name: 'Remove alpha' })).not.toBeInTheDocument();
    expect(removeBeta).toHaveFocus();
    expect(removeBeta).toHaveAttribute('tabindex', '0');
    expect(removeGamma).toHaveAttribute('tabindex', '-1');

    // Arrow navigation across remove buttons in selectionMode="none"
    await user.keyboard('{ArrowRight}');
    expect(removeGamma).toHaveFocus();
    expect(removeGamma).toHaveAttribute('tabindex', '0');
    expect(removeBeta).toHaveAttribute('tabindex', '-1');

    // Removing the last focused tag moves focus and tabindex="0" to the previous tag
    await user.keyboard('{Delete}');
    expect(screen.queryByRole('button', { name: 'Remove gamma' })).not.toBeInTheDocument();
    expect(removeBeta).toHaveFocus();
    expect(removeBeta).toHaveAttribute('tabindex', '0');

    // Appending a new tag keeps exactly one tabIndex="0" button in the group
    await user.click(screen.getByRole('button', { name: 'Add delta' }));
    const removeDelta = screen.getByRole('button', { name: 'Remove delta' });
    expect(removeBeta).toHaveAttribute('tabindex', '0');
    expect(removeDelta).toHaveAttribute('tabindex', '-1');
  });

  it('prunes removed tags from uncontrolled Tag.Group selection state', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string[]) => void>();

    function RemovableSelectableTags(): React.JSX.Element {
      const [items, setItems] = React.useState(['react', 'vue', 'svelte']);
      return (
        <Tag.Group
          aria-label="Frameworks"
          selectionMode="multiple"
          defaultValue={['react']}
          onValueChange={onValueChange}
          onRemove={(removed) => setItems((prev) => prev.filter((item) => item !== removed))}
        >
          {items.map((item) => (
            <Tag.Item key={item} value={item} removable>
              {item}
            </Tag.Item>
          ))}
        </Tag.Group>
      );
    }

    render(<RemovableSelectableTags />);

    await user.click(screen.getByRole('button', { name: 'Remove react' }));
    expect(onValueChange).toHaveBeenLastCalledWith([]);

    await user.click(screen.getByRole('button', { name: 'vue' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['vue']);
  });

  it('invokes Tag.Item onSelectedChange on deselect inside a selectable Tag.Group', async () => {
    const user = userEvent.setup();
    const onItemSelectedChange = vi.fn<(selected: boolean) => void>();

    render(
      <Tag.Group selectionMode="single" defaultValue="ui" aria-label="Topics">
        <Tag.Item value="ui" onSelectedChange={onItemSelectedChange}>
          UI
        </Tag.Item>
        <Tag.Item value="api">API</Tag.Item>
      </Tag.Group>,
    );

    const ui = screen.getByRole('button', { name: 'UI' });
    expect(ui).toHaveAttribute('aria-pressed', 'true');

    await user.click(ui);
    expect(ui).toHaveAttribute('aria-pressed', 'false');
    expect(onItemSelectedChange).toHaveBeenCalledWith(false);

    await user.click(ui);
    expect(ui).toHaveAttribute('aria-pressed', 'true');
    expect(onItemSelectedChange).toHaveBeenLastCalledWith(true);
  });

  it('throws when useTagGroup is called outside Tag.Group', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => render(<OrphanTagConsumer />)).toThrow(
        'useTagGroup must be used within a Tag.Group',
      );
    } finally {
      consoleError.mockRestore();
    }
  });
});

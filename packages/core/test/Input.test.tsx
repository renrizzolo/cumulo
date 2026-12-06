import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as Field from '../src/components/Field.js';
import { Input } from '../src/components/Input.js';

afterEach(() => {
  cleanup();
});

describe('Input component', () => {
  it('renders without crashing', () => {
    render(<Input placeholder="Search" />);
    expect(screen.getByPlaceholderText('Search')).toBeInTheDocument();
  });

  it('handles user typing in controlled mode', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    function ControlledInput() {
      const [val, setVal] = useState('');
      return (
        <Input
          aria-label="Username"
          value={val}
          onChange={(e) => {
            setVal(e.target.value);
            handleChange(e.target.value);
          }}
        />
      );
    }

    render(<ControlledInput />);
    const input = screen.getByRole('textbox', { name: 'Username' });

    await user.type(input, 'testuser');
    expect(input).toHaveValue('testuser');
    expect(handleChange).toHaveBeenCalledTimes(8);
  });

  it('invokes onValueChange with updated string values alongside onChange', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    const onChange = vi.fn();

    render(<Input aria-label="Email" onChange={onChange} onValueChange={onValueChange} />);

    const input = screen.getByRole('textbox', { name: 'Email' });
    await user.type(input, 'hi');

    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onValueChange).toHaveBeenNthCalledWith(1, 'h');
    expect(onValueChange).toHaveBeenNthCalledWith(2, 'hi');
  });

  it('invokes onValueChange when rendered with adornments and inside Field.Input', async () => {
    const user = userEvent.setup();
    const adornedChange = vi.fn<(value: string) => void>();
    const fieldChange = vi.fn<(value: string) => void>();
    const fieldNativeChange = vi.fn();

    render(
      <>
        <Input aria-label="Filter" leading={<span>@</span>} onValueChange={adornedChange} />
        <Field.Root>
          <Field.Label>Project name</Field.Label>
          <Field.Input onChange={fieldNativeChange} onValueChange={fieldChange} />
        </Field.Root>
      </>,
    );

    await user.type(screen.getByRole('textbox', { name: 'Filter' }), 'ab');
    expect(adornedChange).toHaveBeenLastCalledWith('ab');

    await user.type(screen.getByRole('textbox', { name: 'Project name' }), 'ui');
    expect(fieldNativeChange).toHaveBeenCalledTimes(2);
    expect(fieldChange).toHaveBeenNthCalledWith(1, 'u');
    expect(fieldChange).toHaveBeenNthCalledWith(2, 'ui');
  });

  it('prevents typing when disabled', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(<Input aria-label="Disabled Input" disabled onChange={handleChange} />);

    const input = screen.getByRole('textbox', { name: 'Disabled Input' });
    expect(input).toBeDisabled();

    await user.type(input, 'hello');
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('renders leading and trailing adornments while preserving input behavior', async () => {
    const user = userEvent.setup();
    render(
      <Input
        aria-label="Search"
        leading={<span data-testid="leading-icon">icon</span>}
        trailing={<button type="button">Clear</button>}
      />,
    );

    expect(screen.getByTestId('leading-icon')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear' })).toBeInTheDocument();

    const input = screen.getByRole('textbox', { name: 'Search' });
    await user.type(input, 'query');
    expect(input).toHaveValue('query');
  });
});

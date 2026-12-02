import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';

import * as Field from '../src/components/Field.js';
import { Textarea } from '../src/components/Textarea.js';

afterEach(() => {
  cleanup();
});

describe('Textarea Component', () => {
  it('renders a textarea with default variants', () => {
    render(<Textarea aria-label="Bio" placeholder="Tell us about yourself" />);
    const textarea = screen.getByRole('textbox', { name: 'Bio' });

    expect(textarea).toBeInTheDocument();
    expect(textarea).toHaveAttribute('placeholder', 'Tell us about yourself');
  });

  it('handles user typing', async () => {
    const user = userEvent.setup();
    render(<Textarea aria-label="Feedback" />);

    const textarea = screen.getByRole('textbox', { name: 'Feedback' });
    await user.type(textarea, 'Great product!');

    expect(textarea).toHaveValue('Great product!');
  });

  it('invokes onValueChange with updated string values alongside onChange', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onValueChange = vi.fn<(value: string) => void>();

    render(<Textarea aria-label="Notes" onChange={onChange} onValueChange={onValueChange} />);

    const textarea = screen.getByRole('textbox', { name: 'Notes' });
    await user.type(textarea, 'ok');

    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onValueChange).toHaveBeenNthCalledWith(1, 'o');
    expect(onValueChange).toHaveBeenNthCalledWith(2, 'ok');
  });

  it('forwards onValueChange through Field.Textarea alongside onChange', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onValueChange = vi.fn<(value: string) => void>();

    render(
      <Field.Root>
        <Field.Label>Summary</Field.Label>
        <Field.Textarea onChange={onChange} onValueChange={onValueChange} />
      </Field.Root>,
    );

    const textarea = screen.getByRole('textbox', { name: 'Summary' });
    await user.type(textarea, 'go');

    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onValueChange).toHaveBeenNthCalledWith(1, 'g');
    expect(onValueChange).toHaveBeenNthCalledWith(2, 'go');
  });

  it('integrates seamlessly with Field compound component and registers ids', () => {
    render(
      <Field.Root isInvalid>
        <Field.Label>Comments</Field.Label>
        <Field.Textarea />
        <Field.Description>Max 500 characters</Field.Description>
        <Field.Error>Comment is required</Field.Error>
      </Field.Root>,
    );

    const textarea = screen.getByRole('textbox', { name: 'Comments' });
    expect(textarea).toBeInvalid();
    expect(textarea.getAttribute('aria-describedby')).toBeDefined();
  });
});

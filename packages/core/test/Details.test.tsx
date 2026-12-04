import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import { Details } from '../src/components/Details.js';

describe('Details', () => {
  it('renders native details and summary elements closed by default', () => {
    render(
      <Details summary="How does billing work?">
        <p>Billed monthly.</p>
      </Details>,
    );

    const summary = screen.getByText('How does billing work?').closest('summary');
    if (!(summary instanceof HTMLElement)) {
      throw new Error('Expected summary element');
    }
    const details = summary.closest('details');
    if (!(details instanceof HTMLDetailsElement)) {
      throw new Error('Expected details element');
    }

    expect(details.open).toBe(false);
    expect(screen.getByText('Billed monthly.')).toBeInTheDocument();
  });

  it('respects defaultOpen and updates open state on toggle', () => {
    const onOpenChange = vi.fn();
    render(
      <Details summary="FAQ item" defaultOpen onOpenChange={onOpenChange}>
        <p>Answer text</p>
      </Details>,
    );

    const details = screen.getByText('FAQ item').closest('details');
    if (!(details instanceof HTMLDetailsElement)) {
      throw new Error('Expected details element');
    }

    expect(details.open).toBe(true);

    details.open = false;
    fireEvent(details, new Event('toggle'));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(details.open).toBe(false);
  });

  it('supports controlled open state and forwards name and trailing content', () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <Details
        summary="Accordion item"
        trailing={<span>3</span>}
        name="faq-group"
        open={false}
        onOpenChange={onOpenChange}
      >
        <p>Body</p>
      </Details>,
    );

    const details = screen.getByText('Accordion item').closest('details');
    if (!(details instanceof HTMLDetailsElement)) {
      throw new Error('Expected details element');
    }

    expect(details).toHaveAttribute('name', 'faq-group');
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(details.open).toBe(false);

    rerender(
      <Details
        summary="Accordion item"
        trailing={<span>3</span>}
        name="faq-group"
        open={true}
        onOpenChange={onOpenChange}
      >
        <p>Body</p>
      </Details>,
    );

    expect(details.open).toBe(true);
  });
});

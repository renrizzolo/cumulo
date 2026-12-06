import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { Progress } from '../src/components/Progress.js';

afterEach(() => {
  cleanup();
});

describe('Progress component', () => {
  it('renders a progressbar with determinate ARIA attributes and loading state', () => {
    render(<Progress value={42} max={100} label="Upload progress" valueText="42% uploaded" />);

    const bar = screen.getByRole('progressbar', { name: 'Upload progress' });
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(bar).toHaveAttribute('aria-valuenow', '42');
    expect(bar).toHaveAttribute('aria-valuetext', '42% uploaded');
    expect(bar).toHaveAttribute('data-state', 'loading');
  });

  it('marks data-state as complete when value reaches or exceeds max', () => {
    const { rerender } = render(<Progress value={100} label="Sync" />);
    const bar = screen.getByRole('progressbar', { name: 'Sync' });
    expect(bar).toHaveAttribute('aria-valuenow', '100');
    expect(bar).toHaveAttribute('data-state', 'complete');

    rerender(<Progress value={150} max={50} label="Sync" />);
    expect(bar).toHaveAttribute('aria-valuemax', '50');
    expect(bar).toHaveAttribute('aria-valuenow', '50');
    expect(bar).toHaveAttribute('data-state', 'complete');
  });

  it('clamps values below zero and falls back to max 100 for non-positive max', () => {
    const { rerender } = render(<Progress value={-20} max={50} label="Quota" />);
    const bar = screen.getByRole('progressbar', { name: 'Quota' });
    expect(bar).toHaveAttribute('aria-valuenow', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '50');
    expect(bar).toHaveAttribute('data-state', 'loading');

    rerender(<Progress value={30} max={0} label="Quota" />);
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(bar).toHaveAttribute('aria-valuenow', '30');

    rerender(<Progress value={30} max={-10} label="Quota" />);
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(bar).toHaveAttribute('aria-valuenow', '30');
  });

  it('omits aria-valuenow and sets indeterminate state when value is omitted, null, or NaN', () => {
    const { rerender } = render(<Progress label="Loading" />);
    const bar = screen.getByRole('progressbar', { name: 'Loading' });
    expect(bar).not.toHaveAttribute('aria-valuenow');
    expect(bar).toHaveAttribute('data-state', 'indeterminate');

    rerender(<Progress value={null} label="Loading" />);
    expect(bar).not.toHaveAttribute('aria-valuenow');
    expect(bar).toHaveAttribute('data-state', 'indeterminate');

    rerender(<Progress value={Number.NaN} label="Loading" />);
    expect(bar).not.toHaveAttribute('aria-valuenow');
    expect(bar).toHaveAttribute('data-state', 'indeterminate');
  });

  it('prefers explicit aria-label over label prop', () => {
    render(<Progress value={25} label="Fallback label" aria-label="Primary label" />);
    expect(screen.getByRole('progressbar', { name: 'Primary label' })).toBeInTheDocument();
  });
});

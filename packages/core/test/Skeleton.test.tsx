import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { Skeleton } from '../src/components/Skeleton.js';

afterEach(() => {
  cleanup();
});

describe('Skeleton component', () => {
  it('renders without crashing and hides from assistive technology', () => {
    render(<Skeleton data-testid="skeleton" />);

    const element = screen.getByTestId('skeleton');
    expect(element).toBeInTheDocument();
    expect(element).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders multiple stacked lines when variant is text and lines > 1', () => {
    render(<Skeleton data-testid="skeleton-lines" variant="text" lines={3} />);

    const container = screen.getByTestId('skeleton-lines');
    expect(container).toHaveAttribute('aria-hidden', 'true');
    expect(container.children).toHaveLength(3);
  });

  it('renders a single placeholder when variant is not text or lines is 1', () => {
    const { rerender } = render(
      <Skeleton data-testid="skeleton-single" variant="rect" lines={4} />,
    );
    expect(screen.getByTestId('skeleton-single').children).toHaveLength(0);

    rerender(<Skeleton data-testid="skeleton-single" variant="text" lines={1} />);
    expect(screen.getByTestId('skeleton-single').children).toHaveLength(0);
  });
});

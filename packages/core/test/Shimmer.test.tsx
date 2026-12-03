import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { Shimmer } from '../src/components/Shimmer.js';

afterEach(() => {
  cleanup();
});

describe('Shimmer component', () => {
  it('renders as aria-hidden when active', () => {
    render(<Shimmer data-testid="shimmer" />);

    const element = screen.getByTestId('shimmer');
    expect(element).toBeInTheDocument();
    expect(element).toHaveAttribute('aria-hidden', 'true');
  });

  it('does not render when active is false', () => {
    render(<Shimmer data-testid="shimmer" active={false} />);

    expect(screen.queryByTestId('shimmer')).not.toBeInTheDocument();
  });

  it('toggles visibility when active changes', () => {
    const { rerender } = render(<Shimmer data-testid="shimmer" active={false} />);
    expect(screen.queryByTestId('shimmer')).not.toBeInTheDocument();

    rerender(<Shimmer data-testid="shimmer" active />);
    expect(screen.getByTestId('shimmer')).toBeInTheDocument();
  });
});

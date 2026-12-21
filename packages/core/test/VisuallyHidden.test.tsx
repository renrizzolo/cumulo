import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { VisuallyHidden } from '../src/components/VisuallyHidden.js';

describe('VisuallyHidden', () => {
  it('renders content accessible to screen readers', () => {
    render(<VisuallyHidden>Additional context</VisuallyHidden>);
    expect(screen.getByText('Additional context')).toBeInTheDocument();
  });

  it('supports focusable skip-link children', () => {
    render(
      <VisuallyHidden focusable>
        <a href="#main">Skip to main content</a>
      </VisuallyHidden>,
    );
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toBeInTheDocument();
  });
});

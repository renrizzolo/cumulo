import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { Bleed } from '../src/components/Bleed.js';
import { Container } from '../src/components/Container.js';

afterEach(() => {
  cleanup();
});

describe('Bleed Component', () => {
  it('renders without crashing inside Container', () => {
    render(
      <Container size="md">
        <Bleed>
          <p>Full-bleed content</p>
        </Bleed>
      </Container>,
    );
    expect(screen.getByText('Full-bleed content')).toBeInTheDocument();
  });

  it('renders the specified polymorphic element with as prop', () => {
    render(
      <Bleed as="header" data-testid="bleed-header">
        <h1>Header</h1>
      </Bleed>,
    );

    const el = screen.getByTestId('bleed-header');
    expect(el.tagName).toBe('HEADER');
  });

  it('accepts size and contain variants including responsive objects', () => {
    render(
      <Container size="md" padding={{ initial: 'sm', md: 'lg' }}>
        <Bleed size={{ initial: 'full', lg: 'xl' }} contain={{ initial: false, md: true }}>
          <span>Responsive bleed</span>
        </Bleed>
      </Container>,
    );

    expect(screen.getByText('Responsive bleed')).toBeInTheDocument();
  });
});

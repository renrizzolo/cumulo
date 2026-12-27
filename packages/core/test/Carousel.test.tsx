import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as Carousel from '../src/components/Carousel.js';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderBasicCarousel(props?: Partial<Carousel.CarouselRootProps>) {
  return render(
    <Carousel.Root aria-label="Featured items" {...props}>
      <Carousel.Prev />
      <Carousel.Next />
      <Carousel.Viewport>
        <Carousel.Slide>Slide One</Carousel.Slide>
        <Carousel.Slide>Slide Two</Carousel.Slide>
        <Carousel.Slide>Slide Three</Carousel.Slide>
      </Carousel.Viewport>
      <Carousel.Indicators />
    </Carousel.Root>,
  );
}

function ControlledCarousel({
  initialIndex = 0,
  loop = false,
}: {
  initialIndex?: number;
  loop?: boolean;
}) {
  const [index, setIndex] = useState(initialIndex);
  return (
    <div>
      <output data-testid="controlled-index">{index}</output>
      <Carousel.Root
        aria-label="Controlled gallery"
        activeIndex={index}
        onActiveIndexChange={setIndex}
        loop={loop}
      >
        <Carousel.Prev />
        <Carousel.Next />
        <Carousel.Viewport>
          <Carousel.Slide>First</Carousel.Slide>
          <Carousel.Slide>Second</Carousel.Slide>
          <Carousel.Slide>Third</Carousel.Slide>
        </Carousel.Viewport>
        <Carousel.Indicators />
      </Carousel.Root>
    </div>
  );
}

describe('Carousel', () => {
  it('renders region and slide ARIA semantics with dynamic labels', () => {
    renderBasicCarousel();

    const region = screen.getByRole('region', { name: 'Featured items' });
    expect(region).toHaveAttribute('aria-roledescription', 'carousel');

    const viewport = screen.getByRole('group', { name: 'Slides' });
    expect(viewport).toHaveAttribute('tabindex', '0');

    const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
    expect(slides).toHaveLength(3);
    expect(slides[0]).toHaveAttribute('aria-roledescription', 'slide');
    expect(slides[0]).toHaveAttribute('aria-label', '1 of 3');
    expect(slides[1]).toHaveAttribute('aria-roledescription', 'slide');
    expect(slides[1]).toHaveAttribute('aria-label', '2 of 3');
    expect(slides[2]).toHaveAttribute('aria-roledescription', 'slide');
    expect(slides[2]).toHaveAttribute('aria-label', '3 of 3');
  });

  it('navigates with Prev/Next controls and wraps continuously when loop is enabled', async () => {
    const user = userEvent.setup();
    renderBasicCarousel({ loop: true });

    const prevButton = screen.getByRole('button', { name: 'Previous slide' });
    const nextButton = screen.getByRole('button', { name: 'Next slide' });
    const dot1 = screen.getByRole('button', { name: 'Go to slide 1' });
    const dot2 = screen.getByRole('button', { name: 'Go to slide 2' });
    const dot3 = screen.getByRole('button', { name: 'Go to slide 3' });

    expect(prevButton).not.toBeDisabled();
    expect(nextButton).not.toBeDisabled();
    expect(dot1).toHaveAttribute('aria-current', 'true');

    // Wrap backward from slide 1 to slide 3
    await user.click(prevButton);
    expect(dot3).toHaveAttribute('aria-current', 'true');
    expect(dot1).not.toHaveAttribute('aria-current');

    // Wrap forward from slide 3 to slide 1
    await user.click(nextButton);
    expect(dot1).toHaveAttribute('aria-current', 'true');

    await user.click(nextButton);
    expect(dot2).toHaveAttribute('aria-current', 'true');
  });

  it('disables controls at ends in finite mode and redirects focus to the opposite control', async () => {
    const user = userEvent.setup();
    renderBasicCarousel({ loop: false, defaultActiveIndex: 1 });

    const prevButton = screen.getByRole('button', { name: 'Previous slide' });
    const nextButton = screen.getByRole('button', { name: 'Next slide' });

    expect(prevButton).not.toBeDisabled();
    expect(nextButton).not.toBeDisabled();

    // Activate Prev from slide 2 -> hits start (index 0), Prev disables, focus moves to Next
    await user.click(prevButton);
    expect(prevButton).toBeDisabled();
    expect(nextButton).not.toBeDisabled();
    expect(document.activeElement).toBe(nextButton);

    // Move to slide 2, then slide 3 -> hits end (index 2), Next disables, focus moves to Prev
    await user.click(nextButton);
    expect(nextButton).not.toBeDisabled();
    await user.click(nextButton);
    expect(nextButton).toBeDisabled();
    expect(prevButton).not.toBeDisabled();
    expect(document.activeElement).toBe(prevButton);
  });

  it('jumps directly to the chosen slide when clicking an indicator button', async () => {
    const user = userEvent.setup();
    renderBasicCarousel({ loop: true });

    const dot1 = screen.getByRole('button', { name: 'Go to slide 1' });
    const dot3 = screen.getByRole('button', { name: 'Go to slide 3' });

    expect(dot1).toHaveAttribute('aria-current', 'true');
    await user.click(dot3);

    expect(dot3).toHaveAttribute('aria-current', 'true');
    expect(dot1).not.toHaveAttribute('aria-current');
  });

  it('keeps the live status region silent on initial mount and announces after navigation settles', async () => {
    const user = userEvent.setup();
    renderBasicCarousel({ defaultActiveIndex: 0 });

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('');

    await user.click(screen.getByRole('button', { name: 'Next slide' }));

    await waitFor(() => {
      expect(status).toHaveTextContent('Slide 2 of 3');
    });

    await user.click(screen.getByRole('button', { name: 'Go to slide 3' }));

    await waitFor(() => {
      expect(status).toHaveTextContent('Slide 3 of 3');
    });
  });

  it('supports controlled and uncontrolled active index modes', async () => {
    const user = userEvent.setup();
    const onActiveIndexChange = vi.fn();
    renderBasicCarousel({
      defaultActiveIndex: 2,
      loop: false,
      onActiveIndexChange,
    });

    expect(screen.getByRole('button', { name: 'Go to slide 3' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Next slide' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Previous slide' }));
    expect(onActiveIndexChange).toHaveBeenCalledWith(1);
    expect(screen.getByRole('button', { name: 'Go to slide 2' })).toHaveAttribute(
      'aria-current',
      'true',
    );

    cleanup();

    render(<ControlledCarousel initialIndex={0} loop={false} />);
    expect(screen.getByTestId('controlled-index')).toHaveTextContent('0');
    await user.click(screen.getByRole('button', { name: 'Next slide' }));
    expect(screen.getByTestId('controlled-index')).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: 'Go to slide 2' })).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  it('supports vertical orientation semantics', () => {
    renderBasicCarousel({ orientation: 'vertical' });

    const region = screen.getByRole('region', { name: 'Featured items' });
    const viewport = screen.getByRole('group', { name: 'Slides' });
    const indicatorsNav = screen.getByRole('navigation', { name: 'Choose a slide' });

    expect(region).toHaveAttribute('data-orientation', 'vertical');
    expect(viewport).toHaveAttribute('data-orientation', 'vertical');
    expect(indicatorsNav).toHaveAttribute('data-orientation', 'vertical');
  });

  it('does not loop when fewer than 3 slides are present', () => {
    render(
      <Carousel.Root aria-label="Two slides" loop>
        <Carousel.Prev />
        <Carousel.Next />
        <Carousel.Viewport>
          <Carousel.Slide>Only A</Carousel.Slide>
          <Carousel.Slide>Only B</Carousel.Slide>
        </Carousel.Viewport>
        <Carousel.Indicators />
      </Carousel.Root>,
    );

    const prevButton = screen.getByRole('button', { name: 'Previous slide' });
    const nextButton = screen.getByRole('button', { name: 'Next slide' });
    const viewport = screen.getByRole('group', { name: 'Slides' });

    expect(viewport).not.toHaveAttribute('data-loop');
    expect(prevButton).toBeDisabled();
    expect(nextButton).not.toBeDisabled();
  });

  it('handles native scrollend event to settle announcements immediately', () => {
    vi.useFakeTimers();
    const originalHasScrollEnd = 'onscrollend' in window;
    if (!originalHasScrollEnd) {
      Object.defineProperty(window, 'onscrollend', {
        value: null,
        configurable: true,
      });
    }

    try {
      renderBasicCarousel();
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const status = screen.getByRole('status');
      const nextButton = screen.getByRole('button', { name: 'Next slide' });

      fireEvent.click(nextButton);
      fireEvent(viewport, new Event('scrollend'));
      expect(status).toHaveTextContent('Slide 2 of 3');
    } finally {
      if (!originalHasScrollEnd) {
        Reflect.deleteProperty(window, 'onscrollend');
      }
    }
  });
});

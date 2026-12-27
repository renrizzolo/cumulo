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

const SLIDE_WIDTH = 600;

function getVisualOrder(currentRaw: string, count: number): number[] {
  const domOrder = Array.from({ length: count }, (_, i) => i);
  if (count < 3 || !currentRaw || currentRaw === 'initial') {
    return domOrder;
  }
  const current = Number(currentRaw);
  const parkLast = current === 0;
  const parkFirst = current === count - 1;
  const head: number[] = [];
  const middle: number[] = [];
  const tail: number[] = [];
  for (const idx of domOrder) {
    if (idx === count - 1 && parkLast) {
      head.push(idx);
    } else if (idx === 0 && parkFirst) {
      tail.push(idx);
    } else {
      middle.push(idx);
    }
  }
  return [...head, ...middle, ...tail];
}

function makeRect(left: number, width: number): DOMRect {
  return {
    x: left,
    y: 0,
    left,
    top: 0,
    right: left + width,
    bottom: 200,
    width,
    height: 200,
    toJSON: () => ({}),
  };
}

function setupLoopingCarouselMock(viewport: HTMLDivElement, slides: readonly Element[]) {
  let scrollLeft = 0;
  const scrollBySpy = vi.fn((_options?: ScrollToOptions | number) => {});

  Object.defineProperty(viewport, 'scrollLeft', {
    configurable: true,
    get: () => scrollLeft,
    set: (value: number) => {
      scrollLeft = value;
    },
  });

  Object.defineProperty(viewport, 'scrollBy', {
    configurable: true,
    value: scrollBySpy,
  });

  vi.spyOn(viewport, 'getBoundingClientRect').mockImplementation(() => makeRect(0, SLIDE_WIDTH));

  slides.forEach((slide, domIndex) => {
    vi.spyOn(slide, 'getBoundingClientRect').mockImplementation(() => {
      const order = getVisualOrder(
        viewport.style.getPropertyValue('--carousel-current'),
        slides.length,
      );
      const visualIndex = order.indexOf(domIndex);
      return makeRect(visualIndex * SLIDE_WIDTH - scrollLeft, SLIDE_WIDTH);
    });
  });

  return {
    getScrollLeft: () => scrollLeft,
    setScrollLeft: (value: number) => {
      scrollLeft = value;
    },
    scrollBySpy,
  };
}

function renderFourSlideLoopingCarousel() {
  return render(
    <Carousel.Root aria-label="Looping gallery" loop>
      <Carousel.Prev />
      <Carousel.Next />
      <Carousel.Viewport>
        <Carousel.Slide>Slide One</Carousel.Slide>
        <Carousel.Slide>Slide Two</Carousel.Slide>
        <Carousel.Slide>Slide Three</Carousel.Slide>
        <Carousel.Slide>Slide Four</Carousel.Slide>
      </Carousel.Viewport>
      <Carousel.Indicators />
    </Carousel.Root>,
  );
}

describe('Carousel looping indicators (measurable layout)', () => {
  it('ignores stale scrollend at origin, settles on Slide 2, and keeps Next responsive', () => {
    const originalHasScrollEnd = 'onscrollend' in window;
    if (!originalHasScrollEnd) {
      Object.defineProperty(window, 'onscrollend', {
        value: null,
        configurable: true,
      });
    }

    try {
      renderFourSlideLoopingCarousel();
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
      const mock = setupLoopingCarouselMock(viewport, slides);

      // Simulate mount state: slide 3 parked before slide 0, so slide 0 rests at 600px.
      viewport.style.setProperty('--carousel-current', '0');
      mock.setScrollLeft(SLIDE_WIDTH);

      const dot2 = screen.getByRole('button', { name: 'Go to slide 2' });
      const nextButton = screen.getByRole('button', { name: 'Next slide' });
      const status = screen.getByRole('status');

      fireEvent.click(dot2);
      // Unparked to DOM order, anchored on slide 0 -> scrollLeft jumped to 0, then scrolled +600 to slide 1.
      expect(viewport.style.getPropertyValue('--carousel-current')).toBe('initial');
      expect(mock.getScrollLeft()).toBe(0);
      expect(mock.scrollBySpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ left: SLIDE_WIDTH }),
      );

      // Stale scrollend fired at origin (0px) must be ignored.
      fireEvent(viewport, new Event('scrollend'));
      expect(viewport.style.getPropertyValue('--carousel-current')).toBe('initial');
      expect(status).toHaveTextContent('');

      // Real scrollend arrives at Slide 2 (600px in DOM order) — must NOT be dropped.
      mock.setScrollLeft(SLIDE_WIDTH);
      fireEvent(viewport, new Event('scrollend'));

      expect(dot2).toHaveAttribute('aria-current', 'true');
      expect(viewport.style.getPropertyValue('--carousel-current')).toBe('1');
      expect(status).toHaveTextContent('Slide 2 of 4');
      // Index 1 stays in DOM order [0, 1, 2, 3] so slide 1 remains at 600px.
      expect(mock.getScrollLeft()).toBe(SLIDE_WIDTH);

      // Next remains responsive and targets Slide 3 (+600px from 600px).
      mock.scrollBySpy.mockClear();
      fireEvent.click(nextButton);
      expect(mock.scrollBySpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ left: SLIDE_WIDTH }),
      );
      expect(screen.getByRole('button', { name: 'Go to slide 3' })).toHaveAttribute(
        'aria-current',
        'true',
      );
    } finally {
      if (!originalHasScrollEnd) {
        Reflect.deleteProperty(window, 'onscrollend');
      }
    }
  });

  it('does not re-park early when tapping Indicator 4 from Slide 1 and settles cleanly at Slide 4', () => {
    const originalHasScrollEnd = 'onscrollend' in window;
    if (!originalHasScrollEnd) {
      Object.defineProperty(window, 'onscrollend', {
        value: null,
        configurable: true,
      });
    }

    try {
      renderFourSlideLoopingCarousel();
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
      const mock = setupLoopingCarouselMock(viewport, slides);

      // Start on Slide 0 parked at 600px.
      viewport.style.setProperty('--carousel-current', '0');
      mock.setScrollLeft(SLIDE_WIDTH);

      const dot4 = screen.getByRole('button', { name: 'Go to slide 4' });
      const status = screen.getByRole('status');

      fireEvent.click(dot4);
      expect(viewport.style.getPropertyValue('--carousel-current')).toBe('initial');
      expect(mock.getScrollLeft()).toBe(0);
      expect(mock.scrollBySpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ left: SLIDE_WIDTH * 3 }),
      );

      // Stale scrollend from compensating jump to 0 must NOT re-park early.
      fireEvent(viewport, new Event('scrollend'));
      expect(viewport.style.getPropertyValue('--carousel-current')).toBe('initial');
      expect(status).toHaveTextContent('');

      // Real scrollend arrives at Slide 4 (1800px in DOM order).
      mock.setScrollLeft(SLIDE_WIDTH * 3);
      fireEvent(viewport, new Event('scrollend'));

      expect(dot4).toHaveAttribute('aria-current', 'true');
      expect(viewport.style.getPropertyValue('--carousel-current')).toBe('3');
      expect(status).toHaveTextContent('Slide 4 of 4');
      // Re-parked with slide 0 at end -> visual order [1, 2, 3, 0], slide 3 compensated to 1200px.
      expect(mock.getScrollLeft()).toBe(SLIDE_WIDTH * 2);
    } finally {
      if (!originalHasScrollEnd) {
        Reflect.deleteProperty(window, 'onscrollend');
      }
    }
  });

  it('scrolls forward on every step when spamming Next 5 times without intermediate scrollend', () => {
    const originalHasScrollEnd = 'onscrollend' in window;
    if (!originalHasScrollEnd) {
      Object.defineProperty(window, 'onscrollend', {
        value: null,
        configurable: true,
      });
    }

    try {
      renderFourSlideLoopingCarousel();
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
      const mock = setupLoopingCarouselMock(viewport, slides);

      viewport.style.setProperty('--carousel-current', '0');
      mock.setScrollLeft(SLIDE_WIDTH);

      const nextButton = screen.getByRole('button', { name: 'Next slide' });
      const status = screen.getByRole('status');

      for (let i = 0; i < 5; i += 1) {
        fireEvent.click(nextButton);
      }

      const deltas = mock.scrollBySpy.mock.calls.map(([arg]) => {
        if (
          typeof arg === 'object' &&
          arg !== null &&
          'left' in arg &&
          typeof arg.left === 'number'
        ) {
          return arg.left;
        }
        return Number.NaN;
      });
      expect(deltas.length).toBeGreaterThan(0);
      for (const delta of deltas) {
        expect(delta).toBeGreaterThan(0);
      }

      // No overflow lock should ever block subsequent swipes or clicks.
      expect(viewport.style.overflowX).toBe('');
      expect(viewport.style.overflowY).toBe('');

      // Settle on Slide 2 (index 1, 1200px in [3, 0, 1, 2]).
      mock.setScrollLeft(SLIDE_WIDTH * 2);
      fireEvent(viewport, new Event('scrollend'));
      expect(status).toHaveTextContent('Slide 2 of 4');
      expect(screen.getByRole('button', { name: 'Go to slide 2' })).toHaveAttribute(
        'aria-current',
        'true',
      );
    } finally {
      if (!originalHasScrollEnd) {
        Reflect.deleteProperty(window, 'onscrollend');
      }
    }
  });

  it('scrolls backward on every step when spamming Prev 5 times without intermediate scrollend', () => {
    const originalHasScrollEnd = 'onscrollend' in window;
    if (!originalHasScrollEnd) {
      Object.defineProperty(window, 'onscrollend', {
        value: null,
        configurable: true,
      });
    }

    try {
      renderFourSlideLoopingCarousel();
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
      const mock = setupLoopingCarouselMock(viewport, slides);

      viewport.style.setProperty('--carousel-current', '0');
      mock.setScrollLeft(SLIDE_WIDTH);

      const prevButton = screen.getByRole('button', { name: 'Previous slide' });
      const status = screen.getByRole('status');

      for (let i = 0; i < 5; i += 1) {
        fireEvent.click(prevButton);
      }

      const deltas = mock.scrollBySpy.mock.calls.map(([arg]) => {
        if (
          typeof arg === 'object' &&
          arg !== null &&
          'left' in arg &&
          typeof arg.left === 'number'
        ) {
          return arg.left;
        }
        return Number.NaN;
      });
      expect(deltas.length).toBeGreaterThan(0);
      for (const delta of deltas) {
        expect(delta).toBeLessThan(0);
      }

      // After the 5th Prev click, proactive re-parking leaves visual order [3, 0, 1, 2]
      // with Slide 4 (index 3) parked at 0px.
      mock.setScrollLeft(0);
      fireEvent(viewport, new Event('scrollend'));
      expect(status).toHaveTextContent('Slide 4 of 4');
      expect(screen.getByRole('button', { name: 'Go to slide 4' })).toHaveAttribute(
        'aria-current',
        'true',
      );
    } finally {
      if (!originalHasScrollEnd) {
        Reflect.deleteProperty(window, 'onscrollend');
      }
    }
  });

  it('keeps correct non-reversed visual order on a 3-slide looping carousel', () => {
    const originalHasScrollEnd = 'onscrollend' in window;
    if (!originalHasScrollEnd) {
      Object.defineProperty(window, 'onscrollend', {
        value: null,
        configurable: true,
      });
    }

    try {
      renderBasicCarousel({ loop: true });
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
      const mock = setupLoopingCarouselMock(viewport, slides);

      // Index 0 -> [2, 0, 1]
      viewport.style.setProperty('--carousel-current', '0');
      mock.setScrollLeft(SLIDE_WIDTH);
      expect(getVisualOrder(viewport.style.getPropertyValue('--carousel-current'), 3)).toEqual([
        2, 0, 1,
      ]);

      // Step to Index 1 -> [0, 1, 2]
      const nextButton = screen.getByRole('button', { name: 'Next slide' });
      fireEvent.click(nextButton);
      mock.setScrollLeft(SLIDE_WIDTH * 2);
      fireEvent(viewport, new Event('scrollend'));
      expect(viewport.style.getPropertyValue('--carousel-current')).toBe('1');
      expect(getVisualOrder(viewport.style.getPropertyValue('--carousel-current'), 3)).toEqual([
        0, 1, 2,
      ]);

      // Step to Index 2 -> [1, 2, 0]
      fireEvent.click(nextButton);
      mock.setScrollLeft(SLIDE_WIDTH * 2);
      fireEvent(viewport, new Event('scrollend'));
      expect(viewport.style.getPropertyValue('--carousel-current')).toBe('2');
      expect(getVisualOrder(viewport.style.getPropertyValue('--carousel-current'), 3)).toEqual([
        1, 2, 0,
      ]);

      // Wrap back to Index 0 -> [2, 0, 1]
      fireEvent.click(nextButton);
      mock.setScrollLeft(SLIDE_WIDTH * 2);
      fireEvent(viewport, new Event('scrollend'));
      expect(viewport.style.getPropertyValue('--carousel-current')).toBe('0');
      expect(getVisualOrder(viewport.style.getPropertyValue('--carousel-current'), 3)).toEqual([
        2, 0, 1,
      ]);
    } finally {
      if (!originalHasScrollEnd) {
        Reflect.deleteProperty(window, 'onscrollend');
      }
    }
  });

  it('hands off immediately to manual swipe/wheel during an in-flight programmatic scroll', () => {
    const originalHasScrollEnd = 'onscrollend' in window;
    if (!originalHasScrollEnd) {
      Object.defineProperty(window, 'onscrollend', {
        value: null,
        configurable: true,
      });
    }

    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 1;
    });

    try {
      renderFourSlideLoopingCarousel();
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
      const mock = setupLoopingCarouselMock(viewport, slides);

      viewport.style.setProperty('--carousel-current', '0');
      mock.setScrollLeft(SLIDE_WIDTH);

      // Start programmatic scroll toward Slide 4 (index 3).
      fireEvent.click(screen.getByRole('button', { name: 'Go to slide 4' }));
      expect(screen.getByRole('button', { name: 'Go to slide 4' })).toHaveAttribute(
        'aria-current',
        'true',
      );

      // User interrupts with a manual swipe/wheel to Slide 2 (index 1, 600px in DOM order).
      fireEvent.wheel(viewport);
      mock.setScrollLeft(SLIDE_WIDTH);
      fireEvent.scroll(viewport);

      expect(screen.getByRole('button', { name: 'Go to slide 2' })).toHaveAttribute(
        'aria-current',
        'true',
      );

      fireEvent(viewport, new Event('scrollend'));
      expect(screen.getByRole('status')).toHaveTextContent('Slide 2 of 4');
      expect(viewport.style.getPropertyValue('--carousel-current')).toBe('1');
    } finally {
      rafSpy.mockRestore();
      if (!originalHasScrollEnd) {
        Reflect.deleteProperty(window, 'onscrollend');
      }
    }
  });
});

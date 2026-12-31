import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as Carousel from '../src/components/Carousel.js';

function getSlides(): HTMLElement[] {
  return screen
    .getAllByRole('group')
    .filter((el) => el.getAttribute('aria-roledescription') === 'slide');
}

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

    const slides = getSlides();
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
    const indicatorsGroup = screen.getByRole('group', { name: 'Choose a slide' });

    expect(screen.queryByRole('navigation')).toBeNull();
    expect(region).toHaveAttribute('data-orientation', 'vertical');
    expect(viewport).toHaveAttribute('data-orientation', 'vertical');
    expect(indicatorsGroup).toHaveAttribute('data-orientation', 'vertical');
  });

  it('loops with 2 slides and disables controls when only 1 slide is present', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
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

    expect(screen.getByRole('group', { name: 'Slides' })).toHaveAttribute('data-loop', 'true');
    const prevButton = screen.getByRole('button', { name: 'Previous slide' });
    const nextButton = screen.getByRole('button', { name: 'Next slide' });
    expect(prevButton).not.toBeDisabled();
    expect(nextButton).not.toBeDisabled();

    await user.click(prevButton);
    expect(screen.getByRole('button', { name: 'Go to slide 2' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await user.click(nextButton);
    expect(screen.getByRole('button', { name: 'Go to slide 1' })).toHaveAttribute(
      'aria-current',
      'true',
    );

    rerender(
      <Carousel.Root aria-label="One slide" loop>
        <Carousel.Prev />
        <Carousel.Next />
        <Carousel.Viewport>
          <Carousel.Slide>Solo</Carousel.Slide>
        </Carousel.Viewport>
        <Carousel.Indicators />
      </Carousel.Root>,
    );

    expect(screen.getByRole('group', { name: 'Slides' })).not.toHaveAttribute('data-loop');
    expect(screen.getByRole('button', { name: 'Previous slide' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next slide' })).toBeDisabled();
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
const SLIDE_HEIGHT = 180;

function makeRect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    toJSON: () => ({}),
  };
}

function setupTrackMock(
  viewport: HTMLDivElement,
  slides: readonly Element[],
  orientation: 'horizontal' | 'vertical' = 'horizontal',
) {
  const isVertical = orientation === 'vertical';
  const size = isVertical ? SLIDE_HEIGHT : SLIDE_WIDTH;
  const maxScroll = Math.max(0, (slides.length - 1) * size);
  let scrollPos = 0;

  const scrollToSpy = vi.fn((_options?: ScrollToOptions | number) => {});
  const scrollBySpy = vi.fn((_options?: ScrollToOptions | number) => {});

  Object.defineProperty(viewport, isVertical ? 'scrollTop' : 'scrollLeft', {
    configurable: true,
    get: () => scrollPos,
    set: (value: number) => {
      scrollPos = value;
    },
  });
  Object.defineProperty(viewport, isVertical ? 'scrollHeight' : 'scrollWidth', {
    configurable: true,
    get: () => slides.length * size,
  });
  Object.defineProperty(viewport, isVertical ? 'clientHeight' : 'clientWidth', {
    configurable: true,
    get: () => size,
  });
  Object.defineProperty(viewport, 'scrollTo', {
    configurable: true,
    value: scrollToSpy,
  });
  Object.defineProperty(viewport, 'scrollBy', {
    configurable: true,
    value: scrollBySpy,
  });

  vi.spyOn(viewport, 'getBoundingClientRect').mockImplementation(() =>
    makeRect(0, 0, SLIDE_WIDTH, SLIDE_HEIGHT),
  );

  slides.forEach((slide, domIndex) => {
    vi.spyOn(slide, 'getBoundingClientRect').mockImplementation(() =>
      isVertical
        ? makeRect(0, domIndex * SLIDE_HEIGHT - scrollPos, SLIDE_WIDTH, SLIDE_HEIGHT)
        : makeRect(domIndex * SLIDE_WIDTH - scrollPos, 0, SLIDE_WIDTH, SLIDE_HEIGHT),
    );
  });

  return {
    size,
    maxScroll,
    getScrollPos: () => scrollPos,
    setScrollPos: (value: number) => {
      scrollPos = value;
    },
    scrollToSpy,
    scrollBySpy,
  };
}

function getScrollToTarget(call: readonly unknown[], axis: 'left' | 'top'): number | undefined {
  const arg = call[0];
  if (typeof arg === 'object' && arg !== null && axis in arg) {
    const val =
      axis === 'top' && 'top' in arg
        ? arg.top
        : axis === 'left' && 'left' in arg
          ? arg.left
          : undefined;
    return typeof val === 'number' ? val : undefined;
  }
  return undefined;
}

function withScrollEnd(run: () => void): void {
  const originalHasScrollEnd = 'onscrollend' in window;
  if (!originalHasScrollEnd) {
    Object.defineProperty(window, 'onscrollend', {
      value: null,
      configurable: true,
    });
  }
  try {
    run();
  } finally {
    if (!originalHasScrollEnd) {
      Reflect.deleteProperty(window, 'onscrollend');
    }
  }
}

function renderFourSlideLoopingCarousel(orientation: 'horizontal' | 'vertical' = 'horizontal') {
  return render(
    <Carousel.Root aria-label="Looping gallery" orientation={orientation} loop>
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

describe('Carousel wrap-around scrolling (measurable layout)', () => {
  it('wraps vertical carousel from last slide to first slide cleanly without snapping back', () => {
    withScrollEnd(() => {
      renderFourSlideLoopingCarousel('vertical');
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = getSlides();
      const mock = setupTrackMock(viewport, slides, 'vertical');

      const nextButton = screen.getByRole('button', { name: 'Next slide' });
      const prevButton = screen.getByRole('button', { name: 'Previous slide' });
      const status = screen.getByRole('status');

      // Jump to Slide 4 (last slide).
      mock.setScrollPos(mock.maxScroll);
      fireEvent.scroll(viewport);
      fireEvent(viewport, new Event('scrollend'));
      expect(screen.getByRole('button', { name: 'Go to slide 4' })).toHaveAttribute(
        'aria-current',
        'true',
      );

      // Next from Slide 4 wraps directly to top: 0 (Slide 1).
      mock.scrollToSpy.mockClear();
      fireEvent.click(nextButton);
      expect(mock.scrollToSpy).toHaveBeenLastCalledWith(expect.objectContaining({ top: 0 }));
      expect(screen.getByRole('button', { name: 'Go to slide 1' })).toHaveAttribute(
        'aria-current',
        'true',
      );

      // Stale scrollend at the old origin (maxScroll) must be ignored.
      fireEvent(viewport, new Event('scrollend'));
      expect(screen.getByRole('button', { name: 'Go to slide 1' })).toHaveAttribute(
        'aria-current',
        'true',
      );

      // Real scrollend arrives at top: 0 -> stays cleanly on Slide 1 with no re-scroll.
      mock.scrollToSpy.mockClear();
      mock.setScrollPos(0);
      fireEvent(viewport, new Event('scrollend'));
      expect(status).toHaveTextContent('Slide 1 of 4');
      expect(screen.getByRole('button', { name: 'Go to slide 1' })).toHaveAttribute(
        'aria-current',
        'true',
      );
      expect(mock.scrollToSpy).not.toHaveBeenCalled();

      // Prev from Slide 1 wraps cleanly to maxScroll (Slide 4).
      fireEvent.click(prevButton);
      expect(mock.scrollToSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ top: mock.maxScroll }),
      );
    });
  });

  it('wraps horizontal carousel at both edges with clamped absolute scrollTo targets', () => {
    withScrollEnd(() => {
      renderFourSlideLoopingCarousel('horizontal');
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = getSlides();
      const mock = setupTrackMock(viewport, slides, 'horizontal');

      const prevButton = screen.getByRole('button', { name: 'Previous slide' });
      const nextButton = screen.getByRole('button', { name: 'Next slide' });

      // Prev from Slide 1 wraps to last slide (maxScroll).
      fireEvent.click(prevButton);
      expect(mock.scrollToSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ left: mock.maxScroll }),
      );
      mock.setScrollPos(mock.maxScroll);
      fireEvent(viewport, new Event('scrollend'));
      expect(screen.getByRole('status')).toHaveTextContent('Slide 4 of 4');

      // Next from Slide 4 wraps back to Slide 1 (0).
      fireEvent.click(nextButton);
      expect(mock.scrollToSpy).toHaveBeenLastCalledWith(expect.objectContaining({ left: 0 }));
      mock.setScrollPos(0);
      fireEvent(viewport, new Event('scrollend'));
      expect(screen.getByRole('status')).toHaveTextContent('Slide 1 of 4');
    });
  });

  it('jumps directly to clicked indicators in a looping carousel and ignores stale scrollend', () => {
    withScrollEnd(() => {
      renderFourSlideLoopingCarousel('horizontal');
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = getSlides();
      const mock = setupTrackMock(viewport, slides, 'horizontal');

      const dot3 = screen.getByRole('button', { name: 'Go to slide 3' });
      const status = screen.getByRole('status');

      fireEvent.click(dot3);
      expect(mock.scrollToSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ left: SLIDE_WIDTH * 2 }),
      );
      expect(dot3).toHaveAttribute('aria-current', 'true');

      // Stale scrollend at origin (0) must be ignored.
      fireEvent(viewport, new Event('scrollend'));
      expect(status).toHaveTextContent('');

      // Real scrollend settles on Slide 3.
      mock.setScrollPos(SLIDE_WIDTH * 2);
      fireEvent(viewport, new Event('scrollend'));
      expect(status).toHaveTextContent('Slide 3 of 4');
      expect(dot3).toHaveAttribute('aria-current', 'true');
    });
  });

  it('handles spamming Next and Prev 5 times rapidly without drift or stuck state', () => {
    withScrollEnd(() => {
      renderFourSlideLoopingCarousel('horizontal');
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = getSlides();
      const mock = setupTrackMock(viewport, slides, 'horizontal');

      const nextButton = screen.getByRole('button', { name: 'Next slide' });
      const prevButton = screen.getByRole('button', { name: 'Previous slide' });

      // Spam Next 5 times from Slide 0 -> targets: 1, 2, 3, 0 (already at 0), 1.
      for (let i = 0; i < 5; i += 1) {
        fireEvent.click(nextButton);
      }
      const nextTargets = mock.scrollToSpy.mock.calls.map((call) =>
        getScrollToTarget(call, 'left'),
      );
      expect(nextTargets).toEqual([SLIDE_WIDTH, SLIDE_WIDTH * 2, SLIDE_WIDTH * 3, SLIDE_WIDTH]);

      mock.setScrollPos(SLIDE_WIDTH);
      fireEvent(viewport, new Event('scrollend'));
      expect(screen.getByRole('status')).toHaveTextContent('Slide 2 of 4');

      // Spam Prev 5 times from Slide 1 -> targets: 0, 3, 2, 1 (already at 1), 0.
      mock.scrollToSpy.mockClear();
      for (let i = 0; i < 5; i += 1) {
        fireEvent.click(prevButton);
      }
      const prevTargets = mock.scrollToSpy.mock.calls.map((call) =>
        getScrollToTarget(call, 'left'),
      );
      expect(prevTargets).toEqual([0, SLIDE_WIDTH * 3, SLIDE_WIDTH * 2, 0]);

      mock.setScrollPos(0);
      fireEvent(viewport, new Event('scrollend'));
      expect(screen.getByRole('status')).toHaveTextContent('Slide 1 of 4');
    });
  });

  it('hands off immediately to manual wheel/swipe during an in-flight programmatic scroll', () => {
    withScrollEnd(() => {
      renderFourSlideLoopingCarousel('horizontal');
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = getSlides();
      const mock = setupTrackMock(viewport, slides, 'horizontal');

      // Start programmatic scroll toward Slide 4.
      fireEvent.click(screen.getByRole('button', { name: 'Go to slide 4' }));
      expect(screen.getByRole('button', { name: 'Go to slide 4' })).toHaveAttribute(
        'aria-current',
        'true',
      );

      // User interrupts with a manual wheel swipe to Slide 2; index updates once scroll settles.
      fireEvent.wheel(viewport);
      mock.setScrollPos(SLIDE_WIDTH);
      fireEvent.scroll(viewport);

      expect(screen.getByRole('button', { name: 'Go to slide 4' })).toHaveAttribute(
        'aria-current',
        'true',
      );

      fireEvent(viewport, new Event('scrollend'));
      expect(screen.getByRole('button', { name: 'Go to slide 2' })).toHaveAttribute(
        'aria-current',
        'true',
      );
      expect(screen.getByRole('status')).toHaveTextContent('Slide 2 of 4');
    });
  });
});

function withResizeObserverMock(run: (trigger: () => void) => void): void {
  const OriginalResizeObserver = globalThis.ResizeObserver;
  const callbacks = new Set<ResizeObserverCallback>();
  const dummyObserver: ResizeObserver = {
    observe: () => {},
    unobserve: () => {},
    disconnect: () => {},
  };

  class MockResizeObserver implements ResizeObserver {
    private readonly callback: ResizeObserverCallback;
    constructor(callback: ResizeObserverCallback) {
      this.callback = callback;
      callbacks.add(callback);
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {
      callbacks.delete(this.callback);
    }
  }

  globalThis.ResizeObserver = MockResizeObserver;
  try {
    run(() => {
      const snapshot = Array.from(callbacks);
      act(() => {
        for (const cb of snapshot) {
          cb([], dummyObserver);
        }
      });
    });
  } finally {
    globalThis.ResizeObserver = OriginalResizeObserver;
  }
}

function setupVariableWidthTrackMock(
  viewport: HTMLDivElement,
  slides: readonly Element[],
  viewportWidth: number,
  slideOffsets: readonly number[],
  slideWidths: readonly number[],
) {
  const lastIndex = slideOffsets.length - 1;
  const totalWidth =
    lastIndex >= 0 ? (slideOffsets[lastIndex] ?? 0) + (slideWidths[lastIndex] ?? 0) : 0;
  const maxScroll = Math.max(0, totalWidth - viewportWidth);
  let scrollPos = 0;

  const scrollToSpy = vi.fn((_options?: ScrollToOptions | number) => {});

  Object.defineProperty(viewport, 'scrollLeft', {
    configurable: true,
    get: () => scrollPos,
    set: (value: number) => {
      scrollPos = value;
    },
  });
  Object.defineProperty(viewport, 'scrollWidth', {
    configurable: true,
    get: () => totalWidth,
  });
  Object.defineProperty(viewport, 'clientWidth', {
    configurable: true,
    get: () => viewportWidth,
  });
  Object.defineProperty(viewport, 'scrollTo', {
    configurable: true,
    value: scrollToSpy,
  });

  vi.spyOn(viewport, 'getBoundingClientRect').mockImplementation(() =>
    makeRect(0, 0, viewportWidth, SLIDE_HEIGHT),
  );

  slides.forEach((slide, domIndex) => {
    const offset = slideOffsets[domIndex] ?? 0;
    const width = slideWidths[domIndex] ?? SLIDE_WIDTH;
    vi.spyOn(slide, 'getBoundingClientRect').mockImplementation(() =>
      makeRect(offset - scrollPos, 0, width, SLIDE_HEIGHT),
    );
  });

  return {
    maxScroll,
    setScrollPos: (value: number) => {
      scrollPos = value;
    },
    scrollToSpy,
  };
}

describe('Carousel multi-slide snap stops', () => {
  it('renders only reachable indicators and disables Next at the last stop in finite multi-slide mode', async () => {
    const user = userEvent.setup();
    render(
      <Carousel.Root aria-label="Multi-slide gallery" slidesPerView={2} loop={false}>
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

    const slides = getSlides();
    expect(slides).toHaveLength(4);
    expect(slides[0]).toHaveAttribute('aria-label', '1 of 4');
    expect(slides[3]).toHaveAttribute('aria-label', '4 of 4');

    const dots = screen.getAllByRole('button', { name: /^Go to slide / });
    expect(dots).toHaveLength(3);

    const prevButton = screen.getByRole('button', { name: 'Previous slide' });
    const nextButton = screen.getByRole('button', { name: 'Next slide' });
    const status = screen.getByRole('status');

    expect(prevButton).toBeDisabled();
    expect(nextButton).not.toBeDisabled();

    await user.click(nextButton);
    expect(dots[1]).toHaveAttribute('aria-current', 'true');
    await waitFor(() => {
      expect(status).toHaveTextContent('Slides 2–3 of 4');
    });

    await user.click(nextButton);
    expect(dots[2]).toHaveAttribute('aria-current', 'true');
    expect(nextButton).toBeDisabled();
    expect(prevButton).not.toBeDisabled();
    expect(document.activeElement).toBe(prevButton);
    await waitFor(() => {
      expect(status).toHaveTextContent('Slides 3–4 of 4');
    });

    // Clicking disabled Next cannot advance past stop index 2.
    fireEvent.click(nextButton);
    expect(dots[2]).toHaveAttribute('aria-current', 'true');
  });

  it('wraps looping multi-slide carousel cleanly between 0 and snapCount - 1', () => {
    withScrollEnd(() => {
      withResizeObserverMock((triggerResize) => {
        render(
          <Carousel.Root aria-label="Looping multi-slide gallery" slidesPerView={2} loop>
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

        const viewport = screen.getByRole('group', { name: 'Slides' });
        if (!(viewport instanceof HTMLDivElement)) {
          throw new Error('Expected viewport to be an HTMLDivElement');
        }
        const slides = getSlides();
        const mock = setupVariableWidthTrackMock(
          viewport,
          slides,
          SLIDE_WIDTH * 2,
          [0, SLIDE_WIDTH, SLIDE_WIDTH * 2, SLIDE_WIDTH * 3],
          [SLIDE_WIDTH, SLIDE_WIDTH, SLIDE_WIDTH, SLIDE_WIDTH],
        );
        triggerResize();

        const dots = screen.getAllByRole('button', { name: /^Go to slide / });
        expect(dots).toHaveLength(3);

        const prevButton = screen.getByRole('button', { name: 'Previous slide' });
        const nextButton = screen.getByRole('button', { name: 'Next slide' });

        // Prev at index 0 wraps to last reachable stop (index 2 -> maxScroll).
        fireEvent.click(prevButton);
        expect(mock.scrollToSpy).toHaveBeenLastCalledWith(
          expect.objectContaining({ left: mock.maxScroll }),
        );
        expect(dots[2]).toHaveAttribute('aria-current', 'true');

        mock.setScrollPos(mock.maxScroll);
        fireEvent(viewport, new Event('scrollend'));
        expect(screen.getByRole('status')).toHaveTextContent('Slides 3–4 of 4');

        // Next at index 2 wraps directly back to 0.
        fireEvent.click(nextButton);
        expect(mock.scrollToSpy).toHaveBeenLastCalledWith(expect.objectContaining({ left: 0 }));
        expect(dots[0]).toHaveAttribute('aria-current', 'true');
      });
    });
  });

  it('collapses trailing auto-width stops that clamp to maxScroll', () => {
    withScrollEnd(() => {
      withResizeObserverMock((triggerResize) => {
        render(
          <Carousel.Root aria-label="Auto-width gallery" slidesPerView="auto" loop={false}>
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

        const viewport = screen.getByRole('group', { name: 'Slides' });
        if (!(viewport instanceof HTMLDivElement)) {
          throw new Error('Expected viewport to be an HTMLDivElement');
        }
        const slides = getSlides();
        // Total width = 1000, viewport = 500 -> maxScroll = 500.
        // Clamped stops: [0, 250, 500, 500] -> 3 distinct stops.
        const mock = setupVariableWidthTrackMock(
          viewport,
          slides,
          500,
          [0, 250, 500, 750],
          [250, 250, 250, 250],
        );
        triggerResize();

        const dots = screen.getAllByRole('button', { name: /^Go to slide / });
        expect(dots).toHaveLength(3);

        const nextButton = screen.getByRole('button', { name: 'Next slide' });
        fireEvent.click(nextButton);
        mock.setScrollPos(250);
        fireEvent(viewport, new Event('scrollend'));
        expect(screen.getByRole('status')).toHaveTextContent('Slide 2 of 3');

        fireEvent.click(nextButton);
        expect(mock.scrollToSpy).toHaveBeenLastCalledWith(
          expect.objectContaining({ left: mock.maxScroll }),
        );
        mock.setScrollPos(mock.maxScroll);
        fireEvent(viewport, new Event('scrollend'));
        expect(dots[2]).toHaveAttribute('aria-current', 'true');
        expect(nextButton).toBeDisabled();
        expect(screen.getByRole('status')).toHaveTextContent('Slide 3 of 3');
      });
    });
  });

  it('renders a single indicator and disables both controls when all slides fit without overflow', () => {
    withResizeObserverMock((triggerResize) => {
      render(
        <Carousel.Root aria-label="Fitting gallery" slidesPerView={2} loop>
          <Carousel.Prev />
          <Carousel.Next />
          <Carousel.Viewport>
            <Carousel.Slide>Slide One</Carousel.Slide>
            <Carousel.Slide>Slide Two</Carousel.Slide>
          </Carousel.Viewport>
          <Carousel.Indicators />
        </Carousel.Root>,
      );

      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = getSlides();
      setupVariableWidthTrackMock(
        viewport,
        slides,
        SLIDE_WIDTH * 2,
        [0, SLIDE_WIDTH],
        [SLIDE_WIDTH, SLIDE_WIDTH],
      );
      triggerResize();

      const dots = screen.getAllByRole('button', { name: /^Go to slide / });
      expect(dots).toHaveLength(1);
      expect(dots[0]).toHaveAttribute('aria-current', 'true');
      expect(screen.getByRole('button', { name: 'Previous slide' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Next slide' })).toBeDisabled();
    });
  });
});

function CarouselContextProbe({
  onContext,
}: {
  onContext: (value: Carousel.CarouselContextValue) => void;
}) {
  const ctx = Carousel.useCarousel();
  onContext(ctx);
  return null;
}

function ControlledSyncView() {
  const [index, setIndex] = useState(0);
  return (
    <div>
      <button type="button" onClick={() => setIndex(2)}>
        Jump to 3
      </button>
      <button type="button" onClick={() => setIndex(1)}>
        Jump to 2
      </button>
      <Carousel.Root
        aria-label="Controlled sync gallery"
        activeIndex={index}
        onActiveIndexChange={setIndex}
        loop={false}
      >
        <Carousel.Prev />
        <Carousel.Next />
        <Carousel.Viewport>
          <Carousel.Slide>Slide One</Carousel.Slide>
          <Carousel.Slide>Slide Two</Carousel.Slide>
          <Carousel.Slide>Slide Three</Carousel.Slide>
        </Carousel.Viewport>
        <Carousel.Indicators />
      </Carousel.Root>
    </div>
  );
}

describe('Carousel review fixes', () => {
  it('scrolls instantly to defaultActiveIndex once layout becomes measurable without announcing', () => {
    withScrollEnd(() => {
      withResizeObserverMock((triggerResize) => {
        render(
          <Carousel.Root aria-label="Initial offset gallery" defaultActiveIndex={2}>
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

        const viewport = screen.getByRole('group', { name: 'Slides' });
        if (!(viewport instanceof HTMLDivElement)) {
          throw new Error('Expected viewport to be an HTMLDivElement');
        }
        const slides = getSlides();
        const mock = setupTrackMock(viewport, slides, 'horizontal');

        triggerResize();

        expect(mock.scrollToSpy).toHaveBeenCalledWith({
          left: SLIDE_WIDTH * 2,
          behavior: 'instant',
        });
        expect(screen.getByRole('button', { name: 'Go to slide 3' })).toHaveAttribute(
          'aria-current',
          'true',
        );
        expect(screen.getByRole('status')).toHaveTextContent('');
      });
    });
  });

  it('scrolls when controlled activeIndex changes externally and avoids double-scrolling on Next', () => {
    withScrollEnd(() => {
      withResizeObserverMock((triggerResize) => {
        render(<ControlledSyncView />);

        const viewport = screen.getByRole('group', { name: 'Slides' });
        if (!(viewport instanceof HTMLDivElement)) {
          throw new Error('Expected viewport to be an HTMLDivElement');
        }
        const slides = getSlides();
        const mock = setupTrackMock(viewport, slides, 'horizontal');
        triggerResize();

        fireEvent.click(screen.getByRole('button', { name: 'Jump to 3' }));
        expect(mock.scrollToSpy).toHaveBeenLastCalledWith(
          expect.objectContaining({ left: SLIDE_WIDTH * 2 }),
        );
        mock.setScrollPos(SLIDE_WIDTH * 2);
        fireEvent(viewport, new Event('scrollend'));

        fireEvent.click(screen.getByRole('button', { name: 'Jump to 2' }));
        expect(mock.scrollToSpy).toHaveBeenLastCalledWith(
          expect.objectContaining({ left: SLIDE_WIDTH }),
        );
        mock.setScrollPos(SLIDE_WIDTH);
        fireEvent(viewport, new Event('scrollend'));

        // Clicking Next from index 1 -> 2 should trigger exactly one scrollTo call.
        mock.scrollToSpy.mockClear();
        fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
        expect(mock.scrollToSpy).toHaveBeenCalledTimes(1);
        expect(mock.scrollToSpy).toHaveBeenCalledWith(
          expect.objectContaining({ left: SLIDE_WIDTH * 2 }),
        );
      });
    });
  });

  it('defaults root accessible name to Carousel and omits it when aria-labelledby is set', () => {
    const { rerender } = render(
      <Carousel.Root>
        <Carousel.Viewport>
          <Carousel.Slide>Only</Carousel.Slide>
        </Carousel.Viewport>
      </Carousel.Root>,
    );

    expect(screen.getByRole('region', { name: 'Carousel' })).toHaveAttribute(
      'aria-roledescription',
      'carousel',
    );

    rerender(
      <div>
        <h2 id="featured-heading">Featured releases</h2>
        <Carousel.Root aria-labelledby="featured-heading">
          <Carousel.Viewport>
            <Carousel.Slide>Only</Carousel.Slide>
          </Carousel.Viewport>
        </Carousel.Root>
      </div>,
    );

    const labelledRegion = screen.getByRole('region', { name: 'Featured releases' });
    expect(labelledRegion).not.toHaveAttribute('aria-label');
  });

  it('exposes only the curated public API from useCarousel', () => {
    let captured: Carousel.CarouselContextValue | null = null;
    render(
      <Carousel.Root aria-label="Hook surface gallery">
        <CarouselContextProbe
          onContext={(value) => {
            captured = value;
          }}
        />
        <Carousel.Viewport>
          <Carousel.Slide>One</Carousel.Slide>
          <Carousel.Slide>Two</Carousel.Slide>
        </Carousel.Viewport>
      </Carousel.Root>,
    );

    expect(captured).not.toBeNull();
    if (!captured) {
      throw new Error('Expected useCarousel context to be captured');
    }
    expect(Object.keys(captured).toSorted()).toEqual([
      'activeIndex',
      'goToNext',
      'goToPrev',
      'isNextDisabled',
      'isPrevDisabled',
      'orientation',
      'scrollToSlide',
      'slideCount',
      'snapCount',
    ]);
  });

  it('protects disabled semantics and labels when using custom render props on Prev/Next', () => {
    const childPrevClick = vi.fn();
    const childAnchorClick = vi.fn();
    const childSpanClick = vi.fn();

    render(
      <Carousel.Root aria-label="Custom render gallery" loop={false} defaultActiveIndex={0}>
        <Carousel.Prev
          render={<button type="button" onClick={childPrevClick} aria-label="Ignored label" />}
        />
        <Carousel.Prev
          render={<a href="#prev" aria-label="Ignored anchor" onClick={childAnchorClick} />}
        />
        <Carousel.Prev
          render={
            <span
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
              role="button"
              aria-label="Ignored span"
              tabIndex={0}
              onClick={childSpanClick}
              onKeyDown={() => {}}
            />
          }
        />
        <Carousel.Viewport>
          <Carousel.Slide>One</Carousel.Slide>
          <Carousel.Slide>Two</Carousel.Slide>
        </Carousel.Viewport>
        <Carousel.Next />
      </Carousel.Root>,
    );

    const prevControls = screen.getAllByRole('button', { name: 'Previous slide' });
    const nativePrev = prevControls.find((el) => el.tagName === 'BUTTON');
    if (!(nativePrev instanceof HTMLButtonElement)) {
      throw new Error('Expected native button control to be rendered');
    }
    expect(nativePrev).toBeDisabled();
    fireEvent.click(nativePrev);
    expect(childPrevClick).not.toHaveBeenCalled();

    const anchorPrev = screen.getByRole('link', { name: 'Previous slide' });
    expect(anchorPrev).not.toHaveAttribute('disabled');
    expect(anchorPrev).toHaveAttribute('aria-disabled', 'true');
    expect(anchorPrev).toHaveAttribute('aria-label', 'Previous slide');
    expect(anchorPrev).toHaveAttribute('tabindex', '-1');
    fireEvent.click(anchorPrev);
    expect(childAnchorClick).not.toHaveBeenCalled();

    const spanPrev = prevControls.find((el) => el.tagName === 'SPAN');
    if (!(spanPrev instanceof HTMLSpanElement)) {
      throw new Error('Expected custom span control to be rendered');
    }
    expect(spanPrev).not.toHaveAttribute('disabled');
    expect(spanPrev).toHaveAttribute('aria-disabled', 'true');
    expect(spanPrev).toHaveAttribute('tabindex', '-1');
    fireEvent.click(spanPrev);
    expect(childSpanClick).not.toHaveBeenCalled();
  });

  it('clears pending focus redirect when clicking an indicator so focus is not stolen later', () => {
    withScrollEnd(() => {
      render(
        <Carousel.Root aria-label="Focus redirect gallery" loop={false} defaultActiveIndex={1}>
          <Carousel.Prev />
          <Carousel.Next />
          <Carousel.Viewport>
            <Carousel.Slide>One</Carousel.Slide>
            <Carousel.Slide>Two</Carousel.Slide>
            <Carousel.Slide>Three</Carousel.Slide>
          </Carousel.Viewport>
          <Carousel.Indicators />
        </Carousel.Root>,
      );

      const viewport = screen.getByRole('group', { name: 'Slides' });
      const prevButton = screen.getByRole('button', { name: 'Previous slide' });
      const nextButton = screen.getByRole('button', { name: 'Next slide' });
      const dot1 = screen.getByRole('button', { name: 'Go to slide 1' });
      const dot2 = screen.getByRole('button', { name: 'Go to slide 2' });

      // Queue focus redirect via Prev, then cancel it by clicking an indicator in the same batch.
      prevButton.focus();
      act(() => {
        prevButton.click();
        dot2.click();
      });
      fireEvent(viewport, new Event('scrollend'));
      expect(document.activeElement).not.toBe(nextButton);

      // Navigating to the start via indicator afterwards must not fire a stale redirect.
      dot1.focus();
      fireEvent.click(dot1);
      fireEvent(viewport, new Event('scrollend'));
      expect(document.activeElement).toBe(dot1);
      expect(document.activeElement).not.toBe(nextButton);
    });
  });

  it('calls onActiveIndexChange only once on settle during manual swipe', () => {
    withScrollEnd(() => {
      const onActiveIndexChange = vi.fn();
      render(
        <Carousel.Root aria-label="Manual swipe gallery" onActiveIndexChange={onActiveIndexChange}>
          <Carousel.Prev />
          <Carousel.Next />
          <Carousel.Viewport>
            <Carousel.Slide>One</Carousel.Slide>
            <Carousel.Slide>Two</Carousel.Slide>
            <Carousel.Slide>Three</Carousel.Slide>
            <Carousel.Slide>Four</Carousel.Slide>
          </Carousel.Viewport>
          <Carousel.Indicators />
        </Carousel.Root>,
      );

      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = getSlides();
      const mock = setupTrackMock(viewport, slides, 'horizontal');

      fireEvent.wheel(viewport);
      mock.setScrollPos(SLIDE_WIDTH);
      fireEvent.scroll(viewport);
      mock.setScrollPos(SLIDE_WIDTH * 2);
      fireEvent.scroll(viewport);

      expect(onActiveIndexChange).not.toHaveBeenCalled();

      fireEvent(viewport, new Event('scrollend'));
      expect(onActiveIndexChange).toHaveBeenCalledTimes(1);
      expect(onActiveIndexChange).toHaveBeenCalledWith(2);
    });
  });

  it('updates activeIndex silently on non-user scroll (e.g. browser scroll restoration)', () => {
    withScrollEnd(() => {
      renderFourSlideLoopingCarousel('horizontal');
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = getSlides();
      const mock = setupTrackMock(viewport, slides, 'horizontal');

      // Simulate scroll restoration without any prior pointer/touch/wheel/key/button interaction.
      mock.setScrollPos(SLIDE_WIDTH * 2);
      fireEvent.scroll(viewport);
      fireEvent(viewport, new Event('scrollend'));

      expect(screen.getByRole('button', { name: 'Go to slide 3' })).toHaveAttribute(
        'aria-current',
        'true',
      );
      expect(screen.getByRole('status')).toHaveTextContent('');

      // Keyboard scrolling interaction marks user navigation and announces on settle.
      fireEvent.keyDown(viewport, { key: 'ArrowRight' });
      mock.setScrollPos(SLIDE_WIDTH * 3);
      fireEvent.scroll(viewport);
      fireEvent(viewport, new Event('scrollend'));
      expect(screen.getByRole('status')).toHaveTextContent('Slide 4 of 4');
    });
  });

  it('supports custom labels and announcement formatter', () => {
    withScrollEnd(() => {
      render(
        <Carousel.Root
          labels={{
            carousel: 'Galerie',
            viewport: 'Diapositives',
            previousSlide: 'Précédente',
            nextSlide: 'Suivante',
            indicators: 'Choisir une diapositive',
            slideLabel: (index, total) => `${index + 1} sur ${total}`,
            indicatorLabel: (index) => `Aller à ${index + 1}`,
            announceSlide: ({ index, slideCount }) => `Diapositive ${index + 1} sur ${slideCount}`,
          }}
        >
          <Carousel.Prev />
          <Carousel.Next />
          <Carousel.Viewport>
            <Carousel.Slide>Un</Carousel.Slide>
            <Carousel.Slide>Deux</Carousel.Slide>
            <Carousel.Slide>Trois</Carousel.Slide>
          </Carousel.Viewport>
          <Carousel.Indicators />
        </Carousel.Root>,
      );

      expect(screen.getByRole('region', { name: 'Galerie' })).toBeInTheDocument();
      const viewport = screen.getByRole('group', { name: 'Diapositives' });
      expect(viewport).toBeInTheDocument();
      expect(screen.getByRole('group', { name: 'Choisir une diapositive' })).toBeInTheDocument();
      expect(getSlides()[0]).toHaveAttribute('aria-label', '1 sur 3');
      expect(screen.getByRole('button', { name: 'Aller à 2' })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Suivante' }));
      fireEvent(viewport, new Event('scrollend'));
      expect(screen.getByRole('status')).toHaveTextContent('Diapositive 2 sur 3');
    });
  });

  it('renders slide labels, indicators, and enabled controls on the initial pre-effect render', () => {
    let firstRenderContext: Carousel.CarouselContextValue | null = null;
    let initialPrevDisabled: boolean | null = null;
    let initialNextDisabled: boolean | null = null;
    let initialIndicatorCount: number | null = null;
    const initialSlideLabels: Array<string | null> = [];
    const initialSlideActive: Array<string | null> = [];

    render(
      <Carousel.Root aria-label="Featured" loop>
        <CarouselContextProbe
          onContext={(ctx) => {
            if (firstRenderContext === null) {
              firstRenderContext = ctx;
            }
          }}
        />
        <Carousel.Prev
          ref={(node) => {
            if (node && initialPrevDisabled === null) {
              initialPrevDisabled = node.disabled;
            }
          }}
        />
        <Carousel.Next
          ref={(node) => {
            if (node && initialNextDisabled === null) {
              initialNextDisabled = node.disabled;
            }
          }}
        />
        <Carousel.Viewport>
          <Carousel.Slide
            ref={(node) => {
              if (node && initialSlideLabels[0] === undefined) {
                initialSlideLabels[0] = node.getAttribute('aria-label');
                initialSlideActive[0] = node.getAttribute('data-active');
              }
            }}
          >
            One
          </Carousel.Slide>
          <Carousel.Slide
            ref={(node) => {
              if (node && initialSlideLabels[1] === undefined) {
                initialSlideLabels[1] = node.getAttribute('aria-label');
                initialSlideActive[1] = node.getAttribute('data-active');
              }
            }}
          >
            Two
          </Carousel.Slide>
          <Carousel.Slide
            ref={(node) => {
              if (node && initialSlideLabels[2] === undefined) {
                initialSlideLabels[2] = node.getAttribute('aria-label');
                initialSlideActive[2] = node.getAttribute('data-active');
              }
            }}
          >
            Three
          </Carousel.Slide>
        </Carousel.Viewport>
        <Carousel.Indicators
          ref={(node) => {
            if (node && initialIndicatorCount === null) {
              initialIndicatorCount = node.querySelectorAll('button').length;
            }
          }}
        />
      </Carousel.Root>,
    );

    expect(firstRenderContext).toMatchObject({
      slideCount: 3,
      snapCount: 3,
      isPrevDisabled: false,
      isNextDisabled: false,
    });
    expect(initialPrevDisabled).toBe(false);
    expect(initialNextDisabled).toBe(false);
    expect(initialIndicatorCount).toBe(3);
    expect(initialSlideLabels).toEqual(['1 of 3', '2 of 3', '3 of 3']);
    expect(initialSlideActive).toEqual(['true', null, null]);
  });

  it('counts and indexes fragment-wrapped slides on the initial pre-effect render', () => {
    let firstRenderContext: Carousel.CarouselContextValue | null = null;
    let initialIndicatorCount: number | null = null;
    const initialSlideLabels: Array<string | null> = [];

    render(
      <Carousel.Root aria-label="Fragment slides" loop>
        <CarouselContextProbe
          onContext={(ctx) => {
            if (firstRenderContext === null) {
              firstRenderContext = ctx;
            }
          }}
        />
        <Carousel.Viewport>
          <>
            <Carousel.Slide
              ref={(node) => {
                if (node && initialSlideLabels[0] === undefined) {
                  initialSlideLabels[0] = node.getAttribute('aria-label');
                }
              }}
            >
              One
            </Carousel.Slide>
            <Carousel.Slide
              ref={(node) => {
                if (node && initialSlideLabels[1] === undefined) {
                  initialSlideLabels[1] = node.getAttribute('aria-label');
                }
              }}
            >
              Two
            </Carousel.Slide>
            <Carousel.Slide
              ref={(node) => {
                if (node && initialSlideLabels[2] === undefined) {
                  initialSlideLabels[2] = node.getAttribute('aria-label');
                }
              }}
            >
              Three
            </Carousel.Slide>
          </>
        </Carousel.Viewport>
        <Carousel.Indicators
          ref={(node) => {
            if (node && initialIndicatorCount === null) {
              initialIndicatorCount = node.querySelectorAll('button').length;
            }
          }}
        />
      </Carousel.Root>,
    );

    expect(firstRenderContext).toMatchObject({
      slideCount: 3,
      snapCount: 3,
    });
    expect(initialIndicatorCount).toBe(3);
    expect(initialSlideLabels).toEqual(['1 of 3', '2 of 3', '3 of 3']);
  });

  it('does not re-render slides when an inline labels object has unchanged fields', () => {
    const onRender = vi.fn();
    const RenderCounter = React.memo(function RenderCounter({ report }: { report: () => void }) {
      report();
      return <span>Counted</span>;
    });
    const MemoizedViewport = React.memo(function MemoizedViewport() {
      return (
        <Carousel.Viewport>
          <Carousel.Slide>
            <RenderCounter report={onRender} />
          </Carousel.Slide>
          <Carousel.Slide>Two</Carousel.Slide>
        </Carousel.Viewport>
      );
    });

    const { rerender } = render(
      <Carousel.Root labels={{ carousel: 'Gallery', previousSlide: 'Back' }}>
        <Carousel.Prev />
        <MemoizedViewport />
      </Carousel.Root>,
    );
    expect(onRender).toHaveBeenCalledTimes(1);

    rerender(
      <Carousel.Root labels={{ carousel: 'Gallery', previousSlide: 'Back' }}>
        <Carousel.Prev />
        <MemoizedViewport />
      </Carousel.Root>,
    );
    expect(onRender).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('region', { name: 'Gallery' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument();
  });

  it('snaps the viewport back when a controlled parent rejects onActiveIndexChange after a swipe', () => {
    withScrollEnd(() => {
      const onActiveIndexChange = vi.fn();
      render(
        <Carousel.Root
          aria-label="Locked controlled gallery"
          activeIndex={0}
          onActiveIndexChange={onActiveIndexChange}
          loop={false}
        >
          <Carousel.Prev />
          <Carousel.Next />
          <Carousel.Viewport>
            <Carousel.Slide>One</Carousel.Slide>
            <Carousel.Slide>Two</Carousel.Slide>
            <Carousel.Slide>Three</Carousel.Slide>
          </Carousel.Viewport>
          <Carousel.Indicators />
        </Carousel.Root>,
      );

      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = getSlides();
      const mock = setupTrackMock(viewport, slides, 'horizontal');

      fireEvent.wheel(viewport);
      mock.setScrollPos(SLIDE_WIDTH);
      fireEvent.scroll(viewport);
      fireEvent(viewport, new Event('scrollend'));

      expect(onActiveIndexChange).toHaveBeenCalledTimes(1);
      expect(onActiveIndexChange).toHaveBeenCalledWith(1);
      expect(mock.scrollToSpy).toHaveBeenLastCalledWith(expect.objectContaining({ left: 0 }));
      expect(screen.getByRole('button', { name: 'Go to slide 1' })).toHaveAttribute(
        'aria-current',
        'true',
      );
    });
  });

  it('ignores arrow keys pressed inside inputs within slides during programmatic scrolling', () => {
    withScrollEnd(() => {
      render(
        <Carousel.Root aria-label="Interactive slide gallery" loop>
          <Carousel.Prev />
          <Carousel.Next />
          <Carousel.Viewport>
            <Carousel.Slide>
              <input aria-label="Search" />
            </Carousel.Slide>
            <Carousel.Slide>Two</Carousel.Slide>
            <Carousel.Slide>Three</Carousel.Slide>
            <Carousel.Slide>Four</Carousel.Slide>
          </Carousel.Viewport>
          <Carousel.Indicators />
        </Carousel.Root>,
      );

      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = getSlides();
      const mock = setupTrackMock(viewport, slides, 'horizontal');

      const dot4 = screen.getByRole('button', { name: 'Go to slide 4' });
      const status = screen.getByRole('status');
      const input = screen.getByRole('textbox', { name: 'Search' });

      // Start programmatic scroll to Slide 4.
      fireEvent.click(dot4);
      expect(dot4).toHaveAttribute('aria-current', 'true');

      // ArrowRight inside the input bubbles to Viewport but must NOT cancel the pending target.
      fireEvent.keyDown(input, { key: 'ArrowRight' });

      // Stale scrollend at origin (0) must still be ignored because pendingTargetRef stayed intact.
      fireEvent(viewport, new Event('scrollend'));
      expect(status).toHaveTextContent('');
      expect(dot4).toHaveAttribute('aria-current', 'true');

      // Real scrollend arriving at Slide 4 settles normally.
      mock.setScrollPos(SLIDE_WIDTH * 3);
      fireEvent(viewport, new Event('scrollend'));
      expect(status).toHaveTextContent('Slide 4 of 4');
      expect(dot4).toHaveAttribute('aria-current', 'true');
    });
  });
});

function withScrollSnapChanging(run: () => void): void {
  const originalHasSnapChanging = 'onscrollsnapchanging' in HTMLElement.prototype;
  if (!originalHasSnapChanging) {
    Object.defineProperty(HTMLElement.prototype, 'onscrollsnapchanging', {
      value: null,
      configurable: true,
    });
  }
  try {
    run();
  } finally {
    if (!originalHasSnapChanging) {
      Reflect.deleteProperty(HTMLElement.prototype, 'onscrollsnapchanging');
    }
  }
}

function createSnapChangingEvent(
  prop: 'snapTargetInline' | 'snapTargetBlock',
  target: HTMLElement,
): Event {
  const event = new Event('scrollsnapchanging');
  Object.defineProperty(event, prop, { value: target });
  return event;
}

describe('Carousel instant indicator preview', () => {
  it('updates indicator preview attributes immediately via rAF scroll fallback while keeping aria-current and onActiveIndexChange until scrollend', () => {
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 1;
    });

    try {
      withScrollEnd(() => {
        const onActiveIndexChange = vi.fn();
        render(
          <Carousel.Root
            aria-label="Preview fallback gallery"
            onActiveIndexChange={onActiveIndexChange}
          >
            <Carousel.Prev />
            <Carousel.Next />
            <Carousel.Viewport>
              <Carousel.Slide>One</Carousel.Slide>
              <Carousel.Slide>Two</Carousel.Slide>
              <Carousel.Slide>Three</Carousel.Slide>
              <Carousel.Slide>Four</Carousel.Slide>
            </Carousel.Viewport>
            <Carousel.Indicators />
          </Carousel.Root>,
        );

        const viewport = screen.getByRole('group', { name: 'Slides' });
        const indicators = screen.getByRole('group', { name: 'Choose a slide' });
        if (!(viewport instanceof HTMLDivElement)) {
          throw new Error('Expected viewport to be an HTMLDivElement');
        }
        const slides = getSlides();
        const mock = setupTrackMock(viewport, slides, 'horizontal');

        const dot1 = screen.getByRole('button', { name: 'Go to slide 1' });
        const dot2 = screen.getByRole('button', { name: 'Go to slide 2' });
        const dot3 = screen.getByRole('button', { name: 'Go to slide 3' });

        fireEvent.wheel(viewport, { deltaX: 120 });
        mock.setScrollPos(SLIDE_WIDTH);
        fireEvent.scroll(viewport);

        expect(indicators).toHaveAttribute('data-has-preview', 'true');
        expect(dot2).toHaveAttribute('data-preview-active', 'true');
        expect(dot1).not.toHaveAttribute('data-preview-active');
        expect(dot1).toHaveAttribute('aria-current', 'true');
        expect(onActiveIndexChange).not.toHaveBeenCalled();

        mock.setScrollPos(SLIDE_WIDTH * 2);
        fireEvent.scroll(viewport);
        expect(dot3).toHaveAttribute('data-preview-active', 'true');
        expect(dot2).not.toHaveAttribute('data-preview-active');
        expect(onActiveIndexChange).not.toHaveBeenCalled();

        fireEvent(viewport, new Event('scrollend'));
        expect(onActiveIndexChange).toHaveBeenCalledTimes(1);
        expect(onActiveIndexChange).toHaveBeenCalledWith(2);
        expect(dot3).toHaveAttribute('aria-current', 'true');
        expect(indicators).not.toHaveAttribute('data-has-preview');
        expect(dot3).not.toHaveAttribute('data-preview-active');

        // Snap back to the same active slide clears preview attributes immediately.
        mock.setScrollPos(SLIDE_WIDTH);
        fireEvent.scroll(viewport);
        expect(indicators).toHaveAttribute('data-has-preview', 'true');
        expect(dot2).toHaveAttribute('data-preview-active', 'true');

        mock.setScrollPos(SLIDE_WIDTH * 2);
        fireEvent(viewport, new Event('scrollend'));
        expect(indicators).not.toHaveAttribute('data-has-preview');
        expect(dot2).not.toHaveAttribute('data-preview-active');
        expect(dot3).toHaveAttribute('aria-current', 'true');
      });
    } finally {
      rafSpy.mockRestore();
    }
  });

  it('uses native scrollsnapchanging when supported and skips preview updates during programmatic jumps', () => {
    withScrollEnd(() => {
      withScrollSnapChanging(() => {
        const onActiveIndexChange = vi.fn();
        render(
          <Carousel.Root
            aria-label="Snapchanging gallery"
            onActiveIndexChange={onActiveIndexChange}
          >
            <Carousel.Prev />
            <Carousel.Next />
            <Carousel.Viewport>
              <Carousel.Slide>One</Carousel.Slide>
              <Carousel.Slide>Two</Carousel.Slide>
              <Carousel.Slide>Three</Carousel.Slide>
              <Carousel.Slide>Four</Carousel.Slide>
            </Carousel.Viewport>
            <Carousel.Indicators />
          </Carousel.Root>,
        );

        const viewport = screen.getByRole('group', { name: 'Slides' });
        const indicators = screen.getByRole('group', { name: 'Choose a slide' });
        if (!(viewport instanceof HTMLDivElement)) {
          throw new Error('Expected viewport to be an HTMLDivElement');
        }
        const slides = getSlides();
        const slide2 = slides[1];
        const slide3 = slides[2];
        const slide4 = slides[3];
        if (!slide2 || !slide3 || !slide4) {
          throw new Error('Expected four slides');
        }
        const mock = setupTrackMock(viewport, slides, 'horizontal');

        const dot1 = screen.getByRole('button', { name: 'Go to slide 1' });
        const dot2 = screen.getByRole('button', { name: 'Go to slide 2' });
        const dot4 = screen.getByRole('button', { name: 'Go to slide 4' });

        fireEvent(viewport, createSnapChangingEvent('snapTargetInline', slide2));
        expect(indicators).toHaveAttribute('data-has-preview', 'true');
        expect(dot2).toHaveAttribute('data-preview-active', 'true');
        expect(dot1).toHaveAttribute('aria-current', 'true');
        expect(onActiveIndexChange).not.toHaveBeenCalled();

        // Programmatic jump to slide 4 clears preview on commit and ignores intermediate snapchanging.
        fireEvent.click(dot4);
        expect(dot4).toHaveAttribute('aria-current', 'true');
        expect(indicators).not.toHaveAttribute('data-has-preview');

        fireEvent(viewport, createSnapChangingEvent('snapTargetInline', slide3));
        expect(indicators).not.toHaveAttribute('data-has-preview');
        expect(dot4).toHaveAttribute('aria-current', 'true');

        mock.setScrollPos(SLIDE_WIDTH * 3);
        fireEvent(viewport, new Event('scrollend'));
        expect(dot4).toHaveAttribute('aria-current', 'true');
      });
    });
  });

  it('uses snapTargetBlock for vertical carousels', () => {
    withScrollEnd(() => {
      withScrollSnapChanging(() => {
        renderFourSlideLoopingCarousel('vertical');
        const viewport = screen.getByRole('group', { name: 'Slides' });
        const indicators = screen.getByRole('group', { name: 'Choose a slide' });
        const slide3 = getSlides()[2];
        if (!slide3) {
          throw new Error('Expected slide 3');
        }

        fireEvent(viewport, createSnapChangingEvent('snapTargetBlock', slide3));
        expect(indicators).toHaveAttribute('data-has-preview', 'true');
        expect(screen.getByRole('button', { name: 'Go to slide 3' })).toHaveAttribute(
          'data-preview-active',
          'true',
        );
      });
    });
  });
});

describe('Carousel wheel edge wrapping', () => {
  it('wraps forward and backward at horizontal edges when loop is enabled', () => {
    vi.useFakeTimers();
    withScrollEnd(() => {
      renderFourSlideLoopingCarousel('horizontal');
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = getSlides();
      const mock = setupTrackMock(viewport, slides, 'horizontal');

      // At start (0), wheeling backward wraps to last slide (maxScroll).
      const prevWheel = new WheelEvent('wheel', { deltaX: -120, cancelable: true, bubbles: true });
      act(() => {
        viewport.dispatchEvent(prevWheel);
      });
      expect(prevWheel.defaultPrevented).toBe(true);
      expect(mock.scrollToSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ left: mock.maxScroll }),
      );
      expect(screen.getByRole('button', { name: 'Go to slide 4' })).toHaveAttribute(
        'aria-current',
        'true',
      );

      // Trailing inertia in the same burst is absorbed and must not cancel pendingTargetRef.
      vi.advanceTimersByTime(16);
      const inertiaWheel = new WheelEvent('wheel', {
        deltaX: -60,
        cancelable: true,
        bubbles: true,
      });
      act(() => {
        viewport.dispatchEvent(inertiaWheel);
      });
      expect(inertiaWheel.defaultPrevented).toBe(true);

      // Stale scrollend at origin (0) must still be ignored.
      fireEvent(viewport, new Event('scrollend'));
      expect(screen.getByRole('status')).toHaveTextContent('');

      // Real scrollend settles at last slide (maxScroll).
      mock.setScrollPos(mock.maxScroll);
      fireEvent(viewport, new Event('scrollend'));
      expect(screen.getByRole('status')).toHaveTextContent('Slide 4 of 4');

      // After pause, wheeling forward at maxScroll wraps cleanly back to Slide 1 (0).
      vi.advanceTimersByTime(250);
      mock.scrollToSpy.mockClear();
      const nextWheel = new WheelEvent('wheel', { deltaX: 120, cancelable: true, bubbles: true });
      act(() => {
        viewport.dispatchEvent(nextWheel);
      });
      expect(nextWheel.defaultPrevented).toBe(true);
      expect(mock.scrollToSpy).toHaveBeenLastCalledWith(expect.objectContaining({ left: 0 }));
      expect(screen.getByRole('button', { name: 'Go to slide 1' })).toHaveAttribute(
        'aria-current',
        'true',
      );
    });
  });

  it('does not wrap on trackpad momentum arriving at the end until a fresh gesture', () => {
    vi.useFakeTimers();
    withScrollEnd(() => {
      renderFourSlideLoopingCarousel('horizontal');
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = getSlides();
      const mock = setupTrackMock(viewport, slides, 'horizontal');

      // Active swipe scrolls onto maxScroll.
      mock.setScrollPos(SLIDE_WIDTH * 2);
      act(() => {
        viewport.dispatchEvent(
          new WheelEvent('wheel', { deltaX: 80, cancelable: true, bubbles: true }),
        );
      });
      fireEvent.scroll(viewport);

      vi.advanceTimersByTime(16);
      mock.setScrollPos(mock.maxScroll);
      fireEvent.scroll(viewport);

      // Momentum wheel tick 16ms later at maxScroll must NOT wrap.
      vi.advanceTimersByTime(16);
      mock.scrollToSpy.mockClear();
      const momentumWheel = new WheelEvent('wheel', {
        deltaX: 80,
        cancelable: true,
        bubbles: true,
      });
      act(() => {
        viewport.dispatchEvent(momentumWheel);
      });
      expect(momentumWheel.defaultPrevented).toBe(false);
      expect(mock.scrollToSpy).not.toHaveBeenCalled();

      // Scroll settles on Slide 4, then after a pause a new wheel wraps to Slide 1.
      fireEvent(viewport, new Event('scrollend'));
      vi.advanceTimersByTime(250);
      const wrapWheel = new WheelEvent('wheel', { deltaX: 80, cancelable: true, bubbles: true });
      act(() => {
        viewport.dispatchEvent(wrapWheel);
      });
      expect(wrapWheel.defaultPrevented).toBe(true);
      expect(mock.scrollToSpy).toHaveBeenLastCalledWith(expect.objectContaining({ left: 0 }));
    });
  });

  it('ignores cross-axis wheel events and does not wrap when loop is false', () => {
    vi.useFakeTimers();
    withScrollEnd(() => {
      renderFourSlideLoopingCarousel('horizontal');
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = getSlides();
      const mock = setupTrackMock(viewport, slides, 'horizontal');

      const verticalWheel = new WheelEvent('wheel', {
        deltaY: -120,
        cancelable: true,
        bubbles: true,
      });
      act(() => {
        viewport.dispatchEvent(verticalWheel);
      });
      expect(verticalWheel.defaultPrevented).toBe(false);
      expect(mock.scrollToSpy).not.toHaveBeenCalled();

      // Immediate horizontal wheel at start is NOT blocked by the unrelated vertical wheel.
      vi.advanceTimersByTime(20);
      const horizontalWheel = new WheelEvent('wheel', {
        deltaX: -120,
        cancelable: true,
        bubbles: true,
      });
      act(() => {
        viewport.dispatchEvent(horizontalWheel);
      });
      expect(horizontalWheel.defaultPrevented).toBe(true);
      expect(mock.scrollToSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ left: mock.maxScroll }),
      );

      cleanup();

      renderBasicCarousel({ loop: false });
      const finiteViewport = screen.getByRole('group', { name: 'Slides' });
      if (!(finiteViewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const finiteMock = setupTrackMock(finiteViewport, getSlides(), 'horizontal');
      const finiteWheel = new WheelEvent('wheel', {
        deltaX: -120,
        cancelable: true,
        bubbles: true,
      });
      act(() => {
        finiteViewport.dispatchEvent(finiteWheel);
      });
      expect(finiteWheel.defaultPrevented).toBe(false);
      expect(finiteMock.scrollToSpy).not.toHaveBeenCalled();
    });
  });

  it('wraps vertical looping carousel with deltaY at start and end', () => {
    vi.useFakeTimers();
    withScrollEnd(() => {
      renderFourSlideLoopingCarousel('vertical');
      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = getSlides();
      const mock = setupTrackMock(viewport, slides, 'vertical');

      const prevWheel = new WheelEvent('wheel', { deltaY: -100, cancelable: true, bubbles: true });
      act(() => {
        viewport.dispatchEvent(prevWheel);
      });
      expect(prevWheel.defaultPrevented).toBe(true);
      expect(mock.scrollToSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ top: mock.maxScroll }),
      );

      mock.setScrollPos(mock.maxScroll);
      fireEvent(viewport, new Event('scrollend'));
      vi.advanceTimersByTime(250);

      const nextWheel = new WheelEvent('wheel', { deltaY: 100, cancelable: true, bubbles: true });
      act(() => {
        viewport.dispatchEvent(nextWheel);
      });
      expect(nextWheel.defaultPrevented).toBe(true);
      expect(mock.scrollToSpy).toHaveBeenLastCalledWith(expect.objectContaining({ top: 0 }));
    });
  });

  it('wraps horizontal RTL looping carousel using negative scrollLeft coordinates', () => {
    vi.useFakeTimers();
    withScrollEnd(() => {
      render(
        <div dir="rtl">
          <Carousel.Root aria-label="RTL gallery" loop>
            <Carousel.Prev />
            <Carousel.Next />
            <Carousel.Viewport>
              <Carousel.Slide>One</Carousel.Slide>
              <Carousel.Slide>Two</Carousel.Slide>
              <Carousel.Slide>Three</Carousel.Slide>
            </Carousel.Viewport>
            <Carousel.Indicators />
          </Carousel.Root>
        </div>,
      );

      const viewport = screen.getByRole('group', { name: 'Slides' });
      if (!(viewport instanceof HTMLDivElement)) {
        throw new Error('Expected viewport to be an HTMLDivElement');
      }
      const slides = getSlides();
      const maxScroll = (slides.length - 1) * SLIDE_WIDTH;
      let scrollPos = 0;
      const scrollToSpy = vi.fn((_options?: ScrollToOptions | number) => {});

      Object.defineProperty(viewport, 'scrollLeft', {
        configurable: true,
        get: () => scrollPos,
        set: (value: number) => {
          scrollPos = value;
        },
      });
      Object.defineProperty(viewport, 'scrollWidth', {
        configurable: true,
        get: () => slides.length * SLIDE_WIDTH,
      });
      Object.defineProperty(viewport, 'clientWidth', {
        configurable: true,
        get: () => SLIDE_WIDTH,
      });
      Object.defineProperty(viewport, 'scrollTo', {
        configurable: true,
        value: scrollToSpy,
      });
      vi.spyOn(viewport, 'getBoundingClientRect').mockImplementation(() =>
        makeRect(0, 0, SLIDE_WIDTH, SLIDE_HEIGHT),
      );
      slides.forEach((slide, domIndex) => {
        // In RTL, slide 0 aligns with track right edge at scrollLeft = 0.
        vi.spyOn(slide, 'getBoundingClientRect').mockImplementation(() => {
          const right = SLIDE_WIDTH - domIndex * SLIDE_WIDTH - scrollPos;
          return makeRect(right - SLIDE_WIDTH, 0, SLIDE_WIDTH, SLIDE_HEIGHT);
        });
      });

      // At RTL start (0), positive deltaX scrolls backward -> wraps to end (-maxScroll).
      const prevWheel = new WheelEvent('wheel', { deltaX: 100, cancelable: true, bubbles: true });
      act(() => {
        viewport.dispatchEvent(prevWheel);
      });
      expect(prevWheel.defaultPrevented).toBe(true);
      expect(scrollToSpy).toHaveBeenLastCalledWith(expect.objectContaining({ left: -maxScroll }));

      scrollPos = -maxScroll;
      fireEvent(viewport, new Event('scrollend'));
      vi.advanceTimersByTime(250);

      // At RTL end (-maxScroll), negative deltaX scrolls forward -> wraps to start (0).
      const nextWheel = new WheelEvent('wheel', { deltaX: -100, cancelable: true, bubbles: true });
      act(() => {
        viewport.dispatchEvent(nextWheel);
      });
      expect(nextWheel.defaultPrevented).toBe(true);
      expect(scrollToSpy).toHaveBeenLastCalledWith(expect.objectContaining({ left: 0 }));
    });
  });
});

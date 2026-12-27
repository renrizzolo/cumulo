import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
      const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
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
      const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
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
      const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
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
      const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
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
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 1;
    });

    try {
      withScrollEnd(() => {
        renderFourSlideLoopingCarousel('horizontal');
        const viewport = screen.getByRole('group', { name: 'Slides' });
        if (!(viewport instanceof HTMLDivElement)) {
          throw new Error('Expected viewport to be an HTMLDivElement');
        }
        const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
        const mock = setupTrackMock(viewport, slides, 'horizontal');

        // Start programmatic scroll toward Slide 4.
        fireEvent.click(screen.getByRole('button', { name: 'Go to slide 4' }));
        expect(screen.getByRole('button', { name: 'Go to slide 4' })).toHaveAttribute(
          'aria-current',
          'true',
        );

        // User interrupts with a manual wheel swipe to Slide 2.
        fireEvent.wheel(viewport);
        mock.setScrollPos(SLIDE_WIDTH);
        fireEvent.scroll(viewport);

        expect(screen.getByRole('button', { name: 'Go to slide 2' })).toHaveAttribute(
          'aria-current',
          'true',
        );

        fireEvent(viewport, new Event('scrollend'));
        expect(screen.getByRole('status')).toHaveTextContent('Slide 2 of 4');
      });
    } finally {
      rafSpy.mockRestore();
    }
  });

  it('maps Shift + wheel to horizontal scrolling on horizontal viewports', () => {
    renderFourSlideLoopingCarousel('horizontal');
    const viewport = screen.getByRole('group', { name: 'Slides' });
    if (!(viewport instanceof HTMLDivElement)) {
      throw new Error('Expected viewport to be an HTMLDivElement');
    }
    const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
    const mock = setupTrackMock(viewport, slides, 'horizontal');

    const shiftWheel = new WheelEvent('wheel', {
      deltaY: 120,
      deltaX: 0,
      shiftKey: true,
      cancelable: true,
    });
    viewport.dispatchEvent(shiftWheel);

    expect(shiftWheel.defaultPrevented).toBe(true);
    expect(mock.scrollBySpy).toHaveBeenCalledWith({ left: 120, behavior: 'auto' });

    // Without Shift, native vertical page scrolling is left untouched.
    mock.scrollBySpy.mockClear();
    const plainWheel = new WheelEvent('wheel', {
      deltaY: 120,
      deltaX: 0,
      shiftKey: false,
      cancelable: true,
    });
    viewport.dispatchEvent(plainWheel);

    expect(plainWheel.defaultPrevented).toBe(false);
    expect(mock.scrollBySpy).not.toHaveBeenCalled();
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

    const viewport = screen.getByRole('group', { name: 'Slides' });
    const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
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
        const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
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
        const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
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
      const slides = screen.getAllByRole('group').filter((el) => el !== viewport);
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

'use client';

import { createThemeContract, cx, recipe, type RecipeVariants } from '@cumulo/css';
import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { forcedColors, forcedColorsPresets } from '../forcedColors.js';
import { compareDomOrder, isRtlElement, prefersReducedMotion } from '../hooks/listNavigation.js';
import { useControllableState } from '../hooks/useControllableState.js';
import { useIsomorphicLayoutEffect } from '../hooks/useIsomorphicLayoutEffect.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { useRender, type RenderProp } from '../hooks/useRender.js';
import { iconSlotStyle, renderIcon } from '../icons.js';
import { focusRing } from '../intents.js';
import { Button, buttonRenderAttrs } from './Button.js';
import { VisuallyHidden } from './VisuallyHidden.js';

export type CarouselOrientation = 'horizontal' | 'vertical';
export type CarouselSlidesPerView = 1 | 2 | 3 | 'auto';
export type CarouselGap = 'none' | 'xs' | 'sm' | 'md' | 'lg';

export interface CarouselAnnouncementInfo {
  /** Zero-based index of the active scroll stop. */
  index: number;
  /** Total number of distinct reachable scroll stops. */
  snapCount: number;
  /** Total number of registered slides. */
  slideCount: number;
  /** Number of visible slides per view. */
  slidesPerView: CarouselSlidesPerView;
}

export interface CarouselLabels {
  /**
   * Default accessible name for `Carousel.Root` when neither `aria-label` nor
   * `aria-labelledby` is provided.
   * @default 'Carousel'
   */
  carousel?: string;
  /**
   * Default accessible name for `Carousel.Viewport`.
   * @default 'Slides'
   */
  viewport?: string;
  /**
   * Default accessible name for `Carousel.Prev`.
   * @default 'Previous slide'
   */
  previousSlide?: string;
  /**
   * Default accessible name for `Carousel.Next`.
   * @default 'Next slide'
   */
  nextSlide?: string;
  /**
   * Default accessible name for `Carousel.Indicators`.
   * @default 'Choose a slide'
   */
  indicators?: string;
  /**
   * Formatter for each slide's default `aria-label`.
   * @default (index, total) => `${index + 1} of ${total}`
   */
  slideLabel?: (index: number, total: number) => string;
  /**
   * Formatter for each indicator button's `aria-label`.
   * @default (index) => `Go to slide ${index + 1}`
   */
  indicatorLabel?: (index: number, total: number) => string;
  /** Formatter for polite live-region announcements after navigation settles. */
  announceSlide?: (info: CarouselAnnouncementInfo) => string;
}

type ResolvedCarouselLabels = Required<CarouselLabels>;

const DEFAULT_CAROUSEL_LABELS: ResolvedCarouselLabels = {
  carousel: 'Carousel',
  viewport: 'Slides',
  previousSlide: 'Previous slide',
  nextSlide: 'Next slide',
  indicators: 'Choose a slide',
  slideLabel: (index, total) => `${index + 1} of ${total}`,
  indicatorLabel: (index) => `Go to slide ${index + 1}`,
  announceSlide: ({ index, snapCount, slideCount, slidesPerView }) => {
    if (snapCount < slideCount && typeof slidesPerView === 'number' && slidesPerView > 1) {
      return `Slides ${index + 1}–${Math.min(slideCount, index + slidesPerView)} of ${slideCount}`;
    }
    if (snapCount < slideCount) {
      return `Slide ${index + 1} of ${snapCount}`;
    }
    return `Slide ${index + 1} of ${slideCount}`;
  },
};

export const carouselContract = createThemeContract(
  {
    gap: null,
    controlSize: null,
  },
  'carousel',
);

const SETTLE_DEBOUNCE_MS = 120;
const EDGE_SCROLL_EPSILON = 1.5;
const EDGE_WRAP_BURST_GAP_MS = 180;

const VIEWPORT_SCROLL_KEYS: ReadonlySet<string> = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
]);

/* -------------------------------------------------------------------------------------------------
 * Helpers
 * -----------------------------------------------------------------------------------------------*/

function clampIndex(index: number, count: number): number {
  if (count <= 0) return Math.max(0, index);
  return Math.max(0, Math.min(index, count - 1));
}

function sameElementList(a: readonly HTMLElement[], b: readonly HTMLElement[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function supportsScrollEnd(): boolean {
  return typeof window !== 'undefined' && 'onscrollend' in window;
}

function supportsScrollSnapChanging(): boolean {
  return typeof HTMLElement !== 'undefined' && 'onscrollsnapchanging' in HTMLElement.prototype;
}

function readSnapTarget(event: Event, orientation: CarouselOrientation): HTMLElement | null {
  if (orientation === 'vertical') {
    if ('snapTargetBlock' in event && event.snapTargetBlock instanceof HTMLElement) {
      return event.snapTargetBlock;
    }
    return null;
  }
  if ('snapTargetInline' in event && event.snapTargetInline instanceof HTMLElement) {
    return event.snapTargetInline;
  }
  return null;
}

function getScrollPos(track: HTMLElement, orientation: CarouselOrientation): number {
  return orientation === 'vertical' ? track.scrollTop : track.scrollLeft;
}

function setScrollPosInstant(
  track: HTMLElement,
  orientation: CarouselOrientation,
  value: number,
): void {
  if (orientation === 'vertical') {
    track.scrollTop = value;
  } else {
    track.scrollLeft = value;
  }
}

function getSlideDistanceFromViewport(
  track: HTMLElement,
  slide: HTMLElement,
  orientation: CarouselOrientation,
): number {
  const trackRect = track.getBoundingClientRect();
  const slideRect = slide.getBoundingClientRect();
  if (orientation === 'vertical') {
    return slideRect.top - trackRect.top;
  }
  return isRtlElement(track) ? slideRect.right - trackRect.right : slideRect.left - trackRect.left;
}

function hasMeasurableLayout(track: HTMLElement, orientation: CarouselOrientation): boolean {
  const rect = track.getBoundingClientRect();
  return orientation === 'vertical' ? rect.height > 0 : rect.width > 0;
}

function getDefaultSnapCount(slideCount: number, slidesPerView: CarouselSlidesPerView): number {
  if (slideCount <= 0) return 0;
  if (slidesPerView === 'auto') return slideCount;
  return Math.max(1, slideCount - slidesPerView + 1);
}

function getMaxScroll(track: HTMLElement, orientation: CarouselOrientation): number {
  return orientation === 'vertical'
    ? Math.max(0, track.scrollHeight - track.clientHeight)
    : Math.max(0, track.scrollWidth - track.clientWidth);
}

function getClampedSlideStop(
  track: HTMLElement,
  slide: HTMLElement,
  orientation: CarouselOrientation,
  maxScroll: number,
  isRtl: boolean,
): number {
  const current = getScrollPos(track, orientation);
  const delta = getSlideDistanceFromViewport(track, slide, orientation);
  let target = current + delta;
  if (maxScroll > 0) {
    target =
      orientation === 'horizontal' && isRtl
        ? Math.max(-maxScroll, Math.min(0, target))
        : Math.max(0, Math.min(maxScroll, target));
  }
  return target;
}

function measureSnapStops(
  track: HTMLElement,
  slides: readonly HTMLElement[],
  orientation: CarouselOrientation,
): number[] | null {
  if (slides.length === 0) return null;
  const clientSize = orientation === 'vertical' ? track.clientHeight : track.clientWidth;
  if (clientSize <= 0) return null;

  const maxScroll = getMaxScroll(track, orientation);
  if (maxScroll <= EDGE_SCROLL_EPSILON) return [0];

  const isRtl = orientation === 'horizontal' && isRtlElement(track);
  const stops: number[] = [];
  for (const slide of slides) {
    const stop = getClampedSlideStop(track, slide, orientation, maxScroll, isRtl);
    const prev = stops.at(-1);
    if (prev === undefined || Math.abs(stop) > Math.abs(prev) + EDGE_SCROLL_EPSILON) {
      stops.push(stop);
    }
  }
  return stops.length > 0 ? stops : [0];
}

function countDirectSlides(children: ReactNode): number {
  let count = 0;
  for (const child of React.Children.toArray(children)) {
    if (!React.isValidElement<{ children?: ReactNode }>(child)) continue;
    if (child.type === CarouselSlide) {
      count += 1;
    } else if (child.type === React.Fragment) {
      count += countDirectSlides(child.props.children);
    }
  }
  return count;
}

function countSlideElements(children: ReactNode): number {
  let count = 0;
  for (const child of React.Children.toArray(children)) {
    if (!React.isValidElement<{ children?: ReactNode }>(child)) continue;
    if (child.type === CarouselViewport) {
      count += countDirectSlides(child.props.children);
    } else if (child.props.children !== undefined) {
      count += countSlideElements(child.props.children);
    }
  }
  return count;
}

function indexDirectSlides(children: ReactNode, counter: { count: number }): ReactNode {
  const result: ReactNode[] = [];
  for (const child of React.Children.toArray(children)) {
    if (React.isValidElement<{ children?: ReactNode }>(child)) {
      if (child.type === CarouselSlide) {
        const index = counter.count;
        counter.count += 1;
        result.push(
          <SlideIndexContext key={child.key} value={index}>
            {child}
          </SlideIndexContext>,
        );
        continue;
      }
      if (child.type === React.Fragment) {
        result.push(
          <React.Fragment key={child.key}>
            {indexDirectSlides(child.props.children, counter)}
          </React.Fragment>,
        );
        continue;
      }
    }
    result.push(child);
  }
  return result;
}

/* -------------------------------------------------------------------------------------------------
 * Context
 * -----------------------------------------------------------------------------------------------*/

export interface CarouselContextValue {
  activeIndex: number;
  snapCount: number;
  slideCount: number;
  orientation: CarouselOrientation;
  scrollToSlide: (index: number) => void;
  goToPrev: () => void;
  goToNext: () => void;
  isPrevDisabled: boolean;
  isNextDisabled: boolean;
}

interface CarouselInternalContextValue extends CarouselContextValue {
  effectiveLoop: boolean;
  slidesPerView: CarouselSlidesPerView;
  labels: ResolvedCarouselLabels;
  viewportRef: React.RefObject<HTMLDivElement | null>;
  indicatorsRef: React.RefObject<HTMLDivElement | null>;
  prevRef: React.RefObject<HTMLElement | null>;
  nextRef: React.RefObject<HTMLElement | null>;
  registerSlide: (element: HTMLElement) => () => void;
  getSlideIndex: (element: HTMLElement | null) => number;
  handleScroll: () => void;
  handleScrollEnd: () => void;
  handleScrollSnapChanging: (target: HTMLElement | null) => void;
  handleWheelWrap: (event: WheelEvent) => boolean;
  handleUserInteract: () => void;
  clearFocusRedirect: () => void;
}

const CarouselPublicContext = createContext<CarouselContextValue | null>(null);
const CarouselInternalContext = createContext<CarouselInternalContextValue | null>(null);
const SlideIndexContext = createContext<number>(-1);

export const useCarousel = (): CarouselContextValue => {
  const context = use(CarouselPublicContext);
  if (!context) {
    throw new Error('useCarousel must be used within a Carousel.Root');
  }
  return context;
};

function useCarouselInternal(): CarouselInternalContextValue {
  const context = use(CarouselInternalContext);
  if (!context) {
    throw new Error('Carousel subcomponents must be used within a Carousel.Root');
  }
  return context;
}

/* -------------------------------------------------------------------------------------------------
 * Styles
 * -----------------------------------------------------------------------------------------------*/

const carouselRootRecipe = recipe(
  {
    layer: 'components',
    base: {
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      width: '100%',
      minWidth: 0,
      gap: vars.spacing.sm,
      ...carouselContract.$set({
        controlSize: vars.size.sm,
      }),
    },
    variants: {
      gap: {
        none: carouselContract.$set({ gap: vars.spacing.none }),
        xs: carouselContract.$set({ gap: vars.spacing.xs }),
        sm: carouselContract.$set({ gap: vars.spacing.sm }),
        md: carouselContract.$set({ gap: vars.spacing.md }),
        lg: carouselContract.$set({ gap: vars.spacing.lg }),
      },
    },
    defaultVariants: {
      gap: 'md',
    },
  },
  'carousel-root',
);

const carouselViewportRecipe = recipe(
  {
    layer: 'components',
    extend: [focusRing],
    base: {
      display: 'flex',
      gap: carouselContract.gap,
      minWidth: 0,
      minHeight: 0,
      boxSizing: 'border-box',
      touchAction: 'manipulation',
      borderRadius: vars.radius.md,
      scrollbarWidth: 'none',
      overflowAnchor: 'none',
      '@media': {
        '(prefers-reduced-motion: no-preference)': {
          scrollBehavior: 'smooth',
        },
      },
      selectors: {
        '&::-webkit-scrollbar': {
          display: 'none',
        },
      },
    },
    variants: {
      orientation: {
        horizontal: {
          flexDirection: 'row',
          overflowX: 'auto',
          overflowY: 'hidden',
          scrollSnapType: 'x mandatory',
          overscrollBehaviorX: 'contain',
          width: '100%',
        },
        vertical: {
          flexDirection: 'column',
          overflowY: 'auto',
          overflowX: 'hidden',
          scrollSnapType: 'y mandatory',
          overscrollBehaviorY: 'contain',
          height: '100%',
        },
      },
    },
    defaultVariants: {
      orientation: 'horizontal',
    },
  },
  'carousel-viewport',
);

const carouselSlideRecipe = recipe(
  {
    layer: 'components',
    base: {
      flexGrow: 0,
      flexShrink: 0,
      boxSizing: 'border-box',
      minWidth: 0,
      minHeight: 0,
    },
    variants: {
      orientation: {
        horizontal: {},
        vertical: {
          width: '100%',
        },
      },
      slidesPerView: {
        1: {
          flexBasis: '100%',
          scrollSnapAlign: 'start',
        },
        2: {
          flexBasis: `calc((100% - ${carouselContract.gap}) / 2)`,
          scrollSnapAlign: 'start',
        },
        3: {
          flexBasis: `calc((100% - 2 * ${carouselContract.gap}) / 3)`,
          scrollSnapAlign: 'start',
        },
        auto: {
          flexBasis: 'auto',
          scrollSnapAlign: 'start',
        },
      },
    },
    defaultVariants: {
      orientation: 'horizontal',
      slidesPerView: 1,
    },
  },
  'carousel-slide',
);

const carouselControlRecipe = recipe(
  {
    layer: 'components',
    extend: [focusRing],
    base: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      minWidth: vars.size.xs,
      minHeight: vars.size.xs,
      width: carouselContract.controlSize,
      height: carouselContract.controlSize,
      padding: 0,
      borderRadius: vars.radius.full,
      borderWidth: vars.surface.stroke.width,
      borderStyle: 'solid',
      borderColor: vars.surface.border,
      backgroundColor: vars.surface.bg.DEFAULT,
      color: vars.surface.fg,
      cursor: 'pointer',
      touchAction: 'manipulation',
      boxShadow: vars.shadow['0'],
      transition: `background-color ${vars.duration.fast} ${vars.ease.default}, border-color ${vars.duration.fast} ${vars.ease.default}, color ${vars.duration.fast} ${vars.ease.default}, opacity ${vars.duration.fast} ${vars.ease.default}`,
      selectors: {
        '&:hover:not(:disabled):not([aria-disabled="true"])': {
          backgroundColor: vars.surface.secondary.DEFAULT,
        },
        '&:disabled, &[aria-disabled="true"]': {
          opacity: vars.disabled.opacity,
          cursor: 'not-allowed',
          boxShadow: 'none',
        },
      },
      ...forcedColors({
        borderColor: 'ButtonText',
        backgroundColor: 'ButtonFace',
        color: 'ButtonText',
      }),
    },
  },
  'carousel-control',
);

const chevronRotateRecipe = recipe(
  {
    layer: 'components',
    base: {
      width: vars.size['3xs'],
      height: vars.size['3xs'],
      transition: `transform ${vars.duration.fast} ${vars.ease.default}`,
    },
    variants: {
      direction: {
        prev: { transform: 'rotate(180deg)' },
        next: {},
      },
      orientation: {
        horizontal: {},
        vertical: {},
      },
    },
    compoundVariants: [
      {
        variants: { direction: 'prev', orientation: 'horizontal' },
        style: {
          selectors: {
            ':dir(rtl) &': {
              transform: 'none',
            },
          },
        },
      },
      {
        variants: { direction: 'next', orientation: 'horizontal' },
        style: {
          selectors: {
            ':dir(rtl) &': {
              transform: 'rotate(180deg)',
            },
          },
        },
      },
    ],
    defaultVariants: {
      direction: 'next',
      orientation: 'horizontal',
    },
  },
  'carousel-chevron',
);

const carouselIndicatorsRecipe = recipe(
  {
    layer: 'components',
    base: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: vars.spacing['2xs'],
    },
    variants: {
      orientation: {
        horizontal: {
          flexDirection: 'row',
        },
        vertical: {
          flexDirection: 'column',
        },
      },
    },
    defaultVariants: {
      orientation: 'horizontal',
    },
  },
  'carousel-indicators',
);

const carouselIndicatorDotRecipe = recipe(
  {
    layer: 'components',
    extend: [focusRing],
    base: {
      position: 'relative',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: vars.size.xs,
      minHeight: vars.size.xs,
      padding: 0,
      border: 'none',
      backgroundColor: 'transparent',
      backgroundClip: 'padding-box',
      borderRadius: vars.radius.full,
      cursor: 'pointer',
      touchAction: 'manipulation',
      color: vars.surface.fg,
      selectors: {
        '&::before': {
          content: '""',
          display: 'block',
          width: vars.spacing.xs,
          height: vars.spacing.xs,
          borderRadius: vars.radius.full,
          backgroundColor: vars.surface.subtle,
          transition: `width ${vars.duration.fast} ${vars.ease.default}, height ${vars.duration.fast} ${vars.ease.default}, background-color ${vars.duration.fast} ${vars.ease.default}`,
          ...forcedColors(forcedColorsPresets.canvasDot),
        },
        '&:hover::before': {
          backgroundColor: vars.surface.muted,
        },
        '&[aria-current="true"]::before': {
          width: vars.size['2xs'],
          height: vars.spacing.xs,
          backgroundColor: vars.primary['600'],
          ...forcedColors(forcedColorsPresets.highlightFill),
        },
        '&[data-orientation="vertical"][aria-current="true"]::before': {
          width: vars.spacing.xs,
          height: vars.size['2xs'],
        },
        '[data-has-preview="true"] > &[aria-current="true"]:not([data-preview-active="true"])::before':
          {
            width: vars.spacing.xs,
            height: vars.spacing.xs,
            backgroundColor: vars.surface.subtle,
            ...forcedColors(forcedColorsPresets.canvasDot),
          },
        '[data-has-preview="true"] > &[data-preview-active="true"]::before': {
          width: vars.size['2xs'],
          height: vars.spacing.xs,
          backgroundColor: vars.primary['600'],
          ...forcedColors(forcedColorsPresets.highlightFill),
        },
        '[data-has-preview="true"] > &[data-orientation="vertical"][data-preview-active="true"]::before':
          {
            width: vars.spacing.xs,
            height: vars.size['2xs'],
          },
      },
    },
  },
  'carousel-indicator',
);

function DefaultChevronRightIcon(): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

function DefaultChevronDownIcon(): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

/* -------------------------------------------------------------------------------------------------
 * CarouselRoot
 * -----------------------------------------------------------------------------------------------*/

export type CarouselRootVariants = RecipeVariants<typeof carouselRootRecipe>;
export type CarouselViewportVariants = RecipeVariants<typeof carouselViewportRecipe>;
export type CarouselSlideVariants = RecipeVariants<typeof carouselSlideRecipe>;

export interface CarouselRootProps extends Omit<
  ElementProps<HTMLElement>,
  'role' | 'aria-roledescription'
> {
  /**
   * Scrolling and control orientation axis.
   * When set to `'vertical'`, give `Carousel.Viewport` (or a constrained parent container)
   * an explicit height so the viewport can overflow and scroll.
   * @default 'horizontal'
   */
  orientation?: CarouselOrientation;
  /**
   * Enables wrap-around navigation when at least 2 slides are present.
   * @default true
   */
  loop?: boolean;
  /**
   * Number of slides visible simultaneously within the viewport track.
   * @default 1
   */
  slidesPerView?: CarouselSlidesPerView;
  /**
   * Spacing between slides along the scrolling axis.
   * @default 'md'
   */
  gap?: CarouselGap;
  /** Controlled active slide index (zero-based). */
  activeIndex?: number;
  /**
   * Initial active slide index when uncontrolled.
   * @default 0
   */
  defaultActiveIndex?: number;
  /** Callback fired when the active slide index changes. */
  onActiveIndexChange?: (index: number) => void;
  /**
   * Customizable accessible labels and live-region announcement formatters.
   * Inline objects are fine for static string overrides; hoist or memoise custom
   * callback formatters (`slideLabel`, `indicatorLabel`, `announceSlide`) to avoid
   * unnecessary slide re-renders.
   */
  labels?: CarouselLabels;
  /** Carousel subcomponents (`Viewport`, `Slide`, `Prev`, `Next`, `Indicators`). */
  children?: ReactNode;
}

function CarouselRoot({
  orientation = 'horizontal',
  loop = true,
  slidesPerView = 1,
  gap = 'md',
  activeIndex: controlledActiveIndex,
  defaultActiveIndex = 0,
  onActiveIndexChange,
  labels,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
  className,
  children,
  ref,
  ...props
}: CarouselRootProps): React.JSX.Element {
  const slideSetRef = useRef<Set<HTMLElement>>(new Set());
  const [slides, setSlides] = useState<HTMLElement[]>([]);
  const initialSlideCount = useMemo((): number => countSlideElements(children), [children]);
  const slideCount = slides.length > 0 ? slides.length : initialSlideCount;
  const [measuredSnapCount, setMeasuredSnapCount] = useState<number | null>(null);
  const snapCount =
    slideCount === 0 ? 0 : (measuredSnapCount ?? getDefaultSnapCount(slideCount, slidesPerView));
  const effectiveLoop = loop && snapCount >= 2;

  const labelCarousel = labels?.carousel;
  const labelViewport = labels?.viewport;
  const labelPreviousSlide = labels?.previousSlide;
  const labelNextSlide = labels?.nextSlide;
  const labelIndicators = labels?.indicators;
  const labelSlide = labels?.slideLabel;
  const labelIndicator = labels?.indicatorLabel;
  const labelAnnounceSlide = labels?.announceSlide;

  const resolvedLabels = useMemo(
    (): ResolvedCarouselLabels => ({
      carousel: labelCarousel ?? DEFAULT_CAROUSEL_LABELS.carousel,
      viewport: labelViewport ?? DEFAULT_CAROUSEL_LABELS.viewport,
      previousSlide: labelPreviousSlide ?? DEFAULT_CAROUSEL_LABELS.previousSlide,
      nextSlide: labelNextSlide ?? DEFAULT_CAROUSEL_LABELS.nextSlide,
      indicators: labelIndicators ?? DEFAULT_CAROUSEL_LABELS.indicators,
      slideLabel: labelSlide ?? DEFAULT_CAROUSEL_LABELS.slideLabel,
      indicatorLabel: labelIndicator ?? DEFAULT_CAROUSEL_LABELS.indicatorLabel,
      announceSlide: labelAnnounceSlide ?? DEFAULT_CAROUSEL_LABELS.announceSlide,
    }),
    [
      labelCarousel,
      labelViewport,
      labelPreviousSlide,
      labelNextSlide,
      labelIndicators,
      labelSlide,
      labelIndicator,
      labelAnnounceSlide,
    ],
  );

  const isControlled = controlledActiveIndex !== undefined;
  const [rawActiveIndex, setRawActiveIndex] = useControllableState({
    value: controlledActiveIndex,
    defaultValue: defaultActiveIndex,
    onChange: onActiveIndexChange,
  });

  const activeIndex = clampIndex(rawActiveIndex, snapCount);
  const activeIndexRef = useRef(activeIndex);
  const isControlledRef = useRef(isControlled);
  const slidesRef = useRef(slides);
  const slideCountRef = useRef(slideCount);
  const snapCountRef = useRef(snapCount);
  const effectiveLoopRef = useRef(effectiveLoop);
  const orientationRef = useRef(orientation);
  const slidesPerViewRef = useRef(slidesPerView);
  const labelsRef = useRef(resolvedLabels);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const indicatorsRef = useRef<HTMLDivElement | null>(null);
  const prevRef = useRef<HTMLElement | null>(null);
  const nextRef = useRef<HTMLElement | null>(null);

  const pendingTargetRef = useRef<number | null>(null);
  const requestedFromScrollPosRef = useRef<number | null>(null);
  const settledIndexRef = useRef<number>(activeIndex);
  const hasUserNavigatedRef = useRef(false);
  const hasAppliedInitialScrollRef = useRef(false);
  const pendingFocusRedirectRef = useRef<'prev' | 'next' | null>(null);
  const previewIndexRef = useRef<number | null>(null);
  const previewRafRef = useRef<number | null>(null);
  const lastScrollAtRef = useRef(0);
  const lastWheelAtRef = useRef(0);
  const wrappedBurstRef = useRef(false);

  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [announcement, setAnnouncement] = useState('');
  const [controlledSyncTick, setControlledSyncTick] = useState(0);

  useIsomorphicLayoutEffect(() => {
    activeIndexRef.current = activeIndex;
    isControlledRef.current = isControlled;
    slidesRef.current = slides;
    slideCountRef.current = slideCount;
    snapCountRef.current = snapCount;
    effectiveLoopRef.current = effectiveLoop;
    orientationRef.current = orientation;
    slidesPerViewRef.current = slidesPerView;
    labelsRef.current = resolvedLabels;
  }, [
    activeIndex,
    isControlled,
    slides,
    slideCount,
    snapCount,
    effectiveLoop,
    orientation,
    slidesPerView,
    resolvedLabels,
  ]);

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const clearPreviewRaf = useCallback(() => {
    if (previewRafRef.current !== null) {
      cancelAnimationFrame(previewRafRef.current);
      previewRafRef.current = null;
    }
  }, []);

  const applyIndicatorPreview = useCallback((index: number | null) => {
    if (previewIndexRef.current === index) return;
    previewIndexRef.current = index;
    const container = indicatorsRef.current;
    if (!container) return;
    const buttons = container.querySelectorAll('button');
    if (index === null) {
      container.removeAttribute('data-has-preview');
      for (const button of buttons) {
        button.removeAttribute('data-preview-active');
      }
      return;
    }
    container.setAttribute('data-has-preview', 'true');
    buttons.forEach((button, buttonIndex) => {
      if (buttonIndex === index) {
        button.setAttribute('data-preview-active', 'true');
      } else {
        button.removeAttribute('data-preview-active');
      }
    });
  }, []);

  // Clear preview attributes only after React commits the updated aria-current
  // (or snapCount), avoiding a single-frame pill flash back to the previous dot.
  useIsomorphicLayoutEffect(() => {
    clearPreviewRaf();
    applyIndicatorPreview(null);
  }, [activeIndex, controlledSyncTick, snapCount, clearPreviewRaf, applyIndicatorPreview]);

  useEffect(() => {
    return () => {
      clearSettleTimer();
      clearPreviewRaf();
    };
  }, [clearPreviewRaf, clearSettleTimer]);

  const syncSlides = useCallback(() => {
    const ordered = Array.from(slideSetRef.current).toSorted(compareDomOrder);
    setSlides((prev) => (sameElementList(prev, ordered) ? prev : ordered));
  }, []);

  const registerSlide = useCallback(
    (element: HTMLElement): (() => void) => {
      slideSetRef.current.add(element);
      syncSlides();
      return () => {
        slideSetRef.current.delete(element);
        syncSlides();
      };
    },
    [syncSlides],
  );

  const getSlideIndex = useCallback(
    (element: HTMLElement | null): number => {
      if (!element) return -1;
      return slides.indexOf(element);
    },
    [slides],
  );

  // Redirect focus to the opposite control when a focused Prev/Next button becomes disabled.
  const isPrevDisabled = snapCount <= 1 || (!effectiveLoop && activeIndex <= 0);
  const isNextDisabled = snapCount <= 1 || (!effectiveLoop && activeIndex >= snapCount - 1);

  useEffect(() => {
    const target = pendingFocusRedirectRef.current;
    if (!target) return;
    pendingFocusRedirectRef.current = null;
    if (target === 'next' && isPrevDisabled && !isNextDisabled) {
      nextRef.current?.focus({ preventScroll: true });
    } else if (target === 'prev' && isNextDisabled && !isPrevDisabled) {
      prevRef.current?.focus({ preventScroll: true });
    }
  }, [isPrevDisabled, isNextDisabled]);

  const getNearestSlideIndex = useCallback((): number => {
    const track = viewportRef.current;
    const list = slidesRef.current;
    if (!track || list.length === 0) return activeIndexRef.current;
    const axis = orientationRef.current;
    if (!hasMeasurableLayout(track, axis)) {
      return pendingTargetRef.current ?? activeIndexRef.current;
    }

    const maxScroll = getMaxScroll(track, axis);
    const current = getScrollPos(track, axis);
    const isRtl = axis === 'horizontal' && isRtlElement(track);
    const stopLimit = Math.min(list.length, Math.max(1, snapCountRef.current));

    let nearestIndex = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (let i = 0; i < stopLimit; i += 1) {
      const slide = list[i];
      if (!slide) continue;
      const dist =
        maxScroll > 0
          ? Math.abs(current - getClampedSlideStop(track, slide, axis, maxScroll, isRtl))
          : Math.abs(getSlideDistanceFromViewport(track, slide, axis));
      if (dist < nearestDistance) {
        nearestDistance = dist;
        nearestIndex = i;
      }
    }
    return nearestIndex;
  }, []);

  const performScrollToSlide = useCallback(
    (targetIndex: number, behaviorOverride?: ScrollBehavior): boolean => {
      const track = viewportRef.current;
      const list = slidesRef.current;
      const slide = list[targetIndex];
      if (!track || !slide) return false;

      const axis = orientationRef.current;
      if (!hasMeasurableLayout(track, axis)) return false;

      const current = getScrollPos(track, axis);
      const maxScroll = getMaxScroll(track, axis);
      const isRtl = axis === 'horizontal' && isRtlElement(track);
      const target = getClampedSlideStop(track, slide, axis, maxScroll, isRtl);

      if (Math.abs(target - current) <= 0.5) return false;

      const behavior: ScrollBehavior =
        behaviorOverride ?? (prefersReducedMotion() ? 'auto' : 'smooth');
      if (typeof track.scrollTo === 'function') {
        if (axis === 'vertical') {
          track.scrollTo({ top: target, behavior });
        } else {
          track.scrollTo({ left: target, behavior });
        }
        return true;
      }
      if (behavior === 'instant' || typeof track.scrollBy !== 'function') {
        setScrollPosInstant(track, axis, target);
        return true;
      }
      const step = target - current;
      if (axis === 'vertical') {
        track.scrollBy({ top: step, behavior });
      } else {
        track.scrollBy({ left: step, behavior });
      }
      return true;
    },
    [],
  );

  useIsomorphicLayoutEffect(() => {
    const track = viewportRef.current;
    if (!track) {
      setMeasuredSnapCount(null);
      return;
    }

    const update = () => {
      const stops = measureSnapStops(track, slides, orientation);
      setMeasuredSnapCount(stops ? stops.length : null);
      if (
        !hasAppliedInitialScrollRef.current &&
        slides.length > 0 &&
        hasMeasurableLayout(track, orientation)
      ) {
        hasAppliedInitialScrollRef.current = true;
        const nextSnapCount = stops
          ? stops.length
          : getDefaultSnapCount(slides.length, slidesPerView);
        const initialTarget = clampIndex(activeIndexRef.current, nextSnapCount);
        settledIndexRef.current = initialTarget;
        if (initialTarget > 0) {
          performScrollToSlide(initialTarget, 'instant');
        }
      }
    };

    update();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(track);
    for (const slide of slides) {
      observer.observe(slide);
    }
    return () => {
      observer.disconnect();
    };
  }, [slides, orientation, slidesPerView, gap, performScrollToSlide]);

  const settle = useCallback(() => {
    clearSettleTimer();
    clearPreviewRaf();
    const track = viewportRef.current;
    const count = slideCountRef.current;
    const totalStops = snapCountRef.current;
    if (count === 0) return;

    const axis = orientationRef.current;
    const measurable = track !== null && hasMeasurableLayout(track, axis);
    const currentPos = track ? getScrollPos(track, axis) : null;
    const originPos = requestedFromScrollPosRef.current;
    const pending = pendingTargetRef.current;

    // Ignore stale scrollend belonging to a previous scroll at the exact origin position.
    if (
      pending !== null &&
      originPos !== null &&
      currentPos !== null &&
      Math.abs(currentPos - originPos) <= 0.5 &&
      measurable &&
      getNearestSlideIndex() !== pending
    ) {
      return;
    }

    const settledIndex = measurable
      ? getNearestSlideIndex()
      : pending !== null
        ? pending
        : getNearestSlideIndex();
    pendingTargetRef.current = null;
    requestedFromScrollPosRef.current = null;
    pendingFocusRedirectRef.current = null;
    lastScrollAtRef.current = 0;

    if (settledIndex !== activeIndexRef.current) {
      // Avoid firing a duplicate onActiveIndexChange when scrollToSlide already emitted
      // this exact target and a controlled parent rejected or deferred it.
      if (settledIndex !== pending) {
        setRawActiveIndex(settledIndex);
      }
      if (isControlledRef.current) {
        setControlledSyncTick((n) => n + 1);
      }
    } else {
      // Active index did not change (e.g. snapped back to origin); clear preview now.
      applyIndicatorPreview(null);
    }

    if (hasUserNavigatedRef.current && settledIndex !== settledIndexRef.current) {
      settledIndexRef.current = settledIndex;
      setAnnouncement(
        labelsRef.current.announceSlide({
          index: settledIndex,
          snapCount: totalStops,
          slideCount: count,
          slidesPerView: slidesPerViewRef.current,
        }),
      );
    } else {
      settledIndexRef.current = settledIndex;
    }
  }, [
    applyIndicatorPreview,
    clearPreviewRaf,
    clearSettleTimer,
    getNearestSlideIndex,
    setRawActiveIndex,
  ]);

  const scheduleFallbackSettle = useCallback(() => {
    clearSettleTimer();
    settleTimerRef.current = setTimeout(() => {
      settleTimerRef.current = null;
      settle();
    }, SETTLE_DEBOUNCE_MS);
  }, [clearSettleTimer, settle]);

  const syncControlledScroll = useEffectEvent((targetIndex: number, _syncTick: number) => {
    const currentTarget = pendingTargetRef.current ?? settledIndexRef.current;
    if (targetIndex === currentTarget) return;

    clearPreviewRaf();
    const track = viewportRef.current;
    const axis = orientationRef.current;
    hasAppliedInitialScrollRef.current = true;
    pendingTargetRef.current = targetIndex;
    requestedFromScrollPosRef.current = track ? getScrollPos(track, axis) : null;

    const didScroll = performScrollToSlide(targetIndex);
    if (!didScroll) {
      pendingTargetRef.current = null;
      requestedFromScrollPosRef.current = null;
      settledIndexRef.current = targetIndex;
    } else if (!supportsScrollEnd()) {
      scheduleFallbackSettle();
    }
  });

  useEffect(() => {
    if (controlledActiveIndex === undefined || slides.length === 0) {
      return;
    }
    syncControlledScroll(activeIndex, controlledSyncTick);
  }, [activeIndex, controlledActiveIndex, controlledSyncTick, slides]);

  const scrollToSlide = useCallback(
    (rawIndex: number) => {
      clearSettleTimer();
      clearPreviewRaf();
      const count = snapCountRef.current;
      if (count === 0) return;

      const targetIndex = clampIndex(rawIndex, count);
      const track = viewportRef.current;
      const axis = orientationRef.current;
      const currentPos = track ? getScrollPos(track, axis) : null;

      hasUserNavigatedRef.current = true;
      hasAppliedInitialScrollRef.current = true;
      pendingTargetRef.current = targetIndex;
      requestedFromScrollPosRef.current = currentPos;
      if (targetIndex === activeIndexRef.current) {
        applyIndicatorPreview(null);
      }
      setRawActiveIndex(targetIndex);

      const didScroll = performScrollToSlide(targetIndex);
      if (!didScroll || !supportsScrollEnd()) {
        scheduleFallbackSettle();
      }
    },
    [
      applyIndicatorPreview,
      clearPreviewRaf,
      clearSettleTimer,
      performScrollToSlide,
      scheduleFallbackSettle,
      setRawActiveIndex,
    ],
  );

  const stepBy = useCallback(
    (direction: 'prev' | 'next') => {
      const count = snapCountRef.current;
      if (count <= 1) return;

      const baseIndex = pendingTargetRef.current ?? getNearestSlideIndex();
      const nextIndex = effectiveLoopRef.current
        ? direction === 'next'
          ? (baseIndex + 1) % count
          : (baseIndex - 1 + count) % count
        : direction === 'next'
          ? Math.min(count - 1, baseIndex + 1)
          : Math.max(0, baseIndex - 1);

      if (nextIndex === baseIndex && !effectiveLoopRef.current) return;

      if (!effectiveLoopRef.current) {
        if (direction === 'prev' && nextIndex === 0 && document.activeElement === prevRef.current) {
          pendingFocusRedirectRef.current = 'next';
        } else if (
          direction === 'next' &&
          nextIndex === count - 1 &&
          document.activeElement === nextRef.current
        ) {
          pendingFocusRedirectRef.current = 'prev';
        } else {
          pendingFocusRedirectRef.current = null;
        }
      }

      scrollToSlide(nextIndex);
    },
    [getNearestSlideIndex, scrollToSlide],
  );

  const goToPrev = useCallback(() => {
    stepBy('prev');
  }, [stepBy]);

  const goToNext = useCallback(() => {
    stepBy('next');
  }, [stepBy]);

  const handleScrollSnapChanging = useCallback(
    (target: HTMLElement | null) => {
      if (!target || pendingTargetRef.current !== null) return;
      clearPreviewRaf();
      const slideIndex = slidesRef.current.indexOf(target);
      if (slideIndex < 0) return;
      applyIndicatorPreview(clampIndex(slideIndex, snapCountRef.current));
    },
    [applyIndicatorPreview, clearPreviewRaf],
  );

  const handleScroll = useCallback(() => {
    lastScrollAtRef.current = Date.now();
    if (pendingTargetRef.current === null && !supportsScrollSnapChanging()) {
      if (previewRafRef.current === null) {
        let ran = false;
        const rafId = requestAnimationFrame(() => {
          ran = true;
          previewRafRef.current = null;
          if (pendingTargetRef.current !== null) return;
          const track = viewportRef.current;
          if (!track || !hasMeasurableLayout(track, orientationRef.current)) return;
          applyIndicatorPreview(getNearestSlideIndex());
        });
        if (!ran) {
          previewRafRef.current = rafId;
        }
      }
    }
    if (!supportsScrollEnd()) {
      scheduleFallbackSettle();
    }
  }, [applyIndicatorPreview, getNearestSlideIndex, scheduleFallbackSettle]);

  const handleScrollEnd = useCallback(() => {
    settle();
  }, [settle]);

  const handleWheelWrap = useCallback(
    (event: WheelEvent): boolean => {
      if (!effectiveLoopRef.current || event.defaultPrevented || event.ctrlKey || event.metaKey) {
        return false;
      }
      const track = viewportRef.current;
      if (!track) return false;

      const axis = orientationRef.current;
      const delta = axis === 'vertical' ? event.deltaY : event.deltaX;
      const crossDelta = axis === 'vertical' ? event.deltaX : event.deltaY;
      if (delta === 0 || Math.abs(delta) < Math.abs(crossDelta)) {
        return false;
      }

      const now = Date.now();
      const prevWheelAt = lastWheelAtRef.current;
      lastWheelAtRef.current = now;
      const isNewBurst = prevWheelAt === 0 || now - prevWheelAt >= EDGE_WRAP_BURST_GAP_MS;
      if (isNewBurst) {
        wrappedBurstRef.current = false;
      }

      // Absorb trailing inertia from the wheel burst that just triggered a wrap.
      if (wrappedBurstRef.current) {
        event.preventDefault();
        return true;
      }

      if (!hasMeasurableLayout(track, axis)) return false;
      const maxScroll = getMaxScroll(track, axis);
      if (maxScroll <= EDGE_SCROLL_EPSILON) return false;

      const isRtl = axis === 'horizontal' && isRtlElement(track);
      const current = getScrollPos(track, axis);
      const atStart = isRtl ? current >= -EDGE_SCROLL_EPSILON : current <= EDGE_SCROLL_EPSILON;
      const atEnd = isRtl
        ? current <= -maxScroll + EDGE_SCROLL_EPSILON
        : current >= maxScroll - EDGE_SCROLL_EPSILON;
      const wantsNext = isRtl ? delta < 0 : delta > 0;
      const wantsPrev = isRtl ? delta > 0 : delta < 0;

      if (!((atEnd && wantsNext) || (atStart && wantsPrev))) {
        return false;
      }

      // Wait for a fresh gesture after arriving at the edge so momentum doesn't skip past it.
      if (!isNewBurst) return false;
      if (lastScrollAtRef.current > 0 && now - lastScrollAtRef.current < EDGE_WRAP_BURST_GAP_MS) {
        return false;
      }
      if (pendingTargetRef.current !== null) return false;

      event.preventDefault();
      wrappedBurstRef.current = true;
      stepBy(wantsNext ? 'next' : 'prev');
      return true;
    },
    [stepBy],
  );

  const handleUserInteract = useCallback(() => {
    hasUserNavigatedRef.current = true;
    hasAppliedInitialScrollRef.current = true;
    pendingTargetRef.current = null;
    requestedFromScrollPosRef.current = null;
    pendingFocusRedirectRef.current = null;
  }, []);

  const clearFocusRedirect = useCallback(() => {
    pendingFocusRedirectRef.current = null;
  }, []);

  const publicContextValue = useMemo(
    (): CarouselContextValue => ({
      activeIndex,
      snapCount,
      slideCount,
      orientation,
      scrollToSlide,
      goToPrev,
      goToNext,
      isPrevDisabled,
      isNextDisabled,
    }),
    [
      activeIndex,
      snapCount,
      slideCount,
      orientation,
      scrollToSlide,
      goToPrev,
      goToNext,
      isPrevDisabled,
      isNextDisabled,
    ],
  );

  const internalContextValue = useMemo(
    (): CarouselInternalContextValue => ({
      ...publicContextValue,
      effectiveLoop,
      slidesPerView,
      labels: resolvedLabels,
      viewportRef,
      indicatorsRef,
      prevRef,
      nextRef,
      registerSlide,
      getSlideIndex,
      handleScroll,
      handleScrollEnd,
      handleScrollSnapChanging,
      handleWheelWrap,
      handleUserInteract,
      clearFocusRedirect,
    }),
    [
      publicContextValue,
      effectiveLoop,
      slidesPerView,
      resolvedLabels,
      registerSlide,
      getSlideIndex,
      handleScroll,
      handleScrollEnd,
      handleScrollSnapChanging,
      handleWheelWrap,
      handleUserInteract,
      clearFocusRedirect,
    ],
  );

  return (
    <CarouselInternalContext value={internalContextValue}>
      <CarouselPublicContext value={publicContextValue}>
        <section
          {...props}
          ref={ref}
          aria-roledescription="carousel"
          aria-label={ariaLabel ?? (ariaLabelledby ? undefined : resolvedLabels.carousel)}
          aria-labelledby={ariaLabelledby}
          data-orientation={orientation}
          className={cx(carouselRootRecipe({ gap }), className)}
        >
          {children}
          <VisuallyHidden>
            <output aria-live="polite" aria-atomic="true">
              {announcement}
            </output>
          </VisuallyHidden>
        </section>
      </CarouselPublicContext>
    </CarouselInternalContext>
  );
}

/* -------------------------------------------------------------------------------------------------
 * CarouselViewport
 * -----------------------------------------------------------------------------------------------*/

export interface CarouselViewportProps extends Omit<ElementProps<HTMLDivElement>, 'role'> {
  /**
   * `Carousel.Slide` items rendered inside the scrollable track.
   * Place `Carousel.Slide` elements as direct children (fragments are supported) for
   * accurate server-rendered slide counts, indicators, and labels.
   * When `Carousel.Root` uses `orientation="vertical"`, give `Carousel.Viewport`
   * (or a constrained parent container) an explicit height so it can overflow and scroll.
   */
  children?: ReactNode;
}

function CarouselViewport({
  className,
  children,
  onScroll,
  onPointerDown,
  onTouchStart,
  onWheel,
  onKeyDown,
  ref,
  'aria-label': ariaLabel,
  ...props
}: CarouselViewportProps): React.JSX.Element {
  const {
    orientation,
    effectiveLoop,
    labels,
    viewportRef,
    handleScroll,
    handleScrollEnd,
    handleScrollSnapChanging,
    handleWheelWrap,
    handleUserInteract,
  } = useCarouselInternal();
  const mergedRef = useMergeRefs<HTMLDivElement>(viewportRef, ref);

  const onNativeScrollEnd = useEffectEvent((): void => {
    handleScrollEnd();
  });

  const onNativeScrollSnapChanging = useEffectEvent((event: Event): void => {
    handleScrollSnapChanging(readSnapTarget(event, orientation));
  });

  const onNativeWheel = useEffectEvent((event: WheelEvent): void => {
    handleWheelWrap(event);
  });

  useEffect(() => {
    const node = viewportRef.current;
    if (!node || !supportsScrollEnd()) return;
    node.addEventListener('scrollend', onNativeScrollEnd);
    return () => {
      node.removeEventListener('scrollend', onNativeScrollEnd);
    };
  }, [viewportRef]);

  useEffect(() => {
    const node = viewportRef.current;
    if (!node || !supportsScrollSnapChanging()) return;
    node.addEventListener('scrollsnapchanging', onNativeScrollSnapChanging);
    return () => {
      node.removeEventListener('scrollsnapchanging', onNativeScrollSnapChanging);
    };
  }, [viewportRef]);

  useEffect(() => {
    const node = viewportRef.current;
    if (!node || !effectiveLoop) return;
    node.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => {
      node.removeEventListener('wheel', onNativeWheel);
    };
  }, [viewportRef, effectiveLoop]);

  const combinedOnScroll = useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      handleScroll();
      onScroll?.(event);
    },
    [handleScroll, onScroll],
  );

  const combinedOnPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      handleUserInteract();
      onPointerDown?.(event);
    },
    [handleUserInteract, onPointerDown],
  );

  const combinedOnTouchStart = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      handleUserInteract();
      onTouchStart?.(event);
    },
    [handleUserInteract, onTouchStart],
  );

  const combinedOnWheel = useCallback(
    (event: React.WheelEvent<HTMLDivElement>) => {
      if (!event.defaultPrevented) {
        handleUserInteract();
      }
      onWheel?.(event);
    },
    [handleUserInteract, onWheel],
  );

  const combinedOnKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.target === event.currentTarget && VIEWPORT_SCROLL_KEYS.has(event.key)) {
        handleUserInteract();
      }
      onKeyDown?.(event);
    },
    [handleUserInteract, onKeyDown],
  );

  const indexedChildren = indexDirectSlides(children, { count: 0 });

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      {...props}
      ref={mergedRef}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      aria-label={ariaLabel ?? labels.viewport}
      data-orientation={orientation}
      data-loop={effectiveLoop ? 'true' : undefined}
      onScroll={combinedOnScroll}
      onPointerDown={combinedOnPointerDown}
      onTouchStart={combinedOnTouchStart}
      onWheel={combinedOnWheel}
      onKeyDown={combinedOnKeyDown}
      className={cx(carouselViewportRecipe({ orientation }), className)}
    >
      {indexedChildren}
    </div>
  );
}

/* -------------------------------------------------------------------------------------------------
 * CarouselSlide
 * -----------------------------------------------------------------------------------------------*/

export interface CarouselSlideProps extends Omit<
  ElementProps<HTMLDivElement>,
  'role' | 'aria-roledescription'
> {
  /** Slide content. */
  children?: ReactNode;
}

function CarouselSlide({
  className,
  children,
  ref,
  'aria-label': ariaLabel,
  ...props
}: CarouselSlideProps): React.JSX.Element {
  const {
    orientation,
    slidesPerView,
    slideCount,
    activeIndex,
    labels,
    registerSlide,
    getSlideIndex,
  } = useCarouselInternal();
  const ssrIndex = use(SlideIndexContext);
  const [slideNode, setSlideNode] = useState<HTMLDivElement | null>(null);
  const registerRef = useCallback(
    (node: HTMLDivElement | null): (() => void) | void => {
      setSlideNode(node);
      if (!node) return;
      return registerSlide(node);
    },
    [registerSlide],
  );
  const mergedRef = useMergeRefs<HTMLDivElement>(registerRef, ref);

  const domIndex = getSlideIndex(slideNode);
  const index = domIndex >= 0 ? domIndex : ssrIndex;
  const computedLabel =
    ariaLabel ?? (index >= 0 && slideCount > 0 ? labels.slideLabel(index, slideCount) : undefined);
  const isActive = index >= 0 && index === activeIndex;

  return (
    <div
      {...props}
      ref={mergedRef}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-roledescription="slide"
      aria-label={computedLabel}
      data-active={isActive ? 'true' : undefined}
      className={cx(carouselSlideRecipe({ orientation, slidesPerView }), className)}
    >
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------------------------------
 * CarouselPrev / CarouselNext
 * -----------------------------------------------------------------------------------------------*/

export interface CarouselControlRenderProps extends ElementProps<HTMLButtonElement> {
  disabled?: boolean;
  'data-disabled'?: '';
  children?: ReactNode;
}

export interface CarouselPrevProps extends ElementProps<HTMLButtonElement> {
  /** Custom element or render function for the previous-slide control. */
  render?: RenderProp<CarouselControlRenderProps>;
  /** Custom content inside the control; defaults to a chevron icon. */
  children?: ReactNode;
}

export interface CarouselNextProps extends ElementProps<HTMLButtonElement> {
  /** Custom element or render function for the next-slide control. */
  render?: RenderProp<CarouselControlRenderProps>;
  /** Custom content inside the control; defaults to a chevron icon. */
  children?: ReactNode;
}

const CAROUSEL_CONTROL_BASE_WINS: readonly string[] = [
  'disabled',
  'aria-disabled',
  'aria-label',
  'data-disabled',
];

const CAROUSEL_CONTROL_DISABLED_BASE_WINS: readonly string[] = [
  ...CAROUSEL_CONTROL_BASE_WINS,
  'tabIndex',
  'href',
  'download',
  'onAuxClick',
];

function isNativeButtonRender(render: RenderProp<CarouselControlRenderProps> | undefined): boolean {
  if (render === undefined || render === 'button') return true;
  return React.isValidElement(render) && (render.type === 'button' || render.type === Button);
}

function isNonNativeIntrinsicRender(
  render: RenderProp<CarouselControlRenderProps> | undefined,
): boolean {
  if (typeof render === 'string') return render !== 'button';
  return (
    React.isValidElement(render) && typeof render.type === 'string' && render.type !== 'button'
  );
}

function defaultControlRender(defaultProps: CarouselControlRenderProps): React.JSX.Element {
  return <button type="button" {...defaultProps} />;
}

interface CarouselControlProps extends CarouselPrevProps {
  direction: 'prev' | 'next';
}

function CarouselControl({
  direction,
  render,
  className,
  children,
  disabled: disabledProp,
  onClick,
  onAuxClick,
  onKeyDown,
  tabIndex,
  ref,
  'aria-label': ariaLabel,
  ...props
}: CarouselControlProps): React.JSX.Element {
  const {
    orientation,
    labels,
    isPrevDisabled,
    isNextDisabled,
    prevRef,
    nextRef,
    goToPrev,
    goToNext,
  } = useCarouselInternal();
  const isPrev = direction === 'prev';
  const controlRef = isPrev ? prevRef : nextRef;
  const mergedRef = useMergeRefs<HTMLElement>(controlRef, ref);
  const isDisabled = disabledProp ?? (isPrev ? isPrevDisabled : isNextDisabled);
  const isNativeButton = isNativeButtonRender(render);
  const isNonNativeIntrinsic = isNonNativeIntrinsicRender(render);

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (isDisabled) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onClick?.(event);
      if (event.defaultPrevented) return;

      if (isPrev) {
        goToPrev();
      } else {
        goToNext();
      }
    },
    [goToNext, goToPrev, isDisabled, isPrev, onClick],
  );

  const handleAuxClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (isDisabled) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onAuxClick?.(event);
    },
    [isDisabled, onAuxClick],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (isDisabled && isNonNativeIntrinsic && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onKeyDown?.(event);
    },
    [isDisabled, isNonNativeIntrinsic, onKeyDown],
  );

  const defaultIcon = (
    <span
      aria-hidden="true"
      className={cx(iconSlotStyle, chevronRotateRecipe({ direction, orientation }))}
    >
      {orientation === 'vertical'
        ? renderIcon('chevronDown', DefaultChevronDownIcon)
        : renderIcon('chevronRight', DefaultChevronRightIcon)}
    </span>
  );

  const isAnchorRender = render === 'a' || (React.isValidElement(render) && render.type === 'a');

  const renderProps: CarouselControlRenderProps = {
    ...props,
    ...buttonRenderAttrs(render, isDisabled),
    ref: mergedRef,
    ...(isNativeButton
      ? { disabled: isDisabled, tabIndex }
      : isNonNativeIntrinsic
        ? {
            role: isDisabled && isAnchorRender ? (props.role ?? 'link') : props.role,
            'aria-disabled': isDisabled || undefined,
            'data-disabled': isDisabled ? '' : undefined,
            tabIndex: isDisabled ? -1 : tabIndex,
          }
        : {
            disabled: isDisabled,
            'aria-disabled': isDisabled || undefined,
            'data-disabled': isDisabled ? '' : undefined,
            tabIndex,
          }),
    'aria-label': ariaLabel ?? (isPrev ? labels.previousSlide : labels.nextSlide),
    onClick: handleClick,
    onAuxClick: isDisabled || onAuxClick ? handleAuxClick : undefined,
    onKeyDown: handleKeyDown,
    className: cx(carouselControlRecipe(), className),
    children: children ?? defaultIcon,
  };

  return useRender({
    render,
    props: renderProps,
    eventHandlerOrder: isDisabled ? 'base-first' : 'element-first',
    baseWins: isDisabled ? CAROUSEL_CONTROL_DISABLED_BASE_WINS : CAROUSEL_CONTROL_BASE_WINS,
    defaultRender: defaultControlRender,
  });
}

function CarouselPrev(props: CarouselPrevProps): React.JSX.Element {
  return <CarouselControl direction="prev" {...props} />;
}

function CarouselNext(props: CarouselNextProps): React.JSX.Element {
  return <CarouselControl direction="next" {...props} />;
}

/* -------------------------------------------------------------------------------------------------
 * CarouselIndicators
 * -----------------------------------------------------------------------------------------------*/

export type CarouselIndicatorsProps = Omit<ElementProps<HTMLDivElement>, 'role' | 'children'>;

function CarouselIndicators({
  className,
  ref,
  'aria-label': ariaLabel,
  ...props
}: CarouselIndicatorsProps): React.JSX.Element {
  const {
    orientation,
    activeIndex,
    snapCount,
    labels,
    indicatorsRef,
    scrollToSlide,
    clearFocusRedirect,
  } = useCarouselInternal();
  const mergedRef = useMergeRefs<HTMLDivElement>(indicatorsRef, ref);

  return (
    <div
      {...props}
      ref={mergedRef}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-label={ariaLabel ?? labels.indicators}
      data-orientation={orientation}
      className={cx(carouselIndicatorsRecipe({ orientation }), className)}
    >
      {Array.from({ length: snapCount }, (_, index) => {
        const isCurrent = index === activeIndex;
        return (
          <button
            key={index}
            type="button"
            aria-label={labels.indicatorLabel(index, snapCount)}
            aria-current={isCurrent ? 'true' : undefined}
            data-orientation={orientation}
            className={carouselIndicatorDotRecipe()}
            onClick={() => {
              clearFocusRedirect();
              scrollToSlide(index);
            }}
          />
        );
      })}
    </div>
  );
}

CarouselRoot.displayName = 'Carousel.Root';
CarouselViewport.displayName = 'Carousel.Viewport';
CarouselSlide.displayName = 'Carousel.Slide';
CarouselPrev.displayName = 'Carousel.Prev';
CarouselNext.displayName = 'Carousel.Next';
CarouselIndicators.displayName = 'Carousel.Indicators';

export {
  CarouselRoot as Root,
  CarouselViewport as Viewport,
  CarouselSlide as Slide,
  CarouselPrev as Prev,
  CarouselNext as Next,
  CarouselIndicators as Indicators,
};

export type {
  CarouselRootProps as RootProps,
  CarouselViewportProps as ViewportProps,
  CarouselSlideProps as SlideProps,
  CarouselPrevProps as PrevProps,
  CarouselNextProps as NextProps,
  CarouselIndicatorsProps as IndicatorsProps,
};

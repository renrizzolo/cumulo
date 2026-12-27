'use client';

import { createThemeContract, cx, recipe, style, type RecipeVariants } from '@cumulo/css';
import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { forcedColors, forcedColorsPresets } from '../forcedColors.js';
import { useControllableState } from '../hooks/useControllableState.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { useRender, type RenderProp } from '../hooks/useRender.js';
import { iconSlotStyle, renderIcon } from '../icons.js';
import { focusRing } from '../intents.js';
import { buttonTypeProps } from './Button.js';
import { VisuallyHidden } from './VisuallyHidden.js';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export type CarouselOrientation = 'horizontal' | 'vertical';
export type CarouselSlidesPerView = 1 | 2 | 3 | 'auto';
export type CarouselGap = 'none' | 'xs' | 'sm' | 'md' | 'lg';

export const carouselContract = createThemeContract(
  {
    gap: null,
    controlOffset: null,
    controlSize: null,
  },
  'carousel',
);

const carouselInternalContract = createThemeContract(
  {
    current: null,
    childrenCount: null,
  },
  'carousel',
);

const CURRENT_VAR_NAME = carouselInternalContract.current.slice(4, -1);
const CHILDREN_COUNT_VAR_NAME = carouselInternalContract.childrenCount.slice(4, -1);
const PARKING_FIRST_ORDER = `clamp(0, ${carouselInternalContract.current} - (var(${CHILDREN_COUNT_VAR_NAME}, sibling-count()) - 3), 1)`;
const PARKING_LAST_ORDER = `calc(-1 * clamp(0, 2 - ${carouselInternalContract.current}, 1))`;

const SETTLE_DEBOUNCE_MS = 120;

/* -------------------------------------------------------------------------------------------------
 * Helpers
 * -----------------------------------------------------------------------------------------------*/

function clampIndex(index: number, count: number): number {
  if (count <= 0) return Math.max(0, index);
  return Math.max(0, Math.min(index, count - 1));
}

function compareDomOrder(a: HTMLElement, b: HTMLElement): number {
  if (a === b) return 0;
  const pos = a.compareDocumentPosition(b);
  if ((pos & Node.DOCUMENT_POSITION_FOLLOWING) !== 0) return -1;
  if ((pos & Node.DOCUMENT_POSITION_PRECEDING) !== 0) return 1;
  return 0;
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

function supportsSiblingCount(): boolean {
  return (
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('order: sibling-count()')
  );
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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

function getSlideOffsetFromTrackStart(
  track: HTMLElement,
  slide: HTMLElement,
  orientation: CarouselOrientation,
): number {
  const trackRect = track.getBoundingClientRect();
  const slideRect = slide.getBoundingClientRect();
  return orientation === 'vertical'
    ? slideRect.top - trackRect.top + track.scrollTop
    : slideRect.left - trackRect.left + track.scrollLeft;
}

function getSlideDistanceFromViewport(
  track: HTMLElement,
  slide: HTMLElement,
  orientation: CarouselOrientation,
  slidesPerView: CarouselSlidesPerView,
): number {
  const trackRect = track.getBoundingClientRect();
  const slideRect = slide.getBoundingClientRect();
  if (slidesPerView === 1) {
    const trackCenter =
      orientation === 'vertical'
        ? trackRect.top + trackRect.height / 2
        : trackRect.left + trackRect.width / 2;
    const slideCenter =
      orientation === 'vertical'
        ? slideRect.top + slideRect.height / 2
        : slideRect.left + slideRect.width / 2;
    return slideCenter - trackCenter;
  }
  return orientation === 'vertical'
    ? slideRect.top - trackRect.top
    : slideRect.left - trackRect.left;
}

function hasMeasurableLayout(track: HTMLElement, orientation: CarouselOrientation): boolean {
  const rect = track.getBoundingClientRect();
  return orientation === 'vertical' ? rect.height > 0 : rect.width > 0;
}

function getParkingKey(current: number, count: number): string {
  if (count < 3) return 'none';
  const parkLast = current <= 1;
  const parkFirst = current >= count - 2;
  if (parkLast && parkFirst) return 'both';
  if (parkLast) return 'start';
  if (parkFirst) return 'end';
  return 'none';
}

/* -------------------------------------------------------------------------------------------------
 * Context
 * -----------------------------------------------------------------------------------------------*/

export interface CarouselContextValue {
  orientation: CarouselOrientation;
  loop: boolean;
  effectiveLoop: boolean;
  slidesPerView: CarouselSlidesPerView;
  gap: CarouselGap;
  activeIndex: number;
  slideCount: number;
  slides: readonly HTMLElement[];
  viewportRef: React.RefObject<HTMLDivElement | null>;
  prevRef: React.RefObject<HTMLElement | null>;
  nextRef: React.RefObject<HTMLElement | null>;
  isPrevDisabled: boolean;
  isNextDisabled: boolean;
  registerSlide: (element: HTMLElement) => () => void;
  getSlideIndex: (element: HTMLElement | null) => number;
  scrollToSlide: (index: number, options?: { fromIndicator?: boolean }) => void;
  goToPrev: () => void;
  goToNext: () => void;
  handleScroll: () => void;
  handleScrollEnd: () => void;
  requestFocusRedirect: (target: 'prev' | 'next') => void;
}

const CarouselContext = createContext<CarouselContextValue | null>(null);

export const useCarousel = (): CarouselContextValue => {
  const context = use(CarouselContext);
  if (!context) {
    throw new Error('useCarousel must be used within a Carousel.Root');
  }
  return context;
};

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
        gap: vars.spacing.md,
        controlOffset: vars.spacing.sm,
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
      orientation: {
        horizontal: {},
        vertical: {},
      },
    },
    defaultVariants: {
      gap: 'md',
      orientation: 'horizontal',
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
      '@media': {
        '(prefers-reduced-motion: no-preference)': {
          scrollBehavior: 'smooth',
        },
      },
      selectors: {
        '&[data-loop="true"] > :first-child': {
          order: PARKING_FIRST_ORDER,
        },
        '&[data-loop="true"] > :last-child': {
          order: PARKING_LAST_ORDER,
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
          scrollSnapAlign: 'center',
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
      minWidth: '24px',
      minHeight: '24px',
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
      ':hover': {
        selectors: {
          '&:not(:disabled)': {
            backgroundColor: vars.surface.secondary.DEFAULT,
          },
        },
      },
      ':disabled': {
        opacity: vars.disabled.opacity,
        cursor: 'not-allowed',
        boxShadow: 'none',
      },
      ...forcedColors({
        borderColor: 'ButtonText',
        backgroundColor: 'ButtonFace',
        color: 'ButtonText',
      }),
    },
    variants: {
      direction: {
        prev: {},
        next: {},
      },
      orientation: {
        horizontal: {},
        vertical: {},
      },
    },
    defaultVariants: {
      direction: 'next',
      orientation: 'horizontal',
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
        prev: {},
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
        style: { transform: 'rotate(180deg)' },
      },
      {
        variants: { direction: 'prev', orientation: 'vertical' },
        style: { transform: 'rotate(180deg)' },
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

const carouselIndicatorDotStyle = style(
  {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: '24px',
    minHeight: '24px',
    padding: 0,
    border: 'none',
    backgroundColor: 'transparent',
    backgroundClip: 'padding-box',
    borderRadius: vars.radius.full,
    cursor: 'pointer',
    touchAction: 'manipulation',
    color: vars.surface.fg,
    outline: 'none',
    ':focus-visible': {
      outline: `2px solid ${vars.primary['600']}`,
      outlineOffset: '1px',
      ...forcedColors(forcedColorsPresets.focusOutlineColor),
    },
    selectors: {
      '&::before': {
        content: '""',
        display: 'block',
        width: '8px',
        height: '8px',
        borderRadius: vars.radius.full,
        backgroundColor: vars.surface.subtle,
        transition: `width ${vars.duration.fast} ${vars.ease.default}, height ${vars.duration.fast} ${vars.ease.default}, background-color ${vars.duration.fast} ${vars.ease.default}`,
        ...forcedColors(forcedColorsPresets.canvasDot),
      },
      '&:hover::before': {
        backgroundColor: vars.surface.muted,
      },
      '&[aria-current="true"]::before': {
        width: '20px',
        height: '8px',
        backgroundColor: vars.primary['600'],
        ...forcedColors(forcedColorsPresets.highlightFill),
      },
      '&[data-orientation="vertical"][aria-current="true"]::before': {
        width: '8px',
        height: '20px',
      },
    },
  },
  { prefix: 'carousel-indicator', layer: 'components' },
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
   * @default 'horizontal'
   */
  orientation?: CarouselOrientation;
  /**
   * Enables continuous wrap-around navigation when at least 3 slides are present.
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
  className,
  children,
  ref,
  ...props
}: CarouselRootProps): React.JSX.Element {
  const slideSetRef = useRef<Set<HTMLElement>>(new Set());
  const [slides, setSlides] = useState<HTMLElement[]>([]);
  const slideCount = slides.length;
  const effectiveLoop = loop && slideCount >= 3;

  const [rawActiveIndex, setRawActiveIndex] = useControllableState({
    value: controlledActiveIndex,
    defaultValue: defaultActiveIndex,
    onChange: onActiveIndexChange,
  });

  const activeIndex = clampIndex(rawActiveIndex, slideCount);
  const activeIndexRef = useRef(activeIndex);
  const slidesRef = useRef(slides);
  const slideCountRef = useRef(slideCount);
  const effectiveLoopRef = useRef(effectiveLoop);
  const orientationRef = useRef(orientation);
  const slidesPerViewRef = useRef(slidesPerView);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const prevRef = useRef<HTMLElement | null>(null);
  const nextRef = useRef<HTMLElement | null>(null);

  const pendingTargetRef = useRef<number | null>(null);
  const requestedFromScrollPosRef = useRef<number | null>(null);
  const settledIndexRef = useRef<number>(activeIndex);
  const hasUserNavigatedRef = useRef(false);
  const isCompensatingScrollRef = useRef(false);
  const unparkedForMarkerRef = useRef(false);
  const queuedStepRef = useRef<'prev' | 'next' | null>(null);
  const pendingFocusRedirectRef = useRef<'prev' | 'next' | null>(null);

  const scrollRafRef = useRef<number | null>(null);
  const compensatingScrollRafRef = useRef<number | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const overflowRestoreRaf1Ref = useRef<number | null>(null);
  const overflowRestoreRaf2Ref = useRef<number | null>(null);

  const [announcement, setAnnouncement] = useState('');

  useIsomorphicLayoutEffect(() => {
    activeIndexRef.current = activeIndex;
    slidesRef.current = slides;
    slideCountRef.current = slideCount;
    effectiveLoopRef.current = effectiveLoop;
    orientationRef.current = orientation;
    slidesPerViewRef.current = slidesPerView;
  }, [activeIndex, slides, slideCount, effectiveLoop, orientation, slidesPerView]);

  const cancelOverflowRestore = useCallback(() => {
    if (overflowRestoreRaf1Ref.current !== null) {
      cancelAnimationFrame(overflowRestoreRaf1Ref.current);
      overflowRestoreRaf1Ref.current = null;
    }
    if (overflowRestoreRaf2Ref.current !== null) {
      cancelAnimationFrame(overflowRestoreRaf2Ref.current);
      overflowRestoreRaf2Ref.current = null;
    }
  }, []);

  const clearOverflowLock = useCallback(() => {
    const track = viewportRef.current;
    if (!track) return;
    track.style.overflowX = '';
    track.style.overflowY = '';
  }, []);

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
      }
      if (compensatingScrollRafRef.current !== null) {
        cancelAnimationFrame(compensatingScrollRafRef.current);
      }
      clearSettleTimer();
      cancelOverflowRestore();
      clearOverflowLock();
    };
  }, [cancelOverflowRestore, clearOverflowLock, clearSettleTimer]);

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

  const applyParking = useCallback(
    (
      nextCurrent: number | 'initial',
      anchorIndex: number,
      options?: { lockOverflow?: boolean },
    ) => {
      const track = viewportRef.current;
      const list = slidesRef.current;
      const count = list.length;
      if (!track || !effectiveLoopRef.current || count < 3) return;

      const lockOverflow = options?.lockOverflow ?? true;
      const axis = orientationRef.current;
      const anchorSlide = list[clampIndex(anchorIndex, count)];
      const prevRaw = track.style.getPropertyValue(CURRENT_VAR_NAME);
      const nextRaw = nextCurrent === 'initial' ? 'initial' : String(nextCurrent);

      if (prevRaw === nextRaw) return;

      const prevKey =
        prevRaw && prevRaw !== 'initial' ? getParkingKey(Number(prevRaw), count) : 'none';
      const nextKey = nextCurrent === 'initial' ? 'none' : getParkingKey(nextCurrent, count);

      if (prevKey === nextKey) {
        track.style.setProperty(CURRENT_VAR_NAME, nextRaw);
        return;
      }

      const measurable = anchorSlide !== undefined && hasMeasurableLayout(track, axis);
      const beforeOffset =
        measurable && anchorSlide ? getSlideOffsetFromTrackStart(track, anchorSlide, axis) : 0;

      cancelOverflowRestore();
      track.style.scrollSnapType = 'none';
      track.style.scrollBehavior = 'auto';
      if (lockOverflow) {
        if (axis === 'vertical') {
          track.style.overflowY = 'hidden';
        } else {
          track.style.overflowX = 'hidden';
        }
      } else {
        track.style.overflowX = '';
        track.style.overflowY = '';
      }

      track.style.setProperty(CURRENT_VAR_NAME, nextRaw);

      if (measurable && anchorSlide) {
        const afterOffset = getSlideOffsetFromTrackStart(track, anchorSlide, axis);
        const delta = afterOffset - beforeOffset;
        if (Math.abs(delta) > 0.5) {
          isCompensatingScrollRef.current = true;
          setScrollPosInstant(track, axis, getScrollPos(track, axis) + delta);
          if (compensatingScrollRafRef.current !== null) {
            cancelAnimationFrame(compensatingScrollRafRef.current);
          }
          compensatingScrollRafRef.current = requestAnimationFrame(() => {
            compensatingScrollRafRef.current = null;
            isCompensatingScrollRef.current = false;
          });
        }
      }

      track.style.scrollSnapType = '';
      track.style.scrollBehavior = '';

      if (lockOverflow) {
        overflowRestoreRaf1Ref.current = requestAnimationFrame(() => {
          overflowRestoreRaf1Ref.current = null;
          overflowRestoreRaf2Ref.current = requestAnimationFrame(() => {
            overflowRestoreRaf2Ref.current = null;
            if (axis === 'vertical') {
              track.style.overflowY = '';
            } else {
              track.style.overflowX = '';
            }
          });
        });
      }
    },
    [cancelOverflowRestore],
  );

  // Supply --carousel-children-count only where sibling-count() is unsupported.
  useEffect(() => {
    const track = viewportRef.current;
    if (!track) return;
    if (!effectiveLoop) {
      track.style.removeProperty(CURRENT_VAR_NAME);
      track.style.removeProperty(CHILDREN_COUNT_VAR_NAME);
      return;
    }
    if (!supportsSiblingCount()) {
      track.style.setProperty(CHILDREN_COUNT_VAR_NAME, String(slideCount));
    } else {
      track.style.removeProperty(CHILDREN_COUNT_VAR_NAME);
    }
  }, [effectiveLoop, slideCount]);

  // Initialize parking silently on mount when looping is active.
  useEffect(() => {
    if (!effectiveLoop || slideCount < 3) return;
    const track = viewportRef.current;
    if (!track) return;
    if (!track.style.getPropertyValue(CURRENT_VAR_NAME)) {
      applyParking(activeIndexRef.current, activeIndexRef.current, { lockOverflow: false });
    }
  }, [applyParking, effectiveLoop, slideCount]);

  // Redirect focus to the opposite control when a focused Prev/Next button becomes disabled.
  const isPrevDisabled = slideCount <= 1 || (!effectiveLoop && activeIndex <= 0);
  const isNextDisabled = slideCount <= 1 || (!effectiveLoop && activeIndex >= slideCount - 1);

  useEffect(() => {
    const target = pendingFocusRedirectRef.current;
    if (!target) return;
    if (target === 'next' && isPrevDisabled && !isNextDisabled) {
      pendingFocusRedirectRef.current = null;
      nextRef.current?.focus();
    } else if (target === 'prev' && isNextDisabled && !isPrevDisabled) {
      pendingFocusRedirectRef.current = null;
      prevRef.current?.focus();
    }
  }, [isPrevDisabled, isNextDisabled]);

  const getNearestSlideIndex = useCallback((): number => {
    const track = viewportRef.current;
    const list = slidesRef.current;
    if (!track || list.length === 0) return activeIndexRef.current;
    if (!hasMeasurableLayout(track, orientationRef.current)) {
      return pendingTargetRef.current ?? activeIndexRef.current;
    }

    let nearestIndex = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (let i = 0; i < list.length; i += 1) {
      const slide = list[i];
      if (!slide) continue;
      const dist = Math.abs(
        getSlideDistanceFromViewport(
          track,
          slide,
          orientationRef.current,
          slidesPerViewRef.current,
        ),
      );
      if (dist < nearestDistance) {
        nearestDistance = dist;
        nearestIndex = i;
      }
    }
    return nearestIndex;
  }, []);

  const performScrollToSlide = useCallback((targetIndex: number): boolean => {
    const track = viewportRef.current;
    const list = slidesRef.current;
    const slide = list[targetIndex];
    if (!track || !slide) return false;

    const axis = orientationRef.current;
    if (!hasMeasurableLayout(track, axis)) return false;

    const delta = getSlideDistanceFromViewport(track, slide, axis, slidesPerViewRef.current);
    if (Math.abs(delta) <= 0.5) return false;

    const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';
    if (typeof track.scrollBy === 'function') {
      if (axis === 'vertical') {
        track.scrollBy({ top: delta, behavior });
      } else {
        track.scrollBy({ left: delta, behavior });
      }
      return true;
    }
    if (typeof track.scrollTo === 'function') {
      if (axis === 'vertical') {
        track.scrollTo({ top: track.scrollTop + delta, behavior });
      } else {
        track.scrollTo({ left: track.scrollLeft + delta, behavior });
      }
      return true;
    }
    setScrollPosInstant(track, axis, getScrollPos(track, axis) + delta);
    return true;
  }, []);

  const settleRef = useRef<() => void>(() => {});

  const scheduleFallbackSettle = useCallback(() => {
    clearSettleTimer();
    settleTimerRef.current = setTimeout(() => {
      settleTimerRef.current = null;
      settleRef.current();
    }, SETTLE_DEBOUNCE_MS);
  }, [clearSettleTimer]);

  const scrollToSlide = useCallback(
    (rawIndex: number, options?: { fromIndicator?: boolean }) => {
      clearSettleTimer();
      const count = slideCountRef.current;
      if (count === 0) return;

      const targetIndex = clampIndex(rawIndex, count);
      const fromIndicator = options?.fromIndicator ?? false;
      const track = viewportRef.current;
      const axis = orientationRef.current;

      if (fromIndicator && effectiveLoopRef.current && targetIndex !== activeIndexRef.current) {
        unparkedForMarkerRef.current = true;
        const anchorIndex =
          track && hasMeasurableLayout(track, axis)
            ? getNearestSlideIndex()
            : activeIndexRef.current;
        applyParking('initial', anchorIndex, { lockOverflow: false });
      }

      const currentPos = track ? getScrollPos(track, axis) : null;
      hasUserNavigatedRef.current = true;
      pendingTargetRef.current = targetIndex;
      requestedFromScrollPosRef.current = currentPos;
      setRawActiveIndex(targetIndex);

      const didScroll = performScrollToSlide(targetIndex);
      if (!didScroll || !supportsScrollEnd()) {
        scheduleFallbackSettle();
      }
    },
    [
      applyParking,
      clearSettleTimer,
      getNearestSlideIndex,
      performScrollToSlide,
      scheduleFallbackSettle,
      setRawActiveIndex,
    ],
  );

  const stepBy = useCallback(
    (direction: 'prev' | 'next') => {
      const count = slideCountRef.current;
      if (count <= 1) return;

      if (unparkedForMarkerRef.current && effectiveLoopRef.current) {
        queuedStepRef.current = direction;
        return;
      }

      const baseIndex = pendingTargetRef.current ?? getNearestSlideIndex();
      let nextIndex: number;
      if (effectiveLoopRef.current) {
        nextIndex =
          direction === 'next' ? (baseIndex + 1) % count : (baseIndex - 1 + count) % count;
      } else {
        nextIndex =
          direction === 'next' ? Math.min(count - 1, baseIndex + 1) : Math.max(0, baseIndex - 1);
      }

      if (nextIndex === baseIndex && !effectiveLoopRef.current) return;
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

  const settle = useCallback(() => {
    clearSettleTimer();
    const track = viewportRef.current;
    const count = slideCountRef.current;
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

    if (settledIndex !== activeIndexRef.current) {
      setRawActiveIndex(settledIndex);
    }

    const queued = queuedStepRef.current;
    queuedStepRef.current = null;
    const wasUnparkedForMarker = unparkedForMarkerRef.current;
    unparkedForMarkerRef.current = false;

    if (effectiveLoopRef.current) {
      applyParking(settledIndex, settledIndex, {
        lockOverflow: !(wasUnparkedForMarker || queued !== null),
      });
    }

    if (hasUserNavigatedRef.current && settledIndex !== settledIndexRef.current) {
      settledIndexRef.current = settledIndex;
      setAnnouncement(`Slide ${settledIndex + 1} of ${count}`);
    } else {
      settledIndexRef.current = settledIndex;
    }

    if (queued !== null) {
      stepBy(queued);
    }
  }, [applyParking, clearSettleTimer, getNearestSlideIndex, setRawActiveIndex, stepBy]);

  useIsomorphicLayoutEffect(() => {
    settleRef.current = settle;
  }, [settle]);

  const handleScroll = useCallback(() => {
    if (isCompensatingScrollRef.current && pendingTargetRef.current === null) {
      return;
    }
    // Skip live marker tracking while a click/key has a pending target so smooth scrolls stay fluid.
    if (pendingTargetRef.current === null) {
      hasUserNavigatedRef.current = true;
      if (scrollRafRef.current === null) {
        scrollRafRef.current = requestAnimationFrame(() => {
          scrollRafRef.current = null;
          const nearest = getNearestSlideIndex();
          if (nearest !== activeIndexRef.current) {
            setRawActiveIndex(nearest);
          }
        });
      }
    }

    if (!supportsScrollEnd()) {
      scheduleFallbackSettle();
    }
  }, [getNearestSlideIndex, scheduleFallbackSettle, setRawActiveIndex]);

  const handleScrollEnd = useCallback(() => {
    if (scrollRafRef.current !== null) {
      cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
    }
    settle();
  }, [settle]);

  const requestFocusRedirect = useCallback((target: 'prev' | 'next') => {
    pendingFocusRedirectRef.current = target;
  }, []);

  const contextValue = useMemo(
    (): CarouselContextValue => ({
      orientation,
      loop,
      effectiveLoop,
      slidesPerView,
      gap,
      activeIndex,
      slideCount,
      slides,
      viewportRef,
      prevRef,
      nextRef,
      isPrevDisabled,
      isNextDisabled,
      registerSlide,
      getSlideIndex,
      scrollToSlide,
      goToPrev,
      goToNext,
      handleScroll,
      handleScrollEnd,
      requestFocusRedirect,
    }),
    [
      orientation,
      loop,
      effectiveLoop,
      slidesPerView,
      gap,
      activeIndex,
      slideCount,
      slides,
      isPrevDisabled,
      isNextDisabled,
      registerSlide,
      getSlideIndex,
      scrollToSlide,
      goToPrev,
      goToNext,
      handleScroll,
      handleScrollEnd,
      requestFocusRedirect,
    ],
  );

  return (
    <CarouselContext value={contextValue}>
      <section
        {...props}
        ref={ref}
        aria-roledescription="carousel"
        data-orientation={orientation}
        className={cx(carouselRootRecipe({ gap, orientation }), className)}
      >
        {children}
        <VisuallyHidden>
          <output aria-live="polite" aria-atomic="true">
            {announcement}
          </output>
        </VisuallyHidden>
      </section>
    </CarouselContext>
  );
}

/* -------------------------------------------------------------------------------------------------
 * CarouselViewport
 * -----------------------------------------------------------------------------------------------*/

export interface CarouselViewportProps extends Omit<ElementProps<HTMLDivElement>, 'role'> {
  /** `Carousel.Slide` items rendered inside the scrollable track. */
  children?: ReactNode;
}

function CarouselViewport({
  className,
  children,
  onScroll,
  ref,
  'aria-label': ariaLabel,
  ...props
}: CarouselViewportProps): React.JSX.Element {
  const { orientation, effectiveLoop, viewportRef, handleScroll, handleScrollEnd } = useCarousel();
  const mergedRef = useMergeRefs<HTMLDivElement>(viewportRef, ref);

  useEffect(() => {
    const node = viewportRef.current;
    if (!node || !supportsScrollEnd()) return;
    const onNativeScrollEnd = (): void => {
      handleScrollEnd();
    };
    node.addEventListener('scrollend', onNativeScrollEnd);
    return () => {
      node.removeEventListener('scrollend', onNativeScrollEnd);
    };
  }, [handleScrollEnd, viewportRef]);

  const combinedOnScroll = useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      handleScroll();
      onScroll?.(event);
    },
    [handleScroll, onScroll],
  );

  return (
    <div
      {...props}
      ref={mergedRef}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      aria-label={ariaLabel ?? 'Slides'}
      data-orientation={orientation}
      data-loop={effectiveLoop ? 'true' : undefined}
      onScroll={combinedOnScroll}
      className={cx(carouselViewportRecipe({ orientation }), className)}
    >
      {children}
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
  const { orientation, slidesPerView, slideCount, activeIndex, registerSlide, getSlideIndex } =
    useCarousel();
  const [slideNode, setSlideNode] = useState<HTMLDivElement | null>(null);
  const mergedRef = useMergeRefs<HTMLDivElement>(setSlideNode, ref);

  useIsomorphicLayoutEffect(() => {
    if (!slideNode) return;
    return registerSlide(slideNode);
  }, [registerSlide, slideNode]);

  const index = getSlideIndex(slideNode);
  const computedLabel =
    ariaLabel ?? (index >= 0 && slideCount > 0 ? `${index + 1} of ${slideCount}` : undefined);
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

function defaultControlRender(defaultProps: CarouselControlRenderProps): React.JSX.Element {
  return <button type="button" {...defaultProps} />;
}

function CarouselPrev({
  render,
  className,
  children,
  disabled: disabledProp,
  onClick,
  ref,
  'aria-label': ariaLabel,
  ...props
}: CarouselPrevProps): React.JSX.Element {
  const {
    orientation,
    effectiveLoop,
    activeIndex,
    isPrevDisabled,
    prevRef,
    goToPrev,
    requestFocusRedirect,
  } = useCarousel();
  const mergedRef = useMergeRefs<HTMLElement>(prevRef, ref);
  const isDisabled = disabledProp ?? isPrevDisabled;

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (event.defaultPrevented || isDisabled) return;

      const willDisablePrev = !effectiveLoop && activeIndex === 1;
      if (willDisablePrev && document.activeElement === prevRef.current) {
        requestFocusRedirect('next');
      }
      goToPrev();
    },
    [activeIndex, effectiveLoop, goToPrev, isDisabled, onClick, prevRef, requestFocusRedirect],
  );

  const defaultIcon = (
    <span
      aria-hidden="true"
      className={cx(iconSlotStyle, chevronRotateRecipe({ direction: 'prev', orientation }))}
    >
      {orientation === 'vertical'
        ? renderIcon('chevronDown', DefaultChevronDownIcon)
        : renderIcon('chevronRight', DefaultChevronRightIcon)}
    </span>
  );

  const renderProps: CarouselControlRenderProps = {
    ...props,
    ...buttonTypeProps(render),
    ref: mergedRef,
    disabled: isDisabled,
    'aria-label': ariaLabel ?? 'Previous slide',
    onClick: handleClick,
    className: cx(carouselControlRecipe({ direction: 'prev', orientation }), className),
    children: children ?? defaultIcon,
  };

  return useRender({
    render,
    props: renderProps,
    defaultRender: defaultControlRender,
  });
}

function CarouselNext({
  render,
  className,
  children,
  disabled: disabledProp,
  onClick,
  ref,
  'aria-label': ariaLabel,
  ...props
}: CarouselNextProps): React.JSX.Element {
  const {
    orientation,
    effectiveLoop,
    activeIndex,
    slideCount,
    isNextDisabled,
    nextRef,
    goToNext,
    requestFocusRedirect,
  } = useCarousel();
  const mergedRef = useMergeRefs<HTMLElement>(nextRef, ref);
  const isDisabled = disabledProp ?? isNextDisabled;

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (event.defaultPrevented || isDisabled) return;

      const willDisableNext = !effectiveLoop && activeIndex === slideCount - 2;
      if (willDisableNext && document.activeElement === nextRef.current) {
        requestFocusRedirect('prev');
      }
      goToNext();
    },
    [
      activeIndex,
      effectiveLoop,
      goToNext,
      isDisabled,
      nextRef,
      onClick,
      requestFocusRedirect,
      slideCount,
    ],
  );

  const defaultIcon = (
    <span
      aria-hidden="true"
      className={cx(iconSlotStyle, chevronRotateRecipe({ direction: 'next', orientation }))}
    >
      {orientation === 'vertical'
        ? renderIcon('chevronDown', DefaultChevronDownIcon)
        : renderIcon('chevronRight', DefaultChevronRightIcon)}
    </span>
  );

  const renderProps: CarouselControlRenderProps = {
    ...props,
    ...buttonTypeProps(render),
    ref: mergedRef,
    disabled: isDisabled,
    'aria-label': ariaLabel ?? 'Next slide',
    onClick: handleClick,
    className: cx(carouselControlRecipe({ direction: 'next', orientation }), className),
    children: children ?? defaultIcon,
  };

  return useRender({
    render,
    props: renderProps,
    defaultRender: defaultControlRender,
  });
}

/* -------------------------------------------------------------------------------------------------
 * CarouselIndicators
 * -----------------------------------------------------------------------------------------------*/

export type CarouselIndicatorsProps = Omit<ElementProps<HTMLElement>, 'children'>;

function CarouselIndicators({
  className,
  ref,
  'aria-label': ariaLabel,
  ...props
}: CarouselIndicatorsProps): React.JSX.Element {
  const { orientation, activeIndex, slideCount, scrollToSlide } = useCarousel();

  return (
    <nav
      {...props}
      ref={ref}
      aria-label={ariaLabel ?? 'Choose a slide'}
      data-orientation={orientation}
      className={cx(carouselIndicatorsRecipe({ orientation }), className)}
    >
      {Array.from({ length: slideCount }, (_, index) => {
        const isCurrent = index === activeIndex;
        return (
          <button
            key={index}
            type="button"
            aria-label={`Go to slide ${index + 1}`}
            aria-current={isCurrent ? 'true' : undefined}
            data-orientation={orientation}
            className={carouselIndicatorDotStyle.className}
            onClick={() => {
              scrollToSlide(index, { fromIndicator: true });
            }}
          />
        );
      })}
    </nav>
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

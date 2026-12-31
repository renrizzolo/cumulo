'use client';

import { useEffect, useRef, useEffectEvent } from 'react';

import {
  findTypeaheadMatch,
  isElementNavigable,
  isRtlElement,
  isTypeaheadKeyEvent,
  resolveListNavigationIndex,
  shouldPreventInputNavigation,
} from './listNavigation.js';

export type UseFocusOptions = {
  /**
   * Whether to restore focus to the previously focused element on unmount or when closed
   * @default false
   */
  restoreFocusOnUnmount?: boolean;
  /**
   * Whether to automatically focus the first focusable element on mount or when opened
   * @default false
   */
  focusOnMount?: boolean;
  /** Callback when the Escape key is pressed */
  onEscape?: () => void;
  /**
   * Loop focus to start/end when navigating past the first/last item
   * @default true
   */
  loop?: boolean;
  /**
   * Controlled open state for persistent elements (e.g. popovers, menus, dialogs)
   * that remain mounted in the DOM.
   */
  open?: boolean;
  /**
   * When `true`, skips initial focus activation on first mount (useful for panels
   * that default to `open={true}` on page load and should only capture focus on subsequent opens).
   * @default false
   */
  skipInitialFocus?: boolean;
  /**
   * Optional key that re-triggers focus activation whenever it changes while `open` is `true`
   * (e.g. selecting a new item to inspect in an already-open `SidePanel`).
   */
  focusKey?: unknown;
  /**
   * Which item to focus when `focusOnMount` triggers (`'first'` or `'last'`).
   * @default 'first'
   */
  initialFocus?: 'first' | 'last';
  /**
   * Additional element refs to ignore when detecting focus moving outside the container.
   */
  ignoreRefs?: ReadonlyArray<React.RefObject<HTMLElement | null>>;
} & (UseFocusNavigationOptions | UseFocusModalityOptions);

export interface UseFocusModalityOptions {
  type: 'modality';
  /**
   * Trap focus within the container while mounted (e.g., for dialogs or modal popovers)
   * @default true
   */
  trap?: boolean;
  /**
   * Callback when focus leaves the container via Tab or Shift+Tab navigation (e.g., for non-modal popovers)
   */
  onTabOut?: () => void;
  navigation?: never;
  itemSelector?: never;
  rovingTabIndex?: never;
  typeahead?: never;
  onNavigate?: never;
}

export interface UseFocusNavigationOptions {
  type: 'navigation';
  /** Enable WAI-ARIA arrow key navigation */
  navigation: 'vertical' | 'horizontal' | 'both';
  /**
   * CSS selector for items to navigate between.
   * @default [role="menuitem"]
   **/
  itemSelector?: string;
  /** Optionally manage roving tab index for the navigation items */
  rovingTabIndex?: boolean;
  /**
   * Enable type-ahead character navigation matching item text content.
   * @default false
   */
  typeahead?: boolean;
  /**
   * Callback invoked when keyboard navigation moves focus to a new item.
   */
  onNavigate?: (item: HTMLElement) => void;
  trap?: never;
  /**
   * Callback when focus leaves the container (via Tab or outside focus).
   */
  onTabOut?: () => void;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), summary, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), details, [tabindex]:not([tabindex="-1"])';

function getItems(container: HTMLElement, selector: string): HTMLElement[] {
  const elements = Array.from(container.querySelectorAll<HTMLElement>(selector));
  return elements.filter(isElementNavigable);
}

export function useFocus<T extends HTMLElement = HTMLElement>(
  options: UseFocusOptions,
): React.RefObject<T | null> {
  const {
    loop = true,
    onEscape,
    focusOnMount: autoFocus = false,
    restoreFocusOnUnmount: restoreFocus = false,
    itemSelector = '[role="menuitem"]',
    navigation,
    rovingTabIndex,
    typeahead = false,
    onNavigate,
    trap,
    onTabOut,
    type,
    open,
    skipInitialFocus = false,
    focusKey,
    initialFocus = 'first',
    ignoreRefs,
  } = options;

  const ref = useRef<T>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasFocusedInsideRef = useRef(false);
  const suppressRestoreFocusRef = useRef(false);
  const pendingRafRef = useRef<number | null>(null);
  const typeaheadBufferRef = useRef('');
  const typeaheadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activateFocus = useEffectEvent(() => {
    const container = ref.current;
    if (!container) return;
    suppressRestoreFocusRef.current = false;

    if (
      restoreFocus &&
      document.activeElement instanceof HTMLElement &&
      !container.contains(document.activeElement)
    ) {
      previousFocusRef.current = document.activeElement;
    }

    if (type === 'navigation' && rovingTabIndex) {
      const items = getItems(container, itemSelector);
      const activeIndex =
        document.activeElement instanceof HTMLElement ? items.indexOf(document.activeElement) : -1;
      const existingIndex = items.findIndex((item) => item.getAttribute('tabindex') === '0');
      const targetIndex =
        activeIndex !== -1
          ? activeIndex
          : initialFocus === 'last' && autoFocus && items.length > 0
            ? items.length - 1
            : existingIndex !== -1
              ? existingIndex
              : 0;
      items.forEach((item, index) => {
        item.tabIndex = index === targetIndex ? 0 : -1;
      });
    }

    if (autoFocus && !container.contains(document.activeElement)) {
      if (pendingRafRef.current !== null) {
        cancelAnimationFrame(pendingRafRef.current);
      }
      pendingRafRef.current = requestAnimationFrame(() => {
        pendingRafRef.current = null;
        if (
          !container.isConnected ||
          container.inert ||
          container.hasAttribute('inert') ||
          container.contains(document.activeElement)
        ) {
          return;
        }
        const items = getItems(
          container,
          type === 'navigation' ? itemSelector : FOCUSABLE_SELECTOR,
        );
        if (items.length > 0) {
          const target = initialFocus === 'last' ? items.at(-1) : items[0];
          if (type === 'navigation' && rovingTabIndex && target) {
            items.forEach((item) => {
              item.tabIndex = item === target ? 0 : -1;
            });
          }
          target?.focus();
        } else if (container.tabIndex >= -1) {
          container.focus();
        }
      });
    }
  });

  const deactivateFocus = useEffectEvent(() => {
    if (pendingRafRef.current !== null) {
      cancelAnimationFrame(pendingRafRef.current);
      pendingRafRef.current = null;
    }
    const shouldRestore = !suppressRestoreFocusRef.current;
    suppressRestoreFocusRef.current = false;
    const container = ref.current;
    const activeEl = document.activeElement;
    const isInside = container !== null && activeEl !== null && container.contains(activeEl);
    const isEvictedByInert =
      wasFocusedInsideRef.current &&
      container !== null &&
      (container.inert || container.hasAttribute('inert') || !container.isConnected) &&
      (activeEl === document.body || activeEl === null);

    if (
      shouldRestore &&
      restoreFocus &&
      previousFocusRef.current?.isConnected &&
      (isInside || isEvictedByInert)
    ) {
      previousFocusRef.current.focus();
    }
    previousFocusRef.current = null;
    wasFocusedInsideRef.current = false;
  });

  const hasMountedRef = useRef(false);
  const wasOpenRef = useRef<boolean | undefined>(undefined);
  const prevFocusKeyRef = useRef<unknown>(focusKey);

  useEffect(() => {
    const isInitialMount = !hasMountedRef.current;
    hasMountedRef.current = true;
    const focusKeyChanged = !isInitialMount && !Object.is(prevFocusKeyRef.current, focusKey);
    prevFocusKeyRef.current = focusKey;

    if (open === undefined) {
      if (!isInitialMount || !skipInitialFocus) {
        activateFocus();
      }
      return () => {
        deactivateFocus();
      };
    }

    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;

    if (open && !wasOpen) {
      if (!isInitialMount || !skipInitialFocus) {
        activateFocus();
      }
    } else if (open && focusKeyChanged) {
      activateFocus();
    } else if (!open && wasOpen) {
      deactivateFocus();
    }
  }, [open, focusKey, skipInitialFocus]);

  const handleKeyDown = useEffectEvent((e: KeyboardEvent) => {
    const container = ref.current;
    if (!container) return;
    suppressRestoreFocusRef.current = false;

    if (e.key === 'Escape' && onEscape) {
      if (restoreFocus && previousFocusRef.current) {
        previousFocusRef.current.focus();
        previousFocusRef.current = null;
      }
      onEscape();
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    if (trap && e.key === 'Tab') {
      const items = getItems(container, FOCUSABLE_SELECTOR);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];

      if (!first || !last) return;

      if (
        e.shiftKey &&
        (document.activeElement === first || document.activeElement === container)
      ) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    } else if (onTabOut && e.key === 'Tab') {
      if (type === 'navigation') {
        suppressRestoreFocusRef.current = true;
        onTabOut();
        return;
      }

      const items = getItems(container, FOCUSABLE_SELECTOR);
      if (items.length === 0) {
        suppressRestoreFocusRef.current = true;
        onTabOut();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];

      if (
        e.shiftKey &&
        (document.activeElement === first || document.activeElement === container)
      ) {
        suppressRestoreFocusRef.current = true;
        onTabOut();
      } else if (!e.shiftKey && document.activeElement === last) {
        suppressRestoreFocusRef.current = true;
        onTabOut();
      }
    }

    if (navigation) {
      if (shouldPreventInputNavigation(e.target, e.key)) {
        return;
      }

      const isRtl = isRtlElement(container);
      const items = getItems(container, itemSelector);
      const currentIndex =
        document.activeElement instanceof HTMLElement ? items.indexOf(document.activeElement) : -1;

      const nextIndex = resolveListNavigationIndex({
        key: e.key,
        orientation: navigation,
        isRtl,
        currentIndex,
        itemCount: items.length,
        loop,
      });

      if (nextIndex !== null) {
        if (nextIndex !== currentIndex) {
          e.preventDefault();
          e.stopPropagation();
          const nextItem = items[nextIndex];
          if (nextItem) {
            nextItem.focus();
            onNavigate?.(nextItem);
          }
        }
        return;
      }

      if (typeahead && isTypeaheadKeyEvent(e, typeaheadBufferRef.current)) {
        if (items.length === 0) return;
        const query = `${typeaheadBufferRef.current}${e.key.toLowerCase()}`;
        typeaheadBufferRef.current = query;
        if (typeaheadTimerRef.current !== null) {
          clearTimeout(typeaheadTimerRef.current);
        }
        typeaheadTimerRef.current = setTimeout(() => {
          typeaheadBufferRef.current = '';
          typeaheadTimerRef.current = null;
        }, 500);

        const match = findTypeaheadMatch(
          items,
          currentIndex,
          query,
          (item) => item.textContent ?? '',
        );
        if (match) {
          e.preventDefault();
          match.focus();
        }
      }
    }
  });

  const handleFocusIn = useEffectEvent((e: FocusEvent) => {
    const container = ref.current;
    if (!container) return;

    wasFocusedInsideRef.current = true;

    if (!rovingTabIndex) return;

    const items = getItems(container, itemSelector);
    if (e.target instanceof HTMLElement && items.includes(e.target)) {
      items.forEach((item) => {
        item.tabIndex = item === e.target ? 0 : -1;
      });
    }
  });

  const handleFocusOut = useEffectEvent((e: FocusEvent) => {
    const container = ref.current;
    if (!container) return;

    // Only clear when focus moves to another element outside the container.
    // When `inert` or unmount evicts focus, relatedTarget is null so deactivateFocus can still restore it.
    if (e.relatedTarget instanceof Node && !container.contains(e.relatedTarget)) {
      wasFocusedInsideRef.current = false;
    }
  });

  const handleDocumentFocusIn = useEffectEvent((e: FocusEvent) => {
    const container = ref.current;
    if (!container || !onTabOut || (open !== undefined && !open)) return;

    const target = e.target;
    if (!(target instanceof Node)) return;

    const isInsideContainer = container.contains(target);
    const isInsideIgnored = ignoreRefs?.some((r) => r.current?.contains(target));

    if (!isInsideContainer && !isInsideIgnored) {
      suppressRestoreFocusRef.current = true;
      onTabOut();
    }
  });

  const handleDocumentPointerDown = useEffectEvent((e: Event) => {
    const container = ref.current;
    if (!container || (open !== undefined && !open)) return;

    const target = e.target;
    if (!(target instanceof Node)) return;

    const isInsideContainer = container.contains(target);
    const isInsideIgnored = ignoreRefs?.some((r) => r.current?.contains(target)) ?? false;
    suppressRestoreFocusRef.current = !isInsideContainer && !isInsideIgnored;
  });

  const hasOnTabOut = Boolean(onTabOut);

  useEffect(() => {
    if (open !== undefined && !open) return;
    if (!hasOnTabOut && !restoreFocus) return;

    const outsideEvent = typeof PointerEvent !== 'undefined' ? 'pointerdown' : 'mousedown';
    if (hasOnTabOut) {
      document.addEventListener('focusin', handleDocumentFocusIn);
    }
    if (restoreFocus) {
      document.addEventListener(outsideEvent, handleDocumentPointerDown, true);
    }
    return () => {
      if (hasOnTabOut) {
        document.removeEventListener('focusin', handleDocumentFocusIn);
      }
      if (restoreFocus) {
        document.removeEventListener(outsideEvent, handleDocumentPointerDown, true);
      }
    };
  }, [hasOnTabOut, open, restoreFocus]);

  useEffect(() => {
    const container = ref.current;
    if (!container) return;

    container.addEventListener('keydown', handleKeyDown);
    container.addEventListener('focusin', handleFocusIn);
    container.addEventListener('focusout', handleFocusOut);

    return () => {
      container.removeEventListener('keydown', handleKeyDown);
      container.removeEventListener('focusin', handleFocusIn);
      container.removeEventListener('focusout', handleFocusOut);
      if (typeaheadTimerRef.current !== null) {
        clearTimeout(typeaheadTimerRef.current);
        typeaheadTimerRef.current = null;
      }
      deactivateFocus();
    };
  }, []);

  return ref;
}

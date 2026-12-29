'use client';

import { useEffect, useRef, useEffectEvent } from 'react';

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
  itemFilter?: never;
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
  /** Optional predicate to filter matched items (e.g., excluding items in nested submenus). */
  itemFilter?: (item: HTMLElement, container: HTMLElement) => boolean;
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

function getItems(
  container: HTMLElement,
  selector: string,
  itemFilter?: (item: HTMLElement, container: HTMLElement) => boolean,
): HTMLElement[] {
  const elements = Array.from(container.querySelectorAll<HTMLElement>(selector));
  return elements.filter((el) => {
    if (itemFilter && !itemFilter(el, container)) {
      return false;
    }
    const style = window.getComputedStyle(el);
    return (
      !el.hasAttribute('disabled') &&
      el.closest('[inert]') === null &&
      el.closest('fieldset[disabled]') === null &&
      el.getAttribute('aria-hidden') !== 'true' &&
      style.display !== 'none' &&
      style.visibility !== 'hidden'
    );
  });
}

/**
 * Prevent roving focus from hijacking horizontal arrow keys while editing text inside an input/textarea.
 */
function shouldPreventInputNavigation(target: EventTarget | null, key: string): boolean {
  if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'Home' && key !== 'End') {
    return false;
  }
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) {
    const start = target.selectionStart;
    const end = target.selectionEnd;
    if (start === null || end === null) return false;
    if (key === 'Home' || key === 'End') return true;
    if (key === 'ArrowLeft') return start > 0;
    if (key === 'ArrowRight') return end < target.value.length;
  }

  return false;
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
    itemFilter,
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
  const pendingRafRef = useRef<number | null>(null);
  const typeaheadBufferRef = useRef('');
  const typeaheadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activateFocus = useEffectEvent(() => {
    const container = ref.current;
    if (!container) return;

    if (
      restoreFocus &&
      document.activeElement instanceof HTMLElement &&
      !container.contains(document.activeElement)
    ) {
      previousFocusRef.current = document.activeElement;
    }

    if (type === 'navigation' && rovingTabIndex) {
      const items = getItems(container, itemSelector, itemFilter);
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
          type === 'navigation' ? itemFilter : undefined,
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
    const container = ref.current;
    const activeEl = document.activeElement;
    const isInside = container !== null && activeEl !== null && container.contains(activeEl);
    const isEvictedByInert =
      wasFocusedInsideRef.current &&
      container !== null &&
      (container.inert || container.hasAttribute('inert') || !container.isConnected) &&
      (activeEl === document.body || activeEl === null);

    if (restoreFocus && previousFocusRef.current?.isConnected && (isInside || isEvictedByInert)) {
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

    const target = e.target;
    if (
      target instanceof Node &&
      ignoreRefs?.some((ignoreRef) => ignoreRef.current?.contains(target))
    ) {
      return;
    }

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
        onTabOut();
        return;
      }

      const items = getItems(container, FOCUSABLE_SELECTOR);
      if (items.length === 0) {
        onTabOut();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];

      if (
        e.shiftKey &&
        (document.activeElement === first || document.activeElement === container)
      ) {
        onTabOut();
      } else if (!e.shiftKey && document.activeElement === last) {
        onTabOut();
      }
    }

    if (navigation) {
      if (shouldPreventInputNavigation(e.target, e.key)) {
        return;
      }

      const isVertical = navigation === 'vertical' || navigation === 'both';
      const isHorizontal = navigation === 'horizontal' || navigation === 'both';
      const isRtl = window.getComputedStyle(container).direction === 'rtl';

      const nextHorizontalKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
      const prevHorizontalKey = isRtl ? 'ArrowRight' : 'ArrowLeft';

      const isNext =
        (isVertical && e.key === 'ArrowDown') || (isHorizontal && e.key === nextHorizontalKey);
      const isPrev =
        (isVertical && e.key === 'ArrowUp') || (isHorizontal && e.key === prevHorizontalKey);
      const isFirst = e.key === 'Home';
      const isLast = e.key === 'End';

      if (isNext || isPrev || isFirst || isLast) {
        const items = getItems(container, itemSelector, itemFilter);
        if (items.length === 0) return;

        const currentIndex =
          document.activeElement instanceof HTMLElement
            ? items.indexOf(document.activeElement)
            : -1;
        let nextIndex = currentIndex;

        if (isFirst) {
          nextIndex = 0;
        } else if (isLast) {
          nextIndex = items.length - 1;
        } else if (isNext) {
          nextIndex = currentIndex === -1 ? 0 : currentIndex + 1;
          if (nextIndex >= items.length) {
            nextIndex = loop ? 0 : items.length - 1;
          }
        } else if (isPrev) {
          nextIndex = currentIndex === -1 ? items.length - 1 : currentIndex - 1;
          if (nextIndex < 0) {
            nextIndex = loop ? items.length - 1 : 0;
          }
        }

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

      if (
        typeahead &&
        e.key.length === 1 &&
        !(e.key === ' ' && typeaheadBufferRef.current === '') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target instanceof HTMLElement && e.target.isContentEditable)
      ) {
        const items = getItems(container, itemSelector, itemFilter);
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

        const currentIndex =
          document.activeElement instanceof HTMLElement
            ? items.indexOf(document.activeElement)
            : -1;
        const ordered =
          currentIndex >= 0
            ? [...items.slice(currentIndex + 1), ...items.slice(0, currentIndex + 1)]
            : items;
        const match = ordered.find((item) =>
          (item.textContent ?? '').trim().toLowerCase().startsWith(query),
        );
        if (match) {
          e.preventDefault();
          e.stopPropagation();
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

    const items = getItems(container, itemSelector, itemFilter);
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
      onTabOut();
    }
  });

  const hasOnTabOut = Boolean(onTabOut);

  useEffect(() => {
    if (!hasOnTabOut || (open !== undefined && !open)) return;

    const onFocusIn = (e: FocusEvent) => handleDocumentFocusIn(e);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
    };
  }, [hasOnTabOut, open]);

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

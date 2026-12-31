export type ListNavigationOrientation = 'vertical' | 'horizontal' | 'both';

/**
 * Returns `true` when the element's computed writing direction is right-to-left.
 */
export function isRtlElement(element: HTMLElement): boolean {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return false;
  }
  return window.getComputedStyle(element).direction === 'rtl';
}

/**
 * Comparator for sorting mounted DOM elements into document order.
 */
export function compareDomOrder(a: HTMLElement, b: HTMLElement): number {
  if (a === b) return 0;
  const position = a.compareDocumentPosition(b);
  if ((position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0) return -1;
  if ((position & Node.DOCUMENT_POSITION_PRECEDING) !== 0) return 1;
  return 0;
}

/**
 * Returns `true` when a mounted element is currently focusable/navigable in the DOM
 * (connected, not disabled/inert/aria-hidden, and not hidden via CSS).
 */
export function isElementNavigable(element: HTMLElement): boolean {
  if (!element.isConnected) return false;
  if (element.hasAttribute('disabled')) return false;
  if (element.closest('[inert]') !== null) return false;
  if (element.closest('fieldset[disabled]') !== null) return false;
  if (element.getAttribute('aria-hidden') === 'true') return false;
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return true;
  }
  const style = window.getComputedStyle(element);
  return style.display !== 'none' && style.visibility !== 'hidden';
}

/**
 * Returns `true` when the user prefers reduced motion.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Prevent roving focus from hijacking horizontal arrow keys or Home/End while editing text
 * inside an `<input>` or `<textarea>`.
 */
export function shouldPreventInputNavigation(target: EventTarget | null, key: string): boolean {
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

export interface ResolveListNavigationOptions {
  key: string;
  orientation: ListNavigationOrientation;
  isRtl: boolean;
  currentIndex: number;
  itemCount: number;
  loop: boolean;
}

/**
 * Resolves the target index for arrow-key and `Home`/`End` list navigation.
 * Returns `null` if `key` is not a navigation key for the given orientation or if `itemCount === 0`.
 */
export function resolveListNavigationIndex({
  key,
  orientation,
  isRtl,
  currentIndex,
  itemCount,
  loop,
}: ResolveListNavigationOptions): number | null {
  if (itemCount === 0) return null;

  const isVertical = orientation === 'vertical' || orientation === 'both';
  const isHorizontal = orientation === 'horizontal' || orientation === 'both';

  const nextHorizontalKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
  const prevHorizontalKey = isRtl ? 'ArrowRight' : 'ArrowLeft';

  const isNext = (isVertical && key === 'ArrowDown') || (isHorizontal && key === nextHorizontalKey);
  const isPrev = (isVertical && key === 'ArrowUp') || (isHorizontal && key === prevHorizontalKey);
  const isFirst = key === 'Home';
  const isLast = key === 'End';

  if (!isNext && !isPrev && !isFirst && !isLast) {
    return null;
  }

  if (isFirst) return 0;
  if (isLast) return itemCount - 1;

  if (isNext) {
    const next = currentIndex === -1 ? 0 : currentIndex + 1;
    if (next >= itemCount) {
      return loop ? 0 : itemCount - 1;
    }
    return next;
  }

  const prev = currentIndex === -1 ? itemCount - 1 : currentIndex - 1;
  if (prev < 0) {
    return loop ? itemCount - 1 : 0;
  }
  return prev;
}

/**
 * Returns `true` when a keyboard event should contribute to list typeahead matching.
 */
export function isTypeaheadKeyEvent(
  event: {
    key: string;
    ctrlKey: boolean;
    metaKey: boolean;
    altKey: boolean;
    target: EventTarget | null;
  },
  currentBuffer: string,
): boolean {
  return (
    event.key.length === 1 &&
    !(event.key === ' ' && currentBuffer === '') &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !(event.target instanceof HTMLInputElement) &&
    !(event.target instanceof HTMLTextAreaElement) &&
    !(event.target instanceof HTMLElement && event.target.isContentEditable)
  );
}

/**
 * Finds the next item whose text starts with `query`, searching forward from `currentIndex + 1`
 * and wrapping around.
 */
export function findTypeaheadMatch<T>(
  items: readonly T[],
  currentIndex: number,
  query: string,
  getText: (item: T) => string,
): T | undefined {
  if (items.length === 0) return undefined;
  const ordered =
    currentIndex >= 0
      ? [...items.slice(currentIndex + 1), ...items.slice(0, currentIndex + 1)]
      : items;
  return ordered.find((item) => getText(item).trim().toLowerCase().startsWith(query));
}

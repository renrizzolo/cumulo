'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';

export interface RovingListItem<TElement extends HTMLElement = HTMLElement> {
  /** Unique identifier for this registered item within the list. */
  id: string;
  /** Mounted DOM element for focus management and DOM-order sorting. */
  element: TElement;
  /** Whether this item is currently disabled and skipped during navigation. */
  disabled?: boolean;
  /** Optional text label used for typeahead; defaults to `element.textContent`. */
  textValue?: string;
}

export interface UseRovingListOptions {
  /**
   * Arrow-key navigation axis.
   * @default 'vertical'
   */
  orientation?: 'vertical' | 'horizontal' | 'both';
  /**
   * Wrap focus from the last item to the first and vice versa.
   * @default true
   */
  loop?: boolean;
  /**
   * Enable character typeahead matching item text content.
   * @default false
   */
  typeahead?: boolean;
  /**
   * Duration in milliseconds before the typeahead buffer resets.
   * @default 500
   */
  typeaheadTimeoutMs?: number;
  /** Callback invoked when keyboard navigation moves focus to a new item. */
  onNavigate?: (id: string, element: HTMLElement) => void;
}

export interface UseRovingListReturn<TItem extends RovingListItem = RovingListItem> {
  /** All registered items sorted in document order. */
  items: readonly TItem[];
  /** Enabled registered items sorted in document order. */
  enabledItems: readonly TItem[];
  /** Currently active roving item ID (falls back to the first enabled item, or `null`). */
  activeId: string | null;
  /** Updates the preferred active item ID (e.g. from `onFocus`). */
  setActiveId: (id: string | null) => void;
  /**
   * Registers an item and returns an unregister cleanup function.
   * Designed to be returned directly from a React 19 ref callback.
   */
  registerItem: (entry: TItem) => () => void;
  /** Focuses a specific enabled item by ID and makes it active. */
  focusItem: (id: string) => boolean;
  /** Focuses the first enabled item and makes it active. */
  focusFirst: () => boolean;
  /** Focuses the last enabled item and makes it active. */
  focusLast: () => boolean;
  /** Keyboard handler for arrow-key navigation, `Home`/`End`, and optional typeahead. */
  handleKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}

/**
 * Sorts registered DOM items into document order using `Node.compareDocumentPosition`.
 */
export function sortByDomOrder<TItem extends { element: HTMLElement }>(
  entries: readonly TItem[],
): TItem[] {
  return entries.toSorted((a, b) => {
    if (a.element === b.element) return 0;
    const position = a.element.compareDocumentPosition(b.element);
    if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
    if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
    return 0;
  });
}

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

/**
 * Top-down collection & roving-tabindex primitive.
 *
 * Items register themselves via React 19 ref callbacks (`registerItem`) and receive
 * declarative `tabIndex={activeId === id ? 0 : -1}` without DOM querying or imperative
 * `tabIndex` mutation.
 */
export function useRovingList<TItem extends RovingListItem = RovingListItem>(
  options: UseRovingListOptions = {},
): UseRovingListReturn<TItem> {
  const {
    orientation = 'vertical',
    loop = true,
    typeahead = false,
    typeaheadTimeoutMs = 500,
    onNavigate,
  } = options;

  const [items, setItems] = useState<readonly TItem[]>([]);
  const [preferredActiveId, setPreferredActiveId] = useState<string | null>(null);
  const typeaheadBufferRef = useRef('');
  const typeaheadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const enabledItems = useMemo(
    (): readonly TItem[] => items.filter((item) => !item.disabled),
    [items],
  );

  const activeId = enabledItems.some((entry) => entry.id === preferredActiveId)
    ? preferredActiveId
    : (enabledItems[0]?.id ?? null);

  const enabledItemsRef = useRef<readonly TItem[]>(enabledItems);
  const activeIdRef = useRef<string | null>(activeId);
  useEffect(() => {
    enabledItemsRef.current = enabledItems;
    activeIdRef.current = activeId;
  }, [activeId, enabledItems]);

  useEffect(() => {
    return () => {
      if (typeaheadTimerRef.current !== null) {
        clearTimeout(typeaheadTimerRef.current);
        typeaheadTimerRef.current = null;
      }
    };
  }, []);

  const registerItem = useCallback((entry: TItem): (() => void) => {
    setItems((prev) => sortByDomOrder([...prev.filter((item) => item.id !== entry.id), entry]));
    return () => {
      setItems((prev) => prev.filter((item) => item.id !== entry.id));
    };
  }, []);

  const setActiveId = useCallback((id: string | null): void => {
    if (activeIdRef.current === id) return;
    setPreferredActiveId(id);
  }, []);

  const focusEntry = useCallback((entry: TItem | undefined): boolean => {
    if (!entry || entry.disabled || !entry.element.isConnected) return false;
    if (activeIdRef.current !== entry.id) {
      setPreferredActiveId(entry.id);
    }
    entry.element.focus();
    return true;
  }, []);

  const focusItem = useCallback(
    (id: string): boolean => {
      const entry = enabledItemsRef.current.find((item) => item.id === id);
      return focusEntry(entry);
    },
    [focusEntry],
  );

  const focusFirst = useCallback((): boolean => {
    return focusEntry(enabledItemsRef.current[0]);
  }, [focusEntry]);

  const focusLast = useCallback((): boolean => {
    return focusEntry(enabledItemsRef.current.at(-1));
  }, [focusEntry]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>): void => {
      if (event.defaultPrevented) return;
      const currentItems = enabledItemsRef.current;
      if (currentItems.length === 0) return;

      if (shouldPreventInputNavigation(event.target, event.key)) {
        return;
      }

      const isVertical = orientation === 'vertical' || orientation === 'both';
      const isHorizontal = orientation === 'horizontal' || orientation === 'both';
      const isRtl = window.getComputedStyle(event.currentTarget).direction === 'rtl';

      const nextHorizontalKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
      const prevHorizontalKey = isRtl ? 'ArrowRight' : 'ArrowLeft';

      const isNext =
        (isVertical && event.key === 'ArrowDown') ||
        (isHorizontal && event.key === nextHorizontalKey);
      const isPrev =
        (isVertical && event.key === 'ArrowUp') ||
        (isHorizontal && event.key === prevHorizontalKey);
      const isFirst = event.key === 'Home';
      const isLast = event.key === 'End';

      if (isNext || isPrev || isFirst || isLast) {
        event.preventDefault();
        event.stopPropagation();

        const activeEl = document.activeElement;
        const currentIndex = currentItems.findIndex(
          (entry) => entry.element === event.target || entry.element === activeEl,
        );

        let nextIndex = currentIndex;
        if (isFirst) {
          nextIndex = 0;
        } else if (isLast) {
          nextIndex = currentItems.length - 1;
        } else if (isNext) {
          nextIndex = currentIndex === -1 ? 0 : currentIndex + 1;
          if (nextIndex >= currentItems.length) {
            nextIndex = loop ? 0 : currentItems.length - 1;
          }
        } else if (isPrev) {
          nextIndex = currentIndex === -1 ? currentItems.length - 1 : currentIndex - 1;
          if (nextIndex < 0) {
            nextIndex = loop ? currentItems.length - 1 : 0;
          }
        }

        const target = currentItems[nextIndex];
        if (target && nextIndex !== currentIndex) {
          setPreferredActiveId(target.id);
          target.element.focus();
          onNavigate?.(target.id, target.element);
        }
        return;
      }

      if (
        typeahead &&
        event.key.length === 1 &&
        !(event.key === ' ' && typeaheadBufferRef.current === '') &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !(event.target instanceof HTMLInputElement) &&
        !(event.target instanceof HTMLTextAreaElement) &&
        !(event.target instanceof HTMLElement && event.target.isContentEditable)
      ) {
        event.stopPropagation();
        const query = `${typeaheadBufferRef.current}${event.key.toLowerCase()}`;
        typeaheadBufferRef.current = query;
        if (typeaheadTimerRef.current !== null) {
          clearTimeout(typeaheadTimerRef.current);
        }
        typeaheadTimerRef.current = setTimeout(() => {
          typeaheadBufferRef.current = '';
          typeaheadTimerRef.current = null;
        }, typeaheadTimeoutMs);

        const activeEl = document.activeElement;
        const currentIndex = currentItems.findIndex(
          (entry) => entry.element === event.target || entry.element === activeEl,
        );
        const ordered =
          currentIndex >= 0
            ? [...currentItems.slice(currentIndex + 1), ...currentItems.slice(0, currentIndex + 1)]
            : currentItems;
        const match = ordered.find((entry) =>
          (entry.textValue ?? entry.element.textContent ?? '')
            .trim()
            .toLowerCase()
            .startsWith(query),
        );
        if (match) {
          event.preventDefault();
          setPreferredActiveId(match.id);
          match.element.focus();
          onNavigate?.(match.id, match.element);
        }
      }
    },
    [loop, onNavigate, orientation, typeahead, typeaheadTimeoutMs],
  );

  return {
    items,
    enabledItems,
    activeId,
    setActiveId,
    registerItem,
    focusItem,
    focusFirst,
    focusLast,
    handleKeyDown,
  };
}

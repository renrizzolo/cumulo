'use client';

import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';

import {
  compareDomOrder,
  findTypeaheadMatch,
  isElementNavigable,
  isRtlElement,
  isTypeaheadKeyEvent,
  resolveListNavigationIndex,
  shouldPreventInputNavigation,
  type ListNavigationOrientation,
} from './listNavigation.js';
import { useMergeRefs } from './useMergeRefs.js';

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

export interface RovingListContextValue<TItem extends RovingListItem = RovingListItem> {
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  registerItem: (entry: TItem) => () => void;
}

export interface UseRovingListOptions {
  /**
   * Arrow-key navigation axis.
   * @default 'vertical'
   */
  orientation?: ListNavigationOrientation;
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
  /**
   * Optional preferred fallback item ID (e.g. currently selected tab/button value)
   * used as the initial tab stop before the user focuses another item.
   */
  fallbackActiveId?: string | null;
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
  return entries.toSorted((a, b) => compareDomOrder(a.element, b.element));
}

/**
 * Checks whether a mounted item element is currently focusable/navigable in the DOM
 * (connected, not disabled/inert/aria-hidden, and not hidden via CSS).
 */
function isElementNavigable(element: HTMLElement): boolean {
  if (!element.isConnected) return false;
  if (element.hasAttribute('disabled')) return false;
  if (element.closest('[inert]') !== null) return false;
  if (element.closest('fieldset[disabled]') !== null) return false;
  if (element.getAttribute('aria-hidden') === 'true') return false;
  const style = window.getComputedStyle(element);
  return style.display !== 'none' && style.visibility !== 'hidden';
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
    fallbackActiveId,
    onNavigate,
  } = options;

  const [items, setItems] = useState<readonly TItem[]>([]);
  const [preferredActiveId, setPreferredActiveId] = useState<string | null>(null);
  const [prevFallbackActiveId, setPrevFallbackActiveId] = useState<string | null | undefined>(
    fallbackActiveId,
  );
  const typeaheadBufferRef = useRef('');
  const typeaheadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (prevFallbackActiveId !== fallbackActiveId) {
    setPrevFallbackActiveId(fallbackActiveId);
    setPreferredActiveId(null);
  }

  const enabledItems = useMemo(
    (): readonly TItem[] => items.filter((item) => !item.disabled),
    [items],
  );

  const activeId = enabledItems.some((entry) => entry.id === preferredActiveId)
    ? preferredActiveId
    : fallbackActiveId != null && enabledItems.some((entry) => entry.id === fallbackActiveId)
      ? fallbackActiveId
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
    if (!entry || entry.disabled || !isElementNavigable(entry.element)) return false;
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
    return focusEntry(enabledItemsRef.current.find((entry) => isElementNavigable(entry.element)));
  }, [focusEntry]);

  const focusLast = useCallback((): boolean => {
    return focusEntry(
      enabledItemsRef.current.findLast((entry) => isElementNavigable(entry.element)),
    );
  }, [focusEntry]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>): void => {
      if (event.defaultPrevented) return;
      const currentItems = enabledItemsRef.current.filter((entry) =>
        isElementNavigable(entry.element),
      );
      if (currentItems.length === 0) return;

      if (shouldPreventInputNavigation(event.target, event.key)) {
        return;
      }

      const activeEl = document.activeElement;
      const currentIndex = currentItems.findIndex(
        (entry) => entry.element === event.target || entry.element === activeEl,
      );

      const isRtl = isRtlElement(event.currentTarget);
      const nextIndex = resolveListNavigationIndex({
        key: event.key,
        orientation,
        isRtl,
        currentIndex,
        itemCount: currentItems.length,
        loop,
      });

      if (nextIndex !== null) {
        event.preventDefault();
        event.stopPropagation();
        const target = currentItems[nextIndex];
        if (target && nextIndex !== currentIndex) {
          setPreferredActiveId(target.id);
          target.element.focus();
          onNavigate?.(target.id, target.element);
        }
        return;
      }

      if (typeahead && isTypeaheadKeyEvent(event, typeaheadBufferRef.current)) {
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

        const match = findTypeaheadMatch(
          currentItems,
          currentIndex,
          query,
          (entry) => entry.textValue ?? entry.element.textContent ?? '',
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

export interface UseRovingListItemOptions<TElement extends HTMLElement> {
  list: RovingListContextValue | null;
  id: string;
  disabled?: boolean;
  ref?: React.Ref<TElement>;
  onFocus?: React.FocusEventHandler<TElement>;
  tabIndex?: number;
  /** Fallback `tabIndex` during SSR / first render before roving refs register. */
  initialTabIndex?: number;
}

/**
 * Wires an individual item into a parent `useRovingList` context: registers the element
 * via React 19 ref cleanup, merges forwarded refs, updates `activeId` on focus, and
 * resolves a declarative `tabIndex` that preserves SSR / pre-mount tab stops.
 */
export function useRovingListItem<TElement extends HTMLElement>({
  list,
  id,
  disabled = false,
  ref,
  onFocus,
  tabIndex: tabIndexProp,
  initialTabIndex,
}: UseRovingListItemOptions<TElement>): {
  mergedRef: (node: TElement | null) => (() => void) | void;
  tabIndex: number | undefined;
  handleFocus: (event: React.FocusEvent<TElement>) => void;
} {
  const registerItem = list?.registerItem;
  const setActiveId = list?.setActiveId;

  const registerRef = useCallback(
    (element: TElement | null): (() => void) | void => {
      if (!element || !registerItem) return;
      return registerItem({ id, element, disabled });
    },
    [disabled, id, registerItem],
  );

  const mergedRef = useMergeRefs<TElement>(registerRef, ref);

  const tabIndex =
    tabIndexProp ??
    (disabled
      ? -1
      : list && list.activeId !== null
        ? list.activeId === id
          ? 0
          : -1
        : initialTabIndex);

  const handleFocus = useCallback(
    (event: React.FocusEvent<TElement>) => {
      if (!disabled) {
        setActiveId?.(id);
      }
      onFocus?.(event);
    },
    [disabled, id, onFocus, setActiveId],
  );

  return { mergedRef, tabIndex, handleFocus };
}

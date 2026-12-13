'use client';

import { createThemeContract } from '@cumulo/css';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react';

import { vars, type ThemeBreakpoints } from '../contract.js';

export const appFrameContract = createThemeContract(
  {
    bannerHeight: null,
    topNavHeight: null,
    topOffset: null,
    viewportHeight: null,
  },
  'app-frame',
);

export type AppFrameLayout = 'top-nav' | 'sidebar';
export type AppFrameHeight = 'auto' | 'screen' | 'full';
export type AppFrameSlot = 'sidebar' | 'panel' | 'aside';
export type AppFrameBreakpoint = keyof ThemeBreakpoints | number;

export interface SkipLinkEntry {
  id: string;
  label: string;
  order: number;
}

export interface SkipLinksStore {
  register: (entry: SkipLinkEntry) => () => void;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => readonly SkipLinkEntry[];
}

const EMPTY_SKIP_LINKS: readonly SkipLinkEntry[] = [];

export function createSkipLinksStore(): SkipLinksStore {
  const entries = new Map<string, SkipLinkEntry>();
  const listeners = new Set<() => void>();
  let snapshot: readonly SkipLinkEntry[] = EMPTY_SKIP_LINKS;

  const rebuildAndNotify = (): void => {
    snapshot =
      entries.size === 0
        ? EMPTY_SKIP_LINKS
        : Array.from(entries.values()).toSorted((a, b) => a.order - b.order);
    for (const listener of listeners) {
      listener();
    }
  };

  return {
    register: (entry: SkipLinkEntry): (() => void) => {
      const prev = entries.get(entry.id);
      if (prev && prev.label === entry.label && prev.order === entry.order) {
        return () => {
          if (entries.delete(entry.id)) {
            rebuildAndNotify();
          }
        };
      }
      entries.set(entry.id, entry);
      rebuildAndNotify();
      return () => {
        if (entries.delete(entry.id)) {
          rebuildAndNotify();
        }
      };
    },
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: (): readonly SkipLinkEntry[] => snapshot,
  };
}

export type SharedResizeCallback = (entry: ResizeObserverEntry) => void;

export interface SharedResizeObserver {
  /** Observes `el` through the single underlying `ResizeObserver`; returns an unsubscribe function. */
  observe: (el: Element, callback: SharedResizeCallback) => () => void;
}

/**
 * Multiplexes any number of observed elements and callbacks over one lazily created
 * `ResizeObserver`, which disconnects once nothing is observed.
 */
export function createSharedResizeObserver(): SharedResizeObserver {
  const callbacks = new Map<Element, Set<SharedResizeCallback>>();
  let observer: ResizeObserver | null = null;

  return {
    observe: (el, callback) => {
      if (typeof ResizeObserver === 'undefined') return () => {};
      observer ??= new ResizeObserver((entries) => {
        for (const entry of entries) {
          const set = callbacks.get(entry.target);
          if (set) {
            for (const cb of set) cb(entry);
          }
        }
      });
      let set = callbacks.get(el);
      if (!set) {
        set = new Set();
        callbacks.set(el, set);
        observer.observe(el);
      }
      set.add(callback);
      return () => {
        const current = callbacks.get(el);
        if (!current) return;
        current.delete(callback);
        if (current.size === 0) {
          callbacks.delete(el);
          observer?.unobserve(el);
          if (callbacks.size === 0) {
            observer?.disconnect();
            observer = null;
          }
        }
      };
    },
  };
}

export interface AppFrameContextValue {
  /**
   * Grid arrangement of top navigation and sidebar:
   * - `'top-nav'`: Top navigation spans across sidebar and main content.
   * - `'sidebar'`: Sidebar spans full height beside top navigation and main content.
   */
  layout: AppFrameLayout;
  /**
   * Vertical sizing and scrolling strategy of the frame.
   */
  height: AppFrameHeight;
  /**
   * Minimum width reserved for `AppFrame.Main` when calculating panel resize limits.
   */
  mainMinWidth: number;
  /**
   * Ref to the `AppFrame.Root` grid element for direct CSS variable updates and live geometry reads.
   */
  frameRef: React.RefObject<HTMLDivElement | null>;
  /**
   * Single `ResizeObserver` shared by slot height sync and breakpoint tracking inside the frame.
   */
  resizeObserver: SharedResizeObserver;
}

export const AppFrameContext = createContext<AppFrameContextValue | null>(null);
export const AppFrameMainScopeContext = createContext<string | null>(null);
export const AppFrameSkipLinksContext = createContext<SkipLinksStore | null>(null);

/**
 * Accesses the enclosing `AppFrame.Root` layout context. Throws if called outside `AppFrame.Root`.
 */
export function useAppFrame(): AppFrameContextValue {
  const ctx = use(AppFrameContext);
  if (!ctx) {
    throw new Error('useAppFrame must be used within an AppFrame.Root');
  }
  return ctx;
}

/**
 * Accesses the enclosing `AppFrame.Root` layout context, or `null` when rendered standalone.
 */
export function useOptionalAppFrame(): AppFrameContextValue | null {
  return use(AppFrameContext);
}

/**
 * Static breakpoint lookup map so Cumulo's compile-time rewriter inlines resolved strings
 * and strips `vars` (`contract.mjs`) from client bundles.
 */
const BREAKPOINT_VALUES: Record<keyof ThemeBreakpoints, string> = {
  sm: vars.breakpoint.sm,
  md: vars.breakpoint.md,
  lg: vars.breakpoint.lg,
  xl: vars.breakpoint.xl,
  '2xl': vars.breakpoint['2xl'],
};

/**
 * Resolves a breakpoint token key (from `vars.breakpoint`) or pixel number to a pixel value.
 */
export function resolveBreakpointPx(breakpoint: AppFrameBreakpoint): number {
  if (typeof breakpoint === 'number') {
    return breakpoint;
  }
  const parsed = Number.parseFloat(BREAKPOINT_VALUES[breakpoint]);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Used by hooks rendered outside `AppFrame.Root`. */
const FALLBACK_OBSERVER = createSharedResizeObserver();

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/** Normalizes numeric pixel values to CSS lengths; strings pass through unchanged. */
export function toCssLength(value: number | string | undefined): string | undefined {
  return typeof value === 'number' ? `${value}px` : value;
}

export type HeaderHeight = 'auto' | 'top-nav' | number | (string & {});
export type HeaderHeightVariant = 'auto' | 'top-nav' | 'custom';

/** Resolves a panel/sidebar header `height` prop into its recipe variant and optional inline `minHeight`. */
export function resolveHeaderHeight(
  height: HeaderHeight | undefined,
  defaultAlignTopNav: boolean,
  styleProp?: React.CSSProperties,
): { variant: HeaderHeightVariant; style: React.CSSProperties | undefined } {
  const resolved = height ?? (defaultAlignTopNav ? 'top-nav' : 'auto');
  if (resolved === 'auto') {
    return { variant: 'auto', style: styleProp };
  }
  if (resolved === 'top-nav') {
    return { variant: 'top-nav', style: styleProp };
  }
  const minHeight = toCssLength(resolved);
  return { variant: 'custom', style: minHeight ? { minHeight, ...styleProp } : styleProp };
}

/** Visual order of layout regions in the `AppFrame.Root` skip links bar. */
export const SKIP_LINK_ORDER: Readonly<
  Record<'banner' | 'topNav' | 'sidebar' | 'main' | 'panel' | 'aside', number>
> = {
  banner: 0,
  topNav: 1,
  sidebar: 2,
  main: 3,
  panel: 4,
  aside: 5,
};

export function extractCssVarName(varRef: string): string {
  const match = /^var\((--[^,)]+)/.exec(varRef);
  return match?.[1] ?? varRef;
}

export interface UseRegisterSkipLinkOptions {
  id: string;
  label?: string;
  order: number;
  enabled?: boolean;
}

/**
 * Registers a mounted layout region with the nearest `AppFrame.Root` skip-links bar when `skipLinks` is enabled.
 * Zero-cost no-op when `skipLinks` is disabled or when rendered outside `AppFrame.Root`.
 */
export function useRegisterSkipLink({
  id,
  label,
  order,
  enabled = true,
}: UseRegisterSkipLinkOptions): boolean {
  const store = use(AppFrameSkipLinksContext);
  const isRegistered = Boolean(store && enabled && label);

  useIsomorphicLayoutEffect(() => {
    if (!store || !enabled || !label) return;
    return store.register({ id, label, order });
  }, [enabled, id, label, order, store]);

  return isRegistered;
}

/**
 * Synchronizes a slot element's rendered height directly to a CSS custom property on `AppFrame.Root`
 * without triggering React re-renders.
 */
export function useSyncSlotHeight<T extends HTMLElement>(
  contractVar: string,
  explicitHeight?: number | string,
  enabled = true,
): React.RefObject<T | null> {
  const appFrame = useOptionalAppFrame();
  const slotRef = useRef<T | null>(null);
  const frameRef = appFrame?.frameRef;
  const resizeObserver = appFrame?.resizeObserver ?? FALLBACK_OBSERVER;

  useIsomorphicLayoutEffect(() => {
    const slotEl = slotRef.current;
    if (!frameRef || !slotEl) return;
    const candidate = frameRef.current ?? slotEl.parentElement;
    const frameEl =
      candidate instanceof HTMLElement && candidate.dataset.appFrame === 'true' ? candidate : null;
    if (!frameEl || slotEl.parentElement !== frameEl) return;

    const varName = extractCssVarName(contractVar);

    if (!enabled) {
      frameEl.style.removeProperty(varName);
      return;
    }

    let lastApplied = '';
    const applyHeight = (next: string): void => {
      if (next === lastApplied) return;
      lastApplied = next;
      frameEl.style.setProperty(varName, next);
    };

    const sync = (entries?: ResizeObserverEntry[]): void => {
      const entryHeight = entries?.[0]?.borderBoxSize?.[0]?.blockSize;
      const measured =
        typeof entryHeight === 'number' && entryHeight > 0
          ? entryHeight
          : slotEl.getBoundingClientRect().height;
      const next = measured > 0 ? `${measured}px` : toCssLength(explicitHeight);
      if (next) applyHeight(next);
    };

    sync();

    const unobserve = resizeObserver.observe(slotEl, (entry) => sync([entry]));

    return () => {
      unobserve();
      frameEl.style.removeProperty(varName);
    };
  }, [contractVar, enabled, explicitHeight, frameRef, resizeObserver]);

  return slotRef;
}

const getServerBelowSnapshot = (): boolean => false;

/**
 * Returns `true` when the enclosing `AppFrame.Root` container width (or `window.innerWidth`
 * when standalone) is narrower than the given breakpoint token or pixel threshold.
 * Lazily subscribes only when `breakpoint` is provided and only triggers renders when the
 * boolean threshold crosses.
 */
export function useBelowBreakpoint(breakpoint: AppFrameBreakpoint | undefined): boolean {
  const appFrame = useOptionalAppFrame();
  const frameRef = appFrame?.frameRef;
  const resizeObserver = appFrame?.resizeObserver ?? FALLBACK_OBSERVER;
  const thresholdPx = breakpoint !== undefined ? resolveBreakpointPx(breakpoint) : null;
  const observedWidthRef = useRef<number | null>(null);

  const subscribe = useCallback(
    (onStoreChange: () => void): (() => void) => {
      if (thresholdPx === null || typeof window === 'undefined') {
        observedWidthRef.current = null;
        return () => {};
      }

      const frameEl = frameRef?.current;
      if (frameEl && typeof ResizeObserver !== 'undefined') {
        const initialWidth = frameEl.getBoundingClientRect().width;
        observedWidthRef.current = initialWidth;
        let lastBelow = initialWidth > 0 && initialWidth < thresholdPx;

        const unobserve = resizeObserver.observe(frameEl, (entry) => {
          const width = entry.borderBoxSize?.[0]?.inlineSize ?? entry.contentRect.width;
          observedWidthRef.current = width;
          const nextBelow = width > 0 && width < thresholdPx;
          if (nextBelow !== lastBelow) {
            lastBelow = nextBelow;
            onStoreChange();
          }
        });
        return () => {
          unobserve();
          observedWidthRef.current = null;
        };
      }

      window.addEventListener('resize', onStoreChange);
      return () => window.removeEventListener('resize', onStoreChange);
    },
    [frameRef, resizeObserver, thresholdPx],
  );

  const getSnapshot = useCallback((): boolean => {
    if (thresholdPx === null || typeof window === 'undefined') {
      return false;
    }

    if (observedWidthRef.current !== null) {
      return observedWidthRef.current > 0 && observedWidthRef.current < thresholdPx;
    }

    const frameEl = frameRef?.current;
    if (frameEl) {
      // Measure once and cache; the ResizeObserver in `subscribe` keeps it current afterwards,
      // so repeated getSnapshot calls during render never force layout.
      const width = frameEl.getBoundingClientRect().width;
      observedWidthRef.current = width;
      return width > 0 && width < thresholdPx;
    }

    return window.innerWidth < thresholdPx;
  }, [frameRef, thresholdPx]);

  return useSyncExternalStore(subscribe, getSnapshot, getServerBelowSnapshot);
}

/**
 * Synchronously calculates the maximum width a resizable `AppFrame` slot may grow to
 * without compressing `AppFrame.Main` below `mainMinWidth` or overlapping sibling inline slots.
 */
export function computeAvailableSlotMaxWidth({
  frameEl,
  slot,
  minWidth,
  maxWidth,
  mainMinWidth,
  isOverlay,
}: {
  frameEl: HTMLElement | null;
  slot?: AppFrameSlot;
  minWidth: number;
  maxWidth: number;
  mainMinWidth: number;
  isOverlay: boolean;
}): number {
  if (!frameEl) return maxWidth;
  const containerWidth = frameEl.getBoundingClientRect().width;
  if (containerWidth <= 0) return maxWidth;

  if (isOverlay) {
    return Math.max(minWidth, Math.min(maxWidth, Math.floor(containerWidth * 0.9)));
  }

  let otherSlotsWidth = 0;
  for (const child of frameEl.children) {
    if (!(child instanceof HTMLElement)) continue;
    const part = child.dataset.part;
    if (part === 'sidebar-spacer') {
      if (slot !== 'sidebar') {
        otherSlotsWidth += child.getBoundingClientRect().width;
      }
      continue;
    }
    const childSlot =
      part === 'sidebar' ? 'sidebar' : part === 'side-panel' ? child.dataset.slot : undefined;
    if (!childSlot || childSlot === slot) continue;
    if (child.dataset.type === 'overlay' || child.dataset.state === 'closed') continue;
    otherSlotsWidth += child.getBoundingClientRect().width;
  }

  const available = containerWidth - otherSlotsWidth - mainMinWidth;
  return Math.max(minWidth, Math.min(maxWidth, Math.floor(available)));
}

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
}

export const AppFrameContext = createContext<AppFrameContextValue | null>(null);
export const AppFrameMainScopeContext = createContext<string | null>(null);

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
 * Resolves a breakpoint token key (from `vars.breakpoint`) or pixel number to a pixel value.
 */
export function resolveBreakpointPx(breakpoint: AppFrameBreakpoint): number {
  if (typeof breakpoint === 'number') {
    return breakpoint;
  }
  const parsed = Number.parseFloat(vars.breakpoint[breakpoint]);
  return Number.isFinite(parsed) ? parsed : 0;
}

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function extractCssVarName(varRef: string): string {
  const match = /^var\((--[^,)]+)/.exec(varRef);
  return match?.[1] ?? varRef;
}

/**
 * Synchronizes a slot element's rendered height directly to a CSS custom property on `AppFrame.Root`
 * without triggering React re-renders.
 */
export function useSyncSlotHeight<T extends HTMLElement>(
  contractVar: string,
  explicitHeight?: number | string,
): React.RefObject<T | null> {
  const appFrame = useOptionalAppFrame();
  const slotRef = useRef<T | null>(null);
  const frameRef = appFrame?.frameRef;

  useIsomorphicLayoutEffect(() => {
    const slotEl = slotRef.current;
    if (!frameRef || !slotEl) return;
    const candidate = frameRef.current ?? slotEl.parentElement;
    const frameEl =
      candidate instanceof HTMLElement && candidate.dataset.appFrame === 'true' ? candidate : null;
    if (!frameEl || slotEl.parentElement !== frameEl) return;

    const varName = extractCssVarName(contractVar);

    const sync = (): void => {
      const measured = slotEl.getBoundingClientRect().height;
      if (measured > 0) {
        frameEl.style.setProperty(varName, `${measured}px`);
        return;
      }
      if (typeof explicitHeight === 'number') {
        frameEl.style.setProperty(varName, `${explicitHeight}px`);
      } else if (typeof explicitHeight === 'string') {
        frameEl.style.setProperty(varName, explicitHeight);
      }
    };

    sync();

    if (typeof ResizeObserver === 'undefined') {
      return () => {
        frameEl.style.removeProperty(varName);
      };
    }

    const observer = new ResizeObserver(sync);
    observer.observe(slotEl);

    return () => {
      observer.disconnect();
      frameEl.style.removeProperty(varName);
    };
  }, [contractVar, explicitHeight, frameRef]);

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
  const thresholdPx = breakpoint !== undefined ? resolveBreakpointPx(breakpoint) : null;

  const subscribe = useCallback(
    (onStoreChange: () => void): (() => void) => {
      if (thresholdPx === null || typeof window === 'undefined') {
        return () => {};
      }

      const frameEl = frameRef?.current;
      if (frameEl && typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(onStoreChange);
        observer.observe(frameEl);
        return () => observer.disconnect();
      }

      window.addEventListener('resize', onStoreChange);
      return () => window.removeEventListener('resize', onStoreChange);
    },
    [frameRef, thresholdPx],
  );

  const getSnapshot = useCallback((): boolean => {
    if (thresholdPx === null || typeof window === 'undefined') {
      return false;
    }

    const frameEl = frameRef?.current;
    if (frameEl) {
      const width = frameEl.getBoundingClientRect().width;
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
  for (const child of Array.from(frameEl.children)) {
    if (!(child instanceof HTMLElement)) continue;
    const part = child.dataset.part;
    const childSlot =
      part === 'sidebar' ? 'sidebar' : part === 'side-panel' ? child.dataset.slot : undefined;
    if (!childSlot || childSlot === slot) continue;
    if (child.dataset.type === 'overlay' || child.dataset.state === 'closed') continue;
    otherSlotsWidth += child.getBoundingClientRect().width;
  }

  const available = containerWidth - otherSlotsWidth - mainMinWidth;
  return Math.max(minWidth, Math.min(maxWidth, Math.floor(available)));
}

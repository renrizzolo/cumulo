'use client';

import { createThemeContract } from '@cumulo/css';
import { createContext, use, useCallback, useSyncExternalStore } from 'react';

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
   * Measured width of the `AppFrame.Root` element in pixels (`null` before measurement).
   */
  containerWidth: number | null;
  /**
   * Minimum width reserved for `AppFrame.Main` when calculating panel resize limits.
   */
  mainMinWidth: number;
  /**
   * Registers or clears the measured height of the banner slot in pixels.
   */
  setBannerHeight: (heightPx: number | null) => void;
  /**
   * Registers or clears the measured height of the top navigation slot in pixels.
   */
  setTopNavHeight: (heightPx: number | null) => void;
  /**
   * Registers a skip link target for keyboard accessibility. Returns a cleanup callback.
   */
  registerSkipLink: (entry: SkipLinkEntry) => () => void;
  /**
   * Current inline pixel widths of mounted collapsible/resizable slots.
   */
  slotWidths: Partial<Record<AppFrameSlot, number>>;
  /**
   * Reports a slot's active inline width in pixels (or `null` when closed/overlay/unmounted).
   */
  setSlotWidth: (slot: AppFrameSlot, widthPx: number | null) => void;
}

export const AppFrameContext = createContext<AppFrameContextValue | null>(null);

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

const getServerBelowSnapshot = (): boolean => false;

/**
 * Returns `true` when the enclosing `AppFrame.Root` container width (or `window.innerWidth`
 * when standalone) is narrower than the given breakpoint token or pixel threshold.
 */
export function useBelowBreakpoint(breakpoint: AppFrameBreakpoint | undefined): boolean {
  const appFrame = useOptionalAppFrame();
  const thresholdPx = breakpoint !== undefined ? resolveBreakpointPx(breakpoint) : null;
  const shouldObserveWindow = thresholdPx !== null && appFrame === null;

  const subscribe = useCallback(
    (onStoreChange: () => void): (() => void) => {
      if (!shouldObserveWindow || typeof window === 'undefined') {
        return () => {};
      }
      window.addEventListener('resize', onStoreChange);
      return () => window.removeEventListener('resize', onStoreChange);
    },
    [shouldObserveWindow],
  );

  const getSnapshot = useCallback((): boolean => {
    if (!shouldObserveWindow || thresholdPx === null || typeof window === 'undefined') {
      return false;
    }
    return window.innerWidth < thresholdPx;
  }, [shouldObserveWindow, thresholdPx]);

  const belowWindow = useSyncExternalStore(subscribe, getSnapshot, getServerBelowSnapshot);

  if (thresholdPx === null) {
    return false;
  }
  if (appFrame !== null) {
    return appFrame.containerWidth !== null && appFrame.containerWidth < thresholdPx;
  }
  return belowWindow;
}

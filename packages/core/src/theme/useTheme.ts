'use client';

import { useSyncExternalStore, useCallback, useMemo } from 'react';

import {
  themeStore,
  createThemeStore,
  type Theme,
  type ColorMode,
  type ResolvedColorMode,
  type ThemeStore,
  type ThemeStoreOptions,
  DEFAULT_COLOR_MODE,
  DEFAULT_THEME_STORAGE_KEY,
  DEFAULT_MODE_STORAGE_KEY,
} from './theme.js';

export type UseThemeOptions = Pick<
  ThemeStoreOptions,
  'themeStorageKey' | 'modeStorageKey' | 'defaultTheme' | 'defaultMode'
>;

export interface UseThemeReturn {
  /** Active custom or default theme (e.g. 'default', 'docs', 'cloud') */
  theme: Theme;
  /** Set the active theme name */
  setTheme: (theme: Theme) => void;

  /** Active color mode ('light' | 'dark' | 'system') */
  mode: ColorMode;
  /** Resolved color mode ('light' | 'dark') */
  resolvedMode: ResolvedColorMode;
  /** Current OS preference ('light' | 'dark') */
  systemMode: ResolvedColorMode;
  /** Set the color mode */
  setMode: (mode: ColorMode) => void;
  /** Toggle the color mode (2-state smart toggle or custom cycle) */
  toggleMode: (cycle?: readonly ColorMode[]) => void;
}

const SERVER_SYSTEM_MODE: ResolvedColorMode = 'light';
const customStoreCache = new Map<string, ThemeStore>();

function resolveThemeStore(options?: UseThemeOptions): ThemeStore {
  if (
    !options ||
    (options.themeStorageKey === undefined &&
      options.modeStorageKey === undefined &&
      options.defaultTheme === undefined &&
      options.defaultMode === undefined)
  ) {
    return themeStore;
  }

  const themeKey = options.themeStorageKey ?? DEFAULT_THEME_STORAGE_KEY;
  const modeKey = options.modeStorageKey ?? DEFAULT_MODE_STORAGE_KEY;

  if (
    themeKey === DEFAULT_THEME_STORAGE_KEY &&
    modeKey === DEFAULT_MODE_STORAGE_KEY &&
    options.defaultTheme === undefined &&
    options.defaultMode === undefined
  ) {
    return themeStore;
  }

  const cacheKey = `${themeKey}\0${modeKey}\0${options.defaultTheme ?? ''}\0${options.defaultMode ?? ''}`;
  const existing = customStoreCache.get(cacheKey);
  if (existing) return existing;

  const created = createThemeStore(options);
  customStoreCache.set(cacheKey, created);
  return created;
}

export function useTheme(options?: UseThemeOptions): UseThemeReturn {
  const themeStorageKey = options?.themeStorageKey;
  const modeStorageKey = options?.modeStorageKey;
  const defaultTheme = options?.defaultTheme;
  const defaultMode = options?.defaultMode;

  const store = useMemo(
    (): ThemeStore =>
      resolveThemeStore(
        themeStorageKey === undefined &&
          modeStorageKey === undefined &&
          defaultTheme === undefined &&
          defaultMode === undefined
          ? undefined
          : { themeStorageKey, modeStorageKey, defaultTheme, defaultMode },
      ),
    [themeStorageKey, modeStorageKey, defaultTheme, defaultMode],
  );

  const theme = useSyncExternalStore(store.subscribe, store.getTheme, store.getDefaultTheme);

  const mode = useSyncExternalStore(
    store.subscribe,
    store.getMode,
    (): ColorMode => defaultMode ?? DEFAULT_COLOR_MODE,
  );

  const resolvedMode = useSyncExternalStore(
    store.subscribe,
    store.getResolvedMode,
    (): ResolvedColorMode => (defaultMode === 'dark' ? 'dark' : SERVER_SYSTEM_MODE),
  );

  const systemMode = useSyncExternalStore(
    store.subscribe,
    store.getSystemMode,
    (): ResolvedColorMode => SERVER_SYSTEM_MODE,
  );

  const setTheme = useCallback(
    (nextTheme: Theme): void => {
      store.setTheme(nextTheme);
    },
    [store],
  );

  const setMode = useCallback(
    (nextMode: ColorMode): void => {
      store.setMode(nextMode);
    },
    [store],
  );

  const toggleMode = useCallback(
    (cycle?: readonly ColorMode[]): void => {
      store.toggleMode(cycle);
    },
    [store],
  );

  return {
    theme,
    setTheme,
    mode,
    resolvedMode,
    systemMode,
    setMode,
    toggleMode,
  };
}

export type ColorMode = 'light' | 'dark' | 'system';
export type ResolvedColorMode = 'light' | 'dark';

export type Theme = 'default' | (string & {});

export const DEFAULT_THEME: Theme = 'default';
export const DEFAULT_COLOR_MODE: ColorMode = 'system';

export const DEFAULT_THEME_STORAGE_KEY = 'cumulo-theme';
export const DEFAULT_MODE_STORAGE_KEY = 'cumulo-mode';
const THEME_SWITCHING_ATTR = 'data-theme-switching';

export function isColorMode(value: unknown): value is ColorMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function getSystemColorMode(): ResolvedColorMode {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  try {
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    return mql && mql.matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function resolveColorMode(mode: ColorMode): ResolvedColorMode {
  if (mode === 'system') {
    return getSystemColorMode();
  }
  return mode === 'dark' ? 'dark' : 'light';
}

export function getStoredTheme(
  storageKey: string = DEFAULT_THEME_STORAGE_KEY,
  defaultTheme: Theme = DEFAULT_THEME,
): Theme {
  if (typeof window === 'undefined') {
    return defaultTheme;
  }
  try {
    const item = window.localStorage.getItem(storageKey)?.trim();
    if (item) {
      return item;
    }
  } catch {
    // localStorage might be unavailable/restricted
  }
  return defaultTheme;
}

export function setStoredTheme(
  theme: Theme,
  storageKey: string = DEFAULT_THEME_STORAGE_KEY,
  defaultTheme: Theme = DEFAULT_THEME,
): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (theme === defaultTheme) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, theme);
    }
  } catch {
    // localStorage might be unavailable/restricted
  }
}

export function getStoredColorMode(
  storageKey: string = DEFAULT_MODE_STORAGE_KEY,
  defaultMode: ColorMode = DEFAULT_COLOR_MODE,
): ColorMode {
  if (typeof window === 'undefined') {
    return defaultMode;
  }
  try {
    const item = window.localStorage.getItem(storageKey);
    if (isColorMode(item)) {
      return item;
    }
  } catch {
    // localStorage might be unavailable/restricted
  }
  return defaultMode;
}

export function setStoredColorMode(
  mode: ColorMode,
  storageKey: string = DEFAULT_MODE_STORAGE_KEY,
): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (mode === 'system') {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, mode);
    }
  } catch {
    // localStorage might be unavailable/restricted
  }
}

export function applyTheme(theme: Theme): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

export function applyColorScheme(mode: ColorMode): ResolvedColorMode {
  const resolved = resolveColorMode(mode);
  if (typeof document !== 'undefined') {
    document.documentElement.style.colorScheme = resolved;
  }
  return resolved;
}

export interface ThemeStoreOptions {
  themeStorageKey?: string;
  modeStorageKey?: string;
  defaultTheme?: Theme;
  defaultMode?: ColorMode;
}

export interface ThemeStore {
  getTheme(this: void): Theme;
  setTheme(this: void, theme: Theme): void;
  getDefaultTheme(this: void): Theme;
  setDefaultTheme(this: void, theme: Theme): void;
  getMode(this: void): ColorMode;
  getResolvedMode(this: void): ResolvedColorMode;
  getSystemMode(this: void): ResolvedColorMode;
  setMode(this: void, mode: ColorMode): void;
  toggleMode(cycle?: readonly ColorMode[]): void;
  subscribe(this: void, listener: () => void): () => void;
  destroy(this: void): void;
}

export function createThemeStore(options: ThemeStoreOptions = {}): ThemeStore {
  const themeStorageKey = options.themeStorageKey ?? DEFAULT_THEME_STORAGE_KEY;
  const modeStorageKey = options.modeStorageKey ?? DEFAULT_MODE_STORAGE_KEY;
  let defaultTheme: Theme = options.defaultTheme ?? DEFAULT_THEME;
  const defaultMode: ColorMode = options.defaultMode ?? DEFAULT_COLOR_MODE;

  // Auto-detect initial theme from DOM if not explicitly passed in options
  if (options.defaultTheme === undefined && typeof document !== 'undefined') {
    const domTheme = document.documentElement.getAttribute('data-theme');
    if (domTheme) {
      defaultTheme = domTheme;
    }
  }

  let currentTheme: Theme = getStoredTheme(themeStorageKey, defaultTheme);
  let currentMode: ColorMode = getStoredColorMode(modeStorageKey, defaultMode);
  let currentResolvedMode: ResolvedColorMode = resolveColorMode(currentMode);

  const listeners = new Set<() => void>();
  let switchingTimer: ReturnType<typeof setTimeout> | undefined;

  function withoutTransitions(fn: () => void): void {
    if (typeof document === 'undefined') {
      fn();
      return;
    }

    const root = document.documentElement;
    if (switchingTimer !== undefined) {
      clearTimeout(switchingTimer);
    }

    root.setAttribute(THEME_SWITCHING_ATTR, '');
    fn();
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      window.getComputedStyle(root).getPropertyValue('color-scheme');
    }

    switchingTimer = setTimeout(() => {
      switchingTimer = undefined;
      root.removeAttribute(THEME_SWITCHING_ATTR);
    }, 1);
  }

  function notify(): void {
    for (const listener of listeners) {
      listener();
    }
  }

  function handleMediaChange(): void {
    if (currentMode === 'system') {
      const nextResolved = getSystemColorMode();
      if (nextResolved !== currentResolvedMode) {
        currentResolvedMode = nextResolved;
        withoutTransitions(() => {
          applyColorScheme(currentMode);
        });
        notify();
      }
    }
  }

  let mediaQueryList: MediaQueryList | null = null;

  function attachMediaListener(): void {
    if (mediaQueryList) return;
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    try {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      if (mql && typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', handleMediaChange);
        mediaQueryList = mql;
      }
    } catch {
      // matchMedia failed or unsupported
    }
  }

  function detachMediaListener(): void {
    if (mediaQueryList && typeof mediaQueryList.removeEventListener === 'function') {
      mediaQueryList.removeEventListener('change', handleMediaChange);
      mediaQueryList = null;
    }
  }

  // Apply initial theme and colorScheme to documentElement
  if (typeof window !== 'undefined') {
    applyTheme(currentTheme);
    currentResolvedMode = applyColorScheme(currentMode);
  }

  return {
    getTheme(): Theme {
      return currentTheme;
    },
    setTheme(newTheme: Theme): void {
      if (!newTheme.trim()) return;
      const prevTheme = currentTheme;
      currentTheme = newTheme;
      setStoredTheme(newTheme, themeStorageKey, defaultTheme);
      if (prevTheme !== newTheme) {
        withoutTransitions(() => {
          applyTheme(newTheme);
        });
      } else {
        applyTheme(newTheme);
      }
      notify();
    },
    getDefaultTheme(): Theme {
      return defaultTheme;
    },
    setDefaultTheme(newDefaultTheme: Theme): void {
      defaultTheme = newDefaultTheme;
      const next = getStoredTheme(themeStorageKey, newDefaultTheme);
      const domInSync =
        typeof document === 'undefined' ||
        document.documentElement.getAttribute('data-theme') === next;
      if (currentTheme === next && domInSync) return;
      const changed = currentTheme !== next;
      currentTheme = next;
      if (changed) {
        withoutTransitions(() => {
          applyTheme(next);
        });
      } else {
        applyTheme(next);
      }
      // Deferred: this can be called during render via `useTheme(defaultTheme)`.
      if (listeners.size > 0) queueMicrotask(notify);
    },
    getMode(): ColorMode {
      return currentMode;
    },
    getResolvedMode(): ResolvedColorMode {
      return currentResolvedMode;
    },
    getSystemMode(): ResolvedColorMode {
      return getSystemColorMode();
    },
    setMode(newMode: ColorMode): void {
      if (!isColorMode(newMode)) return;
      const prevResolved = currentResolvedMode;
      currentMode = newMode;
      setStoredColorMode(newMode, modeStorageKey);
      const nextResolved = resolveColorMode(newMode);
      if (prevResolved !== nextResolved) {
        withoutTransitions(() => {
          currentResolvedMode = applyColorScheme(newMode);
        });
      } else {
        currentResolvedMode = applyColorScheme(newMode);
      }
      notify();
    },
    toggleMode(cycle?: readonly ColorMode[]): void {
      if (cycle && cycle.length > 0) {
        const currentIndex = cycle.indexOf(currentMode);
        const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % cycle.length;
        const nextMode = cycle[nextIndex];
        this.setMode(nextMode);
        return;
      }

      // See https://lea.verou.me/blog/2026/dark-mode-toggles/
      // 2-state toggle logic:
      // Toggle to the opposite of current appearance.
      // If the target matches current OS preference, remove override (revert to 'system').
      // Otherwise, store explicit override ('light' or 'dark').
      const targetMode: ResolvedColorMode = currentResolvedMode === 'dark' ? 'light' : 'dark';
      const osMode = getSystemColorMode();

      if (targetMode === osMode) {
        this.setMode('system');
      } else {
        this.setMode(targetMode);
      }
    },
    subscribe(listener: () => void): () => void {
      if (listeners.size === 0) {
        attachMediaListener();
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          detachMediaListener();
        }
      };
    },
    destroy(): void {
      listeners.clear();
      if (switchingTimer !== undefined) {
        clearTimeout(switchingTimer);
        switchingTimer = undefined;
        if (typeof document !== 'undefined') {
          document.documentElement.removeAttribute(THEME_SWITCHING_ATTR);
        }
      }
      detachMediaListener();
    },
  };
}

export const themeStore: ThemeStore = createThemeStore();

/**
 * Sets the fallback theme used when the user has no stored preference.
 * Call once at app startup (module scope), outside of render.
 */
export function setDefaultTheme(theme: Theme): void {
  themeStore.setDefaultTheme(theme);
}

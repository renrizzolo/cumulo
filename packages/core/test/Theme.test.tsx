import { render, renderHook, act } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

import { getThemeScript, useTheme } from '../src';
import {
  isColorMode,
  getSystemColorMode,
  resolveColorMode,
  getStoredTheme,
  setStoredTheme,
  getStoredColorMode,
  setStoredColorMode,
  applyTheme,
  applyColorScheme,
  createThemeStore,
  setDefaultTheme,
  themeStore,
} from '../src/theme/theme';

function ThemeHydrationProbe(): React.JSX.Element {
  const { resolvedMode, systemMode } = useTheme();
  return (
    <span data-resolved={resolvedMode} data-system={systemMode}>
      {resolvedMode}
    </span>
  );
}

describe('Theme and ColorMode utilities and store', () => {
  let isDarkMedia = false;

  beforeEach(() => {
    isDarkMedia = false;
    localStorage.clear();
    document.documentElement.style.colorScheme = '';
    themeStore.setDefaultTheme('default');
    themeStore.setTheme('default');
    themeStore.setMode('system');
    document.documentElement.removeAttribute('data-theme');
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: isDarkMedia,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates color modes and themes correctly', () => {
    expect(isColorMode('light')).toBe(true);
    expect(isColorMode('dark')).toBe(true);
    expect(isColorMode('system')).toBe(true);
    expect(isColorMode('unknown')).toBe(false);
    expect(isColorMode(null)).toBe(false);
    expect(isColorMode(123)).toBe(false);
  });

  it('detects system theme and resolves color mode based on matchMedia', () => {
    isDarkMedia = true;
    expect(getSystemColorMode()).toBe('dark');
    expect(resolveColorMode('system')).toBe('dark');
    expect(resolveColorMode('light')).toBe('light');
    expect(resolveColorMode('dark')).toBe('dark');

    isDarkMedia = false;
    expect(getSystemColorMode()).toBe('light');
    expect(resolveColorMode('system')).toBe('light');
  });

  it('reads and writes theme and color mode to localStorage safely', () => {
    // Theme storage
    expect(getStoredTheme()).toBe('default');
    setStoredTheme('docs');
    expect(getStoredTheme()).toBe('docs');
    expect(localStorage.getItem('cumulo-theme')).toBe('docs');

    setStoredTheme('default');
    expect(getStoredTheme()).toBe('default');
    expect(localStorage.getItem('cumulo-theme')).toBeNull();

    // Mode storage
    expect(getStoredColorMode()).toBe('system');
    setStoredColorMode('dark');
    expect(getStoredColorMode()).toBe('dark');
    expect(localStorage.getItem('cumulo-mode')).toBe('dark');

    setStoredColorMode('system');
    expect(getStoredColorMode()).toBe('system');
    expect(localStorage.getItem('cumulo-mode')).toBeNull();
  });

  it('applies theme attribute and color-scheme to documentElement', () => {
    applyTheme('docs');
    expect(document.documentElement.getAttribute('data-theme')).toBe('docs');

    applyColorScheme('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');

    applyColorScheme('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
  });

  it('generates zero-FOUC script snippet with getThemeScript', () => {
    const script = getThemeScript({
      themeStorageKey: 'my-theme-key',
      modeStorageKey: 'my-mode-key',
      defaultTheme: 'docs',
      defaultMode: 'dark',
    });
    expect(script).toContain('"my-theme-key"');
    expect(script).toContain('"my-mode-key"');
    expect(script).toContain('"docs"');
    expect(script).toContain('"dark"');
    expect(script).toContain('data-theme');
    expect(script).toContain('document.documentElement.style.colorScheme');
    expect(script).toContain('(prefers-color-scheme: dark)');
  });

  it('implements 2-state toggle lifecycle with OS preference changes', () => {
    // 1. OS is Light, nothing in LS
    isDarkMedia = false;
    const store = createThemeStore({
      themeStorageKey: 'test-theme-key',
      modeStorageKey: 'test-mode-key',
      defaultTheme: 'docs',
      defaultMode: 'system',
    });

    expect(store.getTheme()).toBe('docs');
    expect(store.getMode()).toBe('system');
    expect(store.getResolvedMode()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('docs');
    expect(localStorage.getItem('test-mode-key')).toBeNull();

    // 2. User toggles mode -> target is Dark (differs from OS: light) -> Pin override 'dark'
    store.toggleMode();
    expect(store.getMode()).toBe('dark');
    expect(store.getResolvedMode()).toBe('dark');
    expect(localStorage.getItem('test-mode-key')).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');

    // 3. User switches theme -> sets custom theme attribute
    store.setTheme('cloud');
    expect(store.getTheme()).toBe('cloud');
    expect(document.documentElement.getAttribute('data-theme')).toBe('cloud');
    expect(localStorage.getItem('test-theme-key')).toBe('cloud');

    // 4. OS switches to Dark (sunset) -> Override 'dark' must be PRESERVED in storage
    isDarkMedia = true;
    expect(store.getMode()).toBe('dark');
    expect(localStorage.getItem('test-mode-key')).toBe('dark');

    // 5. OS switches back to Light (sunrise) -> Override 'dark' remains active
    isDarkMedia = false;
    expect(store.getMode()).toBe('dark');
    expect(store.getResolvedMode()).toBe('dark');
    expect(localStorage.getItem('test-mode-key')).toBe('dark');

    // 6. User toggles mode -> target is Light (matches OS: light) -> Remove override, revert to system!
    store.toggleMode();
    expect(store.getMode()).toBe('system');
    expect(store.getResolvedMode()).toBe('light');
    expect(localStorage.getItem('test-mode-key')).toBeNull();
    expect(document.documentElement.style.colorScheme).toBe('light');

    store.destroy();
  });

  it('integrates with React via useTheme hook', () => {
    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBeDefined();
    expect(result.current.mode).toBeDefined();
    expect(['light', 'dark']).toContain(result.current.resolvedMode);

    act(() => {
      result.current.setTheme('docs');
      result.current.setMode('dark');
    });

    expect(result.current.theme).toBe('docs');
    expect(result.current.mode).toBe('dark');
    expect(result.current.resolvedMode).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('docs');
    expect(document.documentElement.style.colorScheme).toBe('dark');

    act(() => {
      result.current.toggleMode(['light', 'dark']);
    });

    expect(result.current.mode).toBe('light');
    expect(result.current.resolvedMode).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
  });

  it('useTheme reflects the default set via setDefaultTheme', () => {
    setDefaultTheme('docs');
    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBe('docs');
    expect(document.documentElement.getAttribute('data-theme')).toBe('docs');
  });

  it('preserves existing localStorage preference over the default theme', () => {
    setStoredTheme('sunset');
    setDefaultTheme('docs');
    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBe('sunset');
    expect(document.documentElement.getAttribute('data-theme')).toBe('sunset');
  });

  it('updates a mounted useTheme when the default changes later', async () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('default');

    await act(async () => {
      setDefaultTheme('docs');
      await Promise.resolve();
    });

    expect(result.current.theme).toBe('docs');
  });

  it('ignores blank themes in setTheme', () => {
    const { result } = renderHook(() => useTheme());

    act(() => {
      result.current.setTheme('  ');
    });

    expect(result.current.theme).toBe('default');
    expect(localStorage.getItem('cumulo-theme')).toBeNull();
  });

  it('allows injecting default theme outside of render via setDefaultTheme', () => {
    setDefaultTheme('forest');
    expect(themeStore.getTheme()).toBe('forest');
    expect(document.documentElement.getAttribute('data-theme')).toBe('forest');

    setDefaultTheme('ocean');
    expect(themeStore.getTheme()).toBe('ocean');
    expect(document.documentElement.getAttribute('data-theme')).toBe('ocean');
  });

  it('auto-detects data-theme attribute on documentElement when store initializes', () => {
    document.documentElement.setAttribute('data-theme', 'neon');
    const store = createThemeStore();

    expect(store.getTheme()).toBe('neon');
    store.destroy();
  });

  it('manages localStorage storage correctly when custom default theme is active', () => {
    const store = createThemeStore({ defaultTheme: 'docs' });

    store.setTheme('default');
    expect(localStorage.getItem('cumulo-theme')).toBe('default');

    store.setTheme('docs');
    expect(localStorage.getItem('cumulo-theme')).toBeNull();
    store.destroy();
  });

  it('hydrates useTheme without mismatch when OS prefers dark mode', () => {
    isDarkMedia = true;

    const container = document.createElement('div');
    // Server snapshot always renders 'light' before client media query is read
    container.innerHTML = '<span data-resolved="light" data-system="light">light</span>';
    document.body.appendChild(container);

    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { unmount } = render(<ThemeHydrationProbe />, { container, hydrate: true });

    expect(consoleError).not.toHaveBeenCalled();

    consoleError.mockRestore();
    unmount();
    container.remove();
  });

  it('temporarily sets data-theme-switching on documentElement when switching mode or theme', () => {
    vi.useFakeTimers();
    try {
      const store = createThemeStore({ defaultTheme: 'default', defaultMode: 'light' });
      expect(document.documentElement.hasAttribute('data-theme-switching')).toBe(false);

      // Switching color mode sets data-theme-switching synchronously and clears it after tick
      store.toggleMode();
      expect(store.getResolvedMode()).toBe('dark');
      expect(document.documentElement.hasAttribute('data-theme-switching')).toBe(true);

      vi.runAllTimers();
      expect(document.documentElement.hasAttribute('data-theme-switching')).toBe(false);

      // Switching theme also sets data-theme-switching and clears it after tick
      store.setTheme('docs');
      expect(document.documentElement.hasAttribute('data-theme-switching')).toBe(true);

      vi.runAllTimers();
      expect(document.documentElement.hasAttribute('data-theme-switching')).toBe(false);

      // Rapid back-to-back switches keep data-theme-switching until the latest switch settles
      store.setMode('light');
      expect(document.documentElement.hasAttribute('data-theme-switching')).toBe(true);
      store.destroy();
      expect(document.documentElement.hasAttribute('data-theme-switching')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});

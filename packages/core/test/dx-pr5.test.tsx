import '@testing-library/jest-dom/vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { runCli } from '../src/cli/index.js';
import { extractCssVarDeclarations, generateTheme } from '../src/cli/themeGenerator.js';
import { Button, ButtonAnchor } from '../src/components/Button.js';
import { mergeRefs, useMergeRefs } from '../src/hooks/useMergeRefs.js';
import { useTheme } from '../src/theme/useTheme.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const corePkgPath = path.resolve(__dirname, '../package.json');
const buttonPath = path.resolve(__dirname, '../src/components/Button.tsx');
const buttonAnchorPath = path.resolve(__dirname, '../src/components/ButtonAnchor.tsx');

function TestRefComponent(): React.JSX.Element {
  const refA = React.useRef<HTMLSpanElement>(null);
  const refB = React.useRef<HTMLSpanElement>(null);
  const combined = useMergeRefs(refA, refB);
  return (
    <span ref={combined} data-testid="merged-target">
      ok
    </span>
  );
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  process.exitCode = undefined;
});

describe('PR 5: DX, RSC boundary, hooks, and CLI', () => {
  it('keeps Button as a Server Component while ButtonAnchor is a Client Component', () => {
    const buttonSource = fs.readFileSync(buttonPath, 'utf-8');
    const anchorSource = fs.readFileSync(buttonAnchorPath, 'utf-8');

    expect(buttonSource.trimStart().startsWith("'use client'")).toBe(false);
    expect(buttonSource.trimStart().startsWith('"use client"')).toBe(false);
    expect(anchorSource.trimStart().startsWith("'use client'")).toBe(true);

    render(
      <>
        <Button type="button">Server Button</Button>
        <ButtonAnchor href="/docs">Client Anchor</ButtonAnchor>
      </>,
    );

    expect(screen.getByRole('button', { name: 'Server Button' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Client Anchor' })).toHaveAttribute('href', '/docs');
  });

  it('supports object refs, callback refs, and React 19 cleanup callbacks in mergeRefs / useMergeRefs', () => {
    const objRef: React.RefObject<HTMLDivElement | null> = { current: null };
    const plainCallbackSpy = vi.fn();
    const cleanupSpy = vi.fn();
    const callbackSpy = vi.fn(() => cleanupSpy);

    const node = document.createElement('div');
    const merged = mergeRefs(objRef, plainCallbackSpy, callbackSpy);
    const cleanupFn = merged(node);

    expect(objRef.current).toBe(node);
    expect(plainCallbackSpy).toHaveBeenCalledWith(node);
    expect(callbackSpy).toHaveBeenCalledWith(node);
    expect(typeof cleanupFn).toBe('function');
    if (typeof cleanupFn === 'function') {
      cleanupFn();
    }
    expect(cleanupSpy).toHaveBeenCalledTimes(1);
    expect(objRef.current).toBeNull();
    expect(plainCallbackSpy).toHaveBeenLastCalledWith(null);

    render(<TestRefComponent />);
    expect(screen.getByTestId('merged-target')).toBeInTheDocument();
  });

  it('isolates custom storage keys in useTheme and cleans up matchMedia listeners lazily', () => {
    const addListener = vi.fn();
    const removeListener = vi.fn();
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn(() => ({
      matches: false,
      media: '(prefers-color-scheme: dark)',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: addListener,
      removeEventListener: removeListener,
      dispatchEvent: vi.fn(() => false),
    }));

    try {
      const { result, unmount } = renderHook(() =>
        useTheme({
          themeStorageKey: 'custom-pr5-theme',
          modeStorageKey: 'custom-pr5-mode',
          defaultTheme: 'docs',
          defaultMode: 'light',
        }),
      );

      expect(addListener).toHaveBeenCalledTimes(1);
      expect(result.current.theme).toBe('docs');
      expect(result.current.mode).toBe('light');

      act(() => {
        result.current.setTheme('cloud');
        result.current.setMode('dark');
      });

      expect(window.localStorage.getItem('custom-pr5-theme')).toBe('cloud');
      expect(window.localStorage.getItem('custom-pr5-mode')).toBe('dark');
      expect(window.localStorage.getItem('cumulo-theme')).toBeNull();
      expect(window.localStorage.getItem('cumulo-mode')).toBeNull();

      unmount();
      expect(removeListener).toHaveBeenCalledTimes(1);
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it('prints dynamic package.json version and rejects unknown CLI flags with strict: true', async () => {
    const pkg: unknown = JSON.parse(fs.readFileSync(corePkgPath, 'utf-8'));
    if (
      typeof pkg !== 'object' ||
      pkg === null ||
      !('version' in pkg) ||
      typeof pkg.version !== 'string'
    ) {
      throw new Error('Expected packages/core/package.json to contain string version');
    }

    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await runCli(['--version']);
      expect(logSpy).toHaveBeenCalledWith(pkg.version);

      await runCli(['--definitely-unknown-flag']);
      expect(process.exitCode).toBe(1);
      expect(errSpy).toHaveBeenCalled();
    } finally {
      logSpy.mockRestore();
      errSpy.mockRestore();
    }
  });

  it('parses CSS custom properties with omitted trailing semicolons and always extracts breakpoint vars', async () => {
    const css = `
      /* comment with --fake-var: 1px; */
      :root {
        --theme-surface-bg: light-dark(#fff, #000);
        --theme-breakpoint-tablet: 720px
      }
    `;
    const decls = extractCssVarDeclarations(css);
    expect(decls).toEqual([
      { name: '--theme-surface-bg', value: 'light-dark(#fff, #000)' },
      { name: '--theme-breakpoint-tablet', value: '720px' },
    ]);

    const result = await generateTheme({
      customCssContent: css,
      includeCustomVars: false,
      silent: true,
    });
    expect(result.breakpoints.tablet).toBe('@media (min-width: 720px)');
  });
});

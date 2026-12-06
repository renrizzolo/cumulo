import { rehydrateStore, type StateStorage } from '@xstate/store/persist';
import { describe, expect, it } from 'vitest';

import {
  DEFAULT_THEME,
  THEME_BUILDER_STORAGE_KEY,
  createThemeBuilderStore,
  parseThemeJson,
  selectActiveDurationPreset,
  selectActivePresetId,
  selectActiveRadiusPreset,
  selectActiveSpacingPreset,
  selectActiveThemeLabel,
  selectCanRedo,
  selectCanUndo,
  selectSurfaceMode,
} from './themeBuilderStore';
import { buildThemeCss, getGoogleFontsImportUrl } from './themeCss';

function createMemoryStorage(): StateStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (name): string | null => map.get(name) ?? null,
    setItem: (name, value): void => {
      map.set(name, value);
    },
    removeItem: (name): void => {
      map.delete(name);
    },
  };
}

describe('themeBuilderStore', () => {
  it('tracks active preset and diverges to Custom on edits, then restores on reset', () => {
    const store = createThemeBuilderStore({ storage: createMemoryStorage(), throttle: 0 });

    expect(selectActivePresetId(store.getSnapshot().context)).toBe('default');
    expect(selectActiveThemeLabel(store.getSnapshot().context)).toBe('Default Blue');

    store.trigger.presetApplied({ presetId: 'emerald' });
    expect(selectActivePresetId(store.getSnapshot().context)).toBe('emerald');
    expect(selectActiveThemeLabel(store.getSnapshot().context)).toBe('Emerald Forest');
    expect(store.getSnapshot().context.theme.colors.primary).toBe('#059669');
    expect(store.getSnapshot().context.localColors.primary).toBe('#059669');

    // Editing theme name does not invalidate preset
    store.trigger.nameChanged({ name: 'my-emerald' });
    expect(selectActivePresetId(store.getSnapshot().context)).toBe('emerald');

    // Editing a color diverges from preset
    store.trigger.colorCommitted({ key: 'primary', value: '#112233' });
    expect(selectActivePresetId(store.getSnapshot().context)).toBe('');
    expect(selectActiveThemeLabel(store.getSnapshot().context)).toBe('my-emerald');

    // Reset restores defaults
    store.trigger.reset();
    expect(store.getSnapshot().context.theme).toEqual(DEFAULT_THEME);
    expect(selectActivePresetId(store.getSnapshot().context)).toBe('default');
  });

  it('syncs dark scales when sameAsLight is enabled and decouples when toggled off', () => {
    const store = createThemeBuilderStore({ storage: createMemoryStorage(), throttle: 0 });

    store.trigger.scaleChanged({ key: 'chroma', value: 1.3 });
    expect(store.getSnapshot().context.theme.scales.chroma).toBe(1.3);
    expect(store.getSnapshot().context.theme.scales.chromaDark).toBe(1.3);

    store.trigger.sameAsLightToggled({ sameAsLight: false });
    store.trigger.darkScaleChanged({ key: 'chromaDark', value: 0.7 });
    store.trigger.scaleChanged({ key: 'chroma', value: 1.1 });

    expect(store.getSnapshot().context.theme.scales.chroma).toBe(1.1);
    expect(store.getSnapshot().context.theme.scales.chromaDark).toBe(0.7);

    // Re-enabling sameAsLight copies light values to dark
    store.trigger.sameAsLightToggled({ sameAsLight: true });
    expect(store.getSnapshot().context.theme.scales.chromaDark).toBe(1.1);
  });

  it('applies and scales radii, spacing, and durations presets accurately', () => {
    const store = createThemeBuilderStore({ storage: createMemoryStorage(), throttle: 0 });

    store.trigger.radiiPresetApplied({ label: 'Sharp (0px)' });
    expect(selectActiveRadiusPreset(store.getSnapshot().context.theme)?.label).toBe('Sharp (0px)');

    store.trigger.radiiScaled({ controlRem: 0.5 });
    expect(store.getSnapshot().context.theme.radii.control).toBe('0.5rem');
    expect(store.getSnapshot().context.theme.radii.xl).toBe('1rem');

    store.trigger.spacingPresetApplied({ label: 'Compact' });
    expect(selectActiveSpacingPreset(store.getSnapshot().context.theme)?.label).toBe('Compact');

    store.trigger.durationsPresetApplied({ label: 'Snappy' });
    expect(selectActiveDurationPreset(store.getSnapshot().context.theme)?.label).toBe('Snappy');

    store.trigger.durationsScaled({ normalMs: 200 });
    expect(store.getSnapshot().context.theme.durations.normal).toBe('200ms');
    expect(store.getSnapshot().context.theme.durations.slow).toBe('280ms');
  });

  it('resolves surfaceMode override per active resolvedMode', () => {
    const store = createThemeBuilderStore({ storage: createMemoryStorage(), throttle: 0 });

    expect(selectSurfaceMode(store.getSnapshot().context, 'light')).toBe('light');
    store.trigger.surfaceModeSelected({ mode: 'dark', forResolvedMode: 'light' });
    expect(selectSurfaceMode(store.getSnapshot().context, 'light')).toBe('dark');
    // Switching app theme to dark drops stale override scoped to light
    expect(selectSurfaceMode(store.getSnapshot().context, 'dark')).toBe('dark');
  });

  it('validates and coalesces theme JSON with Zod schemas', () => {
    expect(parseThemeJson('{ bad json')).toEqual({
      ok: false,
      error: 'Invalid JSON. Check for missing quotes or trailing commas.',
    });
    expect(parseThemeJson('[1, 2, 3]')).toEqual({
      ok: false,
      error: 'Expected a JSON object exported from the theme builder.',
    });
    expect(parseThemeJson('{"unrelated": true}')).toEqual({
      ok: false,
      error: 'No theme fields found (name, colors, radii, spacing, fonts…).',
    });

    const coalesced = parseThemeJson(
      JSON.stringify({
        name: '   ',
        intentStyle: 'invalid-style',
        controlStyle: '3d',
        controlDepth: 'not-a-number',
        borders: 'broken',
        colors: { primary: '#ff0066', success: '' },
        scales: { chroma: 1.2, chromaDark: 0.85 },
        surfaces: { light: { level1: 2.5 } },
      }),
    );
    if (!coalesced.ok) throw new Error(`Expected valid parse: ${coalesced.error}`);

    expect(coalesced.theme.name).toBe(DEFAULT_THEME.name);
    expect(coalesced.theme.intentStyle).toBe(DEFAULT_THEME.intentStyle);
    expect(coalesced.theme.controlStyle).toBe('3d');
    expect(coalesced.theme.controlDepth).toBe(DEFAULT_THEME.controlDepth);
    expect(coalesced.theme.borders).toEqual(DEFAULT_THEME.borders);
    expect(coalesced.theme.colors.primary).toBe('#ff0066');
    expect(coalesced.theme.colors.success).toBe(DEFAULT_THEME.colors.success);
    expect(coalesced.theme.scales).toEqual({
      chroma: 1.2,
      contrast: DEFAULT_THEME.scales.contrast,
      lightness: DEFAULT_THEME.scales.lightness,
      sameAsLight: false,
      chromaDark: 0.85,
      contrastDark: DEFAULT_THEME.scales.contrast,
      lightnessDark: DEFAULT_THEME.scales.lightness,
    });
    expect(coalesced.theme.surfaces.light).toEqual({
      level0: DEFAULT_THEME.surfaces.light.level0,
      level1: 2.5,
      level2: DEFAULT_THEME.surfaces.light.level2,
    });
    expect(coalesced.theme.surfaces.dark).toEqual(DEFAULT_THEME.surfaces.dark);
  });

  it('validates and imports theme JSON atomically and closes the dialog on success', () => {
    const store = createThemeBuilderStore({ storage: createMemoryStorage(), throttle: 0 });

    store.trigger.importDialogToggled({ open: true });
    store.trigger.importTextChanged({ text: '{ bad json' });
    store.trigger.importApplied();

    expect(store.getSnapshot().context.importError).toContain('Invalid JSON');
    expect(store.getSnapshot().context.importOpen).toBe(true);
    expect(selectCanUndo(store.getSnapshot())).toBe(false);

    store.trigger.importTextChanged({
      text: JSON.stringify({
        name: 'imported-brand',
        colors: { primary: '#ff0066' },
        scales: { chromaDark: 0.85 },
      }),
    });
    store.trigger.importApplied();

    const next = store.getSnapshot().context;
    expect(next.importError).toBeNull();
    expect(next.importOpen).toBe(false);
    expect(next.importText).toBe('');
    expect(next.theme.name).toBe('imported-brand');
    expect(next.theme.colors.primary).toBe('#ff0066');
    expect(next.localColors.primary).toBe('#ff0066');
    expect(next.theme.scales.sameAsLight).toBe(false);
    expect(next.theme.scales.chromaDark).toBe(0.85);
    expect(selectCanUndo(store.getSnapshot())).toBe(true);
  });

  it('supports undo and redo across theme edits while skipping and preserving transient UI state', () => {
    const store = createThemeBuilderStore({ storage: createMemoryStorage(), throttle: 0 });

    expect(selectCanUndo(store.getSnapshot())).toBe(false);
    expect(selectCanRedo(store.getSnapshot())).toBe(false);

    // No-op reset and UI-only events do not push undo history
    store.trigger.reset();
    store.trigger.activeTabChanged({ tab: 'radii' });
    store.trigger.colorDraftChanged({ key: 'primary', value: '#abcdef' });
    store.trigger.applyToSiteToggled({ apply: true });
    expect(selectCanUndo(store.getSnapshot())).toBe(false);

    store.trigger.presetApplied({ presetId: 'emerald' });
    store.trigger.colorCommitted({ key: 'primary', value: '#112233' });
    store.trigger.randomized();
    const randomizedPrimary = store.getSnapshot().context.theme.colors.primary;

    expect(selectCanUndo(store.getSnapshot())).toBe(true);
    expect(selectCanRedo(store.getSnapshot())).toBe(false);

    // Undo randomized -> back to #112233 while preserving activeTab and applyToSite
    store.trigger.undo();
    expect(store.getSnapshot().context.theme.colors.primary).toBe('#112233');
    expect(store.getSnapshot().context.localColors.primary).toBe('#112233');
    expect(store.getSnapshot().context.activeTab).toBe('radii');
    expect(store.getSnapshot().context.applyToSite).toBe(true);
    expect(selectCanRedo(store.getSnapshot())).toBe(true);

    // Undo color commit -> back to Emerald preset
    store.trigger.undo();
    expect(selectActivePresetId(store.getSnapshot().context)).toBe('emerald');
    expect(store.getSnapshot().context.theme.colors.primary).toBe('#059669');

    // Redo twice -> restores randomized theme
    store.trigger.redo();
    expect(store.getSnapshot().context.theme.colors.primary).toBe('#112233');
    store.trigger.redo();
    expect(store.getSnapshot().context.theme.colors.primary).toBe(randomizedPrimary);
    expect(selectCanRedo(store.getSnapshot())).toBe(false);
  });

  it('persists and rehydrates theme and applyToSite state cleanly across store instances', async () => {
    const storage = createMemoryStorage();
    const writer = createThemeBuilderStore({ storage, skipHydration: false, throttle: 0 });

    writer.trigger.presetApplied({ presetId: 'cyberpunk', applyToSite: true });
    writer.trigger.nameChanged({ name: 'neon-docs' });
    expect(writer.getSnapshot().context.applyToSite).toBe(true);

    const reader = createThemeBuilderStore({ storage, skipHydration: true, throttle: 0 });
    expect(reader.getSnapshot().context.applyToSite).toBe(false);
    expect(reader.getSnapshot().context.theme.name).toBe(DEFAULT_THEME.name);

    await rehydrateStore(reader);

    const rehydrated = reader.getSnapshot().context;
    expect(rehydrated.applyToSite).toBe(true);
    expect(rehydrated.theme.name).toBe('neon-docs');
    expect(rehydrated.theme.colors.primary).toBe('#d946ef');
    expect(rehydrated.localColors.primary).toBe('#d946ef');
    expect(selectActivePresetId(rehydrated)).toBe('cyberpunk');
    // Rehydration must not pollute the undo stack
    expect(selectCanUndo(reader.getSnapshot())).toBe(false);

    // Global reset disables applyToSite without erasing the custom theme
    reader.trigger.globalThemeReset();
    expect(reader.getSnapshot().context.applyToSite).toBe(false);
    expect(reader.getSnapshot().context.theme.name).toBe('neon-docs');

    // Corrupted persisted storage safely falls back to defaults
    storage.map.set(
      THEME_BUILDER_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        context: { theme: { name: 'broken', colors: 42 }, applyToSite: 'nope' },
      }),
    );
    const recovered = createThemeBuilderStore({ storage, skipHydration: true, throttle: 0 });
    await rehydrateStore(recovered);
    expect(recovered.getSnapshot().context.theme.name).toBe('broken');
    expect(recovered.getSnapshot().context.theme.colors).toEqual(DEFAULT_THEME.colors);
    expect(recovered.getSnapshot().context.applyToSite).toBe(false);
  });

  it('generates valid pastel-dark foreground tokens without undefined CSS variables', () => {
    const css = buildThemeCss({
      ...DEFAULT_THEME,
      intentStyle: 'pastel-dark',
    });

    for (const sheet of [css.exportCss, css.previewCss, css.globalCss]) {
      expect(sheet).toContain('--theme-primary-fg: light-dark(#ffffff, var(--theme-primary-100));');
      expect(sheet).not.toContain('var(--color-white)');
    }
    expect(css.globalCss).toContain("html[data-theme='docs'][data-custom-theme='true']");
  });

  it('supports selecting the docs font stack preset with clean Google Fonts imports', () => {
    const store = createThemeBuilderStore({ storage: createMemoryStorage(), throttle: 0 });
    store.trigger.fontPresetSelected({ label: 'Arimo + IBM Plex Mono (Docs)' });

    const { fonts } = store.getSnapshot().context.theme;
    expect(fonts.sans).toContain("'Arimo'");
    expect(fonts.mono).toContain("'IBM Plex Mono'");

    const url = getGoogleFontsImportUrl([fonts.sans, fonts.mono]);
    expect(url).toBe(
      'https://fonts.googleapis.com/css2?family=Arimo:ital,wght@0,400..700;1,400..700&family=IBM+Plex+Mono:wght@400;500;600;700&display=swap',
    );
  });
});

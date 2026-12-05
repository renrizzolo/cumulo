import { describe, expect, it } from 'vitest';

import {
  DEFAULT_THEME,
  selectActiveDurationPreset,
  selectActivePresetId,
  selectActiveRadiusPreset,
  selectActiveSpacingPreset,
  selectSurfaceMode,
  themeBuilderStoreLogic,
} from './themeBuilderStore';

describe('themeBuilderStoreLogic', () => {
  it('tracks active preset and diverges to Custom on edits, then restores on reset', () => {
    const store = themeBuilderStoreLogic.createStore();

    expect(selectActivePresetId(store.getSnapshot().context)).toBe('default');

    store.trigger.presetApplied({ presetId: 'emerald' });
    expect(selectActivePresetId(store.getSnapshot().context)).toBe('emerald');
    expect(store.getSnapshot().context.theme.colors.primary).toBe('#059669');
    expect(store.getSnapshot().context.localColors.primary).toBe('#059669');

    // Editing theme name does not invalidate preset
    store.trigger.nameChanged({ name: 'my-emerald' });
    expect(selectActivePresetId(store.getSnapshot().context)).toBe('emerald');

    // Editing a color diverges from preset
    store.trigger.colorCommitted({ key: 'primary', value: '#112233' });
    expect(selectActivePresetId(store.getSnapshot().context)).toBe('');

    // Reset restores defaults
    store.trigger.reset();
    expect(store.getSnapshot().context.theme).toEqual(DEFAULT_THEME);
    expect(selectActivePresetId(store.getSnapshot().context)).toBe('default');
  });

  it('syncs dark scales when sameAsLight is enabled and decouples when toggled off', () => {
    const store = themeBuilderStoreLogic.createStore();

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
    const store = themeBuilderStoreLogic.createStore();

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
    const store = themeBuilderStoreLogic.createStore();

    expect(selectSurfaceMode(store.getSnapshot().context, 'light')).toBe('light');
    store.trigger.surfaceModeSelected({ mode: 'dark', forResolvedMode: 'light' });
    expect(selectSurfaceMode(store.getSnapshot().context, 'light')).toBe('dark');
    // Switching app theme to dark drops stale override scoped to light
    expect(selectSurfaceMode(store.getSnapshot().context, 'dark')).toBe('dark');
  });

  it('validates and imports theme JSON atomically and closes the dialog on success', () => {
    const store = themeBuilderStoreLogic.createStore();

    store.trigger.importDialogToggled({ open: true });
    store.trigger.importTextChanged({ text: '{ bad json' });
    store.trigger.importApplied();

    expect(store.getSnapshot().context.importError).toContain('Invalid JSON');
    expect(store.getSnapshot().context.importOpen).toBe(true);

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
  });
});

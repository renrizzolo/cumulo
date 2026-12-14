import type { AlertVariant } from '@cumulo/core/components/Alert';
import { createStore } from '@xstate/store';
import {
  createJSONStorage,
  isHydrated,
  persist,
  rehydrateStore,
  type StateStorage,
} from '@xstate/store/persist';
import { undoRedo } from '@xstate/store/undo';
import { dequal } from 'dequal/lite';
import { z } from 'zod';

export interface SurfaceLevels {
  level0: number;
  level1: number;
  level2: number;
}

export interface ThemeConfig {
  name: string;
  intentStyle: 'solid' | 'pastel' | 'pastel-dark';
  controlStyle: 'flat' | 'raised' | '3d';
  controlDepth: number;
  borders: {
    controlWidth: string;
    fieldWidth: string;
    surfaceWidth: string;
  };
  colors: {
    primary: string;
    success: string;
    warning: string;
    error: string;
    info: string;
    grey: string;
  };
  scales: {
    chroma: number;
    contrast: number;
    lightness: number;
    sameAsLight: boolean;
    chromaDark: number;
    contrastDark: number;
    lightnessDark: number;
  };
  surfaces: {
    light: SurfaceLevels;
    dark: SurfaceLevels;
  };
  radii: {
    control: string;
    md: string;
    lg: string;
    xl: string;
    '2xl': string;
  };
  spacing: {
    xs: string;
    sm: string;
    md: string;
    lg: string;
    xl: string;
  };
  fonts: {
    sans: string;
    mono: string;
  };
  durations: {
    snappy: string;
    fast: string;
    normal: string;
    slow: string;
  };
}

export type ColorKey = keyof ThemeConfig['colors'];
export type BorderKey = keyof ThemeConfig['borders'];
export type RadiusKey = keyof ThemeConfig['radii'];
export type SpacingKey = keyof ThemeConfig['spacing'];
export type FontKey = keyof ThemeConfig['fonts'];
export type DurationKey = keyof ThemeConfig['durations'];
export type LightScaleKey = 'chroma' | 'contrast' | 'lightness';
export type DarkScaleKey = 'chromaDark' | 'contrastDark' | 'lightnessDark';
export type PreviewCardMinWidth = '300px' | '380px' | '480px';
export type SurfaceLevelNumber = 0 | 1 | 2;

export const DEFAULT_THEME: ThemeConfig = {
  name: 'my-theme',
  intentStyle: 'solid',
  controlStyle: 'flat',
  controlDepth: 1,
  borders: {
    controlWidth: '1px',
    fieldWidth: '1px',
    surfaceWidth: '1px',
  },
  colors: {
    primary: '#2563eb',
    success: '#009b50',
    warning: '#e79212',
    error: '#d10d27',
    info: '#0284c7',
    grey: '#96938e',
  },
  scales: {
    chroma: 1,
    contrast: 1,
    lightness: 0,
    sameAsLight: true,
    chromaDark: 1,
    contrastDark: 1,
    lightnessDark: 0,
  },
  surfaces: {
    light: {
      level0: 0,
      level1: 1.2,
      level2: 3,
    },
    dark: {
      level0: 0,
      level1: 8,
      level2: 12,
    },
  },
  radii: {
    control: '0.375rem',
    md: '0.375rem',
    lg: '0.5rem',
    xl: '0.75rem',
    '2xl': '1rem',
  },
  spacing: {
    xs: '0.5rem',
    sm: '0.75rem',
    md: '1rem',
    lg: '1.5rem',
    xl: '2rem',
  },
  fonts: {
    sans: "'DM Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'Cascadia Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
  durations: {
    snappy: '55ms',
    fast: '125ms',
    normal: '200ms',
    slow: '280ms',
  },
};

export interface PresetThemeShape {
  id: string;
  name: string;
  badge: string;
  config: Partial<Omit<ThemeConfig, 'scales' | 'surfaces' | 'fonts' | 'borders' | 'durations'>> & {
    scales?: Partial<ThemeConfig['scales']>;
    surfaces?: {
      light?: Partial<SurfaceLevels>;
      dark?: Partial<SurfaceLevels>;
    };
    fonts?: Partial<ThemeConfig['fonts']>;
    borders?: Partial<ThemeConfig['borders']>;
    durations?: Partial<ThemeConfig['durations']>;
    intentStyle?: ThemeConfig['intentStyle'];
    controlStyle?: ThemeConfig['controlStyle'];
    controlDepth?: number;
  };
}

export const PRESET_THEMES = [
  {
    id: 'default',
    name: 'Default Blue',
    badge: 'Standard',
    config: {
      ...DEFAULT_THEME,
      name: 'cumulo-blue',
    },
  },
  {
    id: 'pastel-bloom',
    name: 'Pastel Bloom',
    badge: 'Soft Pastel',
    config: {
      name: 'cumulo-pastel-bloom',
      intentStyle: 'pastel',
      colors: {
        primary: '#8b5cf6',
        success: '#10b981',
        warning: '#f59e0b',
        error: '#f43f5e',
        info: '#06b6d4',
        grey: '#64748b',
      },
      scales: { chroma: 1.05, contrast: 0.95, lightness: 0.04 },
      radii: {
        control: '0.375rem',
        md: '0.5rem',
        lg: '0.75rem',
        xl: '1rem',
        '2xl': '1.25rem',
      },
      fonts: {
        sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      },
    },
  },
  {
    id: 'emerald',
    name: 'Emerald Forest',
    badge: 'Organic',
    config: {
      name: 'cumulo-emerald',
      colors: {
        primary: '#059669',
        success: '#16a34a',
        warning: '#d97706',
        error: '#dc2626',
        info: '#0284c7',
        grey: '#71717a',
      },
      scales: { chroma: 1, contrast: 1 },
      radii: {
        control: '0.5rem',
        md: '0.5rem',
        lg: '0.625rem',
        xl: '0.875rem',
        '2xl': '1.25rem',
      },
      fonts: {
        sans: "'Newsreader', Charter, 'Bitstream Charter', 'Sitka Text', Cambria, serif",
        mono: "'Cascadia Code', ui-monospace, SFMono-Regular, Menlo, monospace",
      },
    },
  },
  {
    id: 'sunset',
    name: 'Sunset Amber',
    badge: 'Warm',
    config: {
      name: 'cumulo-sunset',
      colors: {
        primary: '#fdb51c',
        success: '#16a34a',
        warning: '#ca8a04',
        error: '#b91c1c',
        info: '#0284c7',
        grey: '#78716c',
      },
      scales: { chroma: 1.05, contrast: 1 },
      radii: {
        control: '0.375rem',
        md: '0.375rem',
        lg: '0.5rem',
        xl: '0.75rem',
        '2xl': '1rem',
      },
      fonts: {
        sans: "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        mono: "'Cascadia Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
      },
    },
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk Neon',
    badge: 'Vivid',
    config: {
      name: 'cumulo-cyberpunk',
      colors: {
        primary: '#d946ef',
        success: '#10b981',
        warning: '#facc15',
        error: '#ff0055',
        info: '#00f0ff',
        grey: '#64748b',
      },
      scales: { chroma: 1.25, contrast: 1.05 },
      radii: {
        control: '0.125rem',
        md: '0.125rem',
        lg: '0.25rem',
        xl: '0.375rem',
        '2xl': '0.5rem',
      },
      fonts: {
        sans: "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        mono: "'Fira Code', ui-monospace, Menlo, Monaco, Consolas, monospace",
      },
    },
  },
  {
    id: 'monotech',
    name: 'Monotech Sharp',
    badge: 'Brutalist',
    config: {
      name: 'cumulo-monotech',
      colors: {
        primary: '#18181b',
        success: '#22c55e',
        warning: '#eab308',
        error: '#ef4444',
        info: '#3b82f6',
        grey: '#52525b',
      },
      scales: { chroma: 0.8, contrast: 1.1 },
      radii: {
        control: '0px',
        md: '0px',
        lg: '0px',
        xl: '0px',
        '2xl': '0px',
      },
      fonts: {
        sans: "'Cascadia Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
        mono: "'Cascadia Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
      },
    },
  },
  {
    id: 'crimson',
    name: 'Crimson Ruby',
    badge: 'Bold',
    config: {
      name: 'cumulo-crimson',
      colors: {
        primary: '#e11d48',
        success: '#059669',
        warning: '#d97706',
        error: '#9f1239',
        info: '#0284c7',
        grey: '#71717a',
      },
      scales: { chroma: 1.15, contrast: 0.85 },
      radii: {
        control: '0.5rem',
        md: '0.5rem',
        lg: '0.75rem',
        xl: '1rem',
        '2xl': '1.5rem',
      },
      fonts: {
        sans: "'Newsreader', Charter, 'Bitstream Charter', 'Sitka Text', Cambria, serif",
        mono: "'Cascadia Code', ui-monospace, SFMono-Regular, Menlo, monospace",
      },
    },
  },
] satisfies PresetThemeShape[];

export const RADIUS_PRESETS = [
  {
    label: 'Sharp (0px)',
    values: { control: '0px', md: '0px', lg: '0px', xl: '0px', '2xl': '0px' },
  },
  {
    label: 'Subtle',
    values: { control: '0.25rem', md: '0.25rem', lg: '0.375rem', xl: '0.5rem', '2xl': '0.75rem' },
  },
  {
    label: 'Balanced (Default)',
    values: { control: '0.375rem', md: '0.375rem', lg: '0.5rem', xl: '0.75rem', '2xl': '1rem' },
  },
  {
    label: 'Rounded',
    values: { control: '0.625rem', md: '0.625rem', lg: '0.875rem', xl: '1.25rem', '2xl': '1.5rem' },
  },
  {
    label: 'Pill',
    values: { control: '9999px', md: '0.375rem', lg: '0.5rem', xl: '0.75rem', '2xl': '1rem' },
  },
];

export const SPACING_PRESETS = [
  {
    label: 'Compact',
    values: {
      xs: '0.375rem',
      sm: '0.5rem',
      md: '0.75rem',
      lg: '1rem',
      xl: '1.5rem',
    },
  },
  {
    label: 'Standard',
    values: {
      xs: '0.5rem',
      sm: '0.75rem',
      md: '1rem',
      lg: '1.5rem',
      xl: '2rem',
    },
  },
  {
    label: 'Spacious',
    values: {
      xs: '0.75rem',
      sm: '1rem',
      md: '1.5rem',
      lg: '2rem',
      xl: '3rem',
    },
  },
];

export const DURATION_PRESETS = [
  {
    label: 'Instant (0ms)',
    values: { snappy: '0ms', fast: '0ms', normal: '0ms', slow: '0ms' },
  },
  {
    label: 'Snappy',
    values: { snappy: '40ms', fast: '90ms', normal: '150ms', slow: '220ms' },
  },
  {
    label: 'Standard (Default)',
    values: { snappy: '55ms', fast: '125ms', normal: '200ms', slow: '280ms' },
  },
  {
    label: 'Relaxed',
    values: { snappy: '80ms', fast: '180ms', normal: '280ms', slow: '380ms' },
  },
];

export const FONT_PRESETS = [
  {
    label: 'System UI',
    sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
  {
    label: 'Arimo + IBM Plex Mono (Docs)',
    sans: "'Arimo', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif",
    mono: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
  {
    label: 'DM Sans + Cascadia',
    sans: "'DM Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'Cascadia Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
  {
    label: 'Inter (sans)',
    sans: "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'Fira Code', ui-monospace, Menlo, Monaco, Consolas, monospace",
  },
  {
    label: 'Newsreader (serif)',
    sans: "'Newsreader', Charter, 'Bitstream Charter', 'Sitka Text', Cambria, serif",
    mono: "'Cascadia Code', ui-monospace, SFMono-Regular, Menlo, monospace",
  },
];

export const CUSTOM_FONT_VALUE = 'custom';

export function formatRem(rem: number): string {
  return `${Math.round(rem * 10000) / 10000}rem`;
}

export function roundPercent(value: number): number {
  return Math.round(value * 10) / 10;
}

export function hslToHex(h: number, s: number, l: number): string {
  const normH = ((h % 360) + 360) % 360;
  const normS = Math.max(0, Math.min(100, s)) / 100;
  const normL = Math.max(0, Math.min(100, l)) / 100;
  const a = normS * Math.min(normL, 1 - normL);
  const channel = (n: number): string => {
    const k = (n + normH / 30) % 12;
    const color = normL - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

export function themeKey(config: ThemeConfig): string {
  return JSON.stringify({ ...config, name: '' });
}

export function hasCustomSurfaces(surfaces: ThemeConfig['surfaces']): boolean {
  const dl = DEFAULT_THEME.surfaces.light;
  const dd = DEFAULT_THEME.surfaces.dark;
  const l = surfaces.light;
  const d = surfaces.dark;
  return (
    l.level0 !== dl.level0 ||
    l.level1 !== dl.level1 ||
    l.level2 !== dl.level2 ||
    d.level0 !== dd.level0 ||
    d.level1 !== dd.level1 ||
    d.level2 !== dd.level2
  );
}

export function deriveNestedBgSteps(
  levels: SurfaceLevels,
  defaults: SurfaceLevels,
  default3: number,
  default4: number,
): { level3: number; level4: number } {
  if (levels.level1 === defaults.level1 && levels.level2 === defaults.level2) {
    return { level3: default3, level4: default4 };
  }
  const step = Math.max(levels.level2 - levels.level1, defaults.level2 - defaults.level1);
  const level3 = roundPercent(Math.min(levels.level2 + step, 35));
  const level4 = roundPercent(Math.min(level3 + step * 1.25, 45));
  return { level3, level4 };
}

const plainObjectSchema = z.record(z.string(), z.unknown());

function nonEmptyString(fallback: string): z.ZodCatch<z.ZodString> {
  return z
    .string()
    .refine((value) => value.trim() !== '')
    .catch(fallback);
}

function finiteNumber(fallback: number): z.ZodCatch<z.ZodNumber> {
  return z.number().finite().catch(fallback);
}

function createSurfaceLevelsSchema(fallback: SurfaceLevels): z.ZodType<SurfaceLevels> {
  return z
    .object({
      level0: finiteNumber(fallback.level0),
      level1: finiteNumber(fallback.level1),
      level2: finiteNumber(fallback.level2),
    })
    .catch(fallback);
}

const scalesSchema: z.ZodType<ThemeConfig['scales']> = z
  .object({
    chroma: finiteNumber(DEFAULT_THEME.scales.chroma),
    contrast: finiteNumber(DEFAULT_THEME.scales.contrast),
    lightness: finiteNumber(DEFAULT_THEME.scales.lightness),
    sameAsLight: z.boolean().optional().catch(undefined),
    chromaDark: z.number().finite().optional().catch(undefined),
    contrastDark: z.number().finite().optional().catch(undefined),
    lightnessDark: z.number().finite().optional().catch(undefined),
  })
  .transform((raw): ThemeConfig['scales'] => {
    const hasDarkOverrides =
      raw.chromaDark !== undefined ||
      raw.contrastDark !== undefined ||
      raw.lightnessDark !== undefined;
    const sameAsLight =
      raw.sameAsLight ?? (hasDarkOverrides ? false : DEFAULT_THEME.scales.sameAsLight);
    return {
      chroma: raw.chroma,
      contrast: raw.contrast,
      lightness: raw.lightness,
      sameAsLight,
      chromaDark: sameAsLight ? raw.chroma : (raw.chromaDark ?? raw.chroma),
      contrastDark: sameAsLight ? raw.contrast : (raw.contrastDark ?? raw.contrast),
      lightnessDark: sameAsLight ? raw.lightness : (raw.lightnessDark ?? raw.lightness),
    };
  })
  .catch(DEFAULT_THEME.scales);

export const themeConfigSchema: z.ZodType<ThemeConfig> = z
  .object({
    name: nonEmptyString(DEFAULT_THEME.name),
    intentStyle: z.enum(['solid', 'pastel', 'pastel-dark']).catch(DEFAULT_THEME.intentStyle),
    controlStyle: z.enum(['flat', 'raised', '3d']).catch(DEFAULT_THEME.controlStyle),
    controlDepth: finiteNumber(DEFAULT_THEME.controlDepth),
    borders: z
      .object({
        controlWidth: nonEmptyString(DEFAULT_THEME.borders.controlWidth),
        fieldWidth: nonEmptyString(DEFAULT_THEME.borders.fieldWidth),
        surfaceWidth: nonEmptyString(DEFAULT_THEME.borders.surfaceWidth),
      })
      .catch(DEFAULT_THEME.borders),
    colors: z
      .object({
        primary: nonEmptyString(DEFAULT_THEME.colors.primary),
        success: nonEmptyString(DEFAULT_THEME.colors.success),
        warning: nonEmptyString(DEFAULT_THEME.colors.warning),
        error: nonEmptyString(DEFAULT_THEME.colors.error),
        info: nonEmptyString(DEFAULT_THEME.colors.info),
        grey: nonEmptyString(DEFAULT_THEME.colors.grey),
      })
      .catch(DEFAULT_THEME.colors),
    scales: scalesSchema,
    surfaces: z
      .object({
        light: createSurfaceLevelsSchema(DEFAULT_THEME.surfaces.light),
        dark: createSurfaceLevelsSchema(DEFAULT_THEME.surfaces.dark),
      })
      .catch(DEFAULT_THEME.surfaces),
    radii: z
      .object({
        control: nonEmptyString(DEFAULT_THEME.radii.control),
        md: nonEmptyString(DEFAULT_THEME.radii.md),
        lg: nonEmptyString(DEFAULT_THEME.radii.lg),
        xl: nonEmptyString(DEFAULT_THEME.radii.xl),
        '2xl': nonEmptyString(DEFAULT_THEME.radii['2xl']),
      })
      .catch(DEFAULT_THEME.radii),
    spacing: z
      .object({
        xs: nonEmptyString(DEFAULT_THEME.spacing.xs),
        sm: nonEmptyString(DEFAULT_THEME.spacing.sm),
        md: nonEmptyString(DEFAULT_THEME.spacing.md),
        lg: nonEmptyString(DEFAULT_THEME.spacing.lg),
        xl: nonEmptyString(DEFAULT_THEME.spacing.xl),
      })
      .catch(DEFAULT_THEME.spacing),
    fonts: z
      .object({
        sans: nonEmptyString(DEFAULT_THEME.fonts.sans),
        mono: nonEmptyString(DEFAULT_THEME.fonts.mono),
      })
      .catch(DEFAULT_THEME.fonts),
    durations: z
      .object({
        snappy: nonEmptyString(DEFAULT_THEME.durations.snappy),
        fast: nonEmptyString(DEFAULT_THEME.durations.fast),
        normal: nonEmptyString(DEFAULT_THEME.durations.normal),
        slow: nonEmptyString(DEFAULT_THEME.durations.slow),
      })
      .catch(DEFAULT_THEME.durations),
  })
  .catch(DEFAULT_THEME);

const KNOWN_THEME_KEYS = [
  'name',
  'intentStyle',
  'controlStyle',
  'controlDepth',
  'borders',
  'colors',
  'scales',
  'surfaces',
  'radii',
  'spacing',
  'fonts',
  'durations',
] as const;

const persistedThemeBuilderSchema = z.object({
  theme: themeConfigSchema.optional(),
  appliedPreset: z
    .object({
      id: z.string(),
      key: z.string(),
    })
    .optional()
    .catch(undefined),
  applyToSite: z.boolean().optional().catch(undefined),
});

export type ParseThemeResult = { ok: true; theme: ThemeConfig } | { ok: false; error: string };

export function parseThemeJson(text: string): ParseThemeResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Invalid JSON. Check for missing quotes or trailing commas.' };
  }
  const parsedObject = plainObjectSchema.safeParse(raw);
  if (!parsedObject.success) {
    return { ok: false, error: 'Expected a JSON object exported from the theme builder.' };
  }
  const hasKnownField = KNOWN_THEME_KEYS.some(
    (key) => parsedObject.data[key] !== undefined && parsedObject.data[key] !== null,
  );
  if (!hasKnownField) {
    return { ok: false, error: 'No theme fields found (name, colors, radii, spacing, fonts…).' };
  }
  return {
    ok: true,
    theme: themeConfigSchema.parse(parsedObject.data),
  };
}

function buildPresetTheme(current: ThemeConfig, preset: PresetThemeShape): ThemeConfig {
  const nextColors = {
    ...current.colors,
    ...preset.config.colors,
  };
  const nextFonts = {
    sans: preset.config.fonts?.sans ?? DEFAULT_THEME.fonts.sans,
    mono: preset.config.fonts?.mono ?? DEFAULT_THEME.fonts.mono,
  };
  const nextChroma = preset.config.scales?.chroma ?? DEFAULT_THEME.scales.chroma;
  const nextContrast = preset.config.scales?.contrast ?? DEFAULT_THEME.scales.contrast;
  const nextLightness = preset.config.scales?.lightness ?? 0;
  const nextSameAsLight = preset.config.scales?.sameAsLight ?? true;

  return {
    ...current,
    ...preset.config,
    intentStyle: preset.config.intentStyle ?? 'solid',
    controlStyle: preset.config.controlStyle ?? 'flat',
    controlDepth: preset.config.controlDepth ?? DEFAULT_THEME.controlDepth,
    borders: {
      ...DEFAULT_THEME.borders,
      ...preset.config.borders,
    },
    durations: {
      ...DEFAULT_THEME.durations,
      ...preset.config.durations,
    },
    colors: nextColors,
    scales: {
      chroma: nextChroma,
      contrast: nextContrast,
      lightness: nextLightness,
      sameAsLight: nextSameAsLight,
      chromaDark: nextSameAsLight ? nextChroma : (preset.config.scales?.chromaDark ?? nextChroma),
      contrastDark: nextSameAsLight
        ? nextContrast
        : (preset.config.scales?.contrastDark ?? nextContrast),
      lightnessDark: nextSameAsLight
        ? nextLightness
        : (preset.config.scales?.lightnessDark ?? nextLightness),
    },
    surfaces: {
      light: {
        ...DEFAULT_THEME.surfaces.light,
        ...preset.config.surfaces?.light,
      },
      dark: {
        ...DEFAULT_THEME.surfaces.dark,
        ...preset.config.surfaces?.dark,
      },
    },
    radii: {
      ...current.radii,
      ...preset.config.radii,
    },
    fonts: nextFonts,
  };
}

export interface ThemeBuilderContext {
  theme: ThemeConfig;
  localColors: ThemeConfig['colors'];
  appliedPreset: { id: string; key: string };
  applyToSite: boolean;
  surfaceModeOverride: {
    mode: 'light' | 'dark';
    forResolvedMode: 'light' | 'dark';
  } | null;
  copied: boolean;
  activeTab: string;
  previewTab: string;
  customFontsOpen: boolean;
  importOpen: boolean;
  importText: string;
  importError: string | null;
  alertVariant: AlertVariant;
  previewCardMinWidth: PreviewCardMinWidth;
  previewSurfaceLevel: SurfaceLevelNumber;
  previewCardLevel: SurfaceLevelNumber;
}

const LIGHT_TO_DARK_SCALE_KEY: Record<LightScaleKey, DarkScaleKey> = {
  chroma: 'chromaDark',
  contrast: 'contrastDark',
  lightness: 'lightnessDark',
};

function createInitialContext(): ThemeBuilderContext {
  return {
    theme: DEFAULT_THEME,
    localColors: DEFAULT_THEME.colors,
    appliedPreset: {
      id: 'default',
      key: themeKey(DEFAULT_THEME),
    },
    applyToSite: false,
    surfaceModeOverride: null,
    copied: false,
    activeTab: 'colors',
    previewTab: 'components',
    customFontsOpen: false,
    importOpen: false,
    importText: '',
    importError: null,
    alertVariant: 'secondary',
    previewCardMinWidth: '380px',
    previewSurfaceLevel: 1,
    previewCardLevel: 0,
  };
}

export function selectActivePresetId(context: ThemeBuilderContext): string {
  return themeKey(context.theme) === context.appliedPreset.key ? context.appliedPreset.id : '';
}

export function selectActiveThemeLabel(context: ThemeBuilderContext): string {
  const presetId = selectActivePresetId(context);
  if (presetId) {
    const preset = PRESET_THEMES.find((p) => p.id === presetId);
    if (preset) return preset.name;
  }
  return context.theme.name.trim() || 'Custom';
}

export function selectCanUndo(snapshot: unknown): boolean {
  return (
    typeof snapshot === 'object' &&
    snapshot !== null &&
    'past' in snapshot &&
    Array.isArray(snapshot.past) &&
    snapshot.past.length > 0
  );
}

export function selectCanRedo(snapshot: unknown): boolean {
  return (
    typeof snapshot === 'object' &&
    snapshot !== null &&
    'future' in snapshot &&
    Array.isArray(snapshot.future) &&
    snapshot.future.length > 0
  );
}

export function selectIsHydrated(snapshot: unknown): boolean {
  if (typeof snapshot !== 'object' || snapshot === null || !('_persist' in snapshot)) {
    return false;
  }
  const persistMeta = snapshot._persist;
  return (
    typeof persistMeta === 'object' &&
    persistMeta !== null &&
    'hydrated' in persistMeta &&
    persistMeta.hydrated === true
  );
}

export function selectActiveRadiusPreset(
  theme: ThemeConfig,
): (typeof RADIUS_PRESETS)[number] | undefined {
  return RADIUS_PRESETS.find(
    (p) =>
      p.values.control === theme.radii.control &&
      p.values.md === theme.radii.md &&
      p.values.lg === theme.radii.lg,
  );
}

export function selectActiveSpacingPreset(
  theme: ThemeConfig,
): (typeof SPACING_PRESETS)[number] | undefined {
  return SPACING_PRESETS.find(
    (p) =>
      p.values.xs === theme.spacing.xs &&
      p.values.md === theme.spacing.md &&
      p.values.lg === theme.spacing.lg,
  );
}

export function selectActiveDurationPreset(
  theme: ThemeConfig,
): (typeof DURATION_PRESETS)[number] | undefined {
  return DURATION_PRESETS.find(
    (p) =>
      p.values.snappy === theme.durations.snappy &&
      p.values.fast === theme.durations.fast &&
      p.values.normal === theme.durations.normal &&
      p.values.slow === theme.durations.slow,
  );
}

export function selectSurfaceMode(
  context: ThemeBuilderContext,
  resolvedMode: 'light' | 'dark',
): 'light' | 'dark' {
  return context.surfaceModeOverride && context.surfaceModeOverride.forResolvedMode === resolvedMode
    ? context.surfaceModeOverride.mode
    : resolvedMode;
}

export const THEME_BUILDER_STORAGE_KEY = 'cumulo-docs-theme-builder';

// Events that should be skipped for undo functionality, 
// such as UI interactions and non-critical changes
const SKIP_UNDO_EVENTS: ReadonlySet<string> = new Set([
  'colorDraftChanged',
  'copiedChanged',
  'activeTabChanged',
  'previewTabChanged',
  'customFontsToggled',
  'importDialogToggled',
  'importTextChanged',
  'surfaceModeSelected',
  'alertVariantChanged',
  'previewCardMinWidthChanged',
  'previewSurfaceLevelChanged',
  'previewCardLevelChanged',
  'applyToSiteToggled',
  'globalThemeReset',
]);

export interface CreateThemeBuilderStoreOptions {
  storage?: StateStorage;
  skipHydration?: boolean;
  throttle?: number;
}

export function createThemeBuilderStore(options?: CreateThemeBuilderStoreOptions) {
  const storage = options?.storage ?? createJSONStorage(() => localStorage);
  const skipHydration = options?.skipHydration ?? true;
  const throttle = options?.throttle ?? 150;

  return createStore({
    context: createInitialContext(),
    on: {
      nameChanged: (context, event: { name: string }): ThemeBuilderContext => ({
        ...context,
        theme: { ...context.theme, name: event.name },
      }),

      colorDraftChanged: (
        context,
        event: { key: ColorKey; value: string },
      ): ThemeBuilderContext => ({
        ...context,
        localColors: { ...context.localColors, [event.key]: event.value },
      }),

      colorCommitted: (context, event: { key: ColorKey; value: string }): ThemeBuilderContext => ({
        ...context,
        theme: {
          ...context.theme,
          colors: { ...context.theme.colors, [event.key]: event.value },
        },
      }),

      intentStyleChanged: (
        context,
        event: { intentStyle: ThemeConfig['intentStyle'] },
      ): ThemeBuilderContext => ({
        ...context,
        theme: { ...context.theme, intentStyle: event.intentStyle },
      }),

      controlStyleChanged: (
        context,
        event: { controlStyle: ThemeConfig['controlStyle'] },
      ): ThemeBuilderContext => ({
        ...context,
        theme: { ...context.theme, controlStyle: event.controlStyle },
      }),

      controlDepthChanged: (context, event: { controlDepth: number }): ThemeBuilderContext => ({
        ...context,
        theme: { ...context.theme, controlDepth: event.controlDepth },
      }),

      borderWidthChanged: (
        context,
        event: { key: BorderKey; widthPx: number },
      ): ThemeBuilderContext => ({
        ...context,
        theme: {
          ...context.theme,
          borders: {
            ...context.theme.borders,
            [event.key]: `${event.widthPx}px`,
          },
        },
      }),

      scaleChanged: (
        context,
        event: { key: LightScaleKey; value: number },
      ): ThemeBuilderContext => ({
        ...context,
        theme: {
          ...context.theme,
          scales: {
            ...context.theme.scales,
            [event.key]: event.value,
            ...(context.theme.scales.sameAsLight
              ? { [LIGHT_TO_DARK_SCALE_KEY[event.key]]: event.value }
              : {}),
          },
        },
      }),

      darkScaleChanged: (
        context,
        event: { key: DarkScaleKey; value: number },
      ): ThemeBuilderContext => ({
        ...context,
        theme: {
          ...context.theme,
          scales: {
            ...context.theme.scales,
            [event.key]: event.value,
          },
        },
      }),

      sameAsLightToggled: (context, event: { sameAsLight: boolean }): ThemeBuilderContext => ({
        ...context,
        theme: {
          ...context.theme,
          scales: {
            ...context.theme.scales,
            sameAsLight: event.sameAsLight,
            ...(event.sameAsLight
              ? {
                  chromaDark: context.theme.scales.chroma,
                  contrastDark: context.theme.scales.contrast,
                  lightnessDark: context.theme.scales.lightness,
                }
              : {}),
          },
        },
      }),

      surfaceLevelChanged: (
        context,
        event: { mode: 'light' | 'dark'; key: keyof SurfaceLevels; value: number },
      ): ThemeBuilderContext => ({
        ...context,
        theme: {
          ...context.theme,
          surfaces: {
            ...context.theme.surfaces,
            [event.mode]: {
              ...context.theme.surfaces[event.mode],
              [event.key]: event.value,
            },
          },
        },
      }),

      surfacesReset: (context): ThemeBuilderContext => ({
        ...context,
        theme: {
          ...context.theme,
          surfaces: {
            light: { ...DEFAULT_THEME.surfaces.light },
            dark: { ...DEFAULT_THEME.surfaces.dark },
          },
        },
      }),

      radiusChanged: (context, event: { key: RadiusKey; value: string }): ThemeBuilderContext => ({
        ...context,
        theme: {
          ...context.theme,
          radii: { ...context.theme.radii, [event.key]: event.value },
        },
      }),

      radiiPresetApplied: (context, event: { label: string }): ThemeBuilderContext => {
        const preset = RADIUS_PRESETS.find((p) => p.label === event.label);
        if (!preset) return context;
        return {
          ...context,
          theme: { ...context.theme, radii: { ...preset.values } },
        };
      },

      radiiScaled: (context, event: { controlRem: number }): ThemeBuilderContext => ({
        ...context,
        theme: {
          ...context.theme,
          radii: {
            control: formatRem(event.controlRem),
            md: formatRem(event.controlRem),
            lg: formatRem(event.controlRem * 1.333),
            xl: formatRem(event.controlRem * 2),
            '2xl': formatRem(event.controlRem * 2.667),
          },
        },
      }),

      spacingChanged: (
        context,
        event: { key: SpacingKey; value: string },
      ): ThemeBuilderContext => ({
        ...context,
        theme: {
          ...context.theme,
          spacing: { ...context.theme.spacing, [event.key]: event.value },
        },
      }),

      spacingPresetApplied: (context, event: { label: string }): ThemeBuilderContext => {
        const preset = SPACING_PRESETS.find((p) => p.label === event.label);
        if (!preset) return context;
        return {
          ...context,
          theme: { ...context.theme, spacing: { ...preset.values } },
        };
      },

      spacingScaled: (context, event: { mdRem: number }): ThemeBuilderContext => ({
        ...context,
        theme: {
          ...context.theme,
          spacing: {
            xs: formatRem(event.mdRem * 0.5),
            sm: formatRem(event.mdRem * 0.75),
            md: formatRem(event.mdRem),
            lg: formatRem(event.mdRem * 1.5),
            xl: formatRem(event.mdRem * 2),
          },
        },
      }),

      fontPresetSelected: (context, event: { label: string }): ThemeBuilderContext => {
        if (event.label === CUSTOM_FONT_VALUE) {
          return { ...context, customFontsOpen: true };
        }
        const preset = FONT_PRESETS.find((p) => p.label === event.label);
        if (!preset) {
          return { ...context, customFontsOpen: false };
        }
        return {
          ...context,
          customFontsOpen: false,
          theme: {
            ...context.theme,
            fonts: { sans: preset.sans, mono: preset.mono },
          },
        };
      },

      fontStackChanged: (context, event: { key: FontKey; value: string }): ThemeBuilderContext => ({
        ...context,
        theme: {
          ...context.theme,
          fonts: { ...context.theme.fonts, [event.key]: event.value },
        },
      }),

      customFontsToggled: (context, event: { open: boolean }): ThemeBuilderContext => ({
        ...context,
        customFontsOpen: event.open,
      }),

      durationChanged: (context, event: { key: DurationKey; ms: number }): ThemeBuilderContext => ({
        ...context,
        theme: {
          ...context.theme,
          durations: {
            ...context.theme.durations,
            [event.key]: `${Math.round(event.ms)}ms`,
          },
        },
      }),

      durationsPresetApplied: (context, event: { label: string }): ThemeBuilderContext => {
        const preset = DURATION_PRESETS.find((p) => p.label === event.label);
        if (!preset) return context;
        return {
          ...context,
          theme: { ...context.theme, durations: { ...preset.values } },
        };
      },

      durationsScaled: (context, event: { normalMs: number }): ThemeBuilderContext => ({
        ...context,
        theme: {
          ...context.theme,
          durations: {
            snappy: `${Math.round(event.normalMs * 0.275)}ms`,
            fast: `${Math.round(event.normalMs * 0.625)}ms`,
            normal: `${Math.round(event.normalMs)}ms`,
            slow: `${Math.round(event.normalMs * 1.4)}ms`,
          },
        },
      }),

      presetApplied: (
        context,
        event: { presetId: string; applyToSite?: boolean },
      ): ThemeBuilderContext => {
        const preset = PRESET_THEMES.find((p) => p.id === event.presetId);
        if (!preset) return context;
        const nextTheme = buildPresetTheme(context.theme, preset);
        return {
          ...context,
          theme: nextTheme,
          localColors: nextTheme.colors,
          appliedPreset: { id: preset.id, key: themeKey(nextTheme) },
          ...(event.applyToSite !== undefined ? { applyToSite: event.applyToSite } : {}),
        };
      },

      randomized: (context): ThemeBuilderContext => {
        const baseHue = Math.floor(Math.random() * 360);
        const sat = 68 + Math.floor(Math.random() * 20);
        const light = 44 + Math.floor(Math.random() * 12);
        const nextColors: ThemeConfig['colors'] = {
          primary: hslToHex(baseHue, sat, light),
          success: hslToHex(142 + Math.floor(Math.random() * 24), 72, 38),
          warning: hslToHex(32 + Math.floor(Math.random() * 14), 88, 48),
          error: hslToHex(348 + Math.floor(Math.random() * 18), 82, 46),
          info: hslToHex(192 + Math.floor(Math.random() * 20), 84, 44),
          grey: hslToHex(baseHue, 8, 52),
        };
        const randomRadius =
          RADIUS_PRESETS[Math.floor(Math.random() * RADIUS_PRESETS.length)] ?? RADIUS_PRESETS[2];
        const intentChoices: Array<ThemeConfig['intentStyle']> = ['solid', 'pastel', 'pastel-dark'];
        const randomIntent =
          intentChoices[Math.floor(Math.random() * intentChoices.length)] ?? 'solid';
        const controlChoices: Array<ThemeConfig['controlStyle']> = ['flat', 'raised', '3d'];
        const randomControl =
          controlChoices[Math.floor(Math.random() * controlChoices.length)] ?? 'flat';
        return {
          ...context,
          localColors: nextColors,
          theme: {
            ...context.theme,
            intentStyle: randomIntent,
            controlStyle: randomControl,
            colors: nextColors,
            radii: { ...randomRadius.values },
          },
        };
      },

      reset: (context): ThemeBuilderContext => ({
        ...context,
        theme: DEFAULT_THEME,
        localColors: DEFAULT_THEME.colors,
        appliedPreset: { id: 'default', key: themeKey(DEFAULT_THEME) },
      }),

      applyToSiteToggled: (context, event: { apply: boolean }): ThemeBuilderContext => ({
        ...context,
        applyToSite: event.apply,
      }),

      globalThemeReset: (context): ThemeBuilderContext => ({
        ...context,
        applyToSite: false,
      }),

      surfaceModeSelected: (
        context,
        event: { mode: 'light' | 'dark'; forResolvedMode: 'light' | 'dark' },
      ): ThemeBuilderContext => ({
        ...context,
        surfaceModeOverride: {
          mode: event.mode,
          forResolvedMode: event.forResolvedMode,
        },
      }),

      activeTabChanged: (context, event: { tab: string }): ThemeBuilderContext => ({
        ...context,
        activeTab: event.tab,
      }),

      previewTabChanged: (context, event: { tab: string }): ThemeBuilderContext => ({
        ...context,
        previewTab: event.tab,
      }),

      alertVariantChanged: (context, event: { variant: AlertVariant }): ThemeBuilderContext => ({
        ...context,
        alertVariant: event.variant,
      }),

      previewCardMinWidthChanged: (
        context,
        event: { width: PreviewCardMinWidth },
      ): ThemeBuilderContext => ({
        ...context,
        previewCardMinWidth: event.width,
      }),

      previewSurfaceLevelChanged: (
        context,
        event: { level: SurfaceLevelNumber },
      ): ThemeBuilderContext => ({
        ...context,
        previewSurfaceLevel: event.level,
      }),

      previewCardLevelChanged: (
        context,
        event: { level: SurfaceLevelNumber },
      ): ThemeBuilderContext => ({
        ...context,
        previewCardLevel: event.level,
      }),

      importDialogToggled: (context, event: { open: boolean }): ThemeBuilderContext => ({
        ...context,
        importOpen: event.open,
      }),

      importTextChanged: (context, event: { text: string }): ThemeBuilderContext => ({
        ...context,
        importText: event.text,
        importError: null,
      }),

      importApplied: (context): ThemeBuilderContext => {
        const result = parseThemeJson(context.importText);
        if (!result.ok) {
          return {
            ...context,
            importError: result.error,
          };
        }
        return {
          ...context,
          theme: result.theme,
          localColors: result.theme.colors,
          importText: '',
          importError: null,
          importOpen: false,
        };
      },

      copiedChanged: (context, event: { copied: boolean }): ThemeBuilderContext => ({
        ...context,
        copied: event.copied,
      }),
    },
  })
    .with(
      undoRedo({
        strategy: 'snapshot',
        historyLimit: 50,
        skipEvent: (event, snapshot): boolean => {
          if (SKIP_UNDO_EVENTS.has(event.type)) return true;
          // Skip undo for custom font selection
          if (event.type === 'fontPresetSelected' && event.label === CUSTOM_FONT_VALUE) {
            return true;
          }
          // Skip undo for import applied if the import text is invalid
          if (event.type === 'importApplied') {
            return !parseThemeJson(snapshot.context.importText).ok;
          }
          // Skip undo for reset if the theme is already the default
          if (event.type === 'reset') {
            return dequal(snapshot.context.theme, DEFAULT_THEME);
          }
          return false;
        },
        compare: (pastSnapshot, currentSnapshot): boolean =>
          dequal(pastSnapshot.context.theme, currentSnapshot.context.theme),
        restore: ({ current, next }): ThemeBuilderContext => ({
          ...current,
          theme: next.theme,
          localColors: next.theme.colors,
          appliedPreset: next.appliedPreset,
        }),
      }),
    )
    .with(
      persist({
        name: THEME_BUILDER_STORAGE_KEY,
        version: 1,
        storage,
        skipHydration,
        throttle,
        pick: (context): Partial<ThemeBuilderContext> => ({
          theme: context.theme,
          appliedPreset: context.appliedPreset,
          applyToSite: context.applyToSite,
        }),
        merge: (persisted, current): ThemeBuilderContext => {
          const parsed = persistedThemeBuilderSchema.safeParse(persisted);
          if (!parsed.success) return current;
          const nextTheme = parsed.data.theme ?? current.theme;
          return {
            ...current,
            theme: nextTheme,
            localColors: nextTheme.colors,
            appliedPreset: parsed.data.appliedPreset ?? current.appliedPreset,
            applyToSite: parsed.data.applyToSite ?? current.applyToSite,
          };
        },
      }),
    );
}

export type ThemeBuilderStore = ReturnType<typeof createThemeBuilderStore>;

export const themeBuilderStore: ThemeBuilderStore = createThemeBuilderStore();

let themeBuilderRehydratePromise: Promise<void> | null = null;

export function ensureThemeBuilderRehydrated(): Promise<void> {
  if (isHydrated(themeBuilderStore)) {
    return Promise.resolve();
  }
  if (!themeBuilderRehydratePromise) {
    themeBuilderRehydratePromise = rehydrateStore(themeBuilderStore).finally(() => {
      themeBuilderRehydratePromise = null;
    });
  }
  return themeBuilderRehydratePromise;
}

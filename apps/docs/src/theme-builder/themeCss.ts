import {
  DEFAULT_THEME,
  deriveNestedBgSteps,
  hasCustomSurfaces,
  type ThemeConfig,
} from './themeBuilderStore';

const SYSTEM_FONT_NAMES = new Set([
  'system-ui',
  '-apple-system',
  'blinkmacsystemfont',
  'segoe ui',
  'roboto',
  'helvetica neue',
  'arial',
  'noto sans',
  'sans-serif',
  'serif',
  'monospace',
  'ui-monospace',
  'sfmono-regular',
  'menlo',
  'monaco',
  'consolas',
  'charter',
  'bitstream charter',
  'sitka text',
  'cambria',
]);

const GOOGLE_FONT_SPECS: Record<string, string> = {
  arimo: 'family=Arimo:ital,wght@0,400..700;1,400..700',
  'ibm plex mono': 'family=IBM+Plex+Mono:wght@400;500;600;700',
  'dm sans': 'family=DM+Sans:ital,opsz,wght@0,9..40,100..1000;1,9..40,100..1000',
  'cascadia code': 'family=Cascadia+Code:ital,wght@0,200..700;1,200..700',
  inter: 'family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900',
  'fira code': 'family=Fira+Code:wght@300..700',
  newsreader: 'family=Newsreader:ital,opsz,wght@0,6..72,200..800;1,6..72,200..800',
};

function getGoogleFontQuery(family: string): string {
  const normalized = family.toLowerCase().trim();
  if (GOOGLE_FONT_SPECS[normalized]) {
    return GOOGLE_FONT_SPECS[normalized];
  }
  const formatted = family.trim().replace(/\s+/g, '+');
  return `family=${formatted}:wght@400;500;600;700`;
}

function extractFontFamilies(fontStack: string): string[] {
  return fontStack
    .split(',')
    .map((item) =>
      item
        .trim()
        .replace(/^['"]|['"]$/g, '')
        .trim(),
    )
    .filter((name) => name.length > 0 && !SYSTEM_FONT_NAMES.has(name.toLowerCase()));
}

const loadedGoogleFonts = new Set<string>();

function loadGoogleFont(family: string): void {
  if (typeof document === 'undefined') return;
  const normalized = family.toLowerCase().trim();
  if (loadedGoogleFonts.has(normalized)) return;

  const id = `google-font-${normalized.replace(/[^a-z0-9]/g, '-')}`;
  if (document.getElementById(id)) {
    loadedGoogleFonts.add(normalized);
    return;
  }

  if (!document.querySelector('link[data-cumulo-font-preconnect]')) {
    const preconnect1 = document.createElement('link');
    preconnect1.rel = 'preconnect';
    preconnect1.href = 'https://fonts.googleapis.com';
    preconnect1.setAttribute('data-cumulo-font-preconnect', 'true');
    document.head.appendChild(preconnect1);

    const preconnect2 = document.createElement('link');
    preconnect2.rel = 'preconnect';
    preconnect2.href = 'https://fonts.gstatic.com';
    preconnect2.crossOrigin = 'anonymous';
    preconnect2.setAttribute('data-cumulo-font-preconnect', 'true');
    document.head.appendChild(preconnect2);
  }

  const query = getGoogleFontQuery(family);
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?${query}&display=swap`;
  document.head.appendChild(link);
  loadedGoogleFonts.add(normalized);
}

export function loadGoogleFontsForStacks(stacks: readonly string[]): void {
  for (const stack of stacks) {
    if (!stack) continue;
    for (const family of extractFontFamilies(stack)) {
      loadGoogleFont(family);
    }
  }
}

export function getGoogleFontsImportUrl(stacks: readonly string[]): string | null {
  const families: string[] = [];
  for (const stack of stacks) {
    if (!stack) continue;
    for (const fam of extractFontFamilies(stack)) {
      if (!families.some((f) => f.toLowerCase() === fam.toLowerCase())) {
        families.push(fam);
      }
    }
  }
  if (families.length === 0) return null;
  const queries = families.map((fam) => getGoogleFontQuery(fam)).join('&');
  return `https://fonts.googleapis.com/css2?${queries}&display=swap`;
}

export interface GeneratedThemeCss {
  exportCss: string;
  previewCss: string;
  globalCss: string;
}

export function buildThemeCss(theme: ThemeConfig): GeneratedThemeCss {
  const selector = `[data-theme='${theme.name || 'my-theme'}']`;
  const fontImportUrl = getGoogleFontsImportUrl([theme.fonts.sans, theme.fonts.mono]);
  const fontImport = fontImportUrl
    ? `/* Google Fonts */\n@import url('${fontImportUrl}');\n\n`
    : '';

  const pastelOverrides =
    theme.intentStyle === 'pastel'
      ? `

  /* Intent Style: Pastel (Inverted Soft Intents) */
  --theme-primary: light-dark(var(--theme-primary-100), var(--theme-primary-900));
  --theme-primary-hover: light-dark(var(--theme-primary-200), var(--theme-primary-800));
  --theme-primary-fg: light-dark(var(--theme-primary-800), var(--theme-primary-100));
  --theme-primary-border: light-dark(var(--theme-primary-200), var(--theme-primary-700));

  --theme-success-bg: light-dark(var(--theme-success-100), var(--theme-success-900));
  --theme-success-hover: light-dark(var(--theme-success-200), var(--theme-success-800));
  --theme-success-fg: light-dark(var(--theme-success-800), var(--theme-success-100));

  --theme-warning-bg: light-dark(var(--theme-warning-100), var(--theme-warning-900));
  --theme-warning-hover: light-dark(var(--theme-warning-200), var(--theme-warning-800));
  --theme-warning-fg: light-dark(var(--theme-warning-800), var(--theme-warning-100));

  --theme-error-bg: light-dark(var(--theme-error-100), var(--theme-error-900));
  --theme-error-hover: light-dark(var(--theme-error-200), var(--theme-error-800));
  --theme-error-fg: light-dark(var(--theme-error-800), var(--theme-error-100));

  --theme-info-bg: light-dark(var(--theme-info-100), var(--theme-info-900));
  --theme-info-hover: light-dark(var(--theme-info-200), var(--theme-info-800));
  --theme-info-fg: light-dark(var(--theme-info-800), var(--theme-info-100));`
      : theme.intentStyle === 'pastel-dark'
        ? `

  /* Intent Style: Pastel (Dark Mode Only) */
  --theme-primary: light-dark(var(--theme-primary-600), var(--theme-primary-900));
  --theme-primary-hover: light-dark(var(--theme-primary-700), var(--theme-primary-800));
  --theme-primary-fg: light-dark(#ffffff, var(--theme-primary-100));
  --theme-primary-border: light-dark(var(--theme-primary-200), var(--theme-primary-700));

  --theme-success-bg: light-dark(var(--theme-success-600), var(--theme-success-900));
  --theme-success-hover: light-dark(var(--theme-success-700), var(--theme-success-800));
  --theme-success-fg: light-dark(#ffffff, var(--theme-success-100));

  --theme-warning-bg: light-dark(var(--theme-warning-600), var(--theme-warning-900));
  --theme-warning-hover: light-dark(var(--theme-warning-700), var(--theme-warning-800));
  --theme-warning-fg: light-dark(#ffffff, var(--theme-warning-100));

  --theme-error-bg: light-dark(var(--theme-error-600), var(--theme-error-900));
  --theme-error-hover: light-dark(var(--theme-error-700), var(--theme-error-800));
  --theme-error-fg: light-dark(#ffffff, var(--theme-error-100));

  --theme-info-bg: light-dark(var(--theme-info-600), var(--theme-info-900));
  --theme-info-hover: light-dark(var(--theme-info-700), var(--theme-info-800));
  --theme-info-fg: light-dark(#ffffff, var(--theme-info-100));`
        : '';

  const controlStyleOverrides =
    theme.controlStyle === 'raised'
      ? `

  /* Control Style: Raised (or set data-control-style="raised" on <html>) */
  --theme-control-depth: ${theme.controlDepth};
  --theme-control-bg-image: linear-gradient(
    180deg,
    light-dark(rgb(255 255 255 / calc(0.12 * var(--theme-control-depth, 1))), rgb(255 255 255 / calc(0.08 * var(--theme-control-depth, 1)))) 0%,
    light-dark(rgb(0 0 0 / calc(0.04 * var(--theme-control-depth, 1))), rgb(0 0 0 / calc(0.12 * var(--theme-control-depth, 1)))) 100%
  );
  --theme-control-bg-image-hover: linear-gradient(
    180deg,
    light-dark(rgb(255 255 255 / calc(0.16 * var(--theme-control-depth, 1))), rgb(255 255 255 / calc(0.11 * var(--theme-control-depth, 1)))) 0%,
    light-dark(rgb(0 0 0 / calc(0.03 * var(--theme-control-depth, 1))), rgb(0 0 0 / calc(0.09 * var(--theme-control-depth, 1)))) 100%
  );
  --theme-control-primary-border: light-dark(rgb(0 0 0 / calc(0.1 * var(--theme-control-depth, 1))), rgb(255 255 255 / calc(0.12 * var(--theme-control-depth, 1))));
  --theme-control-secondary-border: var(--theme-control-border);
  --theme-control-shadow:
    inset 0 1px 0 light-dark(rgb(255 255 255 / calc(0.24 * var(--theme-control-depth, 1))), rgb(255 255 255 / calc(0.12 * var(--theme-control-depth, 1)))),
    0 calc(1px * var(--theme-control-depth, 1)) calc(2px * var(--theme-control-depth, 1)) light-dark(rgb(0 0 0 / calc(0.07 * var(--theme-control-depth, 1))), rgb(0 0 0 / calc(0.26 * var(--theme-control-depth, 1))));
  --theme-control-shadow-hover:
    inset 0 1px 0 light-dark(rgb(255 255 255 / calc(0.3 * var(--theme-control-depth, 1))), rgb(255 255 255 / calc(0.15 * var(--theme-control-depth, 1)))),
    0 calc(1.5px * var(--theme-control-depth, 1)) calc(3px * var(--theme-control-depth, 1)) light-dark(rgb(0 0 0 / calc(0.1 * var(--theme-control-depth, 1))), rgb(0 0 0 / calc(0.34 * var(--theme-control-depth, 1))));
  --theme-control-shadow-active: inset 0 1px 2px light-dark(rgb(0 0 0 / calc(0.12 * var(--theme-control-depth, 1))), rgb(0 0 0 / calc(0.35 * var(--theme-control-depth, 1))));
  --theme-field-shadow: inset 0 1px 2px light-dark(rgb(0 0 0 / calc(0.05 * var(--theme-control-depth, 1))), rgb(0 0 0 / calc(0.24 * var(--theme-control-depth, 1))));`
      : theme.controlStyle === '3d'
        ? `

  /* Control Style: 3D / Tactile (or set data-control-style="3d" on <html>) */
  --theme-control-depth: ${theme.controlDepth};
  --theme-control-bg-image: linear-gradient(
    180deg,
    light-dark(rgb(255 255 255 / calc(0.15 * var(--theme-control-depth, 1))), rgb(255 255 255 / calc(0.1 * var(--theme-control-depth, 1)))) 0%,
    light-dark(rgb(0 0 0 / calc(0.05 * var(--theme-control-depth, 1))), rgb(0 0 0 / calc(0.14 * var(--theme-control-depth, 1)))) 100%
  );
  --theme-control-bg-image-hover: linear-gradient(
    180deg,
    light-dark(rgb(255 255 255 / calc(0.2 * var(--theme-control-depth, 1))), rgb(255 255 255 / calc(0.13 * var(--theme-control-depth, 1)))) 0%,
    light-dark(rgb(0 0 0 / calc(0.03 * var(--theme-control-depth, 1))), rgb(0 0 0 / calc(0.11 * var(--theme-control-depth, 1)))) 100%
  );
  --theme-control-primary-border: light-dark(rgb(0 0 0 / calc(0.14 * var(--theme-control-depth, 1))), rgb(255 255 255 / calc(0.14 * var(--theme-control-depth, 1))));
  --theme-control-secondary-border: var(--theme-control-border);
  --theme-control-shadow:
    inset 0 1px 0 light-dark(rgb(255 255 255 / calc(0.28 * var(--theme-control-depth, 1))), rgb(255 255 255 / calc(0.14 * var(--theme-control-depth, 1)))),
    0 calc(2px * var(--theme-control-depth, 1)) 0 light-dark(rgb(0 0 0 / calc(0.14 * var(--theme-control-depth, 1))), rgb(0 0 0 / calc(0.45 * var(--theme-control-depth, 1)))),
    0 calc(2px * var(--theme-control-depth, 1)) calc(4px * var(--theme-control-depth, 1)) light-dark(rgb(0 0 0 / calc(0.06 * var(--theme-control-depth, 1))), rgb(0 0 0 / calc(0.28 * var(--theme-control-depth, 1))));
  --theme-control-shadow-hover:
    inset 0 1px 0 light-dark(rgb(255 255 255 / calc(0.32 * var(--theme-control-depth, 1))), rgb(255 255 255 / calc(0.17 * var(--theme-control-depth, 1)))),
    0 calc(2px * var(--theme-control-depth, 1)) 0 light-dark(rgb(0 0 0 / calc(0.17 * var(--theme-control-depth, 1))), rgb(0 0 0 / calc(0.52 * var(--theme-control-depth, 1)))),
    0 calc(3px * var(--theme-control-depth, 1)) calc(5px * var(--theme-control-depth, 1)) light-dark(rgb(0 0 0 / calc(0.08 * var(--theme-control-depth, 1))), rgb(0 0 0 / calc(0.32 * var(--theme-control-depth, 1))));
  --theme-control-shadow-active:
    inset 0 1px 2px light-dark(rgb(0 0 0 / calc(0.14 * var(--theme-control-depth, 1))), rgb(0 0 0 / calc(0.4 * var(--theme-control-depth, 1)))),
    0 calc(0.5px * var(--theme-control-depth, 1)) 0 light-dark(rgb(0 0 0 / calc(0.14 * var(--theme-control-depth, 1))), rgb(0 0 0 / calc(0.45 * var(--theme-control-depth, 1))));
  --theme-control-active-transform: translateY(calc(1.5px * var(--theme-control-depth, 1)));
  --theme-field-shadow: inset 0 1px 2px light-dark(rgb(0 0 0 / calc(0.06 * var(--theme-control-depth, 1))), rgb(0 0 0 / calc(0.28 * var(--theme-control-depth, 1))));`
        : '';

  const hasCustomBorders =
    theme.borders.controlWidth !== '1px' ||
    theme.borders.fieldWidth !== '1px' ||
    theme.borders.surfaceWidth !== '1px';
  const borderOverrides = hasCustomBorders
    ? `

  /* Border Widths */
  --theme-control-border-width: ${theme.borders.controlWidth};
  --theme-field-border-width: ${theme.borders.fieldWidth};
  --theme-surface-stroke-width: ${theme.borders.surfaceWidth};`
    : '';

  const surfaceOverrides = hasCustomSurfaces(theme.surfaces)
    ? (() => {
        const { light: sl, dark: sd } = theme.surfaces;
        const lightNested = deriveNestedBgSteps(sl, DEFAULT_THEME.surfaces.light, 5.5, 9);
        const darkNested = deriveNestedBgSteps(sd, DEFAULT_THEME.surfaces.dark, 16, 21);
        const bg0Light =
          sl.level0 === 0 ? '#ffffff' : `color-mix(in oklch, #ffffff, black ${sl.level0}%)`;
        const bg0Dark =
          sd.level0 === 0 ? '#030712' : `color-mix(in oklch, #030712, white ${sd.level0}%)`;
        const bg0Line =
          sl.level0 !== 0 || sd.level0 !== 0
            ? `\n  --theme-bg-0: light-dark(${bg0Light}, ${bg0Dark});`
            : '';
        return `

  /* Surface Contrast */${bg0Line}
  --theme-bg-1: light-dark(color-mix(in oklch, var(--theme-bg-0), black ${sl.level1}%), color-mix(in oklch, var(--theme-bg-0), white ${sd.level1}%));
  --theme-bg-2: light-dark(color-mix(in oklch, var(--theme-bg-0), black ${sl.level2}%), color-mix(in oklch, var(--theme-bg-0), white ${sd.level2}%));
  --theme-bg-3: light-dark(color-mix(in oklch, var(--theme-bg-0), black ${lightNested.level3}%), color-mix(in oklch, var(--theme-bg-0), white ${darkNested.level3}%));
  --theme-bg-4: light-dark(color-mix(in oklch, var(--theme-bg-0), black ${lightNested.level4}%), color-mix(in oklch, var(--theme-bg-0), white ${darkNested.level4}%));`;
      })()
    : '';

  const darkScaleOverrides = !theme.scales.sameAsLight
    ? `\n  --theme-chroma-scale-dark: ${theme.scales.chromaDark};\n  --theme-contrast-scale-dark: ${theme.scales.contrastDark};\n  --theme-lightness-offset-dark: ${theme.scales.lightnessDark};`
    : '';

  const cssBody = `  /* Seed Colors */
  --color-primary-base: ${theme.colors.primary};
  --color-success-base: ${theme.colors.success};
  --color-warning-base: ${theme.colors.warning};
  --color-error-base: ${theme.colors.error};
  --color-info-base: ${theme.colors.info};
  --color-grey-base: ${theme.colors.grey};

  /* Palette Tuning */
  --theme-chroma-scale: ${theme.scales.chroma};
  --theme-contrast-scale: ${theme.scales.contrast};
  --theme-lightness-offset: ${theme.scales.lightness};${darkScaleOverrides}${surfaceOverrides}${pastelOverrides}${controlStyleOverrides}${borderOverrides}

  /* Border Radii */
  --theme-radius-control: ${theme.radii.control};
  --theme-radius-md: ${theme.radii.md};
  --theme-radius-lg: ${theme.radii.lg};
  --theme-radius-xl: ${theme.radii.xl};
  --theme-radius-2xl: ${theme.radii['2xl']};

  /* Spacing Scale */
  --theme-spacing-xs: ${theme.spacing.xs};
  --theme-spacing-sm: ${theme.spacing.sm};
  --theme-spacing-md: ${theme.spacing.md};
  --theme-spacing-lg: ${theme.spacing.lg};
  --theme-spacing-xl: ${theme.spacing.xl};

  /* Transitions & Motion */
  --theme-duration-snappy: ${theme.durations.snappy};
  --theme-duration-fast: ${theme.durations.fast};
  --theme-duration-normal: ${theme.durations.normal};
  --theme-duration-slow: ${theme.durations.slow};

  /* Typography */
  --theme-font-sans: ${theme.fonts.sans};
  --theme-font-mono: ${theme.fonts.mono};`;

  return {
    exportCss: `${fontImport}${selector} {\n${cssBody}\n}`,
    previewCss: `[data-theme='theme-builder-preview'] {\n${cssBody}\n}`,
    globalCss: `html[data-theme='docs'][data-custom-theme='true'] {\n${cssBody}\n}`,
  };
}

const CUSTOM_THEME_STYLE_ID = 'cumulo-custom-docs-theme';

/**
 * Applies or removes a custom theme globally on the docs `<html>` root.
 */
export function syncGlobalDocsTheme(theme: ThemeConfig, applyToSite: boolean): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const existing = document.getElementById(CUSTOM_THEME_STYLE_ID);

  if (!applyToSite) {
    root.removeAttribute('data-custom-theme');
    root.removeAttribute('data-intent-style');
    root.removeAttribute('data-control-style');
    existing?.remove();
    return;
  }

  const styleEl = existing instanceof HTMLStyleElement ? existing : document.createElement('style');
  if (!existing) {
    styleEl.id = CUSTOM_THEME_STYLE_ID;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = buildThemeCss(theme).globalCss;

  root.setAttribute('data-custom-theme', 'true');
  if (theme.intentStyle === 'solid') {
    root.removeAttribute('data-intent-style');
  } else {
    root.setAttribute('data-intent-style', theme.intentStyle);
  }
  if (theme.controlStyle === 'flat') {
    root.removeAttribute('data-control-style');
  } else {
    root.setAttribute('data-control-style', theme.controlStyle);
  }

  loadGoogleFontsForStacks([theme.fonts.sans, theme.fonts.mono]);
}

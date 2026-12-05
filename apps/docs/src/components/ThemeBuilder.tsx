'use client';

import * as Alert from '@cumulo/core/components/Alert';
import { appFrameContract } from '@cumulo/core/components/AppFrame';
import * as Avatar from '@cumulo/core/components/Avatar';
import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import * as ButtonGroup from '@cumulo/core/components/ButtonGroup';
import * as Card from '@cumulo/core/components/Card';
import { Code } from '@cumulo/core/components/Code';
import * as Collapsible from '@cumulo/core/components/Collapsible';
import * as Dialog from '@cumulo/core/components/Dialog';
import { Divider } from '@cumulo/core/components/Divider';
import * as Field from '@cumulo/core/components/Field';
import * as Grid from '@cumulo/core/components/Grid';
import { Header } from '@cumulo/core/components/Header';
import { Heading } from '@cumulo/core/components/Heading';
import { Input } from '@cumulo/core/components/Input';
import { Kbd } from '@cumulo/core/components/Kbd';
import { Link } from '@cumulo/core/components/Link';
import * as Menu from '@cumulo/core/components/Menu';
import * as Popover from '@cumulo/core/components/Popover';
import * as Select from '@cumulo/core/components/Select';
import { Spinner } from '@cumulo/core/components/Spinner';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import * as Table from '@cumulo/core/components/Table';
import * as Tabs from '@cumulo/core/components/Tabs';
import { Text } from '@cumulo/core/components/Text';
import { ThemeToggle } from '@cumulo/core/components/ThemeToggle';
import * as Tooltip from '@cumulo/core/components/Tooltip';
import { vars } from '@cumulo/core/contract';
import { useTheme } from '@cumulo/core/theme/useTheme';
import { createTheme, createThemeContract, cx, style } from '@cumulo/css';
import { useSelector, useStore } from '@xstate/store-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  CUSTOM_FONT_VALUE,
  DEFAULT_THEME,
  DURATION_PRESETS,
  FONT_PRESETS,
  PRESET_THEMES,
  RADIUS_PRESETS,
  SPACING_PRESETS,
  deriveNestedBgSteps,
  formatRem,
  hasCustomSurfaces,
  roundPercent,
  selectActiveDurationPreset,
  selectActivePresetId,
  selectActiveRadiusPreset,
  selectActiveSpacingPreset,
  selectSurfaceMode,
  themeBuilderStoreLogic,
  type ColorKey,
  type SurfaceLevels,
  type ThemeConfig,
} from '../theme-builder/themeBuilderStore';
import { ColorTokens } from './ColorTokens';
import { CopyButton } from './CopyButton';
import { HighlightedCss } from './HighlightedCss';

const sidebarContract = createThemeContract({
  width: null,
});

const sidebarTheme = createTheme(sidebarContract, {
  width: '450px',
});

const rootStyle = style(
  {
    width: '100%',
  },
  'theme-builder-root',
);

const rootGridStyle = style({
  display: 'grid',
  gridTemplateColumns: '1fr',
  gap: vars.spacing.lg,
  '@media': {
    '(min-width: 1280px)': {
      gridTemplateColumns: `${sidebarContract.width} 1fr`,
    },
  },
});

const sidebarStyle = style(
  {
    display: 'flex',
    flexDirection: 'column',
    flex: `0 0 ${sidebarContract.width}`,
    width: sidebarContract.width,
    maxWidth: '100%',
    position: 'sticky',
    top: `calc(${appFrameContract.topOffset} + ${vars.spacing.md})`,
    maxHeight: `calc(100dvh - ${appFrameContract.topOffset} - (${vars.spacing.md} * 2))`,
    overflowY: 'auto',
    '@media': {
      '(max-width: 1280px)': {
        flex: '1 1 100%',
        width: '100%',
        position: 'static',
        top: 'auto',
        maxHeight: 'none',
      },
    },
  },
  'theme-builder-sidebar',
);

const showcaseAreaStyle = style(
  {
    flex: '1 1 580px',
    minWidth: 0,
    maxWidth: '100%',
  },
  'theme-builder-showcase',
);

const tabContentStyle = style(
  {
    paddingTop: vars.spacing.xs,
  },
  'theme-tab-content',
);

const fullWidthStyle = style(
  {
    width: '100%',
  },
  'theme-full-width',
);

const colorInputFieldStyle = style(
  {
    fontFamily: vars.font.mono,
    padding: vars.spacing.xs,
  },
  'theme-color-input-field',
);

const colorPickerContract = createThemeContract(
  {
    hueColor: null,
    swatchColor: null,
    thumbX: null,
    thumbY: null,
  },
  'cp',
);

const colorSwatchBgStyle = style(
  {
    backgroundColor: colorPickerContract.swatchColor,
  },
  'theme-color-swatch-bg',
);

const colorPopoverContentStyle = style(
  {
    width: '236px',
    marginLeft: `calc(${vars.spacing.xs} * -1)`,
    padding: vars.spacing.sm,
  },
  'theme-color-popover',
);

const colorSvPadStyle = style(
  {
    position: 'relative',
    display: 'block',
    padding: 0,
    width: '100%',
    height: '144px',
    borderRadius: vars.radius.md,
    border: `1px solid ${vars.surface.border}`,
    cursor: 'crosshair',
    touchAction: 'none',
    userSelect: 'none',
    overflow: 'hidden',
    backgroundColor: colorPickerContract.hueColor,
    ':focus-visible': {
      outline: `2px solid ${vars.primary[500]}`,
      outlineOffset: '2px',
    },
  },
  'theme-color-sv-pad',
);

const colorSvOverlayWhiteStyle = style(
  {
    position: 'absolute',
    inset: 0,
    background: 'linear-gradient(to right, #fff, transparent)',
    pointerEvents: 'none',
  },
  'theme-color-sv-white',
);

const colorSvOverlayBlackStyle = style(
  {
    position: 'absolute',
    inset: 0,
    background: 'linear-gradient(to bottom, transparent, #000)',
    pointerEvents: 'none',
  },
  'theme-color-sv-black',
);

const colorPickerThumbStyle = style(
  {
    position: 'absolute',
    left: colorPickerContract.thumbX,
    top: colorPickerContract.thumbY,
    width: '14px',
    height: '14px',
    borderRadius: '9999px',
    border: '2px solid #fff',
    backgroundColor: colorPickerContract.swatchColor,
    boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.35), 0 2px 4px rgba(0, 0, 0, 0.3)',
    transform: 'translate(-50%, -50%)',
    pointerEvents: 'none',
  },
  'theme-color-thumb',
);

const colorHueRangeStyle = style(
  {
    selectors: {
      '& [data-slider-thumb]': {
        backgroundColor: colorPickerContract.hueColor,
        borderColor: vars.surface.bg.DEFAULT,
        boxShadow: `0 0 0 1px ${vars.surface.fg}`,
      },
      '& [data-slider-track]': {
        background:
          'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
      },
      '& [data-slider-range]': {
        background: 'transparent',
      },
    },
  },
  'theme-color-hue-range',
);

const colorQuickSwatchActiveStyle = style(
  {
    boxShadow: `0 0 0 2px ${vars.surface.bg.DEFAULT}, 0 0 0 3.5px ${colorPickerContract.swatchColor}`,
  },
  'theme-color-quick-swatch-active',
);

const codeCopyButtonStyle = style(
  {
    position: 'absolute',
    top: vars.spacing.sm,
    right: vars.spacing.sm,
  },
  'theme-code-copy',
);

const preStyle = style(
  {
    margin: 0,
    fontFamily: vars.font.mono,
    fontSize: '13px',
    lineHeight: vars.line.height.relaxed,
    overflowX: 'auto',
    maxWidth: '100%',
  },
  'theme-pre',
);

const DURATION_CONFIGS: Array<{
  label: string;
  key: keyof ThemeConfig['durations'];
  max: number;
}> = [
  { label: 'Snappy', key: 'snappy', max: 200 },
  { label: 'Fast', key: 'fast', max: 350 },
  { label: 'Normal', key: 'normal', max: 500 },
  { label: 'Slow', key: 'slow', max: 600 },
];

const SYSTEM_FONT_NAMES = new Set([
  'system-ui',
  '-apple-system',
  'blinkmacsystemfont',
  'segoe ui',
  'roboto',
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

function loadGoogleFontsForStacks(stacks: string[]): void {
  for (const stack of stacks) {
    if (!stack) continue;
    const families = extractFontFamilies(stack);
    for (const family of families) {
      loadGoogleFont(family);
    }
  }
}

function getGoogleFontsImportUrl(stacks: string[]): string | null {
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

function downloadTextFile(filename: string, content: string, mimeType: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

interface HsvColor {
  h: number;
  s: number;
  v: number;
}

const QUICK_COLOR_SWATCHES = [
  '#2563eb',
  '#7c3aed',
  '#db2777',
  '#d10d27',
  '#ea580c',
  '#e79212',
  '#009b50',
  '#0d9488',
  '#0284c7',
  '#96938e',
];

function normalizeHexColor(input: string): string | null {
  const trimmed = input.trim();
  const six = /^#([0-9a-f]{6})$/i.exec(trimmed);
  if (six) {
    return `#${six[1].toLowerCase()}`;
  }
  const three = /^#([0-9a-f]{3})$/i.exec(trimmed);
  if (three) {
    const [r, g, b] = three[1].toLowerCase().split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return null;
}

function hexToHsv(hex: string): HsvColor | null {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return null;
  const r = parseInt(normalized.slice(1, 3), 16) / 255;
  const g = parseInt(normalized.slice(3, 5), 16) / 255;
  const b = parseInt(normalized.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) {
      h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    } else if (max === g) {
      h = ((b - r) / d + 2) * 60;
    } else {
      h = ((r - g) / d + 4) * 60;
    }
  }

  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;
  return { h, s, v };
}

function hsvToHex(h: number, s: number, v: number): string {
  const normH = ((h % 360) + 360) % 360;
  const normS = Math.max(0, Math.min(100, s)) / 100;
  const normV = Math.max(0, Math.min(100, v)) / 100;

  const c = normV * normS;
  const x = c * (1 - Math.abs(((normH / 60) % 2) - 1));
  const m = normV - c;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  const sector = Math.floor(normH / 60) % 6;

  if (sector === 0) {
    r1 = c;
    g1 = x;
  } else if (sector === 1) {
    r1 = x;
    g1 = c;
  } else if (sector === 2) {
    g1 = c;
    b1 = x;
  } else if (sector === 3) {
    g1 = x;
    b1 = c;
  } else if (sector === 4) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  const toHex = (channel: number): string =>
    Math.round((channel + m) * 255)
      .toString(16)
      .padStart(2, '0');

  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

function ColorPickerField({
  label,
  colorKey,
  value,
  defaultHex,
  onChange,
}: {
  label: string;
  colorKey: keyof ThemeConfig['colors'];
  value: string;
  defaultHex: string;
  onChange: (key: keyof ThemeConfig['colors'], value: string) => void;
}): React.JSX.Element {
  const resolvedHex = normalizeHexColor(value) ?? defaultHex;
  const [localHsv, setLocalHsv] = useState<{ sourceHex: string; hsv: HsvColor }>(() => ({
    sourceHex: resolvedHex,
    hsv: hexToHsv(resolvedHex) ?? { h: 220, s: 80, v: 90 },
  }));
  const svPadRef = useRef<HTMLButtonElement | null>(null);

  const hsv =
    localHsv.sourceHex === resolvedHex ? localHsv.hsv : (hexToHsv(resolvedHex) ?? localHsv.hsv);

  const commitHsv = useCallback(
    (next: HsvColor): void => {
      const nextHex = hsvToHex(next.h, next.s, next.v);
      setLocalHsv({ sourceHex: nextHex, hsv: next });
      onChange(colorKey, nextHex);
    },
    [colorKey, onChange],
  );

  const updateSvFromPointer = useCallback(
    (clientX: number, clientY: number): void => {
      const el = svPadRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const s = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
      const v = Math.max(0, Math.min(100, (1 - (clientY - rect.top) / rect.height) * 100));
      commitHsv({ h: hsv.h, s, v });
    },
    [commitHsv, hsv.h],
  );

  const handleSvPointerDown = (e: React.PointerEvent<HTMLButtonElement>): void => {
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSvFromPointer(e.clientX, e.clientY);
  };

  const handleSvPointerMove = (e: React.PointerEvent<HTMLButtonElement>): void => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    updateSvFromPointer(e.clientX, e.clientY);
  };

  const handleSvKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>): void => {
    const step = e.shiftKey ? 10 : 2;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      commitHsv({ ...hsv, s: Math.min(100, hsv.s + step) });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      commitHsv({ ...hsv, s: Math.max(0, hsv.s - step) });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      commitHsv({ ...hsv, v: Math.min(100, hsv.v + step) });
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      commitHsv({ ...hsv, v: Math.max(0, hsv.v - step) });
    }
  };

  const hueColor = `hsl(${Math.round(hsv.h)}, 100%, 50%)`;

  return (
    <Field.Root>
      <Field.Group gap="xs">
        <Field.Label>{label}</Field.Label>
        <Field.Input
          size="sm"
          value={value}
          className={colorInputFieldStyle.className}
          onFocus={(e) => e.target.select()}

          onChange={(e) => onChange(colorKey, e.target.value)}
          leading={
            <Popover.Root level={1}>
              <Popover.Trigger
                as={Button}
                type="button"
                size="xs"
                width="square"
                shape="round"
                className={colorSwatchBgStyle.className}
                style={colorPickerContract.$set({ swatchColor: resolvedHex })}
                aria-label={`${label} color picker`}
              />
              <Popover.Content
                placement="bottom-start"
                size="sm"
                style={colorPickerContract.$set({
                  hueColor,
                  swatchColor: resolvedHex,
                  thumbX: `${hsv.s}%`,
                  thumbY: `${100 - hsv.v}%`,
                })}
                className={colorPopoverContentStyle.className}
              >
                <VStack gap="sm">
                  <HStack justify="between" align="center">
                    <Text size="xs" weight="semibold">
                      {label}
                    </Text>
                    <Button
                      size="xs"
                      variant="ghost"
                      disabled={resolvedHex.toLowerCase() === defaultHex.toLowerCase()}
                      style={
                        resolvedHex.toLowerCase() === defaultHex.toLowerCase()
                          ? { visibility: 'hidden', pointerEvents: 'none' }
                          : undefined
                      }
                      onClick={() => onChange(colorKey, defaultHex)}
                    >
                      Reset
                    </Button>
                  </HStack>

                  <button
                    ref={svPadRef}
                    type="button"
                    aria-label={`${label} saturation and brightness`}
                    className={colorSvPadStyle.className}
                    onPointerDown={handleSvPointerDown}
                    onPointerMove={handleSvPointerMove}
                    onKeyDown={handleSvKeyDown}
                  >
                    <span className={colorSvOverlayWhiteStyle.className} />
                    <span className={colorSvOverlayBlackStyle.className} />
                    <span className={colorPickerThumbStyle.className} />
                  </button>

                  <Field.Slider
                    min={0}
                    max={360}
                    value={Math.round(hsv.h)}
                    aria-label={`${label} hue`}
                    className={colorHueRangeStyle.className}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      commitHsv({ h: Number(e.target.value), s: hsv.s, v: hsv.v })
                    }
                  />

                  <HStack gap="xs" align="center">
                    <Input
                      size="sm"
                      value={value}
                      className={colorInputFieldStyle.className}
                      aria-label={`${label} hex value`}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        onChange(colorKey, e.target.value)
                      }
                    />
                  </HStack>

                  <Grid.Root columns={5} gap="xs">
                    {QUICK_COLOR_SWATCHES.map((swatch) => {
                      const isSelected = resolvedHex.toLowerCase() === swatch.toLowerCase();
                      return (
                        <Button
                          width="square"
                          size="xs"
                          key={swatch}
                          type="button"
                          className={cx(
                            colorSwatchBgStyle.className,
                            isSelected && colorQuickSwatchActiveStyle.className,
                          )}
                          style={colorPickerContract.$set({ swatchColor: swatch })}
                          aria-label={`Select ${swatch}`}
                          aria-pressed={isSelected}
                          onClick={() => onChange(colorKey, swatch)}
                        />
                      );
                    })}
                  </Grid.Root>
                </VStack>
              </Popover.Content>
            </Popover.Root>
          }
        />
      </Field.Group>
    </Field.Root>
  );
}

interface ScaleSliderFieldProps {
  label: string;
  code: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}

function ScaleSliderField({
  label,
  code,
  value,
  min,
  max,
  step,
  onChange,
}: ScaleSliderFieldProps): React.JSX.Element {
  return (
    <Field.Root>
      <HStack justify="between" align="center" className={fullWidthStyle.className}>
        <Field.Label>
          {label}: {value}x
        </Field.Label>
        <Code>{code}</Code>
      </HStack>
      <Field.Slider min={min} max={max} step={step} value={value} onValueChange={onChange} />
    </Field.Root>
  );
}

interface PercentSliderFieldProps {
  label: string;
  code: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}

function PercentSliderField({
  label,
  code,
  value,
  min,
  max,
  step,
  onChange,
}: PercentSliderFieldProps): React.JSX.Element {
  return (
    <Field.Root>
      <HStack justify="between" align="center" className={fullWidthStyle.className}>
        <Field.Label>
          {label}: {value}%
        </Field.Label>
        <Code>{code}</Code>
      </HStack>
      <Field.Slider
        min={min}
        max={max}
        step={step}
        value={value}
        onValueChange={(val: number) => onChange(roundPercent(val))}
      />
    </Field.Root>
  );
}

function parseRem(value: string): number {
  const num = parseFloat(value);
  if (Number.isNaN(num)) return 0;
  if (value.trim().endsWith('px')) return num / 16;
  return num;
}

interface LengthSliderFieldProps {
  label: string;
  value: string;
  min: number;
  max: number;
  step: number;
  onChange: (val: string) => void;
}

function LengthSliderField({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: LengthSliderFieldProps): React.JSX.Element {
  const rem = parseRem(value);
  const isPill = rem > max * 4;
  const display = isPill ? 'Pill' : `${Math.round(rem * 16 * 10) / 10}px`;
  return (
    <Field.Root>
      <HStack justify="between" align="center" className={fullWidthStyle.className}>
        <Field.Label>{label}</Field.Label>
        <Code>{display}</Code>
      </HStack>
      <Field.Slider
        min={min}
        max={max}
        step={step}
        value={Math.min(rem, max)}
        onValueChange={(val: number) => onChange(formatRem(val))}
      />
    </Field.Root>
  );
}

const SURFACE_LEVEL_CONFIGS: Array<{
  key: keyof SurfaceLevels;
  label: string;
  code: string;
  lightMax: number;
  lightStep: number;
  darkMax: number;
  darkStep: number;
}> = [
  {
    key: 'level0',
    label: 'Level 0',
    code: '--theme-bg-0',
    lightMax: 8,
    lightStep: 0.5,
    darkMax: 15,
    darkStep: 0.5,
  },
  {
    key: 'level1',
    label: 'Level 1',
    code: '--theme-bg-1',
    lightMax: 10,
    lightStep: 0.2,
    darkMax: 20,
    darkStep: 0.5,
  },
  {
    key: 'level2',
    label: 'Level 2',
    code: '--theme-bg-2',
    lightMax: 15,
    lightStep: 0.5,
    darkMax: 28,
    darkStep: 0.5,
  },
];

const COLOR_CONFIGS: Array<{
  label: string;
  key: keyof ThemeConfig['colors'];
  defaultHex: string;
}> = [
  { label: 'Primary', key: 'primary', defaultHex: '#2563eb' },
  { label: 'Success', key: 'success', defaultHex: '#009b50' },
  { label: 'Warning', key: 'warning', defaultHex: '#e79212' },
  { label: 'Error', key: 'error', defaultHex: '#d10d27' },
  { label: 'Info', key: 'info', defaultHex: '#0284c7' },
  { label: 'Grey', key: 'grey', defaultHex: '#96938e' },
];

const RADII_CONFIGS: Array<{ key: keyof ThemeConfig['radii']; label: string }> = [
  { key: 'control', label: 'Control (Buttons, Inputs)' },
  { key: 'md', label: 'MD (Inner)' },
  { key: 'lg', label: 'LG (Cards)' },
  { key: 'xl', label: 'XL (Modals)' },
  { key: '2xl', label: '2XL (Overlays)' },
];

const SPACING_CONFIGS: Array<{ key: keyof ThemeConfig['spacing']; label: string }> = [
  { key: 'xs', label: 'XS' },
  { key: 'sm', label: 'SM' },
  { key: 'md', label: 'MD' },
  { key: 'lg', label: 'LG' },
  { key: 'xl', label: 'XL' },
];

export function ThemeBuilder(): React.JSX.Element {
  const { resolvedMode } = useTheme();
  const store = useStore(themeBuilderStoreLogic);

  const theme = useSelector(store, (snapshot) => snapshot.context.theme);
  const localColors = useSelector(store, (snapshot) => snapshot.context.localColors);
  const activePresetId = useSelector(store, (snapshot) => selectActivePresetId(snapshot.context));
  const surfaceMode = useSelector(store, (snapshot) =>
    selectSurfaceMode(snapshot.context, resolvedMode),
  );
  const copied = useSelector(store, (snapshot) => snapshot.context.copied);
  const activeTab = useSelector(store, (snapshot) => snapshot.context.activeTab);
  const previewTab = useSelector(store, (snapshot) => snapshot.context.previewTab);
  const customFontsOpen = useSelector(store, (snapshot) => snapshot.context.customFontsOpen);
  const importOpen = useSelector(store, (snapshot) => snapshot.context.importOpen);
  const importText = useSelector(store, (snapshot) => snapshot.context.importText);
  const importError = useSelector(store, (snapshot) => snapshot.context.importError);
  const alertVariant = useSelector(store, (snapshot) => snapshot.context.alertVariant);
  const previewCardMinWidth = useSelector(
    store,
    (snapshot) => snapshot.context.previewCardMinWidth,
  );
  const previewSurfaceLevel = useSelector(
    store,
    (snapshot) => snapshot.context.previewSurfaceLevel,
  );
  const previewCardLevel = useSelector(store, (snapshot) => snapshot.context.previewCardLevel);

  const activeRadiusPreset = selectActiveRadiusPreset(theme);
  const activeSpacingPreset = selectActiveSpacingPreset(theme);
  const activeDurationPreset = selectActiveDurationPreset(theme);

  const debounceTimerRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  // Debounced color commit for smooth dragging in the color picker
  const handleColorChange = useCallback(
    (key: ColorKey, value: string): void => {
      store.trigger.colorDraftChanged({ key, value });

      if (debounceTimerRef.current[key]) {
        clearTimeout(debounceTimerRef.current[key]);
      }

      debounceTimerRef.current[key] = setTimeout(() => {
        store.trigger.colorCommitted({ key, value });
      }, 50);
    },
    [store],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadGoogleFontsForStacks([theme.fonts.sans, theme.fonts.mono]);
    }, 250);
    return () => clearTimeout(timer);
  }, [theme.fonts.sans, theme.fonts.mono]);

  const generatedCss = useMemo((): { exportCss: string; previewCss: string } => {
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
  --theme-primary-fg: light-dark(var(--color-white), var(--theme-primary-100));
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
    };
  }, [theme]);

  const handleCopy = useCallback(async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(generatedCss.exportCss);
      store.trigger.copiedChanged({ copied: true });
      setTimeout(() => store.trigger.copiedChanged({ copied: false }), 2000);
    } catch {
      // Fallback
    }
  }, [generatedCss.exportCss, store]);

  const handleCopyJson = useCallback(async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(theme, null, 2));
      store.trigger.copiedChanged({ copied: true });
      setTimeout(() => store.trigger.copiedChanged({ copied: false }), 2000);
    } catch {
      // Fallback
    }
  }, [store, theme]);

  const handleDownloadCss = useCallback((): void => {
    const safeName = (theme.name || 'my-theme').replace(/[^a-z0-9-_]/gi, '-');
    downloadTextFile(`${safeName}.css`, generatedCss.exportCss, 'text/css;charset=utf-8');
  }, [theme.name, generatedCss.exportCss]);

  const handleDownloadJson = useCallback((): void => {
    const safeName = (theme.name || 'my-theme').replace(/[^a-z0-9-_]/gi, '-');
    downloadTextFile(
      `${safeName}.theme.json`,
      JSON.stringify(theme, null, 2),
      'application/json;charset=utf-8',
    );
  }, [theme]);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.[0];
    if (!file) return;
    store.trigger.importTextChanged({ text: await file.text() });
  };

  return (
    <div className={cx(rootStyle.className, sidebarTheme.className)}>
      {/* Dynamic Scoped Styles for the preview container */}
      <style
        dangerouslySetInnerHTML={{
          __html: generatedCss.previewCss,
        }}
      />

      {/* Main Two-Column Layout: Left Sticky Sidebar & Right Preview Showcase */}
      <div className={rootGridStyle.className}>
        {/* Controls Sidebar: Sticky on large viewports, full-width at top on small viewports */}
        <aside className={sidebarStyle.className}>
          <Card.Root level={0} padding="md">
            <VStack gap="md">
              <HStack justify="between" align="center" gap="sm">
                <Heading as="h2" size="xs">
                  Customize
                </Heading>
                <HStack gap="xs" align="center">
                  <ThemeToggle />
                  <Tooltip.Root>
                    <Tooltip.Trigger
                      variant="secondary"
                      size="sm"
                      onClick={() => store.trigger.randomized()}
                    >
                      Shuffle
                    </Tooltip.Trigger>
                    <Tooltip.Content>Generate a random palette and radius</Tooltip.Content>
                  </Tooltip.Root>
                  <Button size="sm" variant="ghost" onClick={() => store.trigger.reset()}>
                    Reset
                  </Button>
                </HStack>
              </HStack>

              <Grid.Root columns="auto-fit" minColumnWidth="160px" gap="sm">
                <Field.Root>
                  <Field.Label>Preset</Field.Label>
                  <Field.Select
                    size="sm"
                    value={activePresetId}
                    onValueChange={(presetId) => store.trigger.presetApplied({ presetId })}
                  >
                    {/* Only shown as a state label after shuffle/import; not a selectable choice */}
                    {activePresetId === '' ? (
                      <Select.Option value="" disabled>
                        Custom
                      </Select.Option>
                    ) : null}
                    {PRESET_THEMES.map((preset) => (
                      <Select.Option key={preset.id} value={preset.id}>
                        {preset.name}
                      </Select.Option>
                    ))}
                  </Field.Select>
                </Field.Root>
                <Field.Root>
                  <Field.Label>Theme ID</Field.Label>
                  <Field.Input
                    size="sm"
                    value={theme.name}
                    onValueChange={(name) => store.trigger.nameChanged({ name })}
                    placeholder="e.g. brand-theme"
                  />
                </Field.Root>
              </Grid.Root>

              <Tabs.Root
                defaultValue={activeTab}
                onValueChange={(tab) => store.trigger.activeTabChanged({ tab })}
                variant="line"
              >
                <Tabs.List>
                  <Tabs.Trigger value="colors">Colors</Tabs.Trigger>
                  <Tabs.Trigger value="radii">Radius</Tabs.Trigger>
                  <Tabs.Trigger value="spacing">Spacing</Tabs.Trigger>
                  <Tabs.Trigger value="typography">Type</Tabs.Trigger>
                  <Tabs.Trigger value="motion">Motion</Tabs.Trigger>
                </Tabs.List>

                <Tabs.Content value="colors">
                  <VStack gap="lg" className={tabContentStyle.className}>
                    <Grid.Root columns="auto-fit" minColumnWidth="120px" gap="md">
                      {COLOR_CONFIGS.map((cfg) => (
                        <ColorPickerField
                          key={cfg.key}
                          label={cfg.label}
                          colorKey={cfg.key}
                          value={localColors[cfg.key]}
                          defaultHex={cfg.defaultHex}
                          onChange={handleColorChange}
                        />
                      ))}
                    </Grid.Root>

                    <Text size="xs" color="muted">
                      Each color generates a 50–900 shade scale. See the generated shades in the{' '}
                      <Link
                        href="#theme-preview"
                        onClick={(e: React.MouseEvent) => {
                          e.preventDefault();
                          store.trigger.previewTabChanged({ tab: 'palette' });
                        }}
                      >
                        Palette tab
                      </Link>
                      .
                    </Text>

                    <Field.Root>
                      <Field.Label>Intent style</Field.Label>
                      <Field.Select
                        size="sm"
                        value={theme.intentStyle}
                        onValueChange={(val) => {
                          if (val === 'solid' || val === 'pastel' || val === 'pastel-dark') {
                            store.trigger.intentStyleChanged({ intentStyle: val });
                          }
                        }}
                      >
                        <Select.Option value="solid">Solid</Select.Option>
                        <Select.Option value="pastel">Pastel</Select.Option>
                        <Select.Option value="pastel-dark">Pastel (dark)</Select.Option>
                      </Field.Select>
                    </Field.Root>

                    <Field.Root>
                      <Field.Label>Control style</Field.Label>
                      <Field.Select
                        size="sm"
                        value={theme.controlStyle}
                        onValueChange={(val) => {
                          if (val === 'flat' || val === 'raised' || val === '3d') {
                            store.trigger.controlStyleChanged({ controlStyle: val });
                          }
                        }}
                      >
                        <Select.Option value="flat">Flat (Default)</Select.Option>
                        <Select.Option value="raised">Raised</Select.Option>
                        <Select.Option value="3d">3D / Tactile</Select.Option>
                      </Field.Select>
                    </Field.Root>

                    {theme.controlStyle !== 'flat' ? (
                      <ScaleSliderField
                        label="Control depth"
                        code="--theme-control-depth"
                        value={theme.controlDepth}
                        min={0.25}
                        max={2}
                        step={0.25}
                        onChange={(controlDepth) =>
                          store.trigger.controlDepthChanged({ controlDepth })
                        }
                      />
                    ) : null}

                    <Collapsible.Root>
                      <Collapsible.Trigger variant="ghost" size="xs" width="full">
                        Fine-tune border widths ▾
                      </Collapsible.Trigger>
                      <Collapsible.Content>
                        <VStack gap="md" className={tabContentStyle.className}>
                          <Field.Root>
                            <HStack
                              justify="between"
                              align="center"
                              className={fullWidthStyle.className}
                            >
                              <Field.Label>Control border</Field.Label>
                              <Code>{theme.borders.controlWidth}</Code>
                            </HStack>
                            <Field.Slider
                              min={0}
                              max={3}
                              step={0.5}
                              value={parseFloat(theme.borders.controlWidth) || 0}
                              onValueChange={(widthPx: number) =>
                                store.trigger.borderWidthChanged({
                                  key: 'controlWidth',
                                  widthPx,
                                })
                              }
                            />
                          </Field.Root>
                          <Field.Root>
                            <HStack
                              justify="between"
                              align="center"
                              className={fullWidthStyle.className}
                            >
                              <Field.Label>Field border</Field.Label>
                              <Code>{theme.borders.fieldWidth}</Code>
                            </HStack>
                            <Field.Slider
                              min={0}
                              max={3}
                              step={0.5}
                              value={parseFloat(theme.borders.fieldWidth) || 0}
                              onValueChange={(widthPx: number) =>
                                store.trigger.borderWidthChanged({
                                  key: 'fieldWidth',
                                  widthPx,
                                })
                              }
                            />
                          </Field.Root>
                          <Field.Root>
                            <HStack
                              justify="between"
                              align="center"
                              className={fullWidthStyle.className}
                            >
                              <Field.Label>Surface border</Field.Label>
                              <Code>{theme.borders.surfaceWidth}</Code>
                            </HStack>
                            <Field.Slider
                              min={0}
                              max={3}
                              step={0.5}
                              value={parseFloat(theme.borders.surfaceWidth) || 0}
                              onValueChange={(widthPx: number) =>
                                store.trigger.borderWidthChanged({
                                  key: 'surfaceWidth',
                                  widthPx,
                                })
                              }
                            />
                          </Field.Root>
                        </VStack>
                      </Collapsible.Content>
                    </Collapsible.Root>

                    <Divider />

                    <VStack gap="md">
                      <HStack justify="between" align="center" wrap="wrap" gap="xs">
                        <Text type="label">
                          {theme.scales.sameAsLight ? 'Palette tuning' : 'Palette tuning (light)'}
                        </Text>
                      </HStack>
                      <ScaleSliderField
                        label="Chroma"
                        code="--theme-chroma-scale"
                        value={theme.scales.chroma}
                        min={0.4}
                        max={1.5}
                        step={0.05}
                        onChange={(value) => store.trigger.scaleChanged({ key: 'chroma', value })}
                      />
                      <ScaleSliderField
                        label="Contrast"
                        code="--theme-contrast-scale"
                        value={theme.scales.contrast}
                        min={0.75}
                        max={1.25}
                        step={0.05}
                        onChange={(value) => store.trigger.scaleChanged({ key: 'contrast', value })}
                      />
                      <ScaleSliderField
                        label="Lightness shift"
                        code="--theme-lightness-offset"
                        value={theme.scales.lightness}
                        min={-0.15}
                        max={0.15}
                        step={0.01}
                        onChange={(val) =>
                          store.trigger.scaleChanged({
                            key: 'lightness',
                            value: Math.round(val * 100) / 100,
                          })
                        }
                      />
                    </VStack>

                    <VStack gap="md">
                      <Text type="label">Palette tuning (dark)</Text>
                      <Field.Root direction="row" gap="xs" align="center">
                        <Field.Checkbox
                          size="sm"
                          checked={theme.scales.sameAsLight}
                          onCheckedChange={(sameAsLight) =>
                            store.trigger.sameAsLightToggled({ sameAsLight })
                          }
                        />
                        <Field.Label>Same as light mode</Field.Label>
                      </Field.Root>
                      {!theme.scales.sameAsLight ? (
                        <>
                          <ScaleSliderField
                            label="Chroma (dark)"
                            code="--theme-chroma-scale-dark"
                            value={theme.scales.chromaDark}
                            min={0.4}
                            max={1.5}
                            step={0.05}
                            onChange={(value) =>
                              store.trigger.darkScaleChanged({ key: 'chromaDark', value })
                            }
                          />
                          <ScaleSliderField
                            label="Contrast (dark)"
                            code="--theme-contrast-scale-dark"
                            value={theme.scales.contrastDark}
                            min={0.75}
                            max={1.25}
                            step={0.05}
                            onChange={(value) =>
                              store.trigger.darkScaleChanged({ key: 'contrastDark', value })
                            }
                          />
                          <ScaleSliderField
                            label="Lightness shift (dark)"
                            code="--theme-lightness-offset-dark"
                            value={theme.scales.lightnessDark}
                            min={-0.15}
                            max={0.15}
                            step={0.01}
                            onChange={(val) =>
                              store.trigger.darkScaleChanged({
                                key: 'lightnessDark',
                                value: Math.round(val * 100) / 100,
                              })
                            }
                          />
                        </>
                      ) : null}
                    </VStack>

                    <Divider />

                    <VStack gap="md">
                      <HStack
                        justify="between"
                        align="center"
                        wrap="wrap"
                        gap="xs"
                        className={fullWidthStyle.className}
                      >
                        <Text type="label">Surface contrast</Text>
                        <HStack gap="xs" align="center">
                          {hasCustomSurfaces(theme.surfaces) ? (
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() => store.trigger.surfacesReset()}
                            >
                              Reset
                            </Button>
                          ) : null}
                          <ButtonGroup.Root
                            size="xs"
                            value={surfaceMode}
                            onValueChange={(val) => {
                              if (val === 'light' || val === 'dark') {
                                store.trigger.surfaceModeSelected({
                                  mode: val,
                                  forResolvedMode: resolvedMode,
                                });
                              }
                            }}
                          >
                            <ButtonGroup.Item value="light">Light</ButtonGroup.Item>
                            <ButtonGroup.Item value="dark">Dark</ButtonGroup.Item>
                          </ButtonGroup.Root>
                        </HStack>
                      </HStack>

                      <Text size="xs" color="muted">
                        {surfaceMode === 'light'
                          ? 'Black mix from #ffffff — higher values darken each surface level.'
                          : 'White mix from #030712 — higher values lift each surface level.'}
                      </Text>

                      {SURFACE_LEVEL_CONFIGS.map((item) => (
                        <PercentSliderField
                          key={`${surfaceMode}-${item.key}`}
                          label={item.label}
                          code={item.code}
                          value={theme.surfaces[surfaceMode][item.key]}
                          min={0}
                          max={surfaceMode === 'light' ? item.lightMax : item.darkMax}
                          step={surfaceMode === 'light' ? item.lightStep : item.darkStep}
                          onChange={(value) =>
                            store.trigger.surfaceLevelChanged({
                              mode: surfaceMode,
                              key: item.key,
                              value,
                            })
                          }
                        />
                      ))}
                    </VStack>
                  </VStack>
                </Tabs.Content>

                <Tabs.Content value="radii">
                  <VStack gap="lg" className={tabContentStyle.className}>
                    <Field.Root>
                      <Field.Label>Radius preset</Field.Label>
                      <Field.Select
                        size="sm"
                        value={activeRadiusPreset?.label ?? ''}
                        onValueChange={(label) => store.trigger.radiiPresetApplied({ label })}
                      >
                        {!activeRadiusPreset ? (
                          <Select.Option value="" disabled>
                            Custom
                          </Select.Option>
                        ) : null}
                        {RADIUS_PRESETS.map((preset) => (
                          <Select.Option key={preset.label} value={preset.label}>
                            {preset.label}
                          </Select.Option>
                        ))}
                      </Field.Select>
                    </Field.Root>

                    <LengthSliderField
                      label="Overall roundness"
                      value={theme.radii.control}
                      min={0}
                      max={1.5}
                      step={0.125}
                      onChange={(val) => store.trigger.radiiScaled({ controlRem: parseRem(val) })}
                    />

                    <Collapsible.Root>
                      <Collapsible.Trigger variant="ghost" size="xs" width="full">
                        Fine-tune each radius ▾
                      </Collapsible.Trigger>
                      <Collapsible.Content>
                        <VStack gap="md" className={tabContentStyle.className}>
                          {RADII_CONFIGS.map((item) => (
                            <LengthSliderField
                              key={item.key}
                              label={item.label}
                              value={theme.radii[item.key]}
                              min={0}
                              max={2}
                              step={0.0625}
                              onChange={(value) =>
                                store.trigger.radiusChanged({ key: item.key, value })
                              }
                            />
                          ))}
                        </VStack>
                      </Collapsible.Content>
                    </Collapsible.Root>
                  </VStack>
                </Tabs.Content>

                <Tabs.Content value="spacing">
                  <VStack gap="lg" className={tabContentStyle.className}>
                    <Field.Root>
                      <Field.Label>Spacing preset</Field.Label>
                      <Field.Select
                        size="sm"
                        value={activeSpacingPreset?.label ?? ''}
                        onValueChange={(label) => store.trigger.spacingPresetApplied({ label })}
                      >
                        {!activeSpacingPreset ? (
                          <Select.Option value="" disabled>
                            Custom
                          </Select.Option>
                        ) : null}
                        {SPACING_PRESETS.map((preset) => (
                          <Select.Option key={preset.label} value={preset.label}>
                            {preset.label}
                          </Select.Option>
                        ))}
                      </Field.Select>
                    </Field.Root>

                    <LengthSliderField
                      label="Overall density"
                      value={theme.spacing.md}
                      min={0.5}
                      max={2}
                      step={0.125}
                      onChange={(val) => store.trigger.spacingScaled({ mdRem: parseRem(val) })}
                    />

                    <Collapsible.Root>
                      <Collapsible.Trigger variant="ghost" size="xs" width="full">
                        Fine-tune each step ▾
                      </Collapsible.Trigger>
                      <Collapsible.Content>
                        <VStack gap="md" className={tabContentStyle.className}>
                          {SPACING_CONFIGS.map((item) => (
                            <LengthSliderField
                              key={item.key}
                              label={item.label}
                              value={theme.spacing[item.key]}
                              min={0.125}
                              max={4}
                              step={0.125}
                              onChange={(value) =>
                                store.trigger.spacingChanged({ key: item.key, value })
                              }
                            />
                          ))}
                        </VStack>
                      </Collapsible.Content>
                    </Collapsible.Root>
                  </VStack>
                </Tabs.Content>

                <Tabs.Content value="typography">
                  <VStack gap="lg" className={tabContentStyle.className}>
                    <Field.Root>
                      <Field.Label>Font pairing</Field.Label>
                      <Field.Select
                        size="sm"
                        value={
                          customFontsOpen
                            ? CUSTOM_FONT_VALUE
                            : (FONT_PRESETS.find((p) => p.sans === theme.fonts.sans)?.label ??
                              CUSTOM_FONT_VALUE)
                        }
                        onValueChange={(label) => store.trigger.fontPresetSelected({ label })}
                      >
                        {FONT_PRESETS.map((preset) => (
                          <Select.Option key={preset.label} value={preset.label}>
                            {preset.label}
                          </Select.Option>
                        ))}
                        <Select.Option value={CUSTOM_FONT_VALUE}>Custom</Select.Option>
                      </Field.Select>
                    </Field.Root>

                    <Collapsible.Root
                      open={customFontsOpen}
                      onOpenChange={(open) => store.trigger.customFontsToggled({ open })}
                    >
                      <Collapsible.Trigger variant="ghost" size="xs" width="full">
                        Custom font stacks ▾
                      </Collapsible.Trigger>
                      <Collapsible.Content>
                        <VStack gap="md" className={tabContentStyle.className}>
                          <Field.Root>
                            <Field.Label>Sans-serif</Field.Label>
                            <Field.Input
                              size="sm"
                              value={theme.fonts.sans}
                              onValueChange={(value) =>
                                store.trigger.fontStackChanged({ key: 'sans', value })
                              }
                            />
                          </Field.Root>
                          <Field.Root>
                            <Field.Label>Monospace</Field.Label>
                            <Field.Input
                              size="sm"
                              value={theme.fonts.mono}
                              onValueChange={(value) =>
                                store.trigger.fontStackChanged({ key: 'mono', value })
                              }
                            />
                          </Field.Root>
                        </VStack>
                      </Collapsible.Content>
                    </Collapsible.Root>
                  </VStack>
                </Tabs.Content>

                <Tabs.Content value="motion">
                  <VStack gap="lg" className={tabContentStyle.className}>
                    <Field.Root>
                      <Field.Label>Motion preset</Field.Label>
                      <Field.Select
                        size="sm"
                        value={activeDurationPreset?.label ?? ''}
                        onValueChange={(label) => store.trigger.durationsPresetApplied({ label })}
                      >
                        {!activeDurationPreset ? (
                          <Select.Option value="" disabled>
                            Custom
                          </Select.Option>
                        ) : null}
                        {DURATION_PRESETS.map((preset) => (
                          <Select.Option key={preset.label} value={preset.label}>
                            {preset.label}
                          </Select.Option>
                        ))}
                      </Field.Select>
                    </Field.Root>

                    <Field.Root>
                      <HStack justify="between" align="center" className={fullWidthStyle.className}>
                        <Field.Label>Base duration</Field.Label>
                        <Code>{theme.durations.normal}</Code>
                      </HStack>
                      <Field.Slider
                        min={0}
                        max={400}
                        step={10}
                        value={parseFloat(theme.durations.normal) || 0}
                        onValueChange={(normalMs: number) =>
                          store.trigger.durationsScaled({ normalMs })
                        }
                      />
                    </Field.Root>

                    <Collapsible.Root>
                      <Collapsible.Trigger variant="ghost" size="xs" width="full">
                        Fine-tune each step ▾
                      </Collapsible.Trigger>
                      <Collapsible.Content>
                        <VStack gap="md" className={tabContentStyle.className}>
                          {DURATION_CONFIGS.map((item) => (
                            <Field.Root key={item.key}>
                              <HStack
                                justify="between"
                                align="center"
                                className={fullWidthStyle.className}
                              >
                                <Field.Label>{item.label}</Field.Label>
                                <Code>{theme.durations[item.key]}</Code>
                              </HStack>
                              <Field.Slider
                                min={0}
                                max={item.max}
                                step={5}
                                value={parseFloat(theme.durations[item.key]) || 0}
                                onValueChange={(ms: number) =>
                                  store.trigger.durationChanged({ key: item.key, ms })
                                }
                              />
                            </Field.Root>
                          ))}
                        </VStack>
                      </Collapsible.Content>
                    </Collapsible.Root>
                  </VStack>
                </Tabs.Content>
              </Tabs.Root>
            </VStack>
          </Card.Root>
        </aside>

        {/* Preview Showcase Area */}
        <div
          id="theme-preview"
          className={showcaseAreaStyle.className}
          data-theme="theme-builder-preview"
        >
          <Tabs.Root
            value={previewTab}
            onValueChange={(tab) => store.trigger.previewTabChanged({ tab })}
            variant="line"
          >
            <Tabs.List>
              <Tabs.Trigger value="components">Components</Tabs.Trigger>
              <Tabs.Trigger value="palette">Palette</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="components">
              <VStack gap="xl">
                {/* Live Theme Scoped Preview Container */}
                <Surface bordered={false} level={previewSurfaceLevel} padding="lg">
                  <div
                    data-intent-style={theme.intentStyle}
                    data-control-style={
                      theme.controlStyle === 'flat' ? undefined : theme.controlStyle
                    }
                    className={fullWidthStyle.className}
                  >
                    <VStack gap="xl">
                      <Header
                        size="md"
                        title="Theme preview"
                        description="Interactive showcase of forms, overlays, feedback alerts, data tables, and typography tokens."
                        actions={
                          <HStack gap="xs" wrap="wrap" align="center">
                            <Popover.Root>
                              <Popover.Trigger variant="secondary" size="sm">
                                Layout
                              </Popover.Trigger>
                              <Popover.Content size="md" placement="bottom-end">
                                <VStack gap="md">
                                  <VStack gap="sm">
                                    <Heading as="h4" size="xs">
                                      Canvas & Layout Options
                                    </Heading>
                                    <Text size="xs" color="muted">
                                      Test how components and surfaces adapt across card widths and
                                      elevation levels.
                                    </Text>
                                  </VStack>

                                  <Divider />

                                  <VStack gap="sm" align="start">
                                    <Text type="label">Card min width</Text>
                                    <ButtonGroup.Root
                                      size="xs"
                                      value={previewCardMinWidth}
                                      onValueChange={(val) => {
                                        if (val === '300px' || val === '380px' || val === '480px') {
                                          store.trigger.previewCardMinWidthChanged({ width: val });
                                        }
                                      }}
                                    >
                                      <ButtonGroup.Item value="300px">Compact</ButtonGroup.Item>
                                      <ButtonGroup.Item value="380px">Standard</ButtonGroup.Item>
                                      <ButtonGroup.Item value="480px">Wide</ButtonGroup.Item>
                                    </ButtonGroup.Root>
                                  </VStack>

                                  <VStack gap="sm" align="start">
                                    <Text type="label">Canvas surface level</Text>
                                    <ButtonGroup.Root
                                      size="xs"
                                      value={String(previewSurfaceLevel)}
                                      onValueChange={(val) => {
                                        if (val === '0')
                                          store.trigger.previewSurfaceLevelChanged({ level: 0 });
                                        if (val === '1')
                                          store.trigger.previewSurfaceLevelChanged({ level: 1 });
                                        if (val === '2')
                                          store.trigger.previewSurfaceLevelChanged({ level: 2 });
                                      }}
                                    >
                                      <ButtonGroup.Item value="0">Level 0</ButtonGroup.Item>
                                      <ButtonGroup.Item value="1">Level 1</ButtonGroup.Item>
                                      <ButtonGroup.Item value="2">Level 2</ButtonGroup.Item>
                                    </ButtonGroup.Root>
                                  </VStack>

                                  <VStack gap="sm" align="start">
                                    <Text type="label">Card surface level</Text>
                                    <ButtonGroup.Root
                                      size="xs"
                                      value={String(previewCardLevel)}
                                      onValueChange={(val) => {
                                        if (val === '0')
                                          store.trigger.previewCardLevelChanged({ level: 0 });
                                        if (val === '1')
                                          store.trigger.previewCardLevelChanged({ level: 1 });
                                        if (val === '2')
                                          store.trigger.previewCardLevelChanged({ level: 2 });
                                      }}
                                    >
                                      <ButtonGroup.Item value="0">Level 0</ButtonGroup.Item>
                                      <ButtonGroup.Item value="1">Level 1</ButtonGroup.Item>
                                      <ButtonGroup.Item value="2">Level 2</ButtonGroup.Item>
                                    </ButtonGroup.Root>
                                  </VStack>
                                </VStack>
                              </Popover.Content>
                            </Popover.Root>

                            <Dialog.Root>
                              <Dialog.Trigger variant="secondary" size="sm">
                                View CSS
                              </Dialog.Trigger>
                              <Dialog.Content size="xl">
                                <VStack gap="lg">
                                  <Dialog.Header>
                                    <Dialog.Title>Generated Theme CSS</Dialog.Title>
                                    <Dialog.Description>
                                      Drop this CSS block into your global stylesheet or apply{' '}
                                      <Code>{`data-theme="${theme.name || 'my-theme'}"`}</Code> to
                                      any container.
                                    </Dialog.Description>
                                  </Dialog.Header>

                                  <Surface level={1} padding="md" radius="md">
                                    <HighlightedCss
                                      code={generatedCss.exportCss}
                                      className={preStyle.className}
                                    />
                                    <CopyButton
                                      text={generatedCss.exportCss}
                                      className={codeCopyButtonStyle.className}
                                    />
                                  </Surface>

                                  <HStack justify="between" gap="sm" wrap="wrap">
                                    <Button variant="outline" size="sm" onClick={handleDownloadCss}>
                                      Download .css
                                    </Button>
                                    <Dialog.Close variant="ghost" size="sm">
                                      Close
                                    </Dialog.Close>
                                  </HStack>
                                </VStack>
                              </Dialog.Content>
                            </Dialog.Root>

                            <Menu.Root>
                              <Menu.Trigger variant="primary" size="sm">
                                {copied ? '✓ Copied!' : 'Export ▾'}
                              </Menu.Trigger>
                              <Menu.Content placement="bottom-end">
                                <Menu.Group>
                                  <Menu.Label>CSS</Menu.Label>
                                  <Menu.Item onSelect={handleCopy}>Copy CSS</Menu.Item>
                                  <Menu.Item onSelect={handleDownloadCss}>Download .css</Menu.Item>
                                </Menu.Group>
                                <Menu.Separator />
                                <Menu.Group>
                                  <Menu.Label>JSON</Menu.Label>
                                  <Menu.Item onSelect={handleCopyJson}>Copy JSON</Menu.Item>
                                  <Menu.Item onSelect={handleDownloadJson}>
                                    Download .json
                                  </Menu.Item>
                                  <Menu.Item
                                    onSelect={() =>
                                      store.trigger.importDialogToggled({ open: true })
                                    }
                                  >
                                    Import .json…
                                  </Menu.Item>
                                </Menu.Group>
                              </Menu.Content>
                            </Menu.Root>

                            <Dialog.Root
                              open={importOpen}
                              onOpenChange={(open) => store.trigger.importDialogToggled({ open })}
                            >
                              <Dialog.Content size="lg">
                                <VStack gap="lg">
                                  <Dialog.Header>
                                    <Dialog.Title>Import theme JSON</Dialog.Title>
                                    <Dialog.Description>
                                      Paste a theme exported from this builder, or load a{' '}
                                      <Code>.theme.json</Code> file. Missing values fall back to the
                                      defaults.
                                    </Dialog.Description>
                                  </Dialog.Header>

                                  <Field.Root isInvalid={importError !== null}>
                                    <Field.Label>Theme JSON</Field.Label>
                                    <Field.Textarea
                                      rows={12}
                                      value={importText}
                                      placeholder='{ "name": "my-theme", "colors": { "primary": "#2563eb" } }'
                                      onValueChange={(text) =>
                                        store.trigger.importTextChanged({ text })
                                      }
                                    />
                                    <Field.Error>{importError}</Field.Error>
                                  </Field.Root>

                                  <HStack justify="between" align="center" gap="sm" wrap="wrap">
                                    <input
                                      type="file"
                                      accept=".json,application/json"
                                      aria-label="Load theme JSON file"
                                      onChange={handleImportFile}
                                    />
                                    <HStack gap="xs" wrap="wrap">
                                      <Dialog.Close variant="ghost" size="sm">
                                        Cancel
                                      </Dialog.Close>
                                      <Button
                                        variant="primary"
                                        size="sm"
                                        disabled={importText.trim() === ''}
                                        onClick={() => store.trigger.importApplied()}
                                      >
                                        Apply theme
                                      </Button>
                                    </HStack>
                                  </HStack>
                                </VStack>
                              </Dialog.Content>
                            </Dialog.Root>
                          </HStack>
                        }
                      />

                      {/* UI Component Showcase Section: 6 Balanced Representative Cards */}
                      <Grid.Root
                        columns="auto-fit"
                        minColumnWidth={previewCardMinWidth}
                        gap="lg"
                        align="stretch"
                      >
                        {/* Card 1: Registration, Select & Field Validation */}
                        <Card.Root level={previewCardLevel} padding="lg">
                          <VStack gap="lg" flex={1}>
                            <Card.Header
                              size="md"
                              title="Create Workspace"
                              description="Inputs, customizable select, links, and error validation."
                              actions={
                                <Badge variant="secondary" intent="primary">
                                  Forms
                                </Badge>
                              }
                            />

                            <Divider />

                            <Card.Body gap="md">
                              <form>
                                <Field.Group>
                                  <Field.Root>
                                    <Field.Label>Work Email</Field.Label>
                                    <Field.Input
                                      type="email"
                                      placeholder="alex@company.com"
                                      defaultValue="alex@company.com"
                                    />
                                    <Field.Description>
                                      Used for workspace invitations and security notices.
                                    </Field.Description>
                                  </Field.Root>

                                  <Field.Root id="power-level">
                                    <Field.Label>Power Level</Field.Label>
                                    <Field.Slider
                                      min={0}
                                      max={100}
                                      step={1}
                                      defaultValue={50}
                                      onChange={(e) => {
                                        if (!e.currentTarget.form) {
                                          return;
                                        }
                                        const output =
                                          e.currentTarget.form.elements.namedItem('valueDisplay');

                                        if (output instanceof HTMLOutputElement) {
                                          output.value = e.currentTarget.value;
                                        }
                                      }}
                                    />
                                    <Field.Description>
                                      Level{' '}
                                      <output name="valueDisplay" htmlFor="power-level">
                                        50
                                      </output>
                                    </Field.Description>
                                  </Field.Root>

                                  <Field.Root isInvalid>
                                    <Field.Label>Threshold (Error State)</Field.Label>
                                    <Field.Slider defaultValue={20} />
                                    <Field.Error>Value is below minimum requirement.</Field.Error>
                                  </Field.Root>

                                  <Field.Root>
                                    <Field.Label>Deployment Region</Field.Label>
                                    <Field.Select defaultValue="ap-southeast-2">
                                      <Select.OptGroup label="Asia Pacific">
                                        <Select.Option value="ap-southeast-2">
                                          Sydney (ap-southeast-2)
                                        </Select.Option>
                                        <Select.Option value="ap-northeast-1">
                                          Tokyo (ap-northeast-1)
                                        </Select.Option>
                                      </Select.OptGroup>
                                      <Select.OptGroup label="North America & Europe">
                                        <Select.Option value="us-east-1">
                                          Virginia (us-east-1)
                                        </Select.Option>
                                        <Select.Option value="eu-central-1">
                                          Frankfurt (eu-central-1)
                                        </Select.Option>
                                      </Select.OptGroup>
                                    </Field.Select>
                                  </Field.Root>

                                  <Field.Root isInvalid>
                                    <Field.Label>Workspace Handle</Field.Label>
                                    <Field.Input defaultValue="cumulo design" />
                                    <Field.Error>
                                      Handles may only contain lowercase letters, numbers, and
                                      hyphens.
                                    </Field.Error>
                                  </Field.Root>

                                  <Field.Root direction="row" gap="xs" align="center">
                                    <Field.Checkbox defaultChecked />
                                    <Field.Label>
                                      I accept the <Link href="#theme-preview">Terms</Link> and{' '}
                                      <Link href="#theme-preview" variant="subtle">
                                        Privacy Policy
                                      </Link>
                                    </Field.Label>
                                  </Field.Root>
                                </Field.Group>
                              </form>
                            </Card.Body>

                            <Card.Footer justify="between" gap="sm" wrap="wrap">
                              <Button variant="ghost" size="sm">
                                Sign In Instead
                              </Button>
                              <Button variant="primary" size="sm">
                                Create Workspace
                              </Button>
                            </Card.Footer>
                          </VStack>
                        </Card.Root>

                        {/* Card 2: Preferences, RadioGroup & Collapsible */}
                        <Card.Root level={previewCardLevel} padding="lg">
                          <VStack gap="lg" flex={1}>
                            <Card.Header
                              size="md"
                              title="Account Preferences"
                              description="Radio groups, switches, textarea, and collapsible disclosure."
                              actions={
                                <Badge variant="secondary" intent="success">
                                  Settings
                                </Badge>
                              }
                            />

                            <Divider />

                            <Card.Body gap="md">
                              <Field.Group>
                                <Field.Root>
                                  <Field.Label>Notification Routing</Field.Label>
                                  <Field.RadioGroup
                                    size="sm"
                                    defaultValue="mentions"
                                    orientation="vertical"
                                    wrap="wrap"
                                  >
                                    <Field.Root direction="row" gap="xs" align="center">
                                      <Field.Radio value="all" />
                                      <Field.Label>All activity</Field.Label>
                                    </Field.Root>
                                    <Field.Root direction="row" gap="xs" align="center">
                                      <Field.Radio value="mentions" />
                                      <Field.Label>Mentions</Field.Label>
                                    </Field.Root>
                                    <Field.Root direction="row" gap="xs" align="center">
                                      <Field.Radio value="urgent" />
                                      <Field.Label>Urgent</Field.Label>
                                    </Field.Root>
                                  </Field.RadioGroup>
                                </Field.Root>

                                <Field.Root>
                                  <Field.Label>Public Bio</Field.Label>
                                  <Field.Textarea
                                    rows={2}
                                    defaultValue="Frontend design system engineer passionate about accessible interfaces and mathematical CSS color spaces."
                                  />
                                </Field.Root>

                                <Field.Root>
                                  <HStack justify="between">
                                    <VStack gap="sm" align="start">
                                      <Field.Label>Two-Factor Authentication</Field.Label>
                                      <Field.Description>
                                        Require hardware passkey on new devices
                                      </Field.Description>
                                    </VStack>
                                    <Field.Switch defaultChecked />
                                  </HStack>
                                </Field.Root>

                                <Collapsible.Root align="start" gap="sm">
                                  <Collapsible.Trigger variant="secondary" size="xs">
                                    Developer Webhook Secret ▾
                                  </Collapsible.Trigger>
                                  <Collapsible.Content width="full">
                                    <Input
                                      leading="Signing key"
                                      value="whsec_9f8a7b6c5d4e"
                                      readOnly
                                    />
                                  </Collapsible.Content>
                                </Collapsible.Root>
                              </Field.Group>
                            </Card.Body>

                            <Card.Footer justify="end" gap="sm" wrap="wrap">
                              <Button variant="outline" intent="error" size="sm">
                                Discard
                              </Button>
                              <Button variant="primary" size="sm">
                                Save Changes
                              </Button>
                            </Card.Footer>
                          </VStack>
                        </Card.Root>

                        {/* Card 3: Alerts & Status Feedback */}
                        <Card.Root level={previewCardLevel} padding="lg">
                          <VStack gap="lg" flex={1}>
                            <Card.Header
                              size="md"
                              title="Alerts & Status"
                              description="Semantic live-region alerts and busy indicators."
                              actions={
                                <ButtonGroup.Root
                                  size="xs"
                                  value={alertVariant}
                                  onValueChange={(val) => {
                                    if (
                                      val === 'secondary' ||
                                      val === 'primary' ||
                                      val === 'outline'
                                    ) {
                                      store.trigger.alertVariantChanged({ variant: val });
                                    }
                                  }}
                                >
                                  <ButtonGroup.Item value="secondary">Soft</ButtonGroup.Item>
                                  <ButtonGroup.Item value="primary">Solid</ButtonGroup.Item>
                                  <ButtonGroup.Item value="outline">Outline</ButtonGroup.Item>
                                </ButtonGroup.Root>
                              }
                            />

                            <Divider />

                            <Card.Body gap="sm">
                              <Alert.Root intent="info" variant={alertVariant}>
                                <Alert.Icon />
                                <Alert.Content>
                                  <Alert.Title>Design tokens synchronized</Alert.Title>
                                  <Alert.Description>
                                    OKLCH relative color palettes generated across 10 steps.
                                  </Alert.Description>
                                </Alert.Content>
                              </Alert.Root>

                              <Alert.Root intent="success" variant={alertVariant}>
                                <Alert.Icon />
                                <Alert.Content>
                                  <Alert.Title>Static CSS extracted</Alert.Title>
                                  <Alert.Description>
                                    Zero-runtime bundle compiled in 38ms with zero side effects.
                                  </Alert.Description>
                                </Alert.Content>
                              </Alert.Root>

                              <Alert.Root intent="warning" variant={alertVariant}>
                                <Alert.Icon />
                                <Alert.Content>
                                  <Alert.Title>Contrast threshold notice</Alert.Title>
                                  <Alert.Description>
                                    Verify legibility when contrast scale is below 0.85x.
                                  </Alert.Description>
                                </Alert.Content>
                              </Alert.Root>

                              <Alert.Root intent="error" variant={alertVariant}>
                                <Alert.Icon />
                                <Alert.Content>
                                  <Alert.Title>Webhook delivery failed</Alert.Title>
                                  <Alert.Description>
                                    Endpoint timed out after 3 automatic retry attempts.
                                  </Alert.Description>
                                </Alert.Content>
                              </Alert.Root>
                            </Card.Body>

                            <Card.Footer justify="between" gap="sm" wrap="wrap">
                              <HStack gap="xs" align="center">
                                <Spinner size="xs" intent="primary" />
                                <Spinner size="xs" intent="success" />
                                <Spinner size="xs" intent="warning" />
                                <Spinner size="xs" intent="error" />
                                <Text type="caption" color="muted">
                                  Intent spinners
                                </Text>
                              </HStack>
                              <Button variant="secondary" size="xs" loading>
                                Syncing
                              </Button>
                            </Card.Footer>
                          </VStack>
                        </Card.Root>

                        {/* Card 4: Metrics, Primary Surface & Data Table */}
                        <Card.Root level={previewCardLevel} padding="lg">
                          <VStack gap="lg" flex={1}>
                            <Card.Header
                              size="md"
                              title="Team & Subscriptions"
                              description="Interactive data table, badges, and accented surface."
                              actions={
                                <Badge variant="primary" intent="success">
                                  +18.4% MRR
                                </Badge>
                              }
                            />

                            <Card.Body gap="md">
                              <HStack justify="between" align="baseline" wrap="wrap" gap="sm">
                                <VStack gap="sm" align="baseline">
                                  <Heading as="h3" size="2xl">
                                    $38,450
                                  </Heading>
                                  <Text type="caption" color="muted">
                                    Total active recurring billing
                                  </Text>
                                </VStack>
                                <Surface variant="primary" padding="xs" radius="md">
                                  <Text size="xs" weight="medium">
                                    18 / 25 Enterprise seats active
                                  </Text>
                                </Surface>
                              </HStack>

                              <Table.Root variant="default" interactive>
                                <Table.Header>
                                  <Table.Row>
                                    <Table.Head>Member</Table.Head>
                                    <Table.Head>Role</Table.Head>
                                    <Table.Head>Status</Table.Head>
                                  </Table.Row>
                                </Table.Header>
                                <Table.Body>
                                  <Table.Row>
                                    <Table.Cell>Alex Rivera</Table.Cell>
                                    <Table.Cell>
                                      <Badge variant="primary">Admin</Badge>
                                    </Table.Cell>
                                    <Table.Cell>
                                      <Badge variant="secondary" intent="success">
                                        Active
                                      </Badge>
                                    </Table.Cell>
                                  </Table.Row>
                                  <Table.Row>
                                    <Table.Cell>Morgan Blake</Table.Cell>
                                    <Table.Cell>
                                      <Badge variant="secondary">Editor</Badge>
                                    </Table.Cell>
                                    <Table.Cell>
                                      <Badge variant="secondary" intent="warning">
                                        Pending
                                      </Badge>
                                    </Table.Cell>
                                  </Table.Row>
                                  <Table.Row>
                                    <Table.Cell>Taylor Reed</Table.Cell>
                                    <Table.Cell>
                                      <Badge variant="outline">Viewer</Badge>
                                    </Table.Cell>
                                    <Table.Cell>
                                      <Badge variant="secondary" intent="error">
                                        Paused
                                      </Badge>
                                    </Table.Cell>
                                  </Table.Row>
                                </Table.Body>
                              </Table.Root>
                            </Card.Body>

                            <Card.Footer justify="between" gap="sm" wrap="wrap">
                              <Text type="caption" color="muted">
                                3 members displayed
                              </Text>
                              <Avatar.Group>
                                <Avatar.Root color="blue" name="Alex Rivera" />
                                <Avatar.Root color="green" name="Morgan Blake" />
                                <Avatar.Root color="purple" name="Taylor Reed" />
                              </Avatar.Group>
                            </Card.Footer>
                          </VStack>
                        </Card.Root>

                        {/* Card 5: Interactive Primitives & Top-Layer Overlays */}
                        <Card.Root level={previewCardLevel} padding="lg">
                          <VStack gap="lg" flex={1}>
                            <Card.Header
                              size="md"
                              title="Primitives & Overlays"
                              description="Intent buttons, badges, menus, popovers, and modal dialog."
                              actions={
                                <Badge variant="secondary" intent="warning">
                                  Overlays
                                </Badge>
                              }
                            />

                            <Divider />

                            <Card.Body gap="md">
                              {/* Button Intents - directly showcases solid vs pastel styling */}
                              <VStack gap="sm" align="start">
                                <Text type="label">Button intents</Text>
                                <HStack gap="xs" wrap="wrap">
                                  <Button size="sm" variant="primary" intent="primary">
                                    Primary
                                  </Button>
                                  <Button size="sm" variant="primary" intent="success">
                                    Success
                                  </Button>
                                  <Button size="sm" variant="primary" intent="warning">
                                    Warning
                                  </Button>
                                  <Button size="sm" variant="primary" intent="error">
                                    Error
                                  </Button>
                                  <Button size="sm" variant="primary" intent="info">
                                    Info
                                  </Button>
                                </HStack>
                              </VStack>

                              {/* Button Variants */}
                              <VStack gap="sm" align="start">
                                <Text type="label">Button variants & states</Text>
                                <HStack gap="xs" wrap="wrap">
                                  <Button size="sm" variant="secondary">
                                    Secondary
                                  </Button>
                                  <Button size="sm" variant="outline">
                                    Outline
                                  </Button>
                                  <Button size="sm" variant="ghost">
                                    Ghost
                                  </Button>
                                  <Button size="sm" variant="primary" loading>
                                    Saving
                                  </Button>
                                </HStack>
                              </VStack>

                              {/* Badges across all intents */}
                              <VStack gap="sm" align="start">
                                <Text type="label">Badge intents</Text>
                                <HStack gap="xs" wrap="wrap">
                                  <Badge variant="primary" intent="primary">
                                    Primary
                                  </Badge>
                                  <Badge variant="primary" intent="success">
                                    Success
                                  </Badge>
                                  <Badge variant="primary" intent="warning">
                                    Warning
                                  </Badge>
                                  <Badge variant="primary" intent="error">
                                    Error
                                  </Badge>
                                  <Badge variant="primary" intent="info">
                                    Info
                                  </Badge>
                                  <Badge variant="outline">Outline</Badge>
                                </HStack>
                              </VStack>
                            </Card.Body>

                            <Divider />

                            {/* Native Top-Layer Overlays */}
                            <Card.Footer justify="between" gap="xs" wrap="wrap">
                              <HStack gap="xs" wrap="wrap">
                                <Tooltip.Root>
                                  <Tooltip.Trigger variant="outline" size="sm">
                                    Tooltip
                                  </Tooltip.Trigger>
                                  <Tooltip.Content>Top-layer CSS Anchor Tooltip</Tooltip.Content>
                                </Tooltip.Root>

                                <Popover.Root>
                                  <Popover.Trigger variant="outline" size="sm">
                                    Popover
                                  </Popover.Trigger>
                                  <Popover.Content size="sm">
                                    <VStack gap="sm">
                                      <Heading as="h4" size="xs">
                                        Anchored Popover
                                      </Heading>
                                      <Text size="xs" color="muted">
                                        Positioned natively with CSS Anchor Positioning and{' '}
                                        <Code>popover=&quot;auto&quot;</Code>.
                                      </Text>
                                    </VStack>
                                  </Popover.Content>
                                </Popover.Root>

                                <Menu.Root>
                                  <Menu.Trigger variant="outline" size="sm">
                                    Menu ▾
                                  </Menu.Trigger>
                                  <Menu.Content>
                                    <Menu.Item shortcut={<Kbd size="xs">⌘D</Kbd>}>
                                      Duplicate
                                    </Menu.Item>
                                    <Menu.Item shortcut={<Kbd size="xs">⌘E</Kbd>}>
                                      Export JSON
                                    </Menu.Item>
                                    <Menu.Separator />
                                    <Menu.Item intent="error" shortcut={<Kbd size="xs">⌫</Kbd>}>
                                      Delete Item
                                    </Menu.Item>
                                  </Menu.Content>
                                </Menu.Root>
                              </HStack>

                              <Dialog.Root>
                                <Dialog.Trigger variant="secondary" size="sm">
                                  Modal Dialog
                                </Dialog.Trigger>
                                <Dialog.Content>
                                  <VStack gap="lg">
                                    <Dialog.Header>
                                      <Dialog.Title>Custom Theme Modal</Dialog.Title>
                                      <Dialog.Description>
                                        This is a native HTML5 top-layer dialog styled with the
                                        active theme tokens.
                                      </Dialog.Description>
                                    </Dialog.Header>

                                    <Alert.Root intent="info" variant="secondary">
                                      <Alert.Icon />
                                      <Alert.Content>
                                        <Alert.Title>Top-Layer Inheritance</Alert.Title>
                                        <Alert.Description>
                                          Dialogs and popovers inherit custom theme variables
                                          directly from their ancestor scope.
                                        </Alert.Description>
                                      </Alert.Content>
                                    </Alert.Root>

                                    <HStack justify="end" gap="sm" wrap="wrap">
                                      <Dialog.Close variant="ghost" size="sm">
                                        Dismiss
                                      </Dialog.Close>
                                      <Dialog.Close variant="primary" size="sm">
                                        Confirm
                                      </Dialog.Close>
                                    </HStack>
                                  </VStack>
                                </Dialog.Content>
                              </Dialog.Root>
                            </Card.Footer>
                          </VStack>
                        </Card.Root>

                        {/* Card 6: Multi-Level Surface Hierarchy & Secondary Controls */}
                        <Card.Root level={previewCardLevel} padding="lg">
                          <VStack gap="lg" flex={1}>
                            <Card.Header
                              size="md"
                              title="Surface Hierarchy"
                              description="Nested elevation levels with adaptive secondary fills and control borders."
                              actions={
                                <Badge variant="secondary" intent="info">
                                  Surfaces
                                </Badge>
                              }
                            />

                            <Divider />

                            <Card.Body gap="md">
                              <Surface level={0} padding="md" radius="xl" gap="md">
                                <HStack justify="between" align="center" gap="xs" wrap="wrap">
                                  <Text type="label">Level 0 (Canvas)</Text>
                                  <HStack gap="xs">
                                    <Button variant="secondary" size="xs">
                                      Secondary
                                    </Button>
                                    <Button variant="outline" size="xs">
                                      Outline
                                    </Button>
                                  </HStack>
                                </HStack>

                                <Surface level={1} padding="md" radius="lg" gap="md">
                                  <HStack justify="between" align="center" gap="xs" wrap="wrap">
                                    <Text type="label">Level 1 (Card)</Text>
                                    <HStack gap="xs">
                                      <Button variant="secondary" size="xs">
                                        Secondary
                                      </Button>
                                      <Button variant="outline" size="xs">
                                        Outline
                                      </Button>
                                    </HStack>
                                  </HStack>

                                  <Surface level={2} padding="md" radius="auto" gap="sm">
                                    <HStack justify="between" align="center" gap="xs" wrap="wrap">
                                      <Text type="label">Level 2 (Elevated)</Text>
                                      <HStack gap="xs">
                                        <Button variant="secondary" size="xs">
                                          Secondary
                                        </Button>
                                        <Button variant="outline" size="xs">
                                          Outline
                                        </Button>
                                      </HStack>
                                    </HStack>
                                  </Surface>
                                </Surface>
                              </Surface>

                              <Surface variant="primary" padding="md" radius="lg" gap="sm">
                                <HStack justify="between" align="center" gap="xs" wrap="wrap">
                                  <Text type="label">Primary surface</Text>
                                  <HStack gap="xs">
                                    <Button variant="secondary" size="xs">
                                      Secondary
                                    </Button>
                                    <Button variant="outline" size="xs">
                                      Outline
                                    </Button>
                                  </HStack>
                                </HStack>
                              </Surface>
                            </Card.Body>

                            <Card.Footer justify="between" gap="sm" wrap="wrap">
                              <Text type="caption" color="muted">
                                Adjust level sliders in Colors → Surface contrast
                              </Text>
                              <HStack gap="xs">
                                <Button variant="ghost" size="xs">
                                  Ghost
                                </Button>
                                <Button variant="secondary" size="xs">
                                  Secondary
                                </Button>
                              </HStack>
                            </Card.Footer>
                          </VStack>
                        </Card.Root>
                      </Grid.Root>
                    </VStack>
                  </div>
                </Surface>
              </VStack>
            </Tabs.Content>
            <Tabs.Content value="palette">
              <Card.Root level={0} padding="lg">
                <VStack gap="lg">
                  <Card.Header
                    size="md"
                    title="Color Palette Shades"
                    description="50–900 OKLCH stepped scales calculated via chroma curves and relative color syntax from the seed colors."
                  />
                  <Divider />
                  <ColorTokens />
                </VStack>
              </Card.Root>
            </Tabs.Content>
          </Tabs.Root>
        </div>
      </div>
    </div>
  );
}

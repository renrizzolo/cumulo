import type { StyleProperties } from '@cumulo/css';

export const FORCED_COLORS_MEDIA = '(forced-colors: active)';

/**
 * Wraps a style declaration block in `@media (forced-colors: active)` for spreading
 * into `@cumulo/css` rules or nested selectors that do not already declare `@media`.
 */
export function forcedColors(styles: StyleProperties): {
  '@media': { '(forced-colors: active)': StyleProperties };
} {
  return {
    '@media': {
      [FORCED_COLORS_MEDIA]: styles,
    },
  };
}

/** Shared `forced-colors: active` presets for high-contrast focus, tracks, indicators, and fills. */
export const forcedColorsPresets = {
  /** Highlights an existing outline using the system `Highlight` color (`focusRing`, `Dialog`, `Slider` thumb). */
  focusOutlineColor: {
    outlineColor: 'Highlight',
  },
  /** Explicit inset focus/selection outline for elements without a base outline (`Tabs`, `TopNav`, `Select`, `PanelSplitter`). */
  highlightOutline: {
    outline: '2px solid Highlight',
    outlineOffset: '-2px',
  },
  /** 1px `CanvasText` border so recessed tracks (`Progress`, `Slider`) stay visible when backgrounds are stripped. */
  trackBorder: {
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'CanvasText',
  },
  /** High-contrast filled bar/indicator (`Progress` indicator, `Slider` range). */
  highlightFill: {
    forcedColorAdjust: 'none',
    backgroundColor: 'Highlight',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'Highlight',
  },
  /** Solid filled accent circle (`Radio` checked dot). */
  highlightDot: {
    forcedColorAdjust: 'none',
    backgroundColor: 'Highlight',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'Highlight',
  },
  /** Structural bullet dot (`List`). */
  canvasDot: {
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'CanvasText',
  },
  /** Checked interactive track/surface (`Switch` checked track). */
  checkedSurface: {
    forcedColorAdjust: 'none',
    borderColor: 'Highlight',
    backgroundColor: 'Highlight',
  },
  /** Interactive control thumb (`Slider` thumb). */
  controlThumb: {
    borderColor: 'ButtonText',
    backgroundColor: 'ButtonFace',
  },
  /** Unchecked solid knob (`Switch` thumb). */
  solidThumb: {
    forcedColorAdjust: 'none',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'ButtonText',
    backgroundColor: 'ButtonText',
  },
  /** Checked solid knob on `Highlight` track (`Switch` checked thumb). */
  checkedThumb: {
    forcedColorAdjust: 'none',
    borderColor: 'HighlightText',
    backgroundColor: 'HighlightText',
  },
} satisfies Record<string, StyleProperties>;

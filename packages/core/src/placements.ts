import type { StyleRule } from '@cumulo/css';

import { vars } from './contract.js';

export type AnchorPlacement =
  | 'bottom'
  | 'bottom-start'
  | 'bottom-end'
  | 'top'
  | 'top-start'
  | 'top-end'
  | 'left'
  | 'left-start'
  | 'left-end'
  | 'right'
  | 'right-start'
  | 'right-end';

export interface AnchorPlacementOptions {
  /**
   * Gap between the anchor element and the positioned overlay.
   * @default vars.spacing.xs
   */
  offset?: string;
}

function buildPlacementRule(
  positionArea: string,
  margins: {
    marginBlockStart: string | number;
    marginBlockEnd: string | number;
    marginInlineStart: string | number;
    marginInlineEnd: string | number;
  },
  positionTryFallbacks?: string,
): StyleRule {
  return {
    positionArea,
    ...(positionTryFallbacks ? { positionTryFallbacks } : {}),
    '@supports': {
      '(position-area: block-end)': margins,
    },
  };
}

/**
 * Shared CSS Anchor Positioning placement variants for top-layer overlays
 * (`Popover`, `Menu`).
 *
 * Margins are scoped under `@supports (position-area: block-end)` so fallback
 * centering (`margin: auto`) is preserved when CSS Anchor Positioning is unsupported.
 * Lateral placements (`left*` / `right*`) include `flip-inline, flip-block` fallbacks
 * so side-anchored menus and submenus stay within the viewport.
 */
export function anchorPlacementVariants({
  offset = vars.spacing.xs,
}: AnchorPlacementOptions = {}): Record<AnchorPlacement, StyleRule> {
  const bottomMargins = {
    marginBlockStart: offset,
    marginBlockEnd: 0,
    marginInlineStart: 0,
    marginInlineEnd: 0,
  };
  const topMargins = {
    marginBlockStart: 0,
    marginBlockEnd: offset,
    marginInlineStart: 0,
    marginInlineEnd: 0,
  };
  const leftMargins = {
    marginBlockStart: 0,
    marginBlockEnd: 0,
    marginInlineStart: 0,
    marginInlineEnd: offset,
  };
  const rightMargins = {
    marginBlockStart: 0,
    marginBlockEnd: 0,
    marginInlineStart: offset,
    marginInlineEnd: 0,
  };

  return {
    bottom: buildPlacementRule('block-end center', bottomMargins),
    'bottom-start': buildPlacementRule('block-end span-inline-end', bottomMargins),
    'bottom-end': buildPlacementRule('block-end span-inline-start', bottomMargins),
    top: buildPlacementRule('block-start center', topMargins),
    'top-start': buildPlacementRule('block-start span-inline-end', topMargins),
    'top-end': buildPlacementRule('block-start span-inline-start', topMargins),
    left: buildPlacementRule('inline-start center', leftMargins, 'flip-inline, flip-block'),
    'left-start': buildPlacementRule(
      'inline-start span-block-end',
      leftMargins,
      'flip-inline, flip-block',
    ),
    'left-end': buildPlacementRule(
      'inline-start span-block-start',
      leftMargins,
      'flip-inline, flip-block',
    ),
    right: buildPlacementRule('inline-end center', rightMargins, 'flip-inline, flip-block'),
    'right-start': buildPlacementRule(
      'inline-end span-block-end',
      rightMargins,
      'flip-inline, flip-block',
    ),
    'right-end': buildPlacementRule(
      'inline-end span-block-start',
      rightMargins,
      'flip-inline, flip-block',
    ),
  };
}

import { createThemeContract, recipe, type RecipeVariants, type StyleRule } from '@cumulo/css';

import { vars } from './contract.js';
import { appFrameContract } from './hooks/useAppFrame.js';

const AUTO_RADIUS_SELECTOR = '[class*="-radius-auto-"]';

const concentricContract = createThemeContract(
  {
    radius1: null,
    radius2: null,
    radius3: null,
  },
  'concentric',
);

function withFallback(cssVarRef: string, fallback: string): string {
  return cssVarRef.replace(/\)$/, `, ${fallback})`);
}

function paddingRule(padding: string, parentPadding: string = padding): StyleRule {
  return {
    padding,
    selectors: {
      '& > *': {
        '--parent-padding': parentPadding,
      },
    },
  };
}

function explicitRadiusRule(token: string): StyleRule {
  return {
    borderRadius: token,
    selectors: {
      '& > *': {
        '--parent-radius': token,
        ...concentricContract.$set({
          radius1: 'initial',
          radius2: 'initial',
          radius3: 'initial',
        }),
      },
    },
  };
}

function concentricRadiusExpr(parentAutoToken?: string): string {
  const baseFallback = `var(--parent-radius, ${vars.radius.xl})`;
  const parentRadius = parentAutoToken ? withFallback(parentAutoToken, baseFallback) : baseFallback;
  const parentPadding = 'var(--parent-padding, 0px)';
  return `clamp(min(${parentRadius} * 0.5, ${vars.radius.md}), ${parentRadius} - ${parentPadding}, ${parentRadius})`;
}

/**
 * Shared flex variants for layout primitives (Surface, Stack, Card).
 */
export const flexStyles = recipe(
  {
    layer: 'components',
    variants: {
      flex: {
        1: { flex: 1 },
        auto: { flex: 'auto' },
        initial: { flex: 'initial' },
        none: { flex: 'none' },
      },
    },
  },
  'layout-flex',
);

export type FlexVariants = RecipeVariants<typeof flexStyles>;
export type FlexVariant = FlexVariants['flex'];

/**
 * Shared overflow variants for layout primitives (Surface, Card).
 */
export const overflowStyles = recipe(
  {
    layer: 'components',
    variants: {
      overflow: {
        hidden: { overflow: 'hidden' },
        visible: { overflow: 'visible' },
        auto: { overflow: 'auto' },
        scroll: { overflow: 'scroll' },
      },
    },
  },
  'layout-overflow',
);

export type OverflowVariants = RecipeVariants<typeof overflowStyles>;
export type OverflowVariant = OverflowVariants['overflow'];

/**
 * Shared 4-sided padding scale with CSS variable propagation for nested calculations.
 */
export const paddingStyles = recipe(
  {
    layer: 'components',
    variants: {
      padding: {
        none: paddingRule(vars.spacing.none, '0px'),
        xs: paddingRule(vars.spacing.xs),
        sm: paddingRule(vars.spacing.sm),
        md: paddingRule(vars.spacing.md),
        lg: paddingRule(vars.spacing.lg),
        xl: paddingRule(vars.spacing.xl),
        '2xl': paddingRule(vars.spacing['2xl']),
      },
    },
  },
  'layout-padding',
);

export type PaddingVariants = RecipeVariants<typeof paddingStyles>;
export type PaddingVariant = PaddingVariants['padding'];

/**
 * Shared border-radius scale with concentric nested curve computation.
 *
 * `radius="auto"` computes `clamp(min(R * 0.5, md), R - P, R)` so tight nesting
 * follows exact concentric geometry (`R - P`), generous padding settles softly
 * instead of collapsing to `0px`, sharp parents (`0px`) stay sharp, and nested
 * `auto` surfaces chain cleanly across multiple depths.
 */
export const radiusStyles = recipe(
  {
    layer: 'components',
    variants: {
      radius: {
        none: explicitRadiusRule(vars.radius.none),
        control: explicitRadiusRule(vars.radius.control),
        md: explicitRadiusRule(vars.radius.md),
        lg: explicitRadiusRule(vars.radius.lg),
        xl: explicitRadiusRule(vars.radius.xl),
        '2xl': explicitRadiusRule(vars.radius['2xl']),
        full: explicitRadiusRule(vars.radius.full),
        auto: {
          selectors: {
            [`&:not(${AUTO_RADIUS_SELECTOR} &)`]: {
              ...concentricContract.$set({ radius1: concentricRadiusExpr() }),
              borderRadius: concentricContract.radius1,
            },
            [`${AUTO_RADIUS_SELECTOR} &:not(${AUTO_RADIUS_SELECTOR} ${AUTO_RADIUS_SELECTOR} &)`]: {
              ...concentricContract.$set({
                radius2: concentricRadiusExpr(concentricContract.radius1),
              }),
              borderRadius: concentricContract.radius2,
            },
            [`${AUTO_RADIUS_SELECTOR} ${AUTO_RADIUS_SELECTOR} &:not(${AUTO_RADIUS_SELECTOR} ${AUTO_RADIUS_SELECTOR} ${AUTO_RADIUS_SELECTOR} &)`]:
              {
                ...concentricContract.$set({
                  radius3: concentricRadiusExpr(concentricContract.radius2),
                }),
                borderRadius: concentricContract.radius3,
              },
            [`${AUTO_RADIUS_SELECTOR} ${AUTO_RADIUS_SELECTOR} ${AUTO_RADIUS_SELECTOR} &`]: {
              borderRadius: concentricRadiusExpr(concentricContract.radius3),
            },
          },
        },
      },
    },
  },
  'layout-radius',
);

export type RadiusVariants = RecipeVariants<typeof radiusStyles>;
export type RadiusVariant = RadiusVariants['radius'];

/**
 * Shared gap scale for flex and grid layouts.
 */
export const gapStyles = recipe(
  {
    layer: 'components',
    variants: {
      gap: {
        none: { gap: vars.spacing.none },
        '3xs': { gap: vars.spacing['3xs'] },
        '2xs': { gap: vars.spacing['2xs'] },
        xs: { gap: vars.spacing.xs },
        sm: { gap: vars.spacing.sm },
        md: { gap: vars.spacing.md },
        lg: { gap: vars.spacing.lg },
        xl: { gap: vars.spacing.xl },
        '2xl': { gap: vars.spacing['2xl'] },
      },
    },
  },
  'layout-gap',
);

export type GapVariants = RecipeVariants<typeof gapStyles>;
export type GapVariant = GapVariants['gap'];

/**
 * Shared 1px bottom divider variant for headers, sticky bars, and top navigation.
 */
export const borderBottomStyles = recipe(
  {
    layer: 'components',
    variants: {
      bordered: {
        true: {
          borderBottomWidth: 1,
          borderBottomStyle: 'solid',
          borderBottomColor: vars.surface.border,
        },
        false: {},
      },
    },
  },
  'layout-border-bottom',
);

/**
 * Shared 1px top divider variant for footers and bottom action bars.
 */
export const borderTopStyles = recipe(
  {
    layer: 'components',
    variants: {
      bordered: {
        true: {
          borderTopWidth: 1,
          borderTopStyle: 'solid',
          borderTopColor: vars.surface.border,
        },
        false: {},
      },
    },
  },
  'layout-border-top',
);

/**
 * Shared frosted-glass translucent backdrop variant for sticky headers and top navigation bars.
 */
export const translucentStyles = recipe(
  {
    layer: 'components',
    variants: {
      translucent: {
        true: {
          backgroundColor: `color-mix(in oklch, ${vars.surface.bg.DEFAULT}, transparent 18%)`,
          backdropFilter: 'blur(8px)',
        },
        false: {},
      },
    },
  },
  'layout-translucent',
);

export type TranslucentVariants = RecipeVariants<typeof translucentStyles>;

/**
 * Shared header height presets (including automatic `TopNav.Root` alignment inside `AppFrame.Root`)
 * for `Sidebar.Header` and `SidePanel.Header`.
 */
export const headerHeightStyles = recipe(
  {
    layer: 'components',
    variants: {
      height: {
        auto: {},
        'top-nav': {
          minHeight: vars.size.xl,
          paddingBlock: vars.spacing['2xs'],
          selectors: {
            '[data-app-frame="true"] &': {
              minHeight: `max(${vars.size.sm}, ${appFrameContract.topNavHeight})`,
            },
          },
        },
        sm: { minHeight: vars.size.sm, paddingBlock: vars.spacing['2xs'] },
        md: { minHeight: vars.size.md, paddingBlock: vars.spacing['2xs'] },
        lg: { minHeight: vars.size.lg, paddingBlock: vars.spacing['2xs'] },
        xl: { minHeight: vars.size.xl, paddingBlock: vars.spacing['2xs'] },
      },
    },
  },
  'layout-header-height',
);

export type HeaderHeightVariants = RecipeVariants<typeof headerHeightStyles>;
export type HeaderHeightVariant = HeaderHeightVariants['height'];

/** Semantic landmark HTML element tags for layout shells and regions. */
export type LandmarkTag = 'main' | 'aside' | 'nav' | 'header' | 'footer' | 'section' | 'article';

/** Shared HTML element tags supported by layout primitives (`Stack`, `Container`, `Flow`, `Panel`). */
export type LayoutTag = 'div' | 'span' | 'form' | LandmarkTag;

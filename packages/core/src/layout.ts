import { recipe, type RecipeVariants } from '@cumulo/css';

import { vars } from './contract.js';
import { appFrameContract } from './hooks/useAppFrame.js';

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
        none: {
          padding: vars.spacing.none,
          '--surface-padding': '0px',
          selectors: {
            '& > *': {
              '--parent-padding': '0px',
            },
          },
        },
        xs: {
          padding: vars.spacing.xs,
          '--surface-padding': vars.spacing.xs,
          selectors: {
            '& > *': {
              '--parent-padding': vars.spacing.xs,
            },
          },
        },
        sm: {
          padding: vars.spacing.sm,
          '--surface-padding': vars.spacing.sm,
          selectors: {
            '& > *': {
              '--parent-padding': vars.spacing.sm,
            },
          },
        },
        md: {
          padding: vars.spacing.md,
          '--surface-padding': vars.spacing.md,
          selectors: {
            '& > *': {
              '--parent-padding': vars.spacing.md,
            },
          },
        },
        lg: {
          padding: vars.spacing.lg,
          '--surface-padding': vars.spacing.lg,
          selectors: {
            '& > *': {
              '--parent-padding': vars.spacing.lg,
            },
          },
        },
        xl: {
          padding: vars.spacing.xl,
          '--surface-padding': vars.spacing.xl,
          selectors: {
            '& > *': {
              '--parent-padding': vars.spacing.xl,
            },
          },
        },
        '2xl': {
          padding: vars.spacing['2xl'],
          '--surface-padding': vars.spacing['2xl'],
          selectors: {
            '& > *': {
              '--parent-padding': vars.spacing['2xl'],
            },
          },
        },
      },
    },
  },
  'layout-padding',
);

export type PaddingVariants = RecipeVariants<typeof paddingStyles>;
export type PaddingVariant = PaddingVariants['padding'];

/**
 * Shared border-radius scale with concentric nested curve computation.
 */
export const radiusStyles = recipe(
  {
    layer: 'components',
    variants: {
      radius: {
        none: {
          borderRadius: vars.radius.none,
          '--surface-radius': vars.radius.none,
          selectors: {
            '& > *': {
              '--parent-radius': vars.radius.none,
            },
          },
        },
        control: {
          borderRadius: vars.radius.control,
        },
        md: {
          borderRadius: vars.radius.md,
          '--surface-radius': vars.radius.md,
          selectors: {
            '& > *': {
              '--parent-radius': vars.radius.md,
            },
          },
        },
        lg: {
          borderRadius: vars.radius.lg,
          '--surface-radius': vars.radius.lg,
          selectors: {
            '& > *': {
              '--parent-radius': vars.radius.lg,
            },
          },
        },
        xl: {
          borderRadius: vars.radius.xl,
          '--surface-radius': vars.radius.xl,
          selectors: {
            '& > *': {
              '--parent-radius': vars.radius.xl,
            },
          },
        },
        '2xl': {
          borderRadius: vars.radius['2xl'],
          '--surface-radius': vars.radius['2xl'],
          selectors: {
            '& > *': {
              '--parent-radius': vars.radius['2xl'],
            },
          },
        },
        full: {
          borderRadius: vars.radius.full,
          '--surface-radius': vars.radius.full,
          selectors: {
            '& > *': {
              '--parent-radius': vars.radius.full,
            },
          },
        },
        auto: {
          borderRadius:
            'max(0px, calc(var(--parent-radius, var(--theme-radius-xl)) - var(--parent-padding, 0px)))',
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

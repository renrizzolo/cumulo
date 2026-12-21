import { createThemeContract, recipe, style, type RecipeVariants } from '@cumulo/css';

import { vars } from '../../contract.js';
import { appFrameContract } from '../../hooks/useAppFrame.js';
import {
  borderBottomStyles,
  borderTopStyles,
  flexStyles,
  headerHeightStyles,
  paddingStyles,
} from '../../layout.js';
import type { SurfaceLevel } from '../Surface.js';

export const sidebarContract = createThemeContract(
  {
    width: null,
    collapsedWidth: null,
    floatingMargin: null,
    headerHeight: null,
  },
  'sidebar',
);

export const defaultFloatingMargin = vars.spacing.sm;
// `occupied` tracks the live rendered width (expanded or collapsed) and `gap` the floating
// margin, so overlay offsets need a single rule instead of one per variant/state combination.
const sidebarInternalContract = createThemeContract({ top: null, occupied: null, gap: null }, 'sb');

export const sidebarRecipe = recipe(
  {
    layer: 'components',
    base: {
      display: 'flex',
      flexDirection: 'column',
      boxSizing: 'border-box',
      flexShrink: 0,
      zIndex: `calc(${vars.z.sticky} - 5)`,
      backgroundColor: vars.surface.bg.DEFAULT,
      color: vars.surface.fg,
      ...sidebarContract.$set({
        width: '270px',
        collapsedWidth: vars.size.xl,
        floatingMargin: defaultFloatingMargin,
        headerHeight: vars.size.sm,
      }),
      ...sidebarInternalContract.$set({
        occupied: sidebarContract.width,
        gap: '0px',
      }),
      width: sidebarInternalContract.occupied,
      overflowX: 'hidden',
      overflowY: 'auto',
      transition: `width ${vars.duration.normal} ${vars.ease.snap}, margin ${vars.duration.normal} ${vars.ease.snap}, box-shadow ${vars.duration.normal} ${vars.ease.snap}`,
      ':focus': {
        outline: 'none',
      },
      '@media': {
        '(prefers-reduced-motion: reduce)': {
          transition: 'none',
        },
      },
      selectors: {
        '& *': {
          '@media': {
            '(prefers-reduced-motion: reduce)': {
              transition: 'none',
            },
          },
        },
        '&[data-resizable="true"]:not([data-visually-collapsed="true"])': {
          overflow: 'visible',
        },
        '&[data-resizing="true"]': {
          transition: 'none',
        },
        '&[data-visually-collapsed="true"]': {
          ...sidebarInternalContract.$set({
            occupied: sidebarContract.collapsedWidth,
          }),
        },
        '&[data-collapsed="true"]:not([data-visually-collapsed="true"])': {
          zIndex: vars.z.overlay,
        },
        '&[data-visually-collapsed="true"][data-zero-collapsed-width="true"]': {
          borderRightColor: 'transparent',
          borderLeftColor: 'transparent',
        },
        '&[data-zero-collapsed-width="true"][data-visually-collapsed="true"][data-hover-behavior="expand"]::before':
          {
            content: '""',
            position: 'absolute',
            top: 0,
            bottom: 0,
            width: '16px',
            left: 0,
            cursor: 'pointer',
            zIndex: vars.z.popover,
          },
        '[data-app-frame="true"] > &': {
          ...sidebarInternalContract.$set({
            top: appFrameContract.topOffset,
          }),
          gridArea: 'sidebar',
          alignSelf: 'start',
          position: 'sticky',
          top: sidebarInternalContract.top,
          bottom: 'auto',
          left: 'auto',
          right: 'auto',
          height: `calc(${appFrameContract.viewportHeight} - ${sidebarInternalContract.top})`,
        },
        '[data-app-frame="true"][data-layout="sidebar"] > &': {
          ...sidebarInternalContract.$set({
            top: appFrameContract.bannerHeight,
          }),
        },
        '[data-app-frame="true"] > &[data-variant="floating"]': {
          top: `calc(${sidebarInternalContract.top} + ${sidebarContract.floatingMargin})`,
          height: `calc(${appFrameContract.viewportHeight} - ${sidebarInternalContract.top} - (${sidebarContract.floatingMargin} * 2))`,
        },
        '[data-app-frame="true"][data-contained="true"] > &': {
          position: 'relative',
          top: 'auto',
          alignSelf: 'stretch',
          height: 'auto',
          minHeight: 0,
        },
        '[data-app-frame="true"][data-contained="true"] > &[data-variant="floating"]': {
          top: 'auto',
          height: `calc(100% - (${sidebarContract.floatingMargin} * 2))`,
        },
        '[data-app-frame="true"] > &[data-type="overlay"]': {
          minWidth: 0,
          marginInlineEnd: `calc(-1 * (${sidebarInternalContract.occupied} + ${sidebarInternalContract.gap}))`,
        },
      },
    },
    variants: {
      type: {
        push: {
          position: 'relative',
        },
        overlay: {
          position: 'absolute',
          top: 0,
          bottom: 0,
          zIndex: vars.z.overlay,
          boxShadow: vars.shadow['2'],
        },
      },
      variant: {
        docked: {},
        inset: {
          selectors: {
            '& [data-part="panel"], & [data-part="sidebar-body"], & [data-part="sidebar-header"], & [data-part="sidebar-footer"]':
              {
                paddingInline: 0,
              },
          },
        },
        floating: {
          ...sidebarInternalContract.$set({ gap: sidebarContract.floatingMargin }),
          height: `calc(100% - (${sidebarContract.floatingMargin} * 2))`,
          margin: sidebarContract.floatingMargin,
          borderRadius: vars.radius.xl,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: vars.surface.border,
          boxShadow: vars.surface.shadow,
        },
      },
      position: {
        left: {},
        right: {
          selectors: {
            '&[data-zero-collapsed-width="true"][data-visually-collapsed="true"][data-hover-behavior="expand"]::before':
              {
                left: 'auto',
                right: 0,
              },
          },
        },
      },
      bordered: {
        true: {},
        false: {},
      },
    },
    compoundVariants: [
      {
        variants: { type: 'overlay', position: 'left' },
        style: {
          left: 0,
        },
      },
      {
        variants: { type: 'overlay', position: 'right' },
        style: {
          right: 0,
        },
      },
      {
        variants: { variant: 'docked', position: 'left', bordered: true },
        style: {
          borderRightWidth: 1,
          borderRightStyle: 'solid',
          borderRightColor: vars.surface.border,
        },
      },
      {
        variants: { variant: 'docked', position: 'right', bordered: true },
        style: {
          borderLeftWidth: 1,
          borderLeftStyle: 'solid',
          borderLeftColor: vars.surface.border,
        },
      },
      {
        variants: { variant: 'inset', position: 'left', bordered: true },
        style: {
          borderRightWidth: 1,
          borderRightStyle: 'solid',
          borderRightColor: 'transparent',
        },
      },
      {
        variants: { variant: 'inset', position: 'right', bordered: true },
        style: {
          borderLeftWidth: 1,
          borderLeftStyle: 'solid',
          borderLeftColor: 'transparent',
        },
      },
    ],
    defaultVariants: {
      type: 'push',
      variant: 'docked',
      position: 'left',
      bordered: true,
    },
  },
  'sidebar',
);

export type SidebarVariants = RecipeVariants<typeof sidebarRecipe>;
export type SidebarType = NonNullable<SidebarVariants['type']>;
export type SidebarVariant = NonNullable<SidebarVariants['variant']>;
export type SidebarPosition = NonNullable<SidebarVariants['position']>;
export type SidebarHoverBehavior = 'expand' | 'tooltip' | 'none';
export type SidebarLevel = SurfaceLevel;

export const overlaySpacerStyle = style(
  {
    flexShrink: 0,
    selectors: {
      '[data-app-frame="true"] > &': {
        gridArea: 'sidebar',
      },
    },
  },
  { layer: 'components' },
);

export const toggleIconStyle = style(
  {
    width: '18px',
    height: '18px',
  },
  { layer: 'components' },
);

const collapsedHeaderSelector = '[data-visually-collapsed="true"] &';

export const sidebarHeaderRecipe = recipe(
  {
    layer: 'components',
    extend: [paddingStyles, borderBottomStyles, headerHeightStyles],
    base: {
      boxSizing: 'border-box',
      minHeight: sidebarContract.headerHeight,
    },
    compoundVariants: [
      {
        variants: { padding: 'none' },
        style: { paddingBlock: 0 },
      },
    ],
    defaultVariants: {
      bordered: false,
      height: 'auto',
    },
  },
  'sidebar-header',
);

export type SidebarHeaderVariants = RecipeVariants<typeof sidebarHeaderRecipe>;

export const sidebarHeaderTitleStyle = style(
  {
    display: 'flex',
    alignItems: 'center',
    opacity: 1,
    flex: 1,
    minWidth: 0,
    marginRight: vars.spacing.xs,
    whiteSpace: 'nowrap',
    transition: `opacity ${vars.duration.fast} ${vars.ease.default}, margin-right ${vars.duration.normal} ${vars.ease.default}`,
    selectors: {
      '& > *': {
        flexShrink: 0,
        whiteSpace: 'nowrap',
      },
      [collapsedHeaderSelector]: {
        opacity: 0,
        width: 0,
        flex: 0,
        marginRight: 0,
        pointerEvents: 'none',
        textOverflow: 'clip',
        // Delay layout collapse until after opacity fade completes
        transition: `opacity ${vars.duration.fast} ${vars.ease.default}, width 0s linear ${vars.duration.fast}, flex 0s linear ${vars.duration.fast}, margin-right 0s linear ${vars.duration.fast}`,
      },
    },
  },
  { layer: 'components' },
);

export const sidebarHeaderTitleCollapsedStyle = style(
  {
    display: 'none',
    alignItems: 'center',
    minWidth: 0,
    selectors: {
      [collapsedHeaderSelector]: {
        display: 'inline-flex',
      },
    },
  },
  { layer: 'components' },
);

export const sidebarHeaderActionsStyle = style(
  {
    marginLeft: 'auto',
  },
  { layer: 'components' },
);

export const sidebarFooterRecipe = recipe(
  {
    layer: 'components',
    extend: [paddingStyles, borderTopStyles],
    base: {
      minWidth: 0,
      boxSizing: 'border-box',
      overflow: 'hidden',
      whiteSpace: 'nowrap',
      transition: `opacity ${vars.duration.fast} ${vars.ease.default}, max-height ${vars.duration.normal} ${vars.ease.default}`,
      selectors: {
        [collapsedHeaderSelector]: {
          opacity: 0,
          maxHeight: 0,
          paddingBlock: 0,
          borderTopWidth: 0,
          pointerEvents: 'none',
          transition: `opacity ${vars.duration.fast} ${vars.ease.default}, max-height 0s linear ${vars.duration.fast}`,
        },
      },
    },
    defaultVariants: {
      bordered: false,
    },
  },
  'sidebar-footer',
);

export type SidebarFooterVariants = RecipeVariants<typeof sidebarFooterRecipe>;

export const sidebarFooterContentStyle = style(
  {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'inherit',
    width: '100%',
    flex: 1,
    minWidth: 0,
    gap: vars.spacing.xs,
    selectors: {
      '& > *': {
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      },
    },
  },
  { layer: 'components' },
);

const noShrinkNoWrap: { flexShrink: number; whiteSpace: 'nowrap' } = {
  flexShrink: 0,
  whiteSpace: 'nowrap',
};

export const sidebarContentRecipe = recipe(
  {
    layer: 'components',
    extend: [flexStyles],
    base: {
      display: 'flex',
      flexDirection: 'column',
      boxSizing: 'border-box',
      minWidth: 0,
      minHeight: 0,
    },
    variants: {
      collapseBehavior: {
        none: {},
        clip: {
          whiteSpace: 'nowrap',
          selectors: {
            '& > *': noShrinkNoWrap,
          },
        },
        fade: {
          whiteSpace: 'nowrap',
          transition: `opacity ${vars.duration.fast} ${vars.ease.default}`,
          selectors: {
            '& > *': noShrinkNoWrap,
            [collapsedHeaderSelector]: {
              opacity: 0,
              pointerEvents: 'none',
            },
          },
        },
        collapse: {
          whiteSpace: 'nowrap',
          transition: `opacity ${vars.duration.fast} ${vars.ease.default}`,
          selectors: {
            '& > *': noShrinkNoWrap,
            [collapsedHeaderSelector]: {
              opacity: 0,
              pointerEvents: 'none',
              maxHeight: 0,
              transition: `opacity ${vars.duration.fast} ${vars.ease.default}, max-height 0s linear ${vars.duration.fast}`,
            },
          },
        },
      },
    },
    defaultVariants: {
      collapseBehavior: 'clip',
    },
  },
  'sidebar-content',
);

export type SidebarContentVariants = RecipeVariants<typeof sidebarContentRecipe>;

export const sidebarHoverZoneRecipe = recipe(
  {
    layer: 'components',
    base: {
      boxSizing: 'border-box',
      zIndex: `calc(${vars.z.overlay} - 5)`,
    },
    variants: {
      variant: {
        edge: {
          position: 'fixed',
          top: 0,
          bottom: 0,
        },
        gutter: {
          height: '100%',
        },
        inline: {},
      },
      position: {
        left: {
          left: 0,
        },
        right: {
          right: 0,
        },
      },
    },
    defaultVariants: {
      variant: 'edge',
      position: 'left',
    },
  },
  'sidebar-hover-zone',
);

export type SidebarHoverZoneVariants = RecipeVariants<typeof sidebarHoverZoneRecipe>;

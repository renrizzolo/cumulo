import { recipe, cx, createThemeContract, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { flexStyles, paddingStyles, type LayoutTag } from '../layout.js';

export const panelContract = createThemeContract(
  {
    dividerColor: null,
  },
  'panel',
);

const panelRecipe = recipe(
  {
    layer: 'components',
    extend: [flexStyles, paddingStyles],
    responsiveVariants: ['direction', 'padding', 'divider'],
    base: {
      display: 'flex',
      boxSizing: 'border-box',
      ...panelContract.$set({
        dividerColor: vars.surface.border,
      }),
    },
    variants: {
      direction: {
        column: {
          flexDirection: 'column',
        },
        row: {
          flexDirection: 'row',
        },
      },
      width: {
        full: {
          width: '100%',
        },
      },
      scrollbar: {
        none: {},
        default: {
          minHeight: 0,
          minWidth: 0,
        },
        thin: {
          minHeight: 0,
          minWidth: 0,
          scrollbarWidth: 'thin',
          scrollbarColor: `${vars.surface.border} transparent`,
        },
      },
      scroll: {
        x: { overflowX: 'auto', overflowY: 'clip' },
        y: { overflowY: 'auto', overflowX: 'clip' },
        both: { overflow: 'auto' },
      },
      divider: {
        true: {
          borderWidth: 1,
          borderColor: panelContract.dividerColor,
          borderStyle: 'solid',
        },
        false: {
          borderWidth: 0,
        },
        all: {
          borderWidth: 1,
          borderColor: panelContract.dividerColor,
          borderStyle: 'solid',
        },
        top: {
          borderTopWidth: 1,
          borderTopColor: panelContract.dividerColor,
          borderTopStyle: 'solid',
        },
        bottom: {
          borderBottomWidth: 1,
          borderBottomColor: panelContract.dividerColor,
          borderBottomStyle: 'solid',
        },
        left: {
          borderLeftWidth: 1,
          borderLeftColor: panelContract.dividerColor,
          borderLeftStyle: 'solid',
        },
        right: {
          borderRightWidth: 1,
          borderRightColor: panelContract.dividerColor,
          borderRightStyle: 'solid',
        },
        x: {
          borderLeftWidth: 1,
          borderLeftColor: panelContract.dividerColor,
          borderLeftStyle: 'solid',
          borderRightWidth: 1,
          borderRightColor: panelContract.dividerColor,
          borderRightStyle: 'solid',
        },
        y: {
          borderTopWidth: 1,
          borderTopColor: panelContract.dividerColor,
          borderTopStyle: 'solid',
          borderBottomWidth: 1,
          borderBottomColor: panelContract.dividerColor,
          borderBottomStyle: 'solid',
        },
      },
      dividerTop: {
        true: {
          borderTopWidth: 1,
          borderTopColor: panelContract.dividerColor,
          borderTopStyle: 'solid',
        },
      },
      dividerBottom: {
        true: {
          borderBottomWidth: 1,
          borderBottomColor: panelContract.dividerColor,
          borderBottomStyle: 'solid',
        },
      },
      dividerLeft: {
        true: {
          borderLeftWidth: 1,
          borderLeftColor: panelContract.dividerColor,
          borderLeftStyle: 'solid',
        },
      },
      dividerRight: {
        true: {
          borderRightWidth: 1,
          borderRightColor: panelContract.dividerColor,
          borderRightStyle: 'solid',
        },
      },
    },
    defaultVariants: {
      direction: 'column',
      scrollbar: 'none',
      divider: false,
    },
  },
  'panel',
);

export type PanelVariants = RecipeVariants<typeof panelRecipe>;

export type PanelScrollbar = NonNullable<PanelVariants['scrollbar']>;
export type PanelScroll = NonNullable<PanelVariants['scroll']>;
export type PanelDividerSide = 'top' | 'bottom' | 'left' | 'right';
export type PanelDividerProp = PanelVariants['divider'] | PanelDividerSide[];
export type PanelTag = Exclude<LayoutTag, 'span' | 'form'>;

export interface PanelProps extends ElementProps<HTMLElement> {
  /**
   * Toggles 1px border dividers along specific edge(s).
   * Can be boolean (`true` for all sides), a side string (`'bottom'`, `'top'`, `'left'`, `'right'`, `'x'`, `'y'`, `'all'`),
   * a responsive breakpoint object, or an array of sides (`['bottom', 'right']`).
   */
  divider?: PanelDividerProp;
  /**
   * Scrollbar and overflow variant.
   * - `'none'`: no overflow container (content flows naturally).
   * - `'default'`: scrollable viewport using native browser scrollbars without custom styling.
   * - `'thin'`: scrollable viewport with thin, theme-colored scrollbars.
   * @default 'none'
   */
  scrollbar?: PanelScrollbar;
  /**
   * Axis that scrolls when `scrollbar` is `'default'` or `'thin'`. Ignored when `scrollbar` is `'none'`.
   * - `'y'`: vertical scrolling.
   * - `'x'`: horizontal scrolling.
   * - `'both'`: scroll in both directions.
   * @default 'y'
   */
  scroll?: PanelScroll;
  /**
   * Flex layout direction. Supports responsive breakpoint objects.
   * @default 'column'
   */
  direction?: PanelVariants['direction'];
  /**
   * Flex distribution variant.
   */
  flex?: PanelVariants['flex'];
  /**
   * Width variant.
   */
  width?: PanelVariants['width'];
  /**
   * Padding variant scale. Supports responsive breakpoint objects.
   */
  padding?: PanelVariants['padding'];
  /**
   * Semantic HTML tag.
   * @default 'div'
   */
  as?: PanelTag;
  children?: React.ReactNode;
}

export type PanelBodyScrollbar = Exclude<PanelScrollbar, 'none'>;

/** Shared props for scrollable body subcomponents (`Sidebar.Body`, `SidePanel.Body`). */
export interface PanelBodyProps extends ElementProps<HTMLDivElement>, Pick<PanelProps, 'padding'> {
  /**
   * Scrollbar style.
   * @default 'thin'
   */
  scrollbar?: PanelBodyScrollbar;
  children?: React.ReactNode;
}

export function Panel({
  as: Component = 'div',
  divider,
  scrollbar = 'none',
  scroll = 'y',
  direction = 'column',
  flex,
  padding,
  className,
  width,
  children,
  ref,
  ...props
}: PanelProps): React.JSX.Element {
  const isArray = Array.isArray(divider);
  const singleDivider = !isArray && divider !== undefined ? divider : undefined;

  const classes = panelRecipe({
    direction,
    scrollbar,
    scroll: scrollbar === 'none' ? undefined : scroll,
    flex,
    padding,
    width,
    divider: singleDivider,
    dividerTop: isArray && divider.includes('top') ? true : undefined,
    dividerBottom: isArray && divider.includes('bottom') ? true : undefined,
    dividerLeft: isArray && divider.includes('left') ? true : undefined,
    dividerRight: isArray && divider.includes('right') ? true : undefined,
  });

  return React.createElement(
    Component,
    {
      ref,
      'data-part': 'panel',
      className: cx(classes, className),
      ...props,
    },
    children,
  );
}

Panel.displayName = 'Panel';

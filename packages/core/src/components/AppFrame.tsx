'use client';

import { cx, recipe, style, type RecipeVariants } from '@cumulo/css';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useSyncExternalStore } from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import {
  AppFrameContext,
  appFrameContract,
  AppFrameMainScopeContext,
  AppFrameSkipLinksContext,
  createSharedResizeObserver,
  createSkipLinksStore,
  SKIP_LINK_ORDER,
  useAppFrame,
  useRegisterSkipLink,
  useSyncSlotHeight,
  type AppFrameBreakpoint,
  type AppFrameContextValue,
  type AppFrameHeight,
  type AppFrameLayout,
  type AppFrameSlot,
  type SkipLinkEntry,
  type SkipLinksStore,
  type SkipLinkTargetProps,
  type UseRegisterSkipLinkOptions,
} from '../hooks/useAppFrame.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { borderBottomStyles, paddingStyles, translucentStyles } from '../layout.js';
import * as Card from './Card.js';
import { Link } from './Link.js';
import * as List from './List.js';
import * as Sidebar from './Sidebar.js';
import { useHasScopedSidebarProvider, useSidebar, type SidebarHoverBehavior } from './Sidebar.js';
import { Text } from './Text.js';

/* -------------------------------------------------------------------------------------------------
 * AppFrame.Root
 * -----------------------------------------------------------------------------------------------*/

const appFrameRecipe = recipe(
  {
    layer: 'components',
    base: {
      display: 'grid',
      gridTemplateRows: 'auto auto minmax(0, 1fr) auto',
      gridTemplateColumns: 'auto minmax(0, 1fr) auto auto',
      width: '100%',
      boxSizing: 'border-box',
      position: 'relative',
      backgroundColor: vars.surface.bg.DEFAULT,
      color: vars.surface.fg,
      ...appFrameContract.$set({
        bannerHeight: '0px',
        topNavHeight: '0px',
        topOffset: `calc(${appFrameContract.bannerHeight} + ${appFrameContract.topNavHeight})`,
        viewportHeight: '100dvh',
      }),
      // Static first-paint estimates (SSR / pre-hydration) so sticky offsets don't jump.
      // `useSyncSlotHeight` overrides them with measured heights as inline custom properties.
      selectors: {
        '&:has(> [data-part="app-frame-banner"])': {
          ...appFrameContract.$set({
            bannerHeight: vars.size.md,
          }),
        },
        '&:has(> [data-part="top-nav"]:not([data-sticky="false"]))': {
          ...appFrameContract.$set({
            topNavHeight: vars.size.xl,
          }),
        },
      },
    },
    variants: {
      layout: {
        'top-nav': {
          gridTemplateAreas: `
            "banner banner banner banner"
            "top-nav top-nav top-nav aside"
            "sidebar main panel aside"
            "footer footer footer footer"
          `,
        },
        sidebar: {
          gridTemplateAreas: `
            "banner banner banner banner"
            "sidebar top-nav top-nav aside"
            "sidebar main panel aside"
            "footer footer footer footer"
          `,
        },
      },
      height: {
        auto: {
          minHeight: '100dvh',
          ...appFrameContract.$set({
            viewportHeight: '100dvh',
          }),
        },
        screen: {
          height: '100dvh',
          overflow: 'hidden',
          ...appFrameContract.$set({
            viewportHeight: '100dvh',
          }),
        },
        full: {
          height: '100%',
          overflow: 'hidden',
          containerType: 'size',
          ...appFrameContract.$set({
            viewportHeight: '100cqh',
          }),
        },
      },
    },
    defaultVariants: {
      layout: 'top-nav',
      height: 'auto',
    },
  },
  'app-frame',
);

type AppFrameVariants = RecipeVariants<typeof appFrameRecipe>;

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function hasOpenModalDialog(): boolean {
  if (typeof document === 'undefined') return false;
  return document.querySelector('dialog[open]') !== null;
}

interface SidebarShortcutListenerProps {
  enabled: boolean;
  canToggle?: () => boolean;
}

function SidebarShortcutListener({ enabled, canToggle }: SidebarShortcutListenerProps): null {
  const { toggleCollapsed } = useSidebar();

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.altKey || event.shiftKey) return;
      if (!(event.ctrlKey || event.metaKey) || event.key !== '[') return;
      if (isEditableTarget(event.target) || isEditableTarget(document.activeElement)) return;
      if (hasOpenModalDialog()) return;
      if (canToggle && !canToggle()) return;

      event.preventDefault();
      toggleCollapsed();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canToggle, enabled, toggleCollapsed]);

  return null;
}

interface AppFrameProps extends ElementProps<HTMLDivElement> {
  /**
   * Grid arrangement of top navigation and sidebar:
   * - `'top-nav'`: Top navigation spans across sidebar, main, and content panel (with optional full-height `aside` on the trailing edge).
   * - `'sidebar'`: Sidebar spans full height beside top navigation and main content.
   * @default 'top-nav'
   */
  layout?: AppFrameLayout;
  /**
   * Vertical sizing and scrolling mode. All three modes preserve `position: sticky` for layout slots and page content:
   * - `'auto'`: Grows with content (minimum `100dvh`) so the document itself scrolls and sticky slots pin to the viewport.
   * - `'screen'`: Locks the frame to `100dvh` with vertical scrolling on the frame itself.
   * - `'full'`: Fills the parent's height (`100%`) with container-scoped scrolling and sticky heights (`100cqh`). Use when embedding the frame inside a sized box.
   * @default 'auto'
   */
  height?: AppFrameHeight;
  /**
   * Minimum width in pixels reserved for `AppFrame.Main` when clamping `PanelSplitter` drags on `Sidebar` and `SidePanel`.
   * @default 320
   */
  mainMinWidth?: number;
  /**
   * Controlled collapsed state for the frame's `Sidebar`.
   */
  sidebarCollapsed?: boolean;
  /**
   * Initial uncontrolled collapsed state for the frame's `Sidebar`.
   */
  defaultSidebarCollapsed?: boolean;
  /**
   * Callback fired when the frame's `Sidebar` collapsed state changes.
   */
  onSidebarCollapsedChange?: (collapsed: boolean) => void;
  /**
   * Hover behavior for the frame's `Sidebar` when collapsed.
   */
  sidebarHoverBehaviour?: SidebarHoverBehavior;
  /**
   * Leave delay in milliseconds for the frame's `Sidebar` hover expansion.
   */
  sidebarHoverLeaveDelay?: number;
  /**
   * Breakpoint token or pixel width below which the frame's `Sidebar` automatically collapses into overlay mode.
   */
  sidebarCollapseBelow?: AppFrameBreakpoint;
  /**
   * Enables the `Ctrl+[` (or `Cmd+[`) keyboard shortcut to toggle the frame's `Sidebar`.
   * Automatically ignored inside text inputs and while modal `<dialog>` elements are open.
   * @default false
   */
  sidebarShortcut?: boolean;
  /**
   * Optional guard evaluated before toggling the sidebar via `sidebarShortcut`.
   */
  canToggleSidebarWithShortcut?: () => boolean;
  /**
   * Renders a visually-hidden-until-focused skip links bar allowing keyboard users to jump directly to mounted layout regions.
   * @default false
   */
  skipLinks?: boolean;
  /**
   * Heading and accessible label for the skip links navigation bar.
   * @default 'Skip to'
   */
  skipLinksLabel?: string;
  children?: React.ReactNode;
}

/**
 * Top-level CSS Grid application shell. Coordinates sticky positioning, offsets, responsive
 * container sizing, keyboard shortcuts, skip links, and `PanelSplitter` space sharing across
 * `AppFrame.Banner`, `TopNav.Root`, `Sidebar.Root`, `AppFrame.Main`, `AppFrame.StickyHeader`,
 * and `SidePanel.Root` (`slot="panel"` and `slot="aside"`).
 */
function AppFrameRoot({
  layout = 'top-nav',
  height = 'auto',
  mainMinWidth = 320,
  sidebarCollapsed,
  defaultSidebarCollapsed,
  onSidebarCollapsedChange,
  sidebarHoverBehaviour,
  sidebarHoverLeaveDelay,
  sidebarCollapseBelow,
  sidebarShortcut = false,
  canToggleSidebarWithShortcut,
  skipLinks = false,
  skipLinksLabel = 'Skip to',
  className,
  children,
  ref,
  ...props
}: AppFrameProps): React.JSX.Element {
  const hasSameScopeSidebarProvider = useHasScopedSidebarProvider();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const mergedRef = useMergeRefs(ref, rootRef);

  const skipLinksStore = useMemo(
    (): SkipLinksStore | null => (skipLinks ? createSkipLinksStore() : null),
    [skipLinks],
  );

  const [resizeObserver] = useState(createSharedResizeObserver);

  const contextValue = useMemo(
    (): AppFrameContextValue => ({
      layout,
      height,
      mainMinWidth,
      frameRef: rootRef,
      resizeObserver,
    }),
    [height, layout, mainMinWidth, resizeObserver],
  );

  const hasSidebarProps =
    sidebarCollapsed !== undefined ||
    defaultSidebarCollapsed !== undefined ||
    onSidebarCollapsedChange !== undefined ||
    sidebarHoverBehaviour !== undefined ||
    sidebarHoverLeaveDelay !== undefined ||
    sidebarCollapseBelow !== undefined;

  const shouldWrapSidebarProvider = !hasSameScopeSidebarProvider || hasSidebarProps;

  const frameContent = (
    <div
      ref={mergedRef}
      data-app-frame="true"
      data-layout={layout}
      data-height={height}
      data-contained={height !== 'auto' ? 'true' : undefined}
      className={cx(appFrameRecipe({ layout, height }), className)}
      {...props}
    >
      {skipLinksStore && <AppFrameSkipLinks store={skipLinksStore} label={skipLinksLabel} />}
      {sidebarShortcut && (
        <SidebarShortcutListener
          enabled={sidebarShortcut}
          canToggle={canToggleSidebarWithShortcut}
        />
      )}
      {children}
    </div>
  );

  return (
    <AppFrameContext value={contextValue}>
      <AppFrameSkipLinksContext value={skipLinksStore}>
        {shouldWrapSidebarProvider ? (
          <Sidebar.Provider
            collapsed={sidebarCollapsed}
            defaultCollapsed={defaultSidebarCollapsed}
            onCollapsedChange={onSidebarCollapsedChange}
            hoverBehaviour={sidebarHoverBehaviour}
            hoverLeaveDelay={sidebarHoverLeaveDelay}
            collapseBelow={sidebarCollapseBelow}
          >
            {frameContent}
          </Sidebar.Provider>
        ) : (
          frameContent
        )}
      </AppFrameSkipLinksContext>
    </AppFrameContext>
  );
}

AppFrameRoot.displayName = 'AppFrame.Root';

/** -------------------------------------------------------------------------------------------------
 * @internal
 * AppFrameSkipLinks
 * ------------------------------------------------------------------------------------------------- */

const skipLinksNavStyle = style(
  {
    position: 'fixed',
    top: vars.spacing.xs,
    insetInlineStart: vars.spacing.xs,
    zIndex: vars.z.skip.link,
    opacity: 0,
    pointerEvents: 'none',
    transform: 'translateY(-120%)',
    transition: `opacity ${vars.duration.fast} ${vars.ease.default}, transform ${vars.duration.fast} ${vars.ease.default}`,
    '@media': {
      '(prefers-reduced-motion: reduce)': {
        transition: 'none',
      },
    },
    ':focus-within': {
      opacity: 1,
      pointerEvents: 'auto',
      transform: 'translateY(0)',
    },
  },
  { prefix: 'app-frame-skip-links', layer: 'components' },
);

interface AppFrameSkipLinksProps {
  store: SkipLinksStore;
  label: string;
}

function AppFrameSkipLinks({ store, label }: AppFrameSkipLinksProps): React.JSX.Element | null {
  const entries = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  if (entries.length === 0) {
    return null;
  }

  return (
    <Card.Root gap="md" as="nav" aria-label={label} className={skipLinksNavStyle.className}>
      <Text>{label}</Text>
      <List.Root gap="2xs">
        {entries.map((entry) => (
          <List.Item key={entry.id}>
            <Link
              variant="subtle"
              href={`#${entry.id}`}
              onClick={() => {
                const target = document.getElementById(entry.id);
                if (target instanceof HTMLElement) {
                  target.focus();
                }
              }}
            >
              {entry.label}
            </Link>
          </List.Item>
        ))}
      </List.Root>
    </Card.Root>
  );
}

/* -------------------------------------------------------------------------------------------------
 * AppFrame.Banner
 * -----------------------------------------------------------------------------------------------*/

const appFrameBannerStyle = style(
  {
    gridArea: 'banner',
    position: 'sticky',
    top: 0,
    zIndex: vars.z.banner,
    width: '100%',
    boxSizing: 'border-box',
    ':focus': {
      outline: 'none',
    },
    selectors: {
      '[data-app-frame="true"][data-contained="true"] > &': {
        position: 'relative',
        top: 'auto',
      },
    },
  },
  { prefix: 'app-frame-banner', layer: 'components' },
);

interface AppFrameBannerProps extends ElementProps<HTMLDivElement>, SkipLinkTargetProps {
  children?: React.ReactNode;
}

/**
 * Full-width sticky banner region displayed at the very top of `AppFrame.Root` above `TopNav`,
 * `Sidebar`, `Main`, and `SidePanel`. Automatically measures its height and updates `AppFrame`
 * sticky offsets.
 */
function AppFrameBanner({
  skipLinkLabel = 'Banner',
  id: providedId,
  className,
  children,
  ref,
  ...props
}: AppFrameBannerProps): React.JSX.Element {
  const generatedId = useId();
  const id = providedId ?? `app-frame-banner-${generatedId}`;
  const heightRef = useSyncSlotHeight<HTMLDivElement>(appFrameContract.bannerHeight);
  const mergedRef = useMergeRefs(ref, heightRef);

  const isSkipTarget = useRegisterSkipLink({
    id,
    label: skipLinkLabel,
    order: SKIP_LINK_ORDER.banner,
  });

  return (
    <div
      ref={mergedRef}
      id={id}
      tabIndex={props.tabIndex ?? (isSkipTarget ? -1 : undefined)}
      data-part="app-frame-banner"
      className={cx(appFrameBannerStyle.className, className)}
      {...props}
    >
      {children}
    </div>
  );
}

AppFrameBanner.displayName = 'AppFrame.Banner';

/* -------------------------------------------------------------------------------------------------
 * AppFrame.Main
 * -----------------------------------------------------------------------------------------------*/

const appFrameMainRecipe = recipe(
  {
    layer: 'components',
    base: {
      gridArea: 'main',
      display: 'flex',
      flexDirection: 'column',
      flex: 1,
      minWidth: 0,
      position: 'relative',
      ':focus': {
        outline: 'none',
      },
      selectors: {
        '[data-app-frame="true"][data-contained="true"] > &': {
          overflowY: 'auto',
          overflowX: 'hidden',
          minHeight: 0,
          ...appFrameContract.$set({
            topOffset: '0px',
          }),
        },
        '[data-app-frame="true"][data-contained="true"] > & > *': {
          flexShrink: 0,
        },
      },
    },
    variants: {
      scrollbar: {
        default: {},
        thin: {
          scrollbarWidth: 'thin',
          scrollbarColor: `${vars.surface.border} transparent`,
        },
      },
    },
    defaultVariants: {
      scrollbar: 'default',
    },
  },
  'app-frame-main',
);

type AppFrameMainVariants = RecipeVariants<typeof appFrameMainRecipe>;

interface AppFrameMainProps extends ElementProps<HTMLElement>, SkipLinkTargetProps {
  /**
   * Element to render. Defaults to `main`; use `div` when a descendant already provides the
   * page's `<main>` landmark.
   * @default 'main'
   */
  as?: 'main' | 'div' | 'section';
  /**
   * Scrollbar style when `AppFrame.Root` uses contained scrolling (`height="full"` or `height="screen"`).
   * @default 'default'
   */
  scrollbar?: AppFrameMainVariants['scrollbar'];
  children?: React.ReactNode;
}

/**
 * Primary flexible content region in `AppFrame.Root`. Flows naturally so page-level scrolling
 * and `position: sticky` descendants (such as `AppFrame.StickyHeader`) work seamlessly.
 */
function AppFrameMain({
  as: Component = 'main',
  scrollbar = 'default',
  skipLinkLabel = 'Main content',
  id: providedId,
  className,
  children,
  ref,
  ...props
}: AppFrameMainProps): React.JSX.Element {
  const generatedId = useId();
  const id = providedId ?? `app-frame-main-${generatedId}`;

  const isSkipTarget = useRegisterSkipLink({
    id,
    label: skipLinkLabel,
    order: SKIP_LINK_ORDER.main,
  });

  return React.createElement(
    Component,
    {
      ref,
      id,
      tabIndex: props.tabIndex ?? (isSkipTarget ? -1 : undefined),
      'data-part': 'app-frame-main',
      className: cx(appFrameMainRecipe({ scrollbar }), className),
      ...props,
    },
    <AppFrameMainScopeContext value={id}>
      <AppFrameSkipLinksContext value={null}>{children}</AppFrameSkipLinksContext>
    </AppFrameMainScopeContext>,
  );
}

AppFrameMain.displayName = 'AppFrame.Main';

/* -------------------------------------------------------------------------------------------------
 * AppFrame.StickyHeader
 * -----------------------------------------------------------------------------------------------*/

const appFrameStickyHeaderRecipe = recipe(
  {
    layer: 'components',
    extend: [paddingStyles, borderBottomStyles, translucentStyles],
    base: {
      position: 'sticky',
      top: appFrameContract.topOffset,
      zIndex: vars.z.sticky,
      width: '100%',
      boxSizing: 'border-box',
      backgroundColor: vars.surface.bg.DEFAULT,
      color: vars.surface.fg,
    },
    defaultVariants: {
      bordered: true,
      translucent: false,
      padding: 'sm',
    },
  },
  'app-frame-sticky-header',
);

type AppFrameStickyHeaderVariants = RecipeVariants<typeof appFrameStickyHeaderRecipe>;

interface AppFrameStickyHeaderProps extends ElementProps<HTMLElement> {
  /**
   * Semantic HTML element to render.
   * @default 'div'
   */
  as?: 'div' | 'header';
  /**
   * Draws a 1px bottom border separating the sticky header from scrolling main content.
   * @default true
   */
  bordered?: AppFrameStickyHeaderVariants['bordered'];
  /**
   * Applies a frosted-glass translucent surface as content scrolls underneath.
   * @default false
   */
  translucent?: AppFrameStickyHeaderVariants['translucent'];
  /**
   * Padding scale for the sticky header.
   * @default 'sm'
   */
  padding?: AppFrameStickyHeaderVariants['padding'];
  children?: React.ReactNode;
}

/**
 * Sticky page header intended to be placed inside `AppFrame.Main`. Automatically offsets itself
 * below any mounted `AppFrame.Banner` and `TopNav.Root` using `appFrameContract.topOffset`.
 */
function AppFrameStickyHeader({
  as: Component = 'div',
  bordered = true,
  translucent = false,
  padding = 'sm',
  className,
  children,
  ref,
  ...props
}: AppFrameStickyHeaderProps): React.JSX.Element {
  return React.createElement(
    Component,
    {
      ref,
      'data-part': 'app-frame-sticky-header',
      className: cx(appFrameStickyHeaderRecipe({ bordered, translucent, padding }), className),
      ...props,
    },
    children,
  );
}

AppFrameStickyHeader.displayName = 'AppFrame.StickyHeader';

/* -------------------------------------------------------------------------------------------------
 * AppFrame.Footer
 * -----------------------------------------------------------------------------------------------*/

const appFrameFooterRecipe = recipe(
  {
    layer: 'components',
    extend: [paddingStyles],
    base: {
      gridArea: 'footer',
      width: '100%',
      boxSizing: 'border-box',
      backgroundColor: vars.surface.bg.DEFAULT,
      color: vars.surface.fg,
      ':focus': {
        outline: 'none',
      },
    },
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
    defaultVariants: {
      bordered: true,
      padding: 'md',
    },
  },
  'app-frame-footer',
);

type AppFrameFooterVariants = RecipeVariants<typeof appFrameFooterRecipe>;

interface AppFrameFooterProps extends ElementProps<HTMLElement> {
  /**
   * Draws a 1px top border separating the footer from main content.
   * @default true
   */
  bordered?: AppFrameFooterVariants['bordered'];
  /**
   * Padding scale for the footer.
   * @default 'md'
   */
  padding?: AppFrameFooterVariants['padding'];
  children?: React.ReactNode;
}

/**
 * Full-width semantic `<footer>` landmark positioned at the bottom row of `AppFrame.Root`.
 */
function AppFrameFooter({
  bordered = true,
  padding = 'md',
  className,
  children,
  ref,
  ...props
}: AppFrameFooterProps): React.JSX.Element {
  return (
    <footer
      ref={ref}
      data-part="app-frame-footer"
      className={cx(appFrameFooterRecipe({ bordered, padding }), className)}
      {...props}
    >
      {children}
    </footer>
  );
}

AppFrameFooter.displayName = 'AppFrame.Footer';

export {
  AppFrameContext,
  appFrameContract,
  AppFrameBanner as Banner,
  AppFrameFooter as Footer,
  AppFrameMain as Main,
  AppFrameRoot as Root,
  AppFrameStickyHeader as StickyHeader,
  useAppFrame,
  useRegisterSkipLink,
};

export type {
  AppFrameBreakpoint,
  AppFrameContextValue,
  AppFrameHeight,
  AppFrameLayout,
  AppFrameSlot,
  AppFrameBannerProps as BannerProps,
  AppFrameFooterProps as FooterProps,
  AppFrameFooterVariants as FooterVariants,
  AppFrameMainProps as MainProps,
  AppFrameProps as RootProps,
  AppFrameVariants as RootVariants,
  SkipLinkEntry,
  SkipLinkTargetProps,
  AppFrameStickyHeaderProps as StickyHeaderProps,
  AppFrameStickyHeaderVariants as StickyHeaderVariants,
  UseRegisterSkipLinkOptions,
};

'use client';

import { cx, recipe, style, type RecipeVariants } from '@cumulo/css';
import React, {
  use,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import {
  appFrameContract,
  AppFrameContext,
  AppFrameMainScopeContext,
  useAppFrame,
  useSyncSlotHeight,
  type AppFrameBreakpoint,
  type AppFrameContextValue,
  type AppFrameHeight,
  type AppFrameLayout,
  type AppFrameSlot,
  type SkipLinkEntry,
} from '../hooks/useAppFrame.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { focusRingStyles } from '../intents.js';
import { paddingStyles } from '../layout.js';
import * as Sidebar from './Sidebar.js';
import {
  SidebarContext,
  SidebarInternalContext,
  useSidebar,
  type SidebarHoverBehavior,
} from './Sidebar.js';

/* -------------------------------------------------------------------------------------------------
 * AppFrame.Root
 * -----------------------------------------------------------------------------------------------*/

const appFrameRecipe = recipe(
  {
    layer: 'components',
    base: {
      display: 'grid',
      gridTemplateRows: 'auto auto 1fr',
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
      selectors: {
        '&:has(> [data-part="app-frame-banner"])': {
          ...appFrameContract.$set({
            bannerHeight: vars.size.md,
          }),
        },
        '&:has(> [data-part="top-nav"])': {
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
          `,
        },
        sidebar: {
          gridTemplateAreas: `
            "banner banner banner banner"
            "sidebar top-nav top-nav aside"
            "sidebar main panel aside"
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
          overflowY: 'auto',
          overflowX: 'hidden',
          ...appFrameContract.$set({
            viewportHeight: '100dvh',
          }),
        },
        full: {
          height: '100%',
          overflowY: 'auto',
          overflowX: 'hidden',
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

const skipLinksNavStyle = style(
  {
    position: 'fixed',
    top: vars.spacing.xs,
    insetInlineStart: vars.spacing.xs,
    zIndex: 100,
    display: 'flex',
    flexDirection: 'column',
    gap: vars.spacing['2xs'],
    padding: vars.spacing.xs,
    borderRadius: vars.radius.lg,
    backgroundColor: vars.surface.bg.DEFAULT,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: vars.surface.border,
    boxShadow: vars.shadow['2'],
    opacity: 0,
    pointerEvents: 'none',
    transform: 'translateY(-120%)',
    transition: `opacity ${vars.duration.fast} ${vars.ease.default}, transform ${vars.duration.fast} ${vars.ease.default}`,
    ':focus-within': {
      opacity: 1,
      pointerEvents: 'auto',
      transform: 'translateY(0)',
    },
  },
  { prefix: 'app-frame-skip-links', layer: 'components' },
);

const skipLinksTitleStyle = style(
  {
    fontSize: vars.font.size.xs,
    fontWeight: vars.font.weight.semibold,
    color: vars.surface.subtle,
    paddingInline: vars.spacing.xs,
  },
  { layer: 'components' },
);

const skipLinksListStyle = style(
  {
    display: 'flex',
    flexDirection: 'column',
    gap: vars.spacing['3xs'],
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  { layer: 'components' },
);

const skipLinkAnchorStyle = style(
  {
    ...focusRingStyles,
    display: 'block',
    padding: `${vars.spacing['2xs']} ${vars.spacing.xs}`,
    borderRadius: vars.radius.md,
    fontSize: vars.font.size.sm,
    fontWeight: vars.font.weight.medium,
    color: vars.surface.fg,
    textDecoration: 'none',
    ':hover': {
      backgroundColor: vars.surface.bg.x1,
    },
  },
  { layer: 'components' },
);

type AppFrameVariants = RecipeVariants<typeof appFrameRecipe>;

const EMPTY_SKIP_LINKS: readonly SkipLinkEntry[] = [];
const getEmptySkipLinks = (): readonly SkipLinkEntry[] => EMPTY_SKIP_LINKS;

function readSkipLinks(frameEl: HTMLElement | null): SkipLinkEntry[] {
  if (!frameEl) return [];
  const nodes = frameEl.querySelectorAll('[id][data-skip-link]:not([aria-hidden="true"])');
  const entries: SkipLinkEntry[] = [];
  for (const node of Array.from(nodes)) {
    if (!(node instanceof HTMLElement)) continue;
    const label = node.dataset.skipLink;
    if (!label || !node.id) continue;
    const parsedOrder = Number(node.dataset.skipOrder);
    entries.push({
      id: node.id,
      label,
      order: Number.isFinite(parsedOrder) ? parsedOrder : 100,
    });
  }
  return entries.toSorted((a, b) => a.order - b.order);
}

interface AppFrameSkipLinksProps {
  frameRef: React.RefObject<HTMLDivElement | null>;
  label: string;
}

function AppFrameSkipLinks({ frameRef, label }: AppFrameSkipLinksProps): React.JSX.Element | null {
  const cacheRef = useRef<{ key: string; entries: readonly SkipLinkEntry[] }>({
    key: '',
    entries: EMPTY_SKIP_LINKS,
  });

  const subscribe = useCallback(
    (onStoreChange: () => void): (() => void) => {
      const frameEl = frameRef.current;
      if (!frameEl || typeof MutationObserver === 'undefined') {
        return () => {};
      }
      const observer = new MutationObserver(onStoreChange);
      observer.observe(frameEl, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['id', 'data-skip-link', 'data-skip-order', 'aria-hidden'],
      });
      return () => observer.disconnect();
    },
    [frameRef],
  );

  const getSnapshot = useCallback((): readonly SkipLinkEntry[] => {
    const entries = readSkipLinks(frameRef.current);
    const key = entries.map((entry) => `${entry.id}\0${entry.label}\0${entry.order}`).join('\n');
    if (key === cacheRef.current.key) {
      return cacheRef.current.entries;
    }
    const next = entries.length > 0 ? entries : EMPTY_SKIP_LINKS;
    cacheRef.current = { key, entries: next };
    return next;
  }, [frameRef]);

  const entries = useSyncExternalStore(subscribe, getSnapshot, getEmptySkipLinks);

  if (entries.length === 0) {
    return null;
  }

  return (
    <nav aria-label={label} className={skipLinksNavStyle.className}>
      <span className={skipLinksTitleStyle.className}>{label}</span>
      <ul className={skipLinksListStyle.className}>
        {entries.map((entry) => (
          <li key={entry.id}>
            <a href={`#${entry.id}`} className={skipLinkAnchorStyle.className}>
              {entry.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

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
   * Hover behavior for the frame's `Sidebar` when collapsed (`'expand' | 'tooltip' | 'none'`).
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
  style: styleProp,
  children,
  ref,
  ...props
}: AppFrameProps): React.JSX.Element {
  const existingSidebarContext = use(SidebarContext);
  const existingSidebarInternal = use(SidebarInternalContext);
  const mainScopeId = use(AppFrameMainScopeContext);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const mergedRef = useMergeRefs(ref, rootRef);

  const contextValue = useMemo(
    (): AppFrameContextValue => ({
      layout,
      height,
      mainMinWidth,
      frameRef: rootRef,
    }),
    [height, layout, mainMinWidth],
  );

  const hasSidebarProps =
    sidebarCollapsed !== undefined ||
    defaultSidebarCollapsed !== undefined ||
    onSidebarCollapsedChange !== undefined ||
    sidebarHoverBehaviour !== undefined ||
    sidebarHoverLeaveDelay !== undefined ||
    sidebarCollapseBelow !== undefined;

  const hasSameScopeSidebarProvider =
    existingSidebarContext !== null &&
    (existingSidebarInternal?.mainScopeId ?? null) === mainScopeId;

  const shouldWrapSidebarProvider = !hasSameScopeSidebarProvider || hasSidebarProps;

  const frameContent = (
    <div
      ref={mergedRef}
      data-app-frame="true"
      data-layout={layout}
      data-height={height}
      style={styleProp}
      className={cx(appFrameRecipe({ layout, height }), className)}
      {...props}
    >
      {skipLinks && <AppFrameSkipLinks frameRef={rootRef} label={skipLinksLabel} />}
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
    </AppFrameContext>
  );
}

AppFrameRoot.displayName = 'AppFrame.Root';

/* -------------------------------------------------------------------------------------------------
 * AppFrame.Banner
 * -----------------------------------------------------------------------------------------------*/

const appFrameBannerStyle = style(
  {
    gridArea: 'banner',
    position: 'sticky',
    top: 0,
    zIndex: 30,
    width: '100%',
    boxSizing: 'border-box',
  },
  { prefix: 'app-frame-banner', layer: 'components' },
);

interface AppFrameBannerProps extends ElementProps<HTMLDivElement> {
  /**
   * Optional explicit height in pixels or CSS length. When omitted, measured automatically.
   */
  height?: number | string;
  /**
   * Accessible label used by `AppFrame.Root`'s skip links bar.
   * @default 'Banner'
   */
  skipLinkLabel?: string;
  children?: React.ReactNode;
}

/**
 * Full-width sticky banner region displayed at the very top of `AppFrame.Root` above `TopNav`,
 * `Sidebar`, `Main`, and `SidePanel`. Automatically updates `AppFrame` sticky offsets.
 */
function AppFrameBanner({
  height,
  skipLinkLabel = 'Banner',
  id: providedId,
  className,
  style: styleProp,
  children,
  ref,
  ...props
}: AppFrameBannerProps): React.JSX.Element {
  const generatedId = useId();
  const id = providedId ?? `app-frame-banner-${generatedId}`;
  const heightRef = useSyncSlotHeight<HTMLDivElement>(appFrameContract.bannerHeight, height);
  const mergedRef = useMergeRefs(ref, heightRef);

  const heightCss = typeof height === 'number' ? `${height}px` : height;
  const customStyle = useMemo((): React.CSSProperties | undefined => {
    if (!heightCss && !styleProp) return undefined;
    return {
      ...(heightCss ? { minHeight: heightCss } : {}),
      ...styleProp,
    };
  }, [heightCss, styleProp]);

  return (
    <div
      ref={mergedRef}
      id={id}
      data-part="app-frame-banner"
      data-skip-link={skipLinkLabel || undefined}
      data-skip-order={skipLinkLabel ? '0' : undefined}
      style={customStyle}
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

const appFrameMainStyle = style(
  {
    gridArea: 'main',
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minWidth: 0,
    position: 'relative',
  },
  { prefix: 'app-frame-main', layer: 'components' },
);

interface AppFrameMainProps extends ElementProps<HTMLElement> {
  /**
   * Element to render. Defaults to `main`; use `div` when a descendant already provides the
   * page's `<main>` landmark.
   * @default 'main'
   */
  as?: 'main' | 'div' | 'section';
  /**
   * Accessible label used by `AppFrame.Root`'s skip links bar.
   * @default 'Main content'
   */
  skipLinkLabel?: string;
  children?: React.ReactNode;
}

/**
 * Primary flexible content region in `AppFrame.Root`. Flows naturally so page-level scrolling
 * and `position: sticky` descendants (such as `AppFrame.StickyHeader`) work seamlessly.
 */
function AppFrameMain({
  as: Component = 'main',
  skipLinkLabel = 'Main content',
  id: providedId,
  className,
  children,
  ref,
  ...props
}: AppFrameMainProps): React.JSX.Element {
  const generatedId = useId();
  const id = providedId ?? `app-frame-main-${generatedId}`;

  return React.createElement(
    Component,
    {
      ref,
      id,
      'data-part': 'app-frame-main',
      'data-skip-link': skipLinkLabel || undefined,
      'data-skip-order': skipLinkLabel ? '3' : undefined,
      className: cx(appFrameMainStyle.className, className),
      ...props,
    },
    <AppFrameMainScopeContext value={id}>{children}</AppFrameMainScopeContext>,
  );
}

AppFrameMain.displayName = 'AppFrame.Main';

/* -------------------------------------------------------------------------------------------------
 * AppFrame.StickyHeader
 * -----------------------------------------------------------------------------------------------*/

const appFrameStickyHeaderRecipe = recipe(
  {
    layer: 'components',
    extend: [paddingStyles],
    base: {
      position: 'sticky',
      top: appFrameContract.topOffset,
      zIndex: 15,
      width: '100%',
      boxSizing: 'border-box',
      backgroundColor: vars.surface.bg.DEFAULT,
      color: vars.surface.fg,
    },
    variants: {
      bordered: {
        true: {
          borderBottomWidth: 1,
          borderBottomStyle: 'solid',
          borderBottomColor: vars.surface.border,
        },
        false: {},
      },
      translucent: {
        true: {
          backgroundColor: `color-mix(in oklch, ${vars.surface.bg.DEFAULT}, transparent 18%)`,
          backdropFilter: 'blur(8px)',
        },
        false: {},
      },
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

export {
  AppFrameRoot as Root,
  AppFrameBanner as Banner,
  AppFrameMain as Main,
  AppFrameStickyHeader as StickyHeader,
  appFrameContract,
  AppFrameContext,
  useAppFrame,
};

export type {
  AppFrameProps as RootProps,
  AppFrameVariants as RootVariants,
  AppFrameBannerProps as BannerProps,
  AppFrameMainProps as MainProps,
  AppFrameStickyHeaderProps as StickyHeaderProps,
  AppFrameStickyHeaderVariants as StickyHeaderVariants,
  AppFrameContextValue,
  AppFrameLayout,
  AppFrameHeight,
  AppFrameSlot,
  AppFrameBreakpoint,
  SkipLinkEntry,
};

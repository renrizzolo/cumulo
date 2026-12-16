'use client';

import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import { Divider } from '@cumulo/core/components/Divider';
import * as Field from '@cumulo/core/components/Field';
import { Icon } from '@cumulo/core/components/Icon';
import { Kbd } from '@cumulo/core/components/Kbd';
import * as Sidebar from '@cumulo/core/components/Sidebar';
import { useSidebar } from '@cumulo/core/components/Sidebar';
import * as SideNav from '@cumulo/core/components/SideNav';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Text } from '@cumulo/core/components/Text';
import * as Tooltip from '@cumulo/core/components/Tooltip';
import { vars } from '@cumulo/core/contract';
import { discreteFade } from '@cumulo/core/transitions';
import { style } from '@cumulo/css';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { Link, type PageProps } from '@renr/parcel-rsc-router';
import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { routesByPage } from '../../routes';
import {
  COMPONENT_SECTIONS,
  defineNavSections,
  type GuideRoutePath,
  type NavItem,
  type NavSection,
} from './componentCatalog';
import { Logo } from './Logo';
import { useMobileNav } from './MobileNavContext';
import { Version } from './Version';

const desktopNavContainerStyle = style(
  {
    '@media': {
      '(max-width: 959px)': {
        display: 'none !important',
      },
    },
  },
  'desktop-nav',
);

const mobileNavContainerStyle = style({
  selectors: {
    '&&': {
      position: 'fixed',
      top: 0,
      bottom: 0,
      left: 0,
      height: '100dvh',
      visibility: 'visible',
      transition: `width ${vars.duration.normal} ${vars.ease.default}, margin ${vars.duration.normal} ${vars.ease.default}, box-shadow ${vars.duration.normal} ${vars.ease.default}, visibility ${vars.duration.normal} ${vars.ease.default} allow-discrete`,
      '@media': {
        '(prefers-reduced-motion: reduce)': {
          transition: 'none',
        },
      },
    },
    '&&[data-visually-collapsed="true"]': {
      visibility: 'hidden',
      pointerEvents: 'none',
    },
  },
  '@media': {
    '(min-width: 960px)': {
      display: 'none !important',
    },
  },
});

const mobileBackdropFade = discreteFade({
  openSelector: '&[data-state="open"]',
  duration: vars.duration.normal,
  topLayer: false,
});

const mobileBackdropStyle = style({
  ...mobileBackdropFade,
  position: 'fixed',
  inset: 0,
  backgroundColor: `color-mix(in oklch, ${vars.fg} 25%, transparent)`,
  backdropFilter: `blur(${vars.spacing['2xs']})`,
  zIndex: 35,
  display: 'none',
  pointerEvents: 'none',
  selectors: {
    '&[data-state="open"]': {
      ...mobileBackdropFade.selectors?.['&[data-state="open"]'],
      display: 'block',
      pointerEvents: 'auto',
    },
  },
  '@media': {
    ...mobileBackdropFade['@media'],
    '(min-width: 960px)': {
      display: 'none !important',
    },
  },
});

const brandLinkStyle = style({
  textDecoration: 'none',
  color: 'inherit',
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
  whiteSpace: 'nowrap',
  minWidth: 0,
});

const searchStickyWrapperStyle = style({
  position: 'sticky',
  top: `calc(-1 * ${vars.spacing.sm})`,
  zIndex: 2,
  backgroundColor: vars.surface.bg.DEFAULT,
  marginTop: `calc(-1 * ${vars.spacing.sm})`,
  paddingTop: vars.spacing.sm,
  paddingBottom: vars.spacing.md,
  marginInline: `calc(-1 * ${vars.spacing['2xs']})`,
  paddingInline: vars.spacing['2xs'],
  transition: `opacity ${vars.duration.fast} ${vars.ease.default}`,
  selectors: {
    '[data-visually-collapsed="true"] &': {
      opacity: 0,
      pointerEvents: 'none',
    },
  },
});

const searchKbdStyle = style({
  pointerEvents: 'none',
  transition: `opacity ${vars.duration.fast} ${vars.ease.default}`,
  selectors: {
    '[data-input-wrapper="true"]:focus-within &': {
      opacity: 0,
    },
  },
});

const clearButtonStyle = style({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: vars.size['2xs'],
  height: vars.size['2xs'],
  padding: 0,
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: 'transparent',
  borderRadius: vars.radius.md,
  backgroundColor: 'transparent',
  color: vars.surface.subtle,
  cursor: 'pointer',
  transition: `color ${vars.duration.fast} ${vars.ease.default}, background-color ${vars.duration.fast} ${vars.ease.default}, border-color ${vars.duration.fast} ${vars.ease.default}`,
  ':hover': {
    color: vars.surface.fg,
    backgroundColor: vars.surface.secondary.hover,
  },
  ':focus-visible': {
    outline: 'none',
    color: vars.surface.fg,
    borderColor: vars.primary.focus,
  },
});

const emptyStateStyle = style({
  paddingBlock: vars.spacing.lg,
  paddingInline: vars.spacing.xs,
  textAlign: 'center',
});

const DOC_SECTIONS = defineNavSections<GuideRoutePath>()([
  {
    title: 'Getting Started',
    items: [
      {
        label: 'Home',
        path: '/',
        htmlPath: '/index.html',
        keywords: ['home', 'landing', 'components', 'gallery', 'index'],
      },
      {
        label: 'Overview',
        path: '/overview',
        htmlPath: '/overview.html',
        keywords: ['introduction', 'install', 'getting started', 'overview', 'setup'],
      },
      {
        label: 'Bundler Setup',
        path: '/bundlers',
        htmlPath: '/bundlers.html',
        badge: 'Required',
        keywords: [
          'bundler',
          'vite',
          'webpack',
          'nextjs',
          'next',
          'rollup',
          'esbuild',
          'parcel',
          'unplugin',
          'plugin',
          'css extraction',
        ],
      },
      {
        label: 'Tokens & Theming',
        path: '/tokens',
        htmlPath: '/tokens.html',
        keywords: ['colors', 'palette', 'oklch', 'spacing', 'radius', 'shadows', 'vars', 'theme'],
      },
      {
        label: 'Icons',
        path: '/icons',
        htmlPath: '/icons.html',
        keywords: ['icons', 'registerIcons', 'svg', 'custom icons'],
      },
      {
        label: 'Styling (@cumulo/css)',
        path: '/css',
        htmlPath: '/css.html',
        keywords: ['style', 'recipe', 'cx', 'keyframes', 'createTheme', 'css'],
      },
      {
        label: 'Responsive Variants',
        path: '/responsive',
        htmlPath: '/responsive.html',
        keywords: [
          'responsive',
          'breakpoints',
          'media query',
          'container query',
          'responsiveVariants',
          'prune',
          'vars.breakpoint',
        ],
      },
      {
        label: 'Linting (@cumulo/oxlint-plugin)',
        path: '/oxlint-plugin',
        htmlPath: '/oxlint-plugin.html',
        keywords: [
          'oxlint',
          'lint',
          'eslint',
          'plugin',
          'no-dynamic-vars',
          'no-raw-css-var',
          'no-non-top-level-styles',
          'no-runtime-css-import',
        ],
      },
      {
        label: 'Working with AI',
        path: '/ai',
        htmlPath: '/ai.html',
        keywords: ['llm', 'agents', 'cursor', 'claude', 'copilot', 'prompts', 'rules'],
      },
      {
        label: 'Generative UI',
        path: '/generative-ui',
        htmlPath: '/generative-ui.html',
        badge: 'Playground',
        keywords: ['generative ui', 'playground', 'compose', 'builder', 'interactive'],
      },
      {
        label: 'Theme Builder',
        path: '/theme-builder',
        htmlPath: '/theme-builder.html',
        badge: 'Playground',
        keywords: ['generator', 'custom theme', 'color picker', 'interactive', 'playground'],
      },
    ],
  },
]);

export function SidebarNavToggle(): React.JSX.Element {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger as={'span'}>
        <Sidebar.Toggle />
      </Tooltip.Trigger>
      <Tooltip.Content placement="right">Toggle navigation</Tooltip.Content>
    </Tooltip.Root>
  );
}

function matchesItem(item: NavItem, sectionTitle: string, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  if (item.label.toLowerCase().includes(normalizedQuery)) return true;
  if (sectionTitle.toLowerCase().includes(normalizedQuery)) return true;
  if (item.path.toLowerCase().includes(normalizedQuery)) return true;
  if (item.keywords?.some((kw) => kw.toLowerCase().includes(normalizedQuery))) return true;
  return false;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tagName = target.tagName;
  return (
    tagName === 'INPUT' ||
    tagName === 'TEXTAREA' ||
    tagName === 'SELECT' ||
    target.isContentEditable
  );
}

interface DocNavState {
  query: string;
  isFiltering: boolean;
  filteredDocSections: readonly NavSection[];
  filteredComponentSections: readonly NavSection[];
  totalMatches: number;
}

interface DocNavActions {
  setQuery: (query: string) => void;
  onNavigate: () => void;
  isItemActive: (item: NavItem) => boolean;
}

interface DocNavMeta {
  desktopInputRef: React.RefObject<HTMLInputElement | null>;
  mobileInputRef: React.RefObject<HTMLInputElement | null>;
}

interface DocNavContextValue {
  state: DocNavState;
  actions: DocNavActions;
  meta: DocNavMeta;
}

const DocNavContext = createContext<DocNavContextValue | null>(null);

function useDocNav(): DocNavContextValue {
  const context = use(DocNavContext);
  if (!context) {
    throw new Error('useDocNav must be used within a DocNavProvider');
  }
  return context;
}

interface DocNavProviderProps {
  currentPage?: PageProps['currentPage'];
  children: React.ReactNode;
}

function DocNavProvider({ currentPage, children }: DocNavProviderProps): React.JSX.Element {
  const sidebar = useSidebar();
  const { close: closeMobileNav, open: openMobileNav } = useMobileNav();
  const [query, setQuery] = useState('');
  const desktopInputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const prevUrlRef = useRef(currentPage?.url);

  const normalizedQuery = query.trim().toLowerCase();
  const isFiltering = normalizedQuery.length > 0;

  const currentUrl = currentPage?.url || '';
  const currentPath = currentPage?.url ? routesByPage[currentPage.url]?.path : undefined;

  const isItemActive = useCallback(
    (item: NavItem): boolean => currentPath === item.path || currentUrl === item.htmlPath,
    [currentPath, currentUrl],
  );

  const onNavigate = useCallback((): void => {
    setQuery('');
    closeMobileNav();
  }, [closeMobileNav]);

  // Reset filter and close mobile drawer when route changes via page links or history
  useEffect(() => {
    if (prevUrlRef.current !== currentPage?.url) {
      prevUrlRef.current = currentPage?.url;
      setQuery('');
      closeMobileNav();
    }
  }, [currentPage?.url, closeMobileNav]);

  // Global '/' or 'Ctrl+K' shortcut to focus the component filter (and open sidebar if closed)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.metaKey || e.altKey) return;
      if ((e.key === '/' && !e.ctrlKey) || (e.key === 'k' && e.ctrlKey)) {
        if (e.key === '/') {
          if (isEditableElement(e.target) || isEditableElement(document.activeElement)) return;
        }

        e.preventDefault();

        const isMobile = window.innerWidth < 960;
        if (isMobile) {
          openMobileNav();
          requestAnimationFrame(() => {
            mobileInputRef.current?.focus();
            mobileInputRef.current?.select();
          });
        } else {
          const wasCollapsed = sidebar.collapsed || sidebar.visuallyCollapsed;

          if (sidebar.collapsed) {
            sidebar.setCollapsed(false);
          }

          desktopInputRef.current?.focus();
          desktopInputRef.current?.select();

          if (wasCollapsed) {
            requestAnimationFrame(() => {
              desktopInputRef.current?.focus();
              desktopInputRef.current?.select();
            });
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sidebar, openMobileNav]);

  const filteredComponentSections = useMemo((): readonly NavSection[] => {
    if (!isFiltering) return COMPONENT_SECTIONS;
    return COMPONENT_SECTIONS.map((section): NavSection => ({
      ...section,
      items: section.items.filter((item) => matchesItem(item, section.title, normalizedQuery)),
    })).filter((section) => section.items.length > 0);
  }, [isFiltering, normalizedQuery]);

  const filteredDocSections = useMemo((): readonly NavSection[] => {
    if (!isFiltering) return DOC_SECTIONS;
    return DOC_SECTIONS.map((section): NavSection => ({
      ...section,
      items: section.items.filter((item) => matchesItem(item, section.title, normalizedQuery)),
    })).filter((section) => section.items.length > 0);
  }, [isFiltering, normalizedQuery]);

  const totalMatches = useMemo((): number => {
    const componentCount = filteredComponentSections.reduce((acc, s) => acc + s.items.length, 0);
    const docCount = filteredDocSections.reduce((acc, s) => acc + s.items.length, 0);
    return componentCount + docCount;
  }, [filteredComponentSections, filteredDocSections]);

  const contextValue = useMemo(
    (): DocNavContextValue => ({
      state: {
        query,
        isFiltering,
        filteredDocSections,
        filteredComponentSections,
        totalMatches,
      },
      actions: {
        setQuery,
        onNavigate,
        isItemActive,
      },
      meta: {
        desktopInputRef,
        mobileInputRef,
      },
    }),
    [
      query,
      isFiltering,
      filteredDocSections,
      filteredComponentSections,
      totalMatches,
      onNavigate,
      isItemActive,
    ],
  );

  return <DocNavContext value={contextValue}>{children}</DocNavContext>;
}

function NavBrand(): React.JSX.Element {
  const { actions } = useDocNav();
  return (
    <HStack gap="xs" align="center">
      <Link to="/" onClick={actions.onNavigate} className={brandLinkStyle.className}>
        <Logo />
      </Link>
      <Badge variant="secondary" size="2xs">
        <Version />
      </Badge>
    </HStack>
  );
}

interface NavPaneContentProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
}

function NavPaneContent({ inputRef }: NavPaneContentProps): React.JSX.Element {
  const sidebar = useSidebar();
  const { state, actions } = useDocNav();
  const { query, isFiltering, filteredComponentSections, filteredDocSections, totalMatches } =
    state;
  const { setQuery, onNavigate, isItemActive } = actions;
  const navRef = useRef<HTMLElement | null>(null);

  const getNavLinks = (): HTMLAnchorElement[] => {
    if (!navRef.current) return [];
    return Array.from(navRef.current.querySelectorAll<HTMLAnchorElement>('a[href]'));
  };

  const handleClear = (): void => {
    setQuery('');
    inputRef.current?.focus();
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Escape') {
      if (query.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        setQuery('');
      } else {
        e.currentTarget.blur();
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      const links = getNavLinks();
      if (links.length > 0) {
        e.preventDefault();
        links[0]?.focus();
      }
      return;
    }

    if (e.key === 'Enter' && isFiltering) {
      const links = getNavLinks();
      if (links.length > 0) {
        e.preventDefault();
        links[0]?.click();
      }
    }
  };

  const handleNavKeyDown = (e: React.KeyboardEvent<HTMLElement>): void => {
    if (e.key === 'Escape' && isFiltering) {
      e.preventDefault();
      e.stopPropagation();
      inputRef.current?.focus();
      inputRef.current?.select();
      return;
    }

    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;

    const links = getNavLinks();
    if (links.length === 0) return;

    const activeEl = document.activeElement;
    const currentIndex = links.findIndex((link) => link === activeEl);
    if (currentIndex === -1) return;

    e.preventDefault();
    if (e.key === 'ArrowDown') {
      const nextIndex = (currentIndex + 1) % links.length;
      links[nextIndex]?.focus();
    } else if (e.key === 'ArrowUp') {
      if (currentIndex === 0) {
        inputRef.current?.focus();
        inputRef.current?.select();
      } else {
        links[currentIndex - 1]?.focus();
      }
    }
  };

  const renderSection = (section: NavSection): React.JSX.Element => (
    <SideNav.Group key={section.title} title={section.title}>
      {section.items.map((item) => (
        <SideNav.Item
          key={item.path}
          as={Link}
          to={item.path}
          onClick={onNavigate}
          active={isItemActive(item)}
          label={item.label}
          badge={item.badge ? <Badge variant="outline">{item.badge}</Badge> : undefined}
        />
      ))}
    </SideNav.Group>
  );

  return (
    <>
      {/* Pinned Search Filter */}
      <div className={searchStickyWrapperStyle.className}>
        <Field.Root gap="none">
          <Field.Input
            ref={inputRef}
            aria-label="Filter components"
            size="sm"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            onFocus={() => {
              if (sidebar.collapsed) {
                sidebar.setCollapsed(false);
              }
            }}
            placeholder="Filter components..."
            autoComplete="off"
            leading={
              <Icon size="xs">
                <MagnifyingGlassIcon />
              </Icon>
            }
            trailing={
              query.length > 0 ? (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Clear filter"
                  className={clearButtonStyle.className}
                >
                  <Icon name="close" size="2xs" />
                </button>
              ) : (
                <Kbd size="xs" className={searchKbdStyle.className} aria-hidden="true">
                  /
                </Kbd>
              )
            }
          />
        </Field.Root>
      </div>

      {/* Navigation Sections */}
      {isFiltering && totalMatches === 0 ? (
        <VStack gap="sm" align="center" className={emptyStateStyle.className}>
          <Text size="xs" color="subtle">
            No components matching &ldquo;{query.trim()}&rdquo;
          </Text>
          <Button size="xs" variant="secondary" onClick={handleClear}>
            Clear filter
          </Button>
        </VStack>
      ) : (
        <SideNav.Root
          ref={navRef}
          aria-label="Documentation navigation"
          onKeyDown={handleNavKeyDown}
        >
          {isFiltering ? (
            <>
              {filteredComponentSections.map(renderSection)}
              {filteredDocSections.map(renderSection)}
            </>
          ) : (
            <>
              {DOC_SECTIONS.map(renderSection)}
              <Divider />
              {COMPONENT_SECTIONS.map(renderSection)}
            </>
          )}
        </SideNav.Root>
      )}
    </>
  );
}

function DesktopSidebarNav(): React.JSX.Element {
  const sidebar = useSidebar();
  const { meta } = useDocNav();

  return (
    <Sidebar.Root
      collapsedWidth="0px"
      variant="docked"
      level={0}
      className={desktopNavContainerStyle.className}
    >
      <Sidebar.Header bordered padding="sm" title={<NavBrand />}>
        {!sidebar.visuallyCollapsed ? <SidebarNavToggle /> : null}
      </Sidebar.Header>
      <Sidebar.Body padding="sm">
        <NavPaneContent inputRef={meta.desktopInputRef} />
      </Sidebar.Body>
    </Sidebar.Root>
  );
}

function MobileSidebarNav(): React.JSX.Element {
  const { isOpen: isMobileOpen, close: closeMobileNav, open: openMobileNav } = useMobileNav();
  const { meta } = useDocNav();

  return (
    <>
      <div
        className={mobileBackdropStyle.className}
        data-state={isMobileOpen ? 'open' : 'closed'}
        onClick={closeMobileNav}
        aria-hidden="true"
      />
      <Sidebar.Provider
        type="overlay"
        variant="docked"
        collapsed={!isMobileOpen}
        onCollapsedChange={(collapsed) => {
          if (collapsed) {
            closeMobileNav();
          } else {
            openMobileNav();
          }
        }}
      >
        <Sidebar.Root
          type="overlay"
          collapsedWidth="0px"
          variant="docked"
          className={mobileNavContainerStyle.className}
        >
          <Sidebar.Header bordered padding="sm" title={<NavBrand />}>
            <Button
              size="sm"
              variant="ghost"
              width="square"
              shape="round"
              onClick={closeMobileNav}
              aria-label="Close navigation menu"
            >
              <Icon name="close" size="sm" />
            </Button>
          </Sidebar.Header>
          <Sidebar.Body padding="sm">
            <NavPaneContent inputRef={meta.mobileInputRef} />
          </Sidebar.Body>
        </Sidebar.Root>
      </Sidebar.Provider>
    </>
  );
}

interface NavProps {
  currentPage?: PageProps['currentPage'];
}

export function SidebarNav({ currentPage }: NavProps): React.JSX.Element {
  return (
    <DocNavProvider currentPage={currentPage}>
      <DesktopSidebarNav />
      <MobileSidebarNav />
    </DocNavProvider>
  );
}

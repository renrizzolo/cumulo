import * as AppFrame from '@cumulo/core/components/AppFrame';
import { Container } from '@cumulo/core/components/Container';
import * as Sidebar from '@cumulo/core/components/Sidebar';
import { vars } from '@cumulo/core/contract';
import { ThemeScript } from '@cumulo/core/theme/ThemeScript';
import { style } from '@cumulo/css';
import type { PageProps } from '@renr/parcel-rsc-router';
import React from 'react';

import { AppProvider } from './appProvider';
import { DocFooter } from './components/DocFooter';
import { DocHeader } from './components/DocHeader';
import { MobileNavProvider } from './components/MobileNavContext';
import { SidebarNav } from './components/Nav';
import './icons';

import './styles.css';

const bodyStyle = style(
  {
    margin: 0,
    minHeight: '100vh',
    backgroundColor: vars.surface.bg.DEFAULT,
    color: vars.surface.fg,
  },
  'layout-body',
);

const contentWrapperStyle = style(
  {
    flex: 1,
    width: '100%',
    minWidth: 0,
    paddingTop: vars.spacing['2xl'],
    paddingBottom: '120px',
    boxSizing: 'border-box',
    '@media': {
      '(max-width: 1200px)': {
        paddingTop: vars.spacing.lg,
        paddingBottom: '80px',
      },
    },
  },
  'layout-content-wrapper',
);

const bleedContentWrapperStyle = style(
  {
    flex: 1,
    width: '100%',
    minWidth: 0,
    paddingTop: 0,
    paddingBottom: '120px',
    boxSizing: 'border-box',
    '@media': {
      '(max-width: 1200px)': {
        paddingBottom: '80px',
      },
    },
  },
  'layout-bleed-content-wrapper',
);

const builderWrapperStyle = style(
  {
    flex: 1,
    padding: vars.spacing.lg,
    boxSizing: 'border-box',
    width: '100%',
    minWidth: 0,
    '@media': {
      '(max-width: 959px)': {
        padding: `${vars.spacing.md} ${vars.spacing.sm} 60px`,
      },
    },
  },
  'layout-builder-wrapper',
);

const frameRestrictedStyle = style(
  {
    maxWidth: vars.container['3xl'],
    margin: '0 auto',
    width: '100%',
    minHeight: '100dvh',
    borderInline: `1px solid ${vars.border}`,
  },
  'layout-frame-restricted',
);

const footerFrameStyle = style(
  {
    borderInline: `1px solid ${vars.border}`,
  },
  'layout-footer-frame',
);

const frameFullStyle = style(
  {
    width: '100%',
    minHeight: '100dvh',
  },
  'layout-frame-full',
);

const frameViewportAppStyle = style(
  {
    width: '100%',
    minHeight: '100dvh',
    '@media': {
      '(min-width: 1024px)': {
        height: '100dvh',
        overflow: 'hidden',
      },
    },
  },
  'layout-frame-viewport-app',
);

const viewportAppMainStyle = style(
  {
    minHeight: 0,
    minWidth: 0,
    width: '100%',
  },
  'layout-viewport-app-main',
);

const docsHoverZoneRestrictedStyle = style(
  {
    width: `calc(max(0px, (100vw - ${vars.container['3xl']}) / 2) + ${vars.spacing.md})`,
    zIndex: 0,
    '@media': {
      '(max-width: 959px)': {
        display: 'none !important',
      },
    },
  },
  'docs-hover-zone-restricted',
);

const docsHoverZoneFullStyle = style(
  {
    width: vars.spacing.md,
    zIndex: 0,
    '@media': {
      '(max-width: 959px)': {
        display: 'none !important',
      },
    },
  },
  'docs-hover-zone-full',
);

export type DocsLayoutMode = 'restricted' | 'full';

export function isFullWidthLayout(
  currentPage?: PageProps['currentPage'],
  layout?: DocsLayoutMode,
): boolean {
  return (
    layout === 'full' ||
    currentPage?.url === '/theme-builder.html' ||
    currentPage?.url === '/generative-ui.html' ||
    currentPage?.url === '/audio-playground.html'
  );
}

export interface LayoutProps {
  children: React.ReactNode;
  title?: string;
  currentPage?: PageProps['currentPage'];
  layout?: DocsLayoutMode;
}

function getComponentSlug(currentPage?: PageProps['currentPage']): string | null {
  const url = currentPage?.url;
  if (!url?.startsWith('/components/')) return null;
  const slug = url.replace(/^\/components\//, '').replace(/\.html$/, '');
  return slug || null;
}

export default function Layout({
  children,
  title,
  currentPage,
  layout,
}: LayoutProps): React.JSX.Element {
  const isFullWidth = isFullWidthLayout(currentPage, layout);
  const componentSlug = getComponentSlug(currentPage);
  const isViewportApp = currentPage?.url === '/generative-ui.html';
  const isHomePage = currentPage?.url === '/index.html';
  const reviewId = process.env.REVIEW_ID?.trim() || undefined;

  return (
    <html lang="en" data-theme="docs" suppressHydrationWarning>
      <head>
        <title>
          {title ? `${title} • Cumulo UI` : 'Cumulo UI — Dependency Free Design System'}
        </title>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta
          name="description"
          content="Cumulo UI — Dependency Free React 19 Component Library & CSS Engine"
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Arimo:ital,wght@0,400..700;1,400..700&family=IBM+Plex+Mono:wght@500;600&display=swap"
          rel="stylesheet"
        />
        <link
          rel="alternate"
          type="application/json"
          href="/dsds.json"
          title="Cumulo UI DSDS Contract"
        />
        {componentSlug ? (
          <link
            rel="alternate"
            type="application/json"
            href={`/api/components/${componentSlug}.json`}
            title={title ? `${title} Component API` : 'Component API'}
          />
        ) : (
          <link
            rel="alternate"
            type="application/json"
            href="/api/components.json"
            title="Cumulo UI Component APIs"
          />
        )}
        <ThemeScript defaultTheme="docs" />
        {/* Strip whitespace-only text nodes in <head> before hydration (e.g. Netlify Edge's `\n<!-- ... -->` injection after `<meta charset="utf-8">`). */}
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html:
              '(function(){for(var n=document.head.firstChild;n;){var nx=n.nextSibling;if(n.nodeType===3&&!n.nodeValue.trim())n.remove();n=nx;}})();',
          }}
        />
      </head>

      <body className={bodyStyle.className}>
        <AppProvider>
          <MobileNavProvider>
            <Sidebar.Provider hoverBehavior="expand" hoverLeaveDelay={150}>
              {!isHomePage ? (
                <Sidebar.HoverZone
                  className={
                    isFullWidth
                      ? docsHoverZoneFullStyle.className
                      : docsHoverZoneRestrictedStyle.className
                  }
                />
              ) : null}
              <AppFrame.Root
                layout="sidebar"
                height="auto"
                sidebarShortcut={!isHomePage}
                skipLinks
                className={
                  isViewportApp
                    ? frameViewportAppStyle.className
                    : isFullWidth
                      ? frameFullStyle.className
                      : frameRestrictedStyle.className
                }
              >
                <DocHeader reviewId={reviewId} showSidebarControls={!isHomePage} />
                {!isHomePage ? <SidebarNav currentPage={currentPage} /> : null}
                <AppFrame.Main
                  className={isViewportApp ? viewportAppMainStyle.className : undefined}
                >
                  {isViewportApp ? (
                    children
                  ) : isFullWidth ? (
                    <div className={builderWrapperStyle.className}>{children}</div>
                  ) : (
                    <div
                      className={
                        currentPage?.url.startsWith('/components/') ||
                        currentPage?.url === '/index.html'
                          ? bleedContentWrapperStyle.className
                          : contentWrapperStyle.className
                      }
                    >
                      <Container
                        // prose pages (overview etc.) have a smaller width than component docs and the landing grid
                        size={
                          currentPage?.url === '/index.html' ||
                          currentPage?.url.startsWith('/components/') ||
                          currentPage?.url === '/tokens.html'
                            ? 'lg'
                            : 'md'
                        }
                      >
                        {children}
                      </Container>
                    </div>
                  )}
                </AppFrame.Main>
              </AppFrame.Root>
              {/* footer doesn't really work with a full width layout */}
              {!isFullWidth ? (
                <Container padding="none" size="3xl">
                  <div className={footerFrameStyle.className}>
                    <DocFooter />
                  </div>
                </Container>
              ) : null}
            </Sidebar.Provider>
          </MobileNavProvider>
        </AppProvider>
      </body>
    </html>
  );
}

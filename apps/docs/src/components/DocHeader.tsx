'use client';

import { Button } from '@cumulo/core/components/Button';
import { ButtonAnchor } from '@cumulo/core/components/ButtonAnchor';
import { Icon } from '@cumulo/core/components/Icon';
import { useSidebar } from '@cumulo/core/components/Sidebar';
import { HStack } from '@cumulo/core/components/Stack';
import * as Tooltip from '@cumulo/core/components/Tooltip';
import * as TopNav from '@cumulo/core/components/TopNav';
import { keyframes, style } from '@cumulo/css';
import { Bars3Icon } from '@heroicons/react/24/outline';
import { Link } from '@renr/parcel-rsc-router';
import React from 'react';

import { ExternalArrowIcon, GitHubIcon } from './ExternalLinks';
import { Logo } from './Logo';
import { useMobileNav } from './MobileNavContext';
import { SidebarNavToggle } from './Nav';
import { ThemeSwitcher } from './ThemeSwitcher';

const EASE_OUT_STRONG = 'cubic-bezier(0.23, 1, 0.32, 1)';

const mobileOnlyStyle = style({
  '@media': {
    '(min-width: 960px)': {
      display: 'none',
    },
  },
});

const desktopOnlyStyle = style({
  display: 'none',
  '@media': {
    '(min-width: 960px)': {
      display: 'flex',
    },
  },
});

const landingNavStyle = style({
  display: 'none',
  '@media': {
    '(min-width: 640px)': {
      display: 'flex',
    },
  },
});

const headerAnimation = keyframes({
  from: {
    opacity: 0,
    transform: 'translateX(-8px)',
  },
  to: {
    opacity: 1,
    transform: 'translateX(0)',
  },
});

const headerBrandLinkStyle = style({
  animation: `${headerAnimation.name} 180ms ${EASE_OUT_STRONG}`,
  '@media': {
    '(prefers-reduced-motion: reduce)': {
      animation: 'none',
    },
  },
});

export interface DocHeaderProps {
  /** Whether to show mobile/desktop sidebar toggle controls. @default true */
  showSidebarControls?: boolean;
  reviewId?: string;
}

export function DocHeader({
  reviewId,
  showSidebarControls = true,
}: DocHeaderProps): React.JSX.Element {
  const sidebar = useSidebar();
  const { isOpen: isMobileOpen, toggle: toggleMobileNav } = useMobileNav();

  return (
    <TopNav.Root translucent bordered>
      <TopNav.Start>
        {showSidebarControls ? (
          <>
            {/* Mobile Header Left: Hamburger & Brand */}
            <HStack align="center" gap="sm" className={mobileOnlyStyle.className}>
              <Button
                size="sm"
                variant="ghost"
                shape="round"
                width="square"
                data-sidebar-toggle="true"
                onClick={toggleMobileNav}
                aria-label={isMobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={isMobileOpen}
              >
                <Icon size="sm">
                  <Bars3Icon />
                </Icon>
              </Button>

              <TopNav.Brand
                render={
                  <Link to="/">
                    <Logo size="lg" />
                  </Link>
                }
              />
            </HStack>

            {/* Desktop Sidebar Toggle & Brand (when collapsed) */}
            <HStack align="center" gap="sm" className={desktopOnlyStyle.className}>
              {sidebar.visuallyCollapsed ? (
                <>
                  <SidebarNavToggle />
                  <TopNav.Brand
                    render={
                      <Link to="/">
                        <Logo />
                      </Link>
                    }
                    className={headerBrandLinkStyle.className}
                  />
                </>
              ) : null}
            </HStack>
          </>
        ) : (
          <HStack align="center" gap="md">
            <TopNav.Brand
              render={
                <Link to="/">
                  <Logo />
                </Link>
              }
            />
            <TopNav.Nav aria-label="Primary navigation" className={landingNavStyle.className}>
              <TopNav.Item render={<Link to="/overview">Docs</Link>} />
              <TopNav.Item render={<Link to="/bundlers">Bundling</Link>} />
              <TopNav.Item render={<Link to="/tokens">Tokens</Link>} />
              <TopNav.Item render={<Link to="/theme-builder">Theme Builder</Link>} />
            </TopNav.Nav>
          </HStack>
        )}
      </TopNav.Start>

      {/* Header Right Controls */}
      <TopNav.End>
        <HStack gap="xs" align="center">
          {reviewId ? (
            <ButtonAnchor
              href={`https://github.com/renrizzolo/cumulo/pull/${reviewId}`}
              external
              size="xs"
              shape="round"
              variant="outline"
              aria-label={`Pull Request #${reviewId} deploy preview`}
            >
              <GitHubIcon />
              <span>PR #{reviewId}</span>
              <ExternalArrowIcon />
            </ButtonAnchor>
          ) : null}
          <Tooltip.Root>
            <Tooltip.Trigger
              render={(props) => (
                <ButtonAnchor
                  {...props}
                  href="https://github.com/renrizzolo/cumulo"
                  external
                  size="xs"
                  variant="ghost"
                  width="square"
                  shape="round"
                  aria-label="Cumulo UI on GitHub"
                />
              )}
            >
              <GitHubIcon />
            </Tooltip.Trigger>
            <Tooltip.Content placement="bottom">GitHub</Tooltip.Content>
          </Tooltip.Root>
          <ThemeSwitcher />
        </HStack>
      </TopNav.End>
    </TopNav.Root>
  );
}

'use client';

import { Button, ButtonAnchor } from '@cumulo/core/components/Button';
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

              <TopNav.Brand as={Link} to="/">
                <Logo size="lg" />
              </TopNav.Brand>
            </HStack>

            {/* Desktop Sidebar Toggle & Brand (when collapsed) */}
            <HStack align="center" gap="sm" className={desktopOnlyStyle.className}>
              {sidebar.visuallyCollapsed ? (
                <>
                  <SidebarNavToggle />
                  <TopNav.Brand as={Link} to="/" className={headerBrandLinkStyle.className}>
                    <Logo />
                  </TopNav.Brand>
                </>
              ) : null}
            </HStack>
          </>
        ) : (
          <HStack align="center" gap="md">
            <TopNav.Brand as={Link} to="/">
              <Logo />
            </TopNav.Brand>
            <TopNav.Nav aria-label="Primary navigation" className={landingNavStyle.className}>
              <TopNav.Item as={Link} to="/overview" label="Docs" />
              <TopNav.Item as={Link} to="/bundlers" label="Bundling" />
              <TopNav.Item as={Link} to="/tokens" label="Tokens" />
              <TopNav.Item as={Link} to="/theme-builder" label="Theme Builder" />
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

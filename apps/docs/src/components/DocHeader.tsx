'use client';

import { Button } from '@cumulo/core/components/Button';
import { Icon } from '@cumulo/core/components/Icon';
import { Link as CumuloLink } from '@cumulo/core/components/Link';
import { useSidebar } from '@cumulo/core/components/Sidebar';
import { HStack } from '@cumulo/core/components/Stack';
import * as TopNav from '@cumulo/core/components/TopNav';
import { vars } from '@cumulo/core/contract';
import { keyframes, style } from '@cumulo/css';
import { Bars3Icon } from '@heroicons/react/24/outline';
import { Link } from '@renr/parcel-rsc-router';
import React from 'react';

import { ExternalArrowIcon, GitHubIcon, metaPillLinkStyle } from './ExternalLinks';
import { Logo } from './Logo';
import { useMobileNav } from './MobileNavContext';
import { SidebarNavToggle } from './Nav';
import { ThemeSwitcher } from './ThemeSwitcher';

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

const headerAnimation = keyframes({
  from: {
    opacity: 0,
    transform: `translateX(-${vars.spacing.md})`,
  },
  to: {
    opacity: 1,
    transform: 'translateX(0)',
  },
});

const headerBrandLinkStyle = style({
  animation: `${headerAnimation.name} ${vars.duration.slow} ${vars.ease.default}`,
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
          <TopNav.Brand as={Link} to="/">
            <Logo />
          </TopNav.Brand>
        )}
      </TopNav.Start>

      {/* Header Right Controls */}
      <TopNav.End>
        <HStack gap="xs" align="center">
          {reviewId ? (
            <CumuloLink
              href={`https://github.com/renrizzolo/cumulo/pull/${reviewId}`}
              external
              variant="plain"
              className={metaPillLinkStyle.className}
              aria-label={`Pull Request #${reviewId} deploy preview`}
            >
              <GitHubIcon />
              <span>PR #{reviewId}</span>
              <ExternalArrowIcon />
            </CumuloLink>
          ) : null}
          <ThemeSwitcher />
        </HStack>
      </TopNav.End>
    </TopNav.Root>
  );
}

'use client';

import { Button } from '@cumulo/core/components/Button';
import { useSidebar } from '@cumulo/core/components/Sidebar';
import { HStack } from '@cumulo/core/components/Stack';
import * as TopNav from '@cumulo/core/components/TopNav';
import { vars } from '@cumulo/core/contract';
import { keyframes, style } from '@cumulo/css';
import { Link } from '@renr/parcel-rsc-router';
import React from 'react';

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

function MenuIcon(): React.JSX.Element {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="4" x2="20" y1="6" y2="6" />
      <line x1="4" x2="20" y1="12" y2="12" />
      <line x1="4" x2="20" y1="18" y2="18" />
    </svg>
  );
}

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

export function DocHeader(): React.JSX.Element {
  const sidebar = useSidebar();
  const { isOpen: isMobileOpen, toggle: toggleMobileNav } = useMobileNav();

  return (
    <TopNav.Root translucent bordered>
      <TopNav.Start>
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
            <MenuIcon />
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
      </TopNav.Start>

      {/* Header Right Controls */}
      <TopNav.End>
        <ThemeSwitcher />
      </TopNav.End>
    </TopNav.Root>
  );
}

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import * as TopNav from '../src/components/TopNav.js';

function MockRouterLink({
  to,
  children,
  ...rest
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }): React.JSX.Element {
  return (
    <a href={to} {...rest}>
      {children}
    </a>
  );
}

describe('TopNav component', () => {
  it('renders a banner/header landmark with Start, Middle, and End regions', () => {
    render(
      <TopNav.Root data-testid="top-nav">
        <TopNav.Start sideNavToggle={<button type="button">Toggle</button>}>
          <TopNav.Brand href="/">Acme</TopNav.Brand>
        </TopNav.Start>
        <TopNav.Middle>
          <input aria-label="Search" />
        </TopNav.Middle>
        <TopNav.End>
          <button type="button">Profile</button>
        </TopNav.End>
      </TopNav.Root>,
    );

    const header = screen.getByRole('banner');
    expect(header).toBe(screen.getByTestId('top-nav'));
    expect(screen.getByRole('button', { name: 'Toggle' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Acme' })).toHaveAttribute('href', '/');
    expect(screen.getByLabelText('Search')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Profile' })).toBeInTheDocument();
  });

  it('supports custom semantic element via `as`', () => {
    render(
      <TopNav.Root as="div" data-testid="top-nav-div">
        <TopNav.Start>Brand</TopNav.Start>
      </TopNav.Root>,
    );

    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(screen.getByTestId('top-nav-div').tagName).toBe('DIV');
  });

  it('renders TopNav.Nav with TopNav.Item links, buttons, active, and disabled states', async () => {
    const user = userEvent.setup();
    const handleAction = vi.fn();
    const handleDisabled = vi.fn();

    render(
      <TopNav.Root>
        <TopNav.Start>
          <TopNav.Nav aria-label="Workspace navigation">
            <TopNav.Item href="/projects" label="Projects" active />
            <TopNav.Item label="Create" onClick={handleAction} />
            <TopNav.Item label="Archived" disabled onClick={handleDisabled} />
          </TopNav.Nav>
        </TopNav.Start>
      </TopNav.Root>,
    );

    const nav = screen.getByRole('navigation', { name: 'Workspace navigation' });
    expect(nav).toBeInTheDocument();

    const activeLink = screen.getByRole('link', { name: 'Projects' });
    expect(activeLink).toHaveAttribute('href', '/projects');
    expect(activeLink).toHaveAttribute('aria-current', 'page');
    expect(activeLink).toHaveAttribute('data-active', 'true');

    const actionButton = screen.getByRole('button', { name: 'Create' });
    await user.click(actionButton);
    expect(handleAction).toHaveBeenCalledTimes(1);

    const disabledButton = screen.getByRole('button', { name: 'Archived' });
    expect(disabledButton).toBeDisabled();
    expect(disabledButton).toHaveAttribute('aria-disabled', 'true');
    await user.click(disabledButton);
    expect(handleDisabled).not.toHaveBeenCalled();
  });

  it('renders TopNav.Brand as a non-link element when href is omitted and TopNav.Divider as a vertical separator', () => {
    render(
      <TopNav.Root>
        <TopNav.Start>
          <TopNav.Brand data-testid="brand">Cumulo</TopNav.Brand>
          <TopNav.Divider data-testid="divider" />
        </TopNav.Start>
      </TopNav.Root>,
    );

    expect(screen.getByTestId('brand').tagName).toBe('DIV');
    const divider = screen.getByRole('separator');
    expect(divider).toBe(screen.getByTestId('divider'));
    expect(divider).toHaveAttribute('aria-orientation', 'vertical');
  });

  it('prevents keyboard and click activation on disabled link items and supports polymorphic render on TopNav.Brand', async () => {
    const user = userEvent.setup();
    const handleDisabledLink = vi.fn();

    render(
      <TopNav.Root>
        <TopNav.Start>
          <TopNav.Brand render={<MockRouterLink to="/home" />} data-testid="brand-render">
            Acme
          </TopNav.Brand>
          <TopNav.Nav>
            <TopNav.Item
              href="/billing"
              label="Billing"
              disabled
              onClick={handleDisabledLink}
              data-testid="disabled-link"
            />
          </TopNav.Nav>
        </TopNav.Start>
      </TopNav.Root>,
    );

    const brandAnchor = screen.getByTestId('brand-render');
    expect(brandAnchor.tagName).toBe('A');
    expect(brandAnchor).toHaveAttribute('href', '/home');
    expect(brandAnchor).not.toHaveAttribute('to');

    const disabledLink = screen.getByTestId('disabled-link');
    expect(disabledLink.tagName).toBe('A');
    expect(disabledLink).not.toHaveAttribute('href');
    expect(disabledLink).toHaveAttribute('tabindex', '-1');
    expect(disabledLink).toHaveAttribute('aria-disabled', 'true');
    await user.click(disabledLink);
    expect(handleDisabledLink).not.toHaveBeenCalled();
  });
});

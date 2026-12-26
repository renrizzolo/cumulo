import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as Card from '../src/components/Card.js';
import { Checkbox } from '../src/components/Checkbox.js';
import { Container } from '../src/components/Container.js';
import * as Field from '../src/components/Field.js';
import { Flow } from '../src/components/Flow.js';
import * as Grid from '../src/components/Grid.js';
import { Input } from '../src/components/Input.js';
import { Label } from '../src/components/Label.js';
import { Link } from '../src/components/Link.js';
import * as Menu from '../src/components/Menu.js';
import { Panel } from '../src/components/Panel.js';
import * as Select from '../src/components/Select.js';
import * as Sidebar from '../src/components/Sidebar.js';
import * as SideNav from '../src/components/SideNav.js';
import { Slider } from '../src/components/Slider.js';
import { Switch } from '../src/components/Switch.js';
import { Textarea } from '../src/components/Textarea.js';
import * as TopNav from '../src/components/TopNav.js';

afterEach(() => {
  cleanup();
});

function MockRouterLink({
  to,
  children,
  ...rest
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }): React.JSX.Element {
  return (
    <a href={to} data-mock-router="true" {...rest}>
      {children}
    </a>
  );
}

describe('PR 3: Core API consistency', () => {
  describe('Standalone controls inside Field.Root', () => {
    it('auto-wires Input, Label, Description, and Error (invalid/disabled/required)', () => {
      render(
        <Field.Root id="email" invalid disabled required>
          <Label>Email</Label>
          <Input aria-describedby="external-hint" />
          <Field.Description>We will never share it.</Field.Description>
          <Field.Error>Invalid email</Field.Error>
        </Field.Root>,
      );

      const input = screen.getByRole('textbox', { name: /Email/ });
      expect(input).toHaveAttribute('id', 'email');
      expect(input).toBeDisabled();
      expect(input).toBeRequired();
      expect(input).toHaveAttribute('aria-invalid', 'true');

      const describedBy = input.getAttribute('aria-describedby') ?? '';
      expect(describedBy).toContain('external-hint');
      expect(describedBy).toContain('email-description');
      expect(describedBy).toContain('email-error');

      const label = screen.getByText('Email');
      expect(label).toHaveAttribute('for', 'email');
      expect(label.textContent).toContain('*');

      const error = screen.getByText('Invalid email');
      expect(error).toHaveAttribute('aria-live', 'polite');
    });

    it('auto-wires standalone Textarea inside Field.Root', () => {
      render(
        <Field.Root id="bio" invalid disabled required>
          <Label>Bio</Label>
          <Textarea />
          <Field.Error>Required</Field.Error>
        </Field.Root>,
      );

      const textarea = screen.getByRole('textbox', { name: /Bio/ });
      expect(textarea).toHaveAttribute('id', 'bio');
      expect(textarea).toBeDisabled();
      expect(textarea).toBeRequired();
      expect(textarea).toHaveAttribute('aria-invalid', 'true');
      expect(textarea.getAttribute('aria-describedby')).toContain('bio-error');
    });

    it('auto-wires standalone Checkbox inside Field.Root', () => {
      render(
        <Field.Root id="terms" invalid disabled required>
          <Label>Accept terms</Label>
          <Checkbox />
          <Field.Error>Must accept</Field.Error>
        </Field.Root>,
      );

      const checkbox = screen.getByRole('checkbox', { name: /Accept terms/ });
      expect(checkbox).toHaveAttribute('id', 'terms');
      expect(checkbox).toBeDisabled();
      expect(checkbox).toBeRequired();
      expect(checkbox).toHaveAttribute('aria-invalid', 'true');
    });

    it('auto-wires standalone Switch inside Field.Root', () => {
      render(
        <Field.Root id="notify" disabled required>
          <Label>Notifications</Label>
          <Switch />
        </Field.Root>,
      );

      const toggle = screen.getByRole('switch', { name: /Notifications/ });
      expect(toggle).toHaveAttribute('id', 'notify');
      expect(toggle).toBeDisabled();
      expect(toggle).toBeRequired();
    });

    it('auto-wires standalone Slider inside Field.Root', () => {
      render(
        <Field.Root id="volume" disabled required>
          <Label>Volume</Label>
          <Slider defaultValue={50} />
        </Field.Root>,
      );

      const slider = screen.getByRole('slider', { name: /Volume/ });
      expect(slider).toHaveAttribute('id', 'volume');
      expect(slider).toBeDisabled();
      expect(slider).toHaveAttribute('required');
    });

    it('auto-wires standalone Select.Root inside Field.Root', () => {
      render(
        <Field.Root id="country" invalid disabled required>
          <Label>Country</Label>
          <Select.Root>
            <Select.Option value="au">Australia</Select.Option>
          </Select.Root>
          <Field.Error>Pick a country</Field.Error>
        </Field.Root>,
      );

      const select = screen.getByRole('combobox', { name: /Country/ });
      expect(select).toHaveAttribute('id', 'country');
      expect(select).toBeDisabled();
      expect(select).toHaveAttribute('aria-invalid', 'true');
    });

    it('renders Field.Group as a fieldset element', () => {
      render(
        <Field.Group data-testid="group">
          <legend>Contact</legend>
          <Field.Root>
            <Field.Label>Name</Field.Label>
            <Field.Input />
          </Field.Root>
        </Field.Group>,
      );

      expect(screen.getByTestId('group').tagName).toBe('FIELDSET');
    });
  });

  describe('render prop polymorphism', () => {
    it('supports element and function render props on Link and chains handlers', async () => {
      const user = userEvent.setup();
      const handleElementClick = vi.fn();
      const handleLinkClick = vi.fn();

      render(
        <>
          <Link
            render={<MockRouterLink to="/docs" onClick={handleElementClick} />}
            onClick={handleLinkClick}
          >
            Docs
          </Link>
          <Link
            render={(props) => (
              <a {...props} href="/api" data-fn-render="true">
                {props.children}
              </a>
            )}
          >
            API
          </Link>
        </>,
      );

      const docsLink = screen.getByRole('link', { name: 'Docs' });
      expect(docsLink).toHaveAttribute('href', '/docs');
      expect(docsLink).toHaveAttribute('data-mock-router', 'true');
      await user.click(docsLink);
      expect(handleElementClick).toHaveBeenCalledTimes(1);
      expect(handleLinkClick).toHaveBeenCalledTimes(1);

      const apiLink = screen.getByRole('link', { name: 'API' });
      expect(apiLink).toHaveAttribute('href', '/api');
      expect(apiLink).toHaveAttribute('data-fn-render', 'true');
    });

    it('supports render prop on SideNav.Item and guards disabled links', async () => {
      const user = userEvent.setup();
      const handleClick = vi.fn();

      render(
        <SideNav.Root>
          <SideNav.Item render={<MockRouterLink to="/settings" />} label="Settings" active />
          <SideNav.Item
            render={<MockRouterLink to="/blocked" onClick={handleClick} />}
            label="Blocked"
            disabled
          />
        </SideNav.Root>,
      );

      const settings = screen.getByRole('link', { name: 'Settings' });
      expect(settings).toHaveAttribute('href', '/settings');
      expect(settings).toHaveAttribute('data-mock-router', 'true');
      expect(settings).toHaveAttribute('aria-current', 'page');

      const blocked = screen.getByText('Blocked').closest('a');
      if (!blocked) {
        throw new Error('Expected blocked SideNav.Item to render an anchor');
      }
      expect(blocked).not.toHaveAttribute('href');
      expect(blocked).toHaveAttribute('aria-disabled', 'true');
      await user.click(blocked);
      expect(handleClick).not.toHaveBeenCalled();
    });

    it('supports render prop on TopNav.Brand and TopNav.Item', () => {
      render(
        <TopNav.Root>
          <TopNav.Start>
            <TopNav.Brand render={<MockRouterLink to="/" />}>Cumulo</TopNav.Brand>
            <TopNav.Nav>
              <TopNav.Item render={<MockRouterLink to="/guides" />} label="Guides" active />
            </TopNav.Nav>
          </TopNav.Start>
        </TopNav.Root>,
      );

      expect(screen.getByRole('link', { name: 'Cumulo' })).toHaveAttribute('href', '/');
      const guides = screen.getByRole('link', { name: 'Guides' });
      expect(guides).toHaveAttribute('href', '/guides');
      expect(guides).toHaveAttribute('aria-current', 'page');
    });

    it('supports render prop on Menu.Item', async () => {
      const user = userEvent.setup();

      render(
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Content>
            <Menu.Item render={<MockRouterLink to="/profile" />}>Profile</Menu.Item>
          </Menu.Content>
        </Menu.Root>,
      );

      await user.click(screen.getByRole('button', { name: 'Open' }));
      const profile = screen.getByRole('menuitem', { name: 'Profile', hidden: true });
      expect(profile.tagName).toBe('A');
      expect(profile).toHaveAttribute('href', '/profile');
      expect(profile).toHaveAttribute('data-mock-router', 'true');
    });
  });

  describe('Renamed layout props, polymorphic tags & displayName', () => {
    it('supports Flow gap, Container as, Panel scroll/responsive props, and Sidebar as/hoverBehavior', () => {
      render(
        <Container as="section" data-testid="container">
          <Flow gap={{ initial: 'md', md: 'xl' }} data-testid="flow">
            <Panel
              direction={{ initial: 'column', md: 'row' }}
              padding={{ initial: 'sm', lg: 'md' }}
              divider={{ initial: 'bottom', md: 'right' }}
              scroll="y"
              data-testid="panel"
            >
              Content
            </Panel>
            <Sidebar.Root as="aside" hoverBehavior="tooltip" data-testid="sidebar">
              <Sidebar.Body>Nav</Sidebar.Body>
            </Sidebar.Root>
          </Flow>
        </Container>,
      );

      expect(screen.getByTestId('container').tagName).toBe('SECTION');
      expect(screen.getByTestId('flow')).toBeInTheDocument();
      expect(screen.getByTestId('panel')).toBeInTheDocument();
      expect(screen.getByTestId('sidebar').tagName).toBe('ASIDE');
    });

    it('sets canonical Root displayNames on Card, Grid, and Select', () => {
      expect(Card.Root.displayName).toBe('Card.Root');
      expect(Grid.Root.displayName).toBe('Grid.Root');
      expect(Select.Root.displayName).toBe('Select.Root');
    });
  });
});

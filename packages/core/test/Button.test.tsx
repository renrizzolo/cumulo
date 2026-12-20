import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Button, ButtonAnchor } from '../src/components/Button';

function MockRouterLink({
  to,
  children,
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }): React.JSX.Element {
  return (
    <a href={to} data-router="true" {...props}>
      {children}
    </a>
  );
}

afterEach(() => {
  cleanup();
});

describe('Button component', () => {
  it('renders without crashing', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByRole('button', { name: 'Click me' })).toBeInTheDocument();
  });

  it('handles click events when enabled', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();

    render(<Button onClick={handleClick}>Submit</Button>);

    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('prevents click events when disabled', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();

    render(
      <Button disabled onClick={handleClick}>
        Disabled Action
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Disabled Action' });
    expect(button).toBeDisabled();

    await user.click(button);
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('renders icon at start or end relative to content', () => {
    const { rerender } = render(
      <Button icon={<span data-testid="icon">★</span>} iconPosition="start">
        Star
      </Button>,
    );

    const button = screen.getByRole('button');
    expect(button.firstChild).toHaveAttribute('data-testid', 'icon');

    rerender(
      <Button icon={<span data-testid="icon">★</span>} iconPosition="end">
        Star
      </Button>,
    );
    expect(button.lastChild).toHaveAttribute('data-testid', 'icon');
  });

  it('renders ButtonAnchor as an anchor element and supports external links', () => {
    render(
      <ButtonAnchor href="https://example.com" external>
        Docs
      </ButtonAnchor>,
    );

    const link = screen.getByRole('link', { name: 'Docs' });
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', 'https://example.com');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).not.toHaveAttribute('type');
  });

  it('disables ButtonAnchor navigation and clicks when disabled', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();

    render(
      <ButtonAnchor href="https://example.com" disabled onClick={handleClick}>
        Disabled Link
      </ButtonAnchor>,
    );

    const link = screen.getByText('Disabled Link');
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('tabindex', '-1');
    expect(link).not.toHaveAttribute('href');

    await user.click(link);
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('supports rendering a custom router link via render prop on ButtonAnchor', () => {
    render(
      <ButtonAnchor variant="secondary" render={<MockRouterLink to="/overview" />}>
        Get started
      </ButtonAnchor>,
    );

    const link = screen.getByRole('link', { name: 'Get started' });
    expect(link).toHaveAttribute('href', '/overview');
    expect(link).toHaveAttribute('data-router', 'true');
  });

  it('blocks render element onClick when ButtonAnchor is disabled', async () => {
    const user = userEvent.setup();
    const handleElementClick = vi.fn();

    render(
      <ButtonAnchor
        disabled
        render={<MockRouterLink to="/overview" onClick={handleElementClick} />}
      >
        Disabled Router Link
      </ButtonAnchor>,
    );

    const link = screen.getByText('Disabled Router Link');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('tabindex', '-1');

    await user.click(link);
    expect(handleElementClick).not.toHaveBeenCalled();
  });

  it('gives a disabled ButtonAnchor a link role and ignores a render element href', async () => {
    const user = userEvent.setup();
    const handleElementClick = vi.fn();

    render(
      <ButtonAnchor
        disabled
        render={<a href="/leak" aria-label="Disabled" onClick={handleElementClick} />}
        aria-disabled={false}
      >
        Disabled
      </ButtonAnchor>,
    );

    const link = screen.getByRole('link', { name: 'Disabled' });
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).not.toHaveAttribute('href');

    await user.click(link);
    expect(handleElementClick).not.toHaveBeenCalled();
  });
});

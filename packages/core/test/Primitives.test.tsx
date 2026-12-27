import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';

import {
  Alert,
  Button,
  Container,
  Flow,
  Grid,
  HStack,
  Input,
  Kbd,
  Link,
  Select,
  createSelect,
  Spinner,
  Stack,
  VStack,
} from '../src/index.js';

describe('Button loading state', () => {
  it('sets aria-busy and prevents clicks when loading is true', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <Button loading onClick={onClick}>
        Save Changes
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Save Changes' });
    expect(button).not.toBeDisabled();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-busy', 'true');

    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Input adornments', () => {
  it('renders leading and trailing slots alongside input', () => {
    render(
      <Input
        placeholder="Search..."
        leading={<span data-testid="leading-icon">🔍</span>}
        trailing={<Kbd data-testid="trailing-kbd">/</Kbd>}
      />,
    );

    expect(screen.getByPlaceholderText('Search...')).toBeInTheDocument();
    expect(screen.getByTestId('leading-icon')).toBeInTheDocument();
    expect(screen.getByTestId('trailing-kbd')).toBeInTheDocument();
  });
});

describe('Select Component', () => {
  it('renders placeholder option and handles value selection', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <Select.Root
        aria-label="Framework"
        placeholder="Select framework"
        defaultValue=""
        onChange={onChange}
      >
        <option value="react">React</option>
        <option value="solid">Solid</option>
      </Select.Root>,
    );

    const select = screen.getByRole('combobox', { name: 'Framework' });
    expect(select).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Select framework' })).toBeDisabled();

    await user.selectOptions(select, 'react');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(select).toHaveValue('react');
  });

  it('supports strictly typed createSelect / Select.create factory and onValueChange', async () => {
    const user = userEvent.setup();
    type Framework = 'react' | 'solid';
    const FrameworkSelect = createSelect<Framework>();
    const onValueChange = vi.fn<(value: Framework) => void>();

    render(
      <FrameworkSelect.Root
        aria-label="Typed Framework"
        defaultValue="react"
        onValueChange={onValueChange}
      >
        <FrameworkSelect.Option value="react">React</FrameworkSelect.Option>
        <FrameworkSelect.Option value="solid">Solid</FrameworkSelect.Option>
      </FrameworkSelect.Root>,
    );

    const select = screen.getByRole('combobox', { name: 'Typed Framework' });
    await user.selectOptions(select, 'solid');
    expect(onValueChange).toHaveBeenCalledWith('solid');
  });
});

describe('Alert Component', () => {
  it('uses role="status" for info/success and role="alert" for warning/error', () => {
    const { rerender } = render(
      <Alert.Root intent="info">
        <Alert.Icon />
        <Alert.Content>
          <Alert.Title>Update available</Alert.Title>
          <Alert.Description>A new version is ready to install.</Alert.Description>
        </Alert.Content>
      </Alert.Root>,
    );

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText('Update available')).toBeInTheDocument();

    rerender(
      <Alert.Root intent="error">
        <Alert.Icon />
        <Alert.Content>
          <Alert.Title>Deployment failed</Alert.Title>
        </Alert.Content>
      </Alert.Root>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();

    rerender(
      <Alert.Root intent="info" live="off">
        <Alert.Content>
          <Alert.Title>Static notice</Alert.Title>
        </Alert.Content>
      </Alert.Root>,
    );

    const region = screen.getByRole('region', { name: 'Static notice' });
    expect(region).toHaveAttribute('aria-live', 'off');
  });
});

describe('Grid, Spinner, Kbd, and Link primitives', () => {
  it('renders without crashing and exposes expected roles', () => {
    render(
      <Grid.Root columns={2} gap="md">
        <Grid.Item colSpan={2}>
          <Spinner label="Fetching data" />
          <Kbd>⌘K</Kbd>
          <Link href="https://example.com" external>
            External Docs
          </Link>
        </Grid.Item>
      </Grid.Root>,
    );

    expect(screen.getByRole('status', { name: 'Fetching data' })).toBeInTheDocument();
    expect(screen.getByText('⌘K').tagName).toBe('KBD');
    const link = screen.getByRole('link', { name: 'External Docs (opens in new tab)' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('accepts responsive object props on Stack, HStack, VStack, Grid, Container, and Flow', () => {
    render(
      <Container size={{ initial: 'sm', lg: 'xl' }} padding={{ initial: 'sm', md: 'lg' }}>
        <Flow space={{ initial: 'md', lg: 'xl' }}>
          <Stack direction={{ initial: 'column', md: 'row' }} gap={{ initial: 'sm', lg: 'xl' }}>
            <HStack direction={{ md: 'column' }} gap={{ initial: 'xs', md: 'md' }}>
              <span>HStack Child</span>
            </HStack>
            <VStack gap={{ initial: 'xs', xl: 'lg' }}>
              <span>VStack Child</span>
            </VStack>
          </Stack>
          <Grid.Root columns={{ initial: 1, md: 2, lg: 3 }} gap={{ initial: 'sm', lg: 'lg' }}>
            <Grid.Item colSpan={{ initial: 1, md: 2 }}>
              <span>Grid Item</span>
            </Grid.Item>
          </Grid.Root>
        </Flow>
      </Container>,
    );

    expect(screen.getByText('HStack Child')).toBeInTheDocument();
    expect(screen.getByText('VStack Child')).toBeInTheDocument();
    expect(screen.getByText('Grid Item')).toBeInTheDocument();
  });
});

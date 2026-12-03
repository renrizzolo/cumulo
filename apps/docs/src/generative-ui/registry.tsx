'use client';

import * as Alert from '@cumulo/core/components/Alert';
import * as Avatar from '@cumulo/core/components/Avatar';
import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import * as ButtonGroup from '@cumulo/core/components/ButtonGroup';
import * as Card from '@cumulo/core/components/Card';
import { Code } from '@cumulo/core/components/Code';
import * as Collapsible from '@cumulo/core/components/Collapsible';
import * as DescriptionList from '@cumulo/core/components/DescriptionList';
import { Divider } from '@cumulo/core/components/Divider';
import * as Field from '@cumulo/core/components/Field';
import * as Grid from '@cumulo/core/components/Grid';
import { Heading } from '@cumulo/core/components/Heading';
import { Link } from '@cumulo/core/components/Link';
import * as List from '@cumulo/core/components/List';
import { Progress } from '@cumulo/core/components/Progress';
import * as Select from '@cumulo/core/components/Select';
import { HStack, Stack, VStack } from '@cumulo/core/components/Stack';
import * as Table from '@cumulo/core/components/Table';
import * as Tabs from '@cumulo/core/components/Tabs';
import { Text } from '@cumulo/core/components/Text';
import { defineRegistry, useBoundProp, type StateModel } from '@json-render/react';
import React from 'react';

import { catalog } from './catalog';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function setByPointer(state: StateModel, pointer: string, value: unknown): StateModel {
  const segments = pointer.replace(/^\//, '').split('/').filter(Boolean);
  if (segments.length === 0) return state;

  const clone: StateModel = structuredClone(state);
  let cursor: Record<string, unknown> = clone;
  for (let i = 0; i < segments.length - 1; i += 1) {
    const key = segments[i];
    const next = cursor[key];
    if (!isRecord(next)) {
      const created: Record<string, unknown> = {};
      cursor[key] = created;
      cursor = created;
    } else {
      cursor = next;
    }
  }
  cursor[segments[segments.length - 1]] = value;
  return clone;
}

export function createCumuloRegistry(onActionMessage: (message: string) => void) {
  return defineRegistry(catalog, {
    components: {
      // ── Layout ────────────────────────────────────────────────────────
      Card: ({ props, children, slots }) => {
        const footerCount = React.Children.count(slots?.footer);
        return (
          <Card.Root padding={props.padding ?? 'lg'} gap="md">
            {props.title || props.description ? (
              <Card.Header
                title={
                  props.title ? (
                    <Heading as="h3" size="md">
                      {props.title}
                    </Heading>
                  ) : undefined
                }
                description={
                  props.description ? (
                    <Text type="caption" color="muted">
                      {props.description}
                    </Text>
                  ) : undefined
                }
              />
            ) : null}
            <Card.Body gap="md" width="full">
              {children}
            </Card.Body>
            {footerCount > 0 ? (
              <Card.Footer
                gap="sm"
                justify={footerCount === 1 ? 'end' : 'between'}
                align="center"
                wrap="wrap"
                width="full"
              >
                {slots?.footer}
              </Card.Footer>
            ) : null}
          </Card.Root>
        );
      },

      Stack: ({ props, children }) => {
        const direction = props.direction === 'horizontal' ? 'row' : 'column';
        return (
          <Stack
            direction={direction}
            gap={props.gap ?? 'md'}
            align={props.align ?? (direction === 'row' ? 'center' : 'stretch')}
            justify={props.justify ?? 'start'}
            wrap={direction === 'row' ? 'wrap' : 'nowrap'}
            width="full"
          >
            {children}
          </Stack>
        );
      },

      Grid: ({ props, children }) => {
        const cols = props.columns ?? 2;
        return (
          <Grid.Root
            columns={
              cols >= 3 ? { initial: 1, sm: 2, lg: 3 } : cols === 2 ? { initial: 1, md: 2 } : 1
            }
            gap={props.gap ?? 'md'}
          >
            {children}
          </Grid.Root>
        );
      },

      Divider: ({ props }) => <Divider orientation={props.orientation ?? 'horizontal'} />,

      Tabs: ({ props, bindings, emit }) => {
        const [value, setValue] = useBoundProp<string | null>(props.value, bindings?.value);
        const active = value ?? props.tabs[0]?.value;
        return (
          <Tabs.Root
            value={active}
            onValueChange={(next) => {
              setValue(next);
              emit('change');
            }}
          >
            <Tabs.List>
              {props.tabs.map((tab) => (
                <Tabs.Trigger key={tab.value} value={tab.value}>
                  {tab.label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </Tabs.Root>
        );
      },

      Collapsible: ({ props, children }) => (
        <Collapsible.Root defaultOpen={props.defaultOpen ?? false}>
          <Collapsible.Trigger width="full">{props.title}</Collapsible.Trigger>
          <Collapsible.Content width="full">
            <VStack gap="md" width="full">
              {children}
            </VStack>
          </Collapsible.Content>
        </Collapsible.Root>
      ),

      // ── Data Display & Feedback ───────────────────────────────────────
      Heading: ({ props }) => {
        const level = props.level ?? 'h2';
        const size = level === 'h1' ? '2xl' : level === 'h2' ? 'xl' : level === 'h3' ? 'lg' : 'md';
        return (
          <Heading as={level} size={size}>
            {props.text}
          </Heading>
        );
      },

      Text: ({ props }) => {
        if (props.variant === 'code') {
          return <Code>{props.text}</Code>;
        }
        if (props.variant === 'muted') {
          return (
            <Text type="caption" color="muted">
              {props.text}
            </Text>
          );
        }
        return <Text type={props.variant ?? 'body'}>{props.text}</Text>;
      },

      Badge: ({ props }) => (
        <Badge
          color={props.color ?? undefined}
          intent={props.color ? undefined : (props.intent ?? 'primary')}
          variant={props.color ? undefined : (props.variant ?? 'secondary')}
        >
          {props.text}
        </Badge>
      ),

      Avatar: ({ props }) => (
        <Avatar.Root
          name={props.name}
          src={props.src ?? undefined}
          size={props.size ?? 'md'}
          color={props.color ?? undefined}
          shape={props.shape ?? undefined}
        />
      ),

      Alert: ({ props }) => (
        <Alert.Root intent={props.intent ?? 'info'}>
          <Alert.Icon />
          <Alert.Content>
            <Alert.Title>{props.title}</Alert.Title>
            {props.description ? <Alert.Description>{props.description}</Alert.Description> : null}
          </Alert.Content>
        </Alert.Root>
      ),

      Metric: ({ props }) => {
        const badgeIntent =
          props.changeType === 'positive'
            ? 'success'
            : props.changeType === 'negative'
              ? 'error'
              : 'info';
        return (
          <Card.Root padding="md">
            <Card.Body gap="sm" width="full">
              <HStack justify="between" align="center" gap="sm" wrap="wrap">
                <Text type="caption" color="muted">
                  {props.label}
                </Text>
                {props.change ? (
                  <Badge intent={badgeIntent} variant="secondary">
                    {props.change}
                  </Badge>
                ) : null}
              </HStack>
              <Heading as="h3" size="2xl">
                {props.prefix ?? ''}
                {props.value}
                {props.suffix ?? ''}
              </Heading>
            </Card.Body>
          </Card.Root>
        );
      },

      Progress: ({ props }) => (
        <VStack gap="sm" width="full">
          {props.label || props.value !== null ? (
            <HStack justify="between" align="center" gap="sm">
              {props.label ? <Text type="label">{props.label}</Text> : null}
              {props.value !== null ? (
                <Text type="caption" color="muted">
                  {props.value}%
                </Text>
              ) : null}
            </HStack>
          ) : null}
          <Progress
            label={props.label ?? 'Progress'}
            value={props.value}
            intent={props.intent ?? 'primary'}
          />
        </VStack>
      ),

      Table: ({ props }) => (
        <Table.Root interactive>
          {props.caption ? <Table.Caption>{props.caption}</Table.Caption> : null}
          <Table.Header>
            <Table.Row>
              {props.columns.map((column) => (
                <Table.Head key={column}>{column}</Table.Head>
              ))}
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {props.rows.map((row) => {
              const rowKey = row.join('|');
              return (
                <Table.Row key={rowKey}>
                  {row.map((cell, colPos) => (
                    <Table.Cell key={`${rowKey}-${props.columns[colPos] ?? cell}`}>
                      {cell}
                    </Table.Cell>
                  ))}
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table.Root>
      ),

      DescriptionList: ({ props }) => (
        <DescriptionList.Root orientation={props.orientation ?? 'horizontal'}>
          {props.items.map((item) => (
            <DescriptionList.Item key={item.term}>
              <DescriptionList.Term>{item.term}</DescriptionList.Term>
              <DescriptionList.Description>{item.description}</DescriptionList.Description>
            </DescriptionList.Item>
          ))}
        </DescriptionList.Root>
      ),

      List: ({ props }) => {
        const variant = props.variant ?? 'bullet';
        if (variant === 'ordered') {
          return (
            <List.Root variant="ordered">
              {props.items.map((item) => (
                <List.Item key={item} variant="ordered">
                  {item}
                </List.Item>
              ))}
            </List.Root>
          );
        }
        return (
          <List.Root variant={variant}>
            {props.items.map((item) => (
              <List.Item key={item} variant={variant}>
                {item}
              </List.Item>
            ))}
          </List.Root>
        );
      },

      // ── Form Inputs ───────────────────────────────────────────────────
      Input: ({ props, bindings }) => {
        const [value, setValue] = useBoundProp<string | null>(props.value, bindings?.value);
        return (
          <Field.Root>
            <Field.Label>{props.label}</Field.Label>
            <Field.Input
              name={props.name}
              type={props.type ?? 'text'}
              value={value ?? ''}
              placeholder={props.placeholder ?? undefined}
              onValueChange={setValue}
            />
          </Field.Root>
        );
      },

      Textarea: ({ props, bindings }) => {
        const [value, setValue] = useBoundProp<string | null>(props.value, bindings?.value);
        return (
          <Field.Root>
            <Field.Label>{props.label}</Field.Label>
            <Field.Textarea
              name={props.name}
              rows={props.rows ?? undefined}
              value={value ?? ''}
              placeholder={props.placeholder ?? undefined}
              onValueChange={setValue}
            />
          </Field.Root>
        );
      },

      Select: ({ props, bindings, emit }) => {
        const [value, setValue] = useBoundProp<string | null>(props.value, bindings?.value);
        return (
          <Field.Root>
            <Field.Label>{props.label}</Field.Label>
            <Field.Select
              name={props.name}
              value={value ?? props.options[0] ?? ''}
              onValueChange={(next) => {
                setValue(next);
                emit('change');
              }}
            >
              {props.options.map((option) => (
                <Select.Option key={option} value={option}>
                  {option}
                </Select.Option>
              ))}
            </Field.Select>
          </Field.Root>
        );
      },

      Checkbox: ({ props, bindings, emit }) => {
        const [checked, setChecked] = useBoundProp<boolean | null>(
          props.checked,
          bindings?.checked,
        );
        return (
          <Field.Root>
            <HStack gap="sm" align="center">
              <Field.Checkbox
                name={props.name}
                checked={checked ?? false}
                onCheckedChange={(next) => {
                  setChecked(next);
                  emit('change');
                }}
              />
              <Field.Label>{props.label}</Field.Label>
            </HStack>
          </Field.Root>
        );
      },

      RadioGroup: ({ props, bindings, emit }) => {
        const [value, setValue] = useBoundProp<string | null>(props.value, bindings?.value);
        return (
          <Field.Root>
            <Field.Label>{props.label}</Field.Label>
            <Field.RadioGroup
              name={props.name}
              value={value ?? props.options[0] ?? ''}
              onValueChange={(next) => {
                setValue(next);
                emit('change');
              }}
            >
              {props.options.map((option) => (
                <Field.Radio key={option} value={option}>
                  {option}
                </Field.Radio>
              ))}
            </Field.RadioGroup>
          </Field.Root>
        );
      },

      Switch: ({ props, bindings, emit }) => {
        const [checked, setChecked] = useBoundProp<boolean | null>(
          props.checked,
          bindings?.checked,
        );
        return (
          <Field.Root>
            <HStack justify="between" align="center" gap="md" width="full">
              <VStack gap="sm">
                <Field.Label>{props.label}</Field.Label>
                {props.description ? (
                  <Field.Description>{props.description}</Field.Description>
                ) : null}
              </VStack>
              <Field.Switch
                name={props.name}
                checked={checked ?? false}
                onCheckedChange={(next) => {
                  setChecked(next);
                  emit('change');
                }}
              />
            </HStack>
          </Field.Root>
        );
      },

      Slider: ({ props, bindings, emit }) => {
        const [value, setValue] = useBoundProp<number | null>(props.value, bindings?.value);
        const min = props.min ?? 0;
        const max = props.max ?? 100;
        const current = value ?? min;
        return (
          <Field.Root>
            <HStack justify="between" align="center" gap="sm">
              {props.label ? <Field.Label>{props.label}</Field.Label> : null}
              <Text type="caption" color="muted">
                {current}
              </Text>
            </HStack>
            <Field.Slider
              min={min}
              max={max}
              step={props.step ?? 1}
              value={current}
              onValueChange={(next) => {
                setValue(next);
                emit('change');
              }}
            />
          </Field.Root>
        );
      },

      // ── Actions ───────────────────────────────────────────────────────
      Button: ({ props, emit }) => (
        <Button
          type="button"
          variant={props.variant ?? 'primary'}
          intent={props.intent ?? 'primary'}
          disabled={props.disabled ?? false}
          onClick={() => emit('press')}
        >
          {props.label}
        </Button>
      ),

      ButtonGroup: ({ props, bindings, emit }) => {
        const [value, setValue] = useBoundProp<string | null>(props.value, bindings?.value);
        return (
          <ButtonGroup.Root
            value={value ?? props.buttons[0]?.value}
            onValueChange={(next) => {
              setValue(next);
              emit('change');
            }}
          >
            {props.buttons.map((button) => (
              <ButtonGroup.Item key={button.value} value={button.value}>
                {button.label}
              </ButtonGroup.Item>
            ))}
          </ButtonGroup.Root>
        );
      },

      Link: ({ props, emit }) => (
        <Link
          href={props.href}
          onClick={(event) => {
            event.preventDefault();
            emit('press');
          }}
        >
          {props.label}
        </Link>
      ),
    },

    actions: {
      setState: async (params, setState) => {
        if (!params?.statePath) return;
        setState((prev) => setByPointer(prev, params.statePath, params.value));
        if (params.statePath === '/status' && typeof params.value === 'string') {
          onActionMessage(params.value);
        } else if (params.statePath === '/form') {
          onActionMessage('Form values reset.');
        }
      },
      formSubmit: async (params) => {
        const label = params?.formName ? `${params.formName} submitted.` : 'Form submitted.';
        onActionMessage(label);
      },
      buttonClick: async (params) => {
        onActionMessage(params?.message ?? 'Action triggered.');
      },
      linkClick: async (params) => {
        onActionMessage(`Navigated to ${params?.href ?? '#'}.`);
      },
    },
  });
}

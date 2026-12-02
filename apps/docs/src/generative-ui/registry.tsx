'use client';

import * as Alert from '@cumulo/core/components/Alert';
import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import * as Card from '@cumulo/core/components/Card';
import * as DescriptionList from '@cumulo/core/components/DescriptionList';
import { Divider } from '@cumulo/core/components/Divider';
import * as Field from '@cumulo/core/components/Field';
import * as Grid from '@cumulo/core/components/Grid';
import { Heading } from '@cumulo/core/components/Heading';
import { Progress } from '@cumulo/core/components/Progress';
import * as Select from '@cumulo/core/components/Select';
import { HStack, Stack, VStack } from '@cumulo/core/components/Stack';
import * as Table from '@cumulo/core/components/Table';
import { Text } from '@cumulo/core/components/Text';
import { vars } from '@cumulo/core/contract';
import { style } from '@cumulo/css';
import { defineRegistry, useBoundProp } from '@json-render/react';
import React from 'react';

import { INITIAL_STATE } from './candidates';
import { catalog } from './catalog';

const mutedTextStyle = style({
  color: vars.surface.muted,
});

const tableScrollStyle = style({
  width: '100%',
  overflowX: 'auto',
});

export function createCumuloRegistry(onActionMessage: (message: string) => void) {
  return defineRegistry(catalog, {
    components: {
      Card: ({ props, children }) => (
        <Card.Root>
          {props.title || props.description ? (
            <Card.Header>
              <VStack gap="sm" width="full">
                {props.title ? (
                  <Heading as="h3" size="md">
                    {props.title}
                  </Heading>
                ) : null}
                {props.description ? (
                  <Text type="caption" className={mutedTextStyle.className}>
                    {props.description}
                  </Text>
                ) : null}
              </VStack>
            </Card.Header>
          ) : null}
          <Card.Body>
            <VStack gap="md" width="full">
              {children}
            </VStack>
          </Card.Body>
        </Card.Root>
      ),

      Stack: ({ props, children }) => (
        <Stack
          direction={props.direction ?? 'column'}
          gap={props.gap ?? 'md'}
          wrap={props.direction === 'row' ? 'wrap' : 'nowrap'}
        >
          {children}
        </Stack>
      ),

      Grid: ({ props, children }) => {
        const cols = props.columns ?? 2;
        return (
          <Grid.Root
            columns={
              cols === 3 ? { initial: 1, sm: 2, lg: 3 } : cols === 2 ? { initial: 1, md: 2 } : 1
            }
            gap={props.gap ?? 'md'}
          >
            {children}
          </Grid.Root>
        );
      },

      Heading: ({ props }) => (
        <Heading as="h2" size={props.size ?? 'xl'}>
          {props.text}
        </Heading>
      ),

      Text: ({ props }) => <Text type={props.type ?? 'body'}>{props.text}</Text>,

      Badge: ({ props }) => (
        <Badge intent={props.intent ?? 'primary'} variant="secondary">
          {props.label}
        </Badge>
      ),

      Alert: ({ props }) => (
        <Alert.Root intent={props.intent ?? 'info'}>
          <Alert.Icon />
          <Alert.Content>
            <Alert.Title>{props.title}</Alert.Title>
            <Alert.Description>{props.description}</Alert.Description>
          </Alert.Content>
        </Alert.Root>
      ),

      Metric: ({ props }) => (
        <Card.Root>
          <Card.Body>
            <VStack gap="sm" width="full">
              <HStack justify="between" align="center" gap="sm" wrap="wrap">
                <Text type="caption" className={mutedTextStyle.className}>
                  {props.label}
                </Text>
                {props.badge ? (
                  <Badge intent={props.intent ?? 'primary'} variant="secondary">
                    {props.badge}
                  </Badge>
                ) : null}
              </HStack>
              <Heading as="h3" size="2xl">
                {props.value}
              </Heading>
            </VStack>
          </Card.Body>
        </Card.Root>
      ),

      Progress: ({ props }) => (
        <VStack gap="sm" width="full">
          <HStack justify="between" align="center" gap="sm">
            <Text type="label">{props.label}</Text>
            {props.value !== null ? (
              <Text type="caption" className={mutedTextStyle.className}>
                {props.value}%
              </Text>
            ) : null}
          </HStack>
          <Progress label={props.label} value={props.value} intent={props.intent ?? 'primary'} />
        </VStack>
      ),

      Table: ({ props }) => (
        <div className={tableScrollStyle.className}>
          <Table.Root interactive>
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
        </div>
      ),

      DescriptionList: ({ props }) => (
        <DescriptionList.Root orientation="horizontal">
          {props.items.map((item) => (
            <DescriptionList.Item key={item.term}>
              <DescriptionList.Term>{item.term}</DescriptionList.Term>
              <DescriptionList.Description>{item.description}</DescriptionList.Description>
            </DescriptionList.Item>
          ))}
        </DescriptionList.Root>
      ),

      Divider: () => <Divider />,

      Input: ({ props, bindings }) => {
        const [value, setValue] = useBoundProp<string>(props.value, bindings?.value);
        return (
          <Field.Root>
            <Field.Label>{props.label}</Field.Label>
            <Field.Input
              value={value ?? ''}
              placeholder={props.placeholder}
              onValueChange={setValue}
            />
          </Field.Root>
        );
      },

      Textarea: ({ props, bindings }) => {
        const [value, setValue] = useBoundProp<string>(props.value, bindings?.value);
        return (
          <Field.Root>
            <Field.Label>{props.label}</Field.Label>
            <Field.Textarea
              value={value ?? ''}
              placeholder={props.placeholder}
              onValueChange={setValue}
            />
          </Field.Root>
        );
      },

      Select: ({ props, bindings }) => {
        const [value, setValue] = useBoundProp<string>(props.value, bindings?.value);
        return (
          <Field.Root>
            <Field.Label>{props.label}</Field.Label>
            <Field.Select value={value ?? ''} onValueChange={setValue}>
              {props.options.map((option) => (
                <Select.Option key={option.value} value={option.value}>
                  {option.label}
                </Select.Option>
              ))}
            </Field.Select>
          </Field.Root>
        );
      },

      Switch: ({ props, bindings }) => {
        const [checked, setChecked] = useBoundProp<boolean>(props.checked, bindings?.checked);
        return (
          <Field.Root>
            <HStack justify="between" align="center" gap="md" width="full">
              <VStack gap="sm">
                <Field.Label>{props.label}</Field.Label>
                {props.description ? (
                  <Field.Description>{props.description}</Field.Description>
                ) : null}
              </VStack>
              <Field.Switch checked={checked ?? false} onCheckedChange={setChecked} />
            </HStack>
          </Field.Root>
        );
      },

      Slider: ({ props, bindings }) => {
        const [value, setValue] = useBoundProp<number>(props.value, bindings?.value);
        const current = value ?? props.min;
        return (
          <Field.Root>
            <HStack justify="between" align="center" gap="sm">
              <Field.Label>{props.label}</Field.Label>
              <Text type="caption" className={mutedTextStyle.className}>
                {current}
              </Text>
            </HStack>
            <Field.Slider
              min={props.min}
              max={props.max}
              step={props.step ?? 1}
              value={current}
              onValueChange={setValue}
            />
          </Field.Root>
        );
      },

      Button: ({ props, emit }) => (
        <Button
          type="button"
          variant={props.variant ?? 'primary'}
          intent={props.intent ?? 'primary'}
          onClick={() => emit('press')}
        >
          {props.label}
        </Button>
      ),
    },

    actions: {
      saveSettings: async (params) => {
        const displayName = params?.name ? ` for ${params.name}` : '';
        onActionMessage(`Settings saved${displayName}.`);
      },
      submitContact: async (params) => {
        const sender = params?.email ? ` (${params.email})` : '';
        onActionMessage(`Message sent${sender}.`);
      },
      resetForm: async (_params, setState) => {
        setState(() => ({ ...INITIAL_STATE }));
        onActionMessage('Form values reset.');
      },
      exportReport: async () => {
        onActionMessage('Report exported.');
      },
    },
  });
}

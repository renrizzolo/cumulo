'use client';

import { Badge } from '@cumulo/core/components/Badge';
import { Code } from '@cumulo/core/components/Code';
import * as Popover from '@cumulo/core/components/Popover';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import * as Table from '@cumulo/core/components/Table';
import * as Tabs from '@cumulo/core/components/Tabs';
import { Text } from '@cumulo/core/components/Text';
import { vars } from '@cumulo/core/contract';
import { style } from '@cumulo/css';
import React from 'react';

export type DocgenExpandedType =
  | {
      kind: 'mapped-union';
      alias?: string;
      values?: string[];
      valueType: string;
      keys: string[];
      formatted: string;
    }
  | {
      kind: 'alias' | 'object' | 'union' | 'function';
      formatted: string;
    };

export interface DocgenPropType {
  name: string;
  raw?: string;
  value?: Array<{ value: string }>;
  expanded?: DocgenExpandedType;
}

export interface DocgenProp {
  name: string;
  description?: string;
  required: boolean;
  type: DocgenPropType;
  defaultValue?: { value: string } | null;
  shortPropTypeName?: string | null;
}

export interface DocgenSubcomponent {
  name: string;
  description?: string;
  props?: Record<string, DocgenProp>;
}

export interface DocgenData {
  name: string;
  path?: string;
  fileName?: string;
  description?: string;
  props?: Record<string, DocgenProp>;
  /** Compound parts keyed by part name (e.g. `Root`, `Trigger`). */
  subcomponents?: Record<string, DocgenSubcomponent>;
}

export interface PropsTableProps {
  data?: DocgenData | null;
  excludeProps?: string[];
}

const typePreStyle = style(
  {
    margin: 0,
    fontFamily: vars.font.mono,
    fontSize: vars.font.size.xs,
    lineHeight: vars.line.height.relaxed,
    overflowX: 'auto',
    whiteSpace: 'pre',
    userSelect: 'text',
  },
  'props-table-type-pre',
);

function cleanDisplayType(raw: string): string {
  return raw
    .replace(/^\|\s*/gm, '')
    .replace(/\s*\n\s*/g, ' | ')
    .replace(/\s*\|\s*undefined\b/g, '')
    .trim();
}

function TypeDetailPopover({
  label,
  title,
  formatted,
  ariaLabel,
}: {
  label: string;
  title: string;
  formatted: string;
  ariaLabel: string;
}): React.JSX.Element {
  return (
    <Popover.Root level={1}>
      <Popover.Trigger variant="outline" size="2xs" aria-label={ariaLabel}>
        {label}
      </Popover.Trigger>
      <Popover.Content placement="top" size="lg">
        <VStack gap="sm">
          <Text as="span" type="label" size="xs">
            {title}
          </Text>
          <Surface level={0} padding="xs" radius="md">
            <pre className={typePreStyle.className}>
              <code>{formatted}</code>
            </pre>
          </Surface>
        </VStack>
      </Popover.Content>
    </Popover.Root>
  );
}

function formatTypeValue(type: DocgenPropType): React.ReactNode {
  if (type.expanded?.kind === 'mapped-union') {
    const { expanded } = type;
    const label = expanded.alias ?? 'Object';

    return (
      <HStack gap="2xs" wrap="wrap" align="center">
        {expanded.values && expanded.values.length > 0 ? (
          expanded.values.map((val) => (
            <Code key={val} variant="subtle">
              {val.replace(/^["']|["']$/g, '')}
            </Code>
          ))
        ) : (
          <Code variant="subtle">{expanded.valueType}</Code>
        )}
        <TypeDetailPopover
          label={label}
          title={label}
          formatted={expanded.formatted}
          ariaLabel={`Inspect ${label} type definition`}
        />
      </HStack>
    );
  }

  if (type.value && Array.isArray(type.value)) {
    // Enum or union
    const cleanValues = type.value
      .map((v) => v.value.replace(/^["']|["']$/g, ''))
      .filter((v) => v !== 'undefined');

    if (cleanValues.length > 0) {
      return (
        <HStack gap="2xs" wrap="wrap" align="center">
          {cleanValues.map((val) => (
            <Code key={val} variant="subtle">
              {val}
            </Code>
          ))}
        </HStack>
      );
    }
  }

  const display = cleanDisplayType(type.raw || type.name);

  if (type.expanded) {
    return (
      <TypeDetailPopover
        label={display}
        title={display}
        formatted={type.expanded.formatted}
        ariaLabel={`Inspect expanded type for ${display}`}
      />
    );
  }

  return <Code variant="subtle">{display}</Code>;
}

const DEFAULT_EXCLUDE_PROPS = ['ref', 'className', 'style'];

/* -------------------------------------------------------------------------------------------------
 * Description rendering (minimal markdown subset used in JSDoc comments)
 * -----------------------------------------------------------------------------------------------*/

const descriptionStyle = style(
  {
    display: 'flex',
    flexDirection: 'column',
    gap: vars.spacing.xs,
  },
  'props-table-description',
);

const descriptionCellStyle = style(
  {
    minWidth: '240px',
  },
  'props-table-description-cell',
);

const descriptionListStyle = style(
  {
    margin: 0,
    paddingInlineStart: vars.spacing.md,
    display: 'flex',
    flexDirection: 'column',
    gap: vars.spacing['2xs'],
  },
  'props-table-description-list',
);

type DescriptionBlock = { type: 'paragraph'; text: string } | { type: 'list'; items: string[] };

const LIST_ITEM_PATTERN = /^\s*[-*]\s+/;

function parseDescriptionBlocks(source: string): DescriptionBlock[] {
  const blocks: DescriptionBlock[] = [];

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    const last = blocks.at(-1);

    if (line === '') {
      // Blank line terminates the current block.
      if (last) blocks.push({ type: 'paragraph', text: '' });
      continue;
    }

    if (LIST_ITEM_PATTERN.test(line)) {
      const item = line.replace(LIST_ITEM_PATTERN, '');
      if (last?.type === 'list') last.items.push(item);
      else blocks.push({ type: 'list', items: [item] });
      continue;
    }

    if (last?.type === 'list' && /^\s{2,}/.test(rawLine)) {
      // Indented continuation of the previous list item.
      last.items[last.items.length - 1] += ` ${line}`;
    } else if (last?.type === 'paragraph') {
      last.text = last.text ? `${last.text} ${line}` : line;
    } else {
      blocks.push({ type: 'paragraph', text: line });
    }
  }

  return blocks.filter((block) => block.type === 'list' || block.text !== '');
}

const INLINE_PATTERN = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(INLINE_PATTERN)) {
    const [full, code, bold, linkText, href] = match;
    const index = match.index;
    if (index > lastIndex) nodes.push(text.slice(lastIndex, index));

    if (code !== undefined) {
      nodes.push(
        <Code key={index} variant="subtle">
          {code.replace(/^'|'$/g, '')}
        </Code>,
      );
    } else if (bold !== undefined) {
      nodes.push(<strong key={index}>{bold}</strong>);
    } else if (linkText !== undefined && href !== undefined) {
      nodes.push(
        <a key={index} href={href}>
          {linkText}
        </a>,
      );
    }

    lastIndex = index + full.length;
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

function Description({ source }: { source: string }): React.JSX.Element {
  const blocks = parseDescriptionBlocks(source);

  return (
    <div className={descriptionStyle.className}>
      {blocks.map((block, i) =>
        block.type === 'list' ? (
          // oxlint-disable-next-line react/no-array-index-key
          <ul key={`list-${i}`} className={descriptionListStyle.className}>
            {block.items.map((item, j) => (
              // oxlint-disable-next-line react/no-array-index-key
              <li key={`list-${i}-${j}`}>
                <Text as="span" type="body" size="xs">
                  {renderInline(item)}
                </Text>
              </li>
            ))}
          </ul>
        ) : (
          // oxlint-disable-next-line react/no-array-index-key
          <Text key={i} as="p" type="body" size="xs">
            {renderInline(block.text)}
          </Text>
        ),
      )}
    </div>
  );
}

export function PropsTable({
  data,
  excludeProps = DEFAULT_EXCLUDE_PROPS,
}: PropsTableProps): React.JSX.Element {
  const subcomponents = Object.entries(data?.subcomponents ?? {});
  const hasOwnProps = filterPropKeys(data?.props, excludeProps).length > 0;

  if (subcomponents.length === 0) {
    return <PropsTableContent props={data?.props} excludeProps={excludeProps} />;
  }

  const tabs = [
    ...(hasOwnProps
      ? [
          {
            key: '__component',
            label: data?.name ?? 'Component',
            description: data?.description,
            props: data?.props,
          },
        ]
      : []),
    ...subcomponents.map(([key, sub]) => ({
      key,
      label: sub.name,
      description: sub.description,
      props: sub.props,
    })),
  ];
  const [first] = tabs;
  if (!first) return <PropsTableContent props={data?.props} excludeProps={excludeProps} />;

  return (
    <Tabs.Root defaultValue={first.key} variant="line">
      <Tabs.List>
        {tabs.map((tab) => (
          <Tabs.Trigger key={tab.key} value={tab.key}>
            {tab.label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map((tab) => (
        <Tabs.Content key={tab.key} value={tab.key}>
          <VStack gap="sm">
            {tab.description ? <Description source={tab.description} /> : null}
            <PropsTableContent props={tab.props} excludeProps={excludeProps} />
          </VStack>
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}

function filterPropKeys(
  props: Record<string, DocgenProp> | undefined,
  excludeProps: string[],
): string[] {
  return Object.keys(props ?? {}).filter((key) => !excludeProps.includes(key));
}

function PropsTableContent({
  props,
  excludeProps,
}: {
  props?: Record<string, DocgenProp>;
  excludeProps: string[];
}): React.JSX.Element {
  const propKeys = filterPropKeys(props, excludeProps);

  if (propKeys.length === 0) {
    return (
      <Text type="caption" color="muted">
        No custom props documented for this component.
      </Text>
    );
  }

  return (
    <Table.Root interactive>
      <Table.Header>
        <Table.Row>
          {['Prop', 'Type', 'Default', 'Description'].map((heading) => (
            <Table.Head key={heading}>{heading}</Table.Head>
          ))}
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {propKeys.map((key) => {
          const prop = props?.[key];
          if (!prop) return null;
          const defaultValue = prop.defaultValue?.value;
          const cleanDefault = defaultValue?.replace(/^["']|["']$/g, '');

          return (
            <Table.Row key={key}>
              <Table.Cell>
                <HStack gap="xs" align="center">
                  <Code variant="primary">{prop.name}</Code>
                  {prop.required ? (
                    <Badge intent="error" variant="outline" size="2xs">
                      required
                    </Badge>
                  ) : null}
                </HStack>
              </Table.Cell>
              <Table.Cell>{formatTypeValue(prop.type)}</Table.Cell>
              <Table.Cell>
                {cleanDefault ? (
                  <Code variant="subtle">{cleanDefault}</Code>
                ) : (
                  <Text as="span" type="caption" color="muted">
                    —
                  </Text>
                )}
              </Table.Cell>
              <Table.Cell className={descriptionCellStyle.className}>
                {prop.description ? (
                  <Description source={prop.description} />
                ) : (
                  <Text as="span" type="caption" color="muted">
                    —
                  </Text>
                )}
              </Table.Cell>
            </Table.Row>
          );
        })}
      </Table.Body>
    </Table.Root>
  );
}

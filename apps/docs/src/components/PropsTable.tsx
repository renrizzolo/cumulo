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

import { highlightTypeTokens, type HighlightedTypeToken } from '../highlighter';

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

const typeCodeInlineStyle = style(
  {
    fontFamily: vars.font.mono,
  },
  'props-table-type-code-inline',
);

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

function renderHighlightedTokens(lines: HighlightedTypeToken[][]): React.ReactNode {
  return lines.map((line, lineIndex) => (
    // oxlint-disable-next-line react/no-array-index-key
    <React.Fragment key={lineIndex}>
      {lineIndex > 0 ? '\n' : null}
      {line.map((token, tokenIndex) => (
        // oxlint-disable-next-line react/no-array-index-key
        <span key={tokenIndex} style={token.color ? { color: token.color } : undefined}>
          {token.content}
        </span>
      ))}
    </React.Fragment>
  ));
}

function TypeDetailPopover({
  labelTokens,
  title,
  highlighted,
  ariaLabel,
}: {
  labelTokens: HighlightedTypeToken[][];
  title: string;
  highlighted: HighlightedTypeToken[][];
  ariaLabel: string;
}): React.JSX.Element {
  return (
    <Popover.Root level={1}>
      <Popover.Trigger variant="outline" size="2xs" aria-label={ariaLabel}>
        <code className={typeCodeInlineStyle.className}>
          {renderHighlightedTokens(labelTokens)}
        </code>
      </Popover.Trigger>
      <Popover.Content placement="top" size="auto">
        <VStack gap="sm">
          <Text as="span" type="label" size="xs">
            {title}
          </Text>
          <Surface level={0} padding="xs" radius="md">
            <pre className={typePreStyle.className}>
              <code>{renderHighlightedTokens(highlighted)}</code>
            </pre>
          </Surface>
        </VStack>
      </Popover.Content>
    </Popover.Root>
  );
}

async function formatTypeValue(type: DocgenPropType): Promise<React.ReactNode> {
  if (type.expanded?.kind === 'mapped-union') {
    const { expanded } = type;
    const label = expanded.alias ?? 'Object';
    const [valueTokens, pipeTokens, labelTokens, expandedTokens] = await Promise.all([
      highlightTypeTokens(expanded.valueType),
      highlightTypeTokens('|'),
      highlightTypeTokens(label),
      highlightTypeTokens(expanded.formatted),
    ]);

    return (
      <HStack gap="2xs" wrap="wrap" align="center">
        <Code variant="subtle">{renderHighlightedTokens(valueTokens)}</Code>
        <code className={typeCodeInlineStyle.className}>{renderHighlightedTokens(pipeTokens)}</code>
        <TypeDetailPopover
          labelTokens={labelTokens}
          title={label}
          highlighted={expandedTokens}
          ariaLabel={`Inspect ${label} type definition`}
        />
      </HStack>
    );
  }

  if (type.value && Array.isArray(type.value)) {
    const unionValues = type.value.map((v) => v.value).filter((v) => v !== 'undefined');

    if (unionValues.length > 0) {
      const unionTokens = await highlightTypeTokens(unionValues.join(' | '));
      return <Code variant="subtle">{renderHighlightedTokens(unionTokens)}</Code>;
    }
  }

  const display = cleanDisplayType(type.raw || type.name);

  if (type.expanded) {
    const [displayTokens, expandedTokens] = await Promise.all([
      highlightTypeTokens(display),
      highlightTypeTokens(type.expanded.formatted),
    ]);

    return (
      <TypeDetailPopover
        labelTokens={displayTokens}
        title={display}
        highlighted={expandedTokens}
        ariaLabel={`Inspect expanded type for ${display}`}
      />
    );
  }

  const displayTokens = await highlightTypeTokens(display);
  return <Code variant="subtle">{renderHighlightedTokens(displayTokens)}</Code>;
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

export async function PropsTable({
  data,
  excludeProps = DEFAULT_EXCLUDE_PROPS,
}: PropsTableProps): Promise<React.JSX.Element> {
  const subcomponents = Object.entries(data?.subcomponents ?? {});
  const hasOwnProps = filterPropKeys(data?.props, excludeProps).length > 0;

  if (subcomponents.length === 0) {
    return renderPropsTableContent(data?.props, excludeProps);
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
  if (!first) return renderPropsTableContent(data?.props, excludeProps);

  const renderedTabs = await Promise.all(
    tabs.map(async (tab) => ({
      key: tab.key,
      label: tab.label,
      description: tab.description,
      table: await renderPropsTableContent(tab.props, excludeProps),
    })),
  );

  return (
    <Tabs.Root defaultValue={first.key} variant="line">
      <Tabs.List>
        {renderedTabs.map((tab) => (
          <Tabs.Trigger key={tab.key} value={tab.key}>
            {tab.label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {renderedTabs.map((tab) => (
        <Tabs.Content key={tab.key} value={tab.key}>
          <VStack gap="sm">
            {tab.description ? <Description source={tab.description} /> : null}
            {tab.table}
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

async function renderPropsTableContent(
  props: Record<string, DocgenProp> | undefined,
  excludeProps: string[],
): Promise<React.JSX.Element> {
  const propKeys = filterPropKeys(props, excludeProps);

  if (propKeys.length === 0) {
    return (
      <Text type="caption" color="muted">
        No custom props documented for this component.
      </Text>
    );
  }

  const rows = await Promise.all(
    propKeys.map(async (key) => {
      const prop = props?.[key];
      if (!prop) return null;
      const defaultValue = prop.defaultValue?.value;
      const cleanDefault = defaultValue?.replace(/^["']|["']$/g, '');
      const formattedType = await formatTypeValue(prop.type);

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
          <Table.Cell>{formattedType}</Table.Cell>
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
    }),
  );

  return (
    <Table.Root interactive>
      <Table.Header>
        <Table.Row>
          {['Prop', 'Type', 'Default', 'Description'].map((heading) => (
            <Table.Head key={heading}>{heading}</Table.Head>
          ))}
        </Table.Row>
      </Table.Header>
      <Table.Body>{rows}</Table.Body>
    </Table.Root>
  );
}

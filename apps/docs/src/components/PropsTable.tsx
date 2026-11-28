'use client';

import { Badge } from '@cumulo/core/components/Badge';
import { Code } from '@cumulo/core/components/Code';
import * as Popover from '@cumulo/core/components/Popover';
import { HStack, VStack } from '@cumulo/core/components/Stack';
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

const typeTriggerStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    gap: vars.spacing['2xs'],
    fontFamily: vars.font.mono,
    fontSize: '0.85em',
    fontWeight: vars.font.weight.medium,
    lineHeight: vars.line.height.normal,
    padding: `3px ${vars.spacing['2xs']}`,
    borderRadius: vars.radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: vars.surface.border,
    backgroundColor: vars.surface.bg.next,
    color: vars.surface.fg,
    cursor: 'pointer',
    maxWidth: '100%',
    textAlign: 'left',
    transition: `border-color ${vars.duration.fast} ${vars.ease.default}, background-color ${vars.duration.fast} ${vars.ease.default}`,
    selectors: {
      '&:hover': {
        borderColor: vars.surface.fg,
      },
      '&:focus-visible': {
        outline: `2px solid ${vars.surface.primary.DEFAULT}`,
        outlineOffset: '2px',
      },
      '&[aria-expanded="true"]': {
        borderStyle: 'solid',
        borderColor: vars.surface.primary.DEFAULT,
      },
    },
  },
  'props-table-type-trigger',
);

const typeTriggerIconStyle = style(
  {
    opacity: 0.65,
    flexShrink: 0,
  },
  'props-table-type-trigger-icon',
);

const typePopoverStyle = style(
  {
    maxWidth: 'min(90vw, 480px)',
    padding: vars.spacing.sm,
  },
  'props-table-type-popover',
);

const typeCodeBlockStyle = style(
  {
    margin: 0,
    padding: vars.spacing.xs,
    borderRadius: vars.radius.md,
    backgroundColor: vars.surface.bg.next,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: vars.surface.border,
    fontFamily: vars.font.mono,
    fontSize: vars.font.size.xs,
    lineHeight: vars.line.height.relaxed,
    color: vars.surface.fg,
    overflowX: 'auto',
    maxWidth: '100%',
    whiteSpace: 'pre',
    userSelect: 'text',
  },
  'props-table-type-code-block',
);

const CUMULO_BREAKPOINT_ORDER = new Map<string, number>([
  ['initial', 0],
  ['sm', 1],
  ['md', 2],
  ['lg', 3],
  ['xl', 4],
  ['2xl', 5],
]);

const VALID_IDENTIFIER_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

function formatPropertyKey(key: string): string {
  return VALID_IDENTIFIER_RE.test(key) ? key : JSON.stringify(key);
}

function formatResponsiveMappedType(
  expanded: Extract<DocgenExpandedType, { kind: 'mapped-union' }>,
): string {
  if (expanded.alias !== 'ResponsiveValue') {
    return expanded.formatted;
  }

  const orderedKeys = expanded.keys.toSorted((a, b) => {
    const rankA = CUMULO_BREAKPOINT_ORDER.get(a);
    const rankB = CUMULO_BREAKPOINT_ORDER.get(b);
    if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
    if (rankA !== undefined) return -1;
    if (rankB !== undefined) return 1;
    return a < b ? -1 : a > b ? 1 : 0;
  });

  const useFactor =
    (expanded.values !== undefined && expanded.values.length > 1) || expanded.valueType.length > 16;
  const valueRef = useFactor ? 'Value' : expanded.valueType;
  const lines = orderedKeys.map((key) => `  ${formatPropertyKey(key)}?: ${valueRef};`);
  const objectBlock = `{\n${lines.join('\n')}\n}`;

  return useFactor
    ? `type Value = ${expanded.valueType};\n\nValue | ${objectBlock}`
    : `${expanded.valueType} | ${objectBlock}`;
}

function unwrapOuterParens(str: string): string {
  if (!str.startsWith('(') || !str.endsWith(')')) return str;
  let depth = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (depth === 0 && i < str.length - 1) return str;
  }
  return depth === 0 ? str.slice(1, -1) : str;
}

function cleanDisplayType(raw: string): string {
  const cleaned = raw
    .replace(/^\|\s*/gm, '')
    .replace(/\s*\n\s*/g, ' | ')
    .replace(/\s*\|\s*undefined\b/g, '')
    .trim();
  return unwrapOuterParens(cleaned);
}

function InfoIcon(): React.JSX.Element {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={typeTriggerIconStyle.className}
    >
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M8 7v4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="8" cy="4.75" r="0.85" fill="currentColor" />
    </svg>
  );
}

function TypeDetailPopover({
  label,
  title,
  badge,
  formatted,
  ariaLabel,
}: {
  label: string;
  title: string;
  badge?: string;
  formatted: string;
  ariaLabel: string;
}): React.JSX.Element {
  return (
    <Popover.Root level={1}>
      <Popover.Trigger
        as="button"
        type="button"
        aria-label={ariaLabel}
        className={typeTriggerStyle.className}
      >
        <span>{label}</span>
        <InfoIcon />
      </Popover.Trigger>
      <Popover.Content placement="top" className={typePopoverStyle.className}>
        <VStack gap="sm">
          <HStack justify="between" align="center" gap="sm" wrap="wrap">
            <Text as="span" type="label" size="xs">
              {title}
            </Text>
            {badge ? (
              <Badge variant="outline" size="2xs">
                {badge}
              </Badge>
            ) : null}
          </HStack>
          <pre className={typeCodeBlockStyle.className}>
            <code>{formatted}</code>
          </pre>
        </VStack>
      </Popover.Content>
    </Popover.Root>
  );
}

function formatTypeValue(type: DocgenPropType): React.ReactNode {
  if (type.expanded?.kind === 'mapped-union') {
    const { expanded } = type;
    const isResponsive = expanded.alias === 'ResponsiveValue';
    const triggerLabel = isResponsive ? 'Responsive' : (expanded.alias ?? 'Object');
    const title = expanded.alias ?? 'Mapped union';
    const formatted = formatResponsiveMappedType(expanded);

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
          label={triggerLabel}
          title={title}
          badge={isResponsive ? 'Scalar or breakpoint map' : undefined}
          formatted={formatted}
          ariaLabel={`Inspect ${title} type definition`}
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

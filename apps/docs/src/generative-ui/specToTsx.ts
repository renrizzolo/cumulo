import { collectUsedComponents, serializeProps } from '@json-render/codegen';
import {
  evaluateVisibility,
  getByPath,
  resolveElementProps,
  type PropResolutionContext,
  type Spec,
  type UIElement,
} from '@json-render/core';
import { z } from 'zod';

import {
  normalizeAlign,
  normalizeAvatarColor,
  normalizeBadgeColor,
  normalizeDirection,
  normalizeJustify,
  normalizeOrientation,
  normalizePanelDirection,
} from './spec';

function toText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

const labeledOptionSchema = z.object({ label: z.string(), value: z.string() });
const descriptionItemSchema = z.object({ term: z.string(), description: z.string() });
const menuItemSchema = z.object({
  label: z.string(),
  value: z.string(),
  shortcut: z.string().nullable().optional(),
  intent: z.enum(['default', 'error']).nullable().optional(),
  disabled: z.boolean().nullable().optional(),
});
const stringArraySchema = z.array(z.string());
const tableRowsSchema = z.array(
  z.union([
    z.array(z.unknown()).transform((row) => row.map(toText)),
    z.record(z.string(), z.unknown()).transform((row) => Object.values(row).map(toText)),
  ]),
);

const COMPONENT_IMPORTS: Readonly<Record<string, readonly string[]>> = {
  Alert: ["import * as Alert from '@cumulo/core/components/Alert';"],
  Avatar: ["import * as Avatar from '@cumulo/core/components/Avatar';"],
  Badge: ["import { Badge } from '@cumulo/core/components/Badge';"],
  Button: ["import { Button } from '@cumulo/core/components/Button';"],
  ButtonGroup: ["import * as ButtonGroup from '@cumulo/core/components/ButtonGroup';"],
  Card: [
    "import * as Card from '@cumulo/core/components/Card';",
    "import { Heading } from '@cumulo/core/components/Heading';",
    "import { Text } from '@cumulo/core/components/Text';",
  ],
  Checkbox: [
    "import * as Field from '@cumulo/core/components/Field';",
    "import { HStack } from '@cumulo/core/components/Stack';",
  ],
  Code: ["import { Code } from '@cumulo/core/components/Code';"],
  Collapsible: [
    "import * as Collapsible from '@cumulo/core/components/Collapsible';",
    "import { VStack } from '@cumulo/core/components/Stack';",
  ],
  Container: ["import { Container } from '@cumulo/core/components/Container';"],
  DescriptionList: ["import * as DescriptionList from '@cumulo/core/components/DescriptionList';"],
  Dialog: ["import * as Dialog from '@cumulo/core/components/Dialog';"],
  Divider: ["import { Divider } from '@cumulo/core/components/Divider';"],
  Flow: ["import { Flow } from '@cumulo/core/components/Flow';"],
  Grid: ["import * as Grid from '@cumulo/core/components/Grid';"],
  Header: [
    "import { Header } from '@cumulo/core/components/Header';",
    "import { HStack } from '@cumulo/core/components/Stack';",
  ],
  Heading: ["import { Heading } from '@cumulo/core/components/Heading';"],
  Input: ["import * as Field from '@cumulo/core/components/Field';"],
  Kbd: ["import { Kbd } from '@cumulo/core/components/Kbd';"],
  Link: ["import { Link } from '@cumulo/core/components/Link';"],
  List: ["import * as List from '@cumulo/core/components/List';"],
  Menu: ["import * as Menu from '@cumulo/core/components/Menu';"],
  Metric: [
    "import { Badge } from '@cumulo/core/components/Badge';",
    "import * as Card from '@cumulo/core/components/Card';",
    "import { Heading } from '@cumulo/core/components/Heading';",
    "import { HStack } from '@cumulo/core/components/Stack';",
    "import { Text } from '@cumulo/core/components/Text';",
  ],
  Panel: ["import { Panel } from '@cumulo/core/components/Panel';"],
  Popover: [
    "import * as Popover from '@cumulo/core/components/Popover';",
    "import { VStack } from '@cumulo/core/components/Stack';",
  ],
  Progress: [
    "import { Progress } from '@cumulo/core/components/Progress';",
    "import { HStack, VStack } from '@cumulo/core/components/Stack';",
    "import { Text } from '@cumulo/core/components/Text';",
  ],
  RadioGroup: ["import * as Field from '@cumulo/core/components/Field';"],
  Select: [
    "import * as Field from '@cumulo/core/components/Field';",
    "import * as Select from '@cumulo/core/components/Select';",
  ],
  Shimmer: [
    "import { Shimmer } from '@cumulo/core/components/Shimmer';",
    "import { VStack } from '@cumulo/core/components/Stack';",
  ],
  Skeleton: ["import { Skeleton } from '@cumulo/core/components/Skeleton';"],
  Slider: ["import * as Field from '@cumulo/core/components/Field';"],
  Spinner: ["import { Spinner } from '@cumulo/core/components/Spinner';"],
  Stack: ["import { HStack, Stack, VStack } from '@cumulo/core/components/Stack';"],
  Surface: ["import { Surface } from '@cumulo/core/components/Surface';"],
  Switch: [
    "import * as Field from '@cumulo/core/components/Field';",
    "import { HStack, VStack } from '@cumulo/core/components/Stack';",
  ],
  Table: ["import * as Table from '@cumulo/core/components/Table';"],
  Tabs: [
    "import { HStack, VStack } from '@cumulo/core/components/Stack';",
    "import * as Tabs from '@cumulo/core/components/Tabs';",
  ],
  Text: [
    "import { Code } from '@cumulo/core/components/Code';",
    "import { Text } from '@cumulo/core/components/Text';",
  ],
  Textarea: ["import * as Field from '@cumulo/core/components/Field';"],
  Tooltip: ["import * as Tooltip from '@cumulo/core/components/Tooltip';"],
};

const HEADING_SIZES: Readonly<Record<string, string>> = {
  h1: '2xl',
  h2: 'xl',
  h3: 'lg',
  h4: 'md',
};

function toFlexProp(value: unknown): 1 | 'auto' | 'initial' | 'none' | undefined {
  if (value === 1 || value === '1') return 1;
  if (value === 'auto' || value === 'initial' || value === 'none') return value;
  return undefined;
}

function toPanelDividerProp(value: unknown): boolean | string | string[] | undefined {
  switch (value) {
    case 'all':
      return true;
    case 'bottom':
      return 'bottom';
    case 'top':
      return ['top'];
    case 'left':
      return ['left'];
    case 'right':
      return ['right'];
    case 'x':
      return ['left', 'right'];
    case 'y':
      return ['top', 'bottom'];
    default:
      return undefined;
  }
}

function formatAttrs(props: Record<string, unknown>): string {
  const serialized = serializeProps(props).replace(/=\{"([^"\\]*)"\}/g, '="$1"');
  return serialized ? ` ${serialized}` : '';
}

function jsxText(value: unknown): string {
  return toText(value).replace(/[{}<>]/g, (ch) => `{'${ch}'}`);
}

function pad(depth: number): string {
  return '  '.repeat(depth);
}

function resolveRepeatEntries(
  repeat: NonNullable<UIElement['repeat']>,
  ctx: PropResolutionContext,
): Array<{ item: unknown; index: number; basePath: string }> {
  const { statePath } = repeat;
  const source =
    typeof statePath === 'string'
      ? getByPath(ctx.stateModel, statePath)
      : statePath.$item === ''
        ? ctx.repeatItem
        : getByPath(ctx.repeatItem, `/${statePath.$item}`);

  if (!Array.isArray(source)) return [];
  const prefix =
    typeof statePath === 'string'
      ? statePath
      : ctx.repeatBasePath
        ? statePath.$item === ''
          ? ctx.repeatBasePath
          : `${ctx.repeatBasePath}/${statePath.$item}`
        : `/${statePath.$item}`;

  return source.map((item, index) => ({ item, index, basePath: `${prefix}/${index}` }));
}

function renderIds(
  spec: Spec,
  ids: readonly string[] | undefined,
  ctx: PropResolutionContext,
  depth: number,
  visiting: ReadonlySet<string>,
): string[] {
  if (!ids?.length) return [];
  const out: string[] = [];
  for (const id of ids) {
    if (visiting.has(id)) continue;
    const child = spec.elements[id];
    if (!child) continue;
    const nextVisiting = new Set(visiting);
    nextVisiting.add(id);
    const rendered = renderElement(spec, child, ctx, depth, nextVisiting);
    if (rendered !== null) out.push(rendered);
  }
  return out;
}

function renderChildren(
  spec: Spec,
  element: UIElement,
  ctx: PropResolutionContext,
  depth: number,
  visiting: ReadonlySet<string>,
): string[] {
  if (!element.repeat) {
    return renderIds(spec, element.children, ctx, depth, visiting);
  }
  const out: string[] = [];
  for (const entry of resolveRepeatEntries(element.repeat, ctx)) {
    const itemCtx: PropResolutionContext = {
      ...ctx,
      repeatItem: entry.item,
      repeatIndex: entry.index,
      repeatBasePath: entry.basePath,
    };
    if (element.visible !== undefined && !evaluateVisibility(element.visible, itemCtx)) continue;
    out.push(...renderIds(spec, element.children, itemCtx, depth, visiting));
  }
  return out;
}

function renderElement(
  spec: Spec,
  element: UIElement,
  ctx: PropResolutionContext,
  depth: number,
  visiting: ReadonlySet<string>,
): string | null {
  if (
    !element.repeat &&
    element.visible !== undefined &&
    !evaluateVisibility(element.visible, ctx)
  ) {
    return null;
  }

  const p = resolveElementProps(element.props, ctx);
  const i = pad(depth);

  switch (element.type) {
    case 'Card': {
      const title = typeof p.title === 'string' ? p.title : undefined;
      const description = typeof p.description === 'string' ? p.description : undefined;
      const body = renderChildren(spec, element, ctx, depth + 2, visiting);
      const footer = renderIds(spec, element.slots?.footer, ctx, depth + 2, visiting);
      const sections: string[] = [];

      if (title || description) {
        const headerProps = [
          ...(title
            ? [`${pad(depth + 2)}title={<Heading as="h3" size="md">${jsxText(title)}</Heading>}`]
            : []),
          ...(description
            ? [
                `${pad(depth + 2)}description={<Text type="caption" color="muted">${jsxText(description)}</Text>}`,
              ]
            : []),
        ];
        sections.push(
          `${pad(depth + 1)}<Card.Header\n${headerProps.join('\n')}\n${pad(depth + 1)}/>`,
        );
      }
      if (body.length > 0) {
        sections.push(
          `${pad(depth + 1)}<Card.Body gap="md" width="full">\n${body.join('\n')}\n${pad(depth + 1)}</Card.Body>`,
        );
      }
      if (footer.length > 0) {
        const justify = footer.length === 1 ? 'end' : 'between';
        sections.push(
          `${pad(depth + 1)}<Card.Footer gap="sm" justify="${justify}" align="center" wrap="wrap" width="full">\n${footer.join('\n')}\n${pad(depth + 1)}</Card.Footer>`,
        );
      }

      const rootAttrs = formatAttrs({
        padding: typeof p.padding === 'string' ? p.padding : 'lg',
        level: p.level === 0 || p.level === 1 || p.level === 2 ? p.level : undefined,
        flex: toFlexProp(p.flex),
        gap: 'md',
      });
      return sections.length > 0
        ? `${i}<Card.Root${rootAttrs}>\n${sections.join('\n')}\n${i}</Card.Root>`
        : `${i}<Card.Root${rootAttrs} />`;
    }

    case 'Header': {
      const level = typeof p.level === 'string' && HEADING_SIZES[p.level] ? p.level : 'h2';
      const actions = renderIds(spec, element.slots?.actions, ctx, depth + 2, visiting);
      const headerProps = [
        `${pad(depth + 1)}headingAs=${JSON.stringify(level)}`,
        `${pad(depth + 1)}size=${JSON.stringify(HEADING_SIZES[level])}`,
        `${pad(depth + 1)}title=${JSON.stringify(toText(p.title))}`,
        ...(typeof p.description === 'string'
          ? [`${pad(depth + 1)}description=${JSON.stringify(p.description)}`]
          : []),
      ];
      if (actions.length === 1) {
        headerProps.push(`${pad(depth + 1)}actions={\n${actions[0]}\n${pad(depth + 1)}}`);
      } else if (actions.length > 1) {
        headerProps.push(
          [
            `${pad(depth + 1)}actions={`,
            `${pad(depth + 2)}<HStack gap="sm" align="center" wrap="wrap">`,
            ...actions.map((line) => `  ${line}`),
            `${pad(depth + 2)}</HStack>`,
            `${pad(depth + 1)}}`,
          ].join('\n'),
        );
      }
      return `${i}<Header\n${headerProps.join('\n')}\n${i}/>`;
    }

    case 'Panel': {
      const dir = normalizePanelDirection(p.direction);
      const attrs = formatAttrs({
        divider: toPanelDividerProp(p.divider),
        direction: dir === 'row' ? 'row' : undefined,
        padding: typeof p.padding === 'string' ? p.padding : 'md',
        scrollbar: p.scrollbar === 'thin' || p.scrollbar === 'default' ? p.scrollbar : undefined,
        flex: toFlexProp(p.flex),
        width: p.width === 'full' ? 'full' : undefined,
      });
      const children = renderChildren(spec, element, ctx, depth + 1, visiting);
      return children.length > 0
        ? `${i}<Panel${attrs}>\n${children.join('\n')}\n${i}</Panel>`
        : `${i}<Panel${attrs} />`;
    }

    case 'Surface': {
      const dir = normalizeDirection(p.direction);
      const gap = p.gap === 'sm' || p.gap === 'md' || p.gap === 'lg' ? p.gap : 'sm';
      const attrs = formatAttrs({
        level: p.level === 0 || p.level === 1 || p.level === 2 ? p.level : 1,
        bordered: p.bordered === false ? false : undefined,
        variant: p.variant === 'primary' ? 'primary' : undefined,
        padding: typeof p.padding === 'string' ? p.padding : 'md',
        radius: typeof p.radius === 'string' ? p.radius : 'lg',
        direction: dir && dir !== 'column' ? dir : undefined,
        gap,
        flex: toFlexProp(p.flex),
      });
      const children = renderChildren(spec, element, ctx, depth + 1, visiting);
      return children.length > 0
        ? `${i}<Surface${attrs}>\n${children.join('\n')}\n${i}</Surface>`
        : `${i}<Surface${attrs} />`;
    }

    case 'Stack': {
      const dir = normalizeDirection(p.direction) ?? 'column';
      const isRow = dir === 'row' || dir === 'row-reverse';
      const isReversed = dir === 'row-reverse' || dir === 'column-reverse';
      const tag = isReversed ? 'Stack' : isRow ? 'HStack' : 'VStack';
      const gap = p.gap === 'sm' || p.gap === 'md' || p.gap === 'lg' ? p.gap : 'sm';
      const flex = toFlexProp(p.flex);
      const align = normalizeAlign(p.align);
      const justify = normalizeJustify(p.justify);
      const width =
        p.width === 'auto'
          ? undefined
          : p.width === 'full'
            ? 'full'
            : flex !== undefined
              ? undefined
              : 'full';
      const attrs = formatAttrs({
        direction: isReversed ? dir : undefined,
        gap,
        align: align && align !== (isRow ? 'center' : 'stretch') ? align : undefined,
        justify: justify && justify !== 'start' ? justify : undefined,
        wrap:
          p.wrap === 'nowrap' || p.wrap === 'wrap' || p.wrap === 'wrap-reverse'
            ? p.wrap
            : isRow
              ? 'wrap'
              : undefined,
        flex,
        width,
      });
      const children = renderChildren(spec, element, ctx, depth + 1, visiting);
      return children.length > 0
        ? `${i}<${tag}${attrs}>\n${children.join('\n')}\n${i}</${tag}>`
        : `${i}<${tag}${attrs} />`;
    }

    case 'Grid': {
      const cols = typeof p.columns === 'number' ? p.columns : 2;
      const columns =
        cols >= 4
          ? { initial: 1, sm: 2, lg: 4 }
          : cols === 3
            ? { initial: 1, sm: 2, lg: 3 }
            : cols === 2
              ? { initial: 1, md: 2 }
              : 1;
      const align = normalizeAlign(p.align);
      const justify = normalizeJustify(p.justify);
      const attrs = formatAttrs({
        columns,
        gap: typeof p.gap === 'string' ? p.gap : 'md',
        align: align && align !== 'baseline' && align !== 'stretch' ? align : undefined,
        justify:
          justify === 'start' || justify === 'center' || justify === 'end' ? justify : undefined,
        flex: toFlexProp(p.flex),
      });
      const children = renderChildren(spec, element, ctx, depth + 1, visiting);
      return children.length > 0
        ? `${i}<Grid.Root${attrs}>\n${children.join('\n')}\n${i}</Grid.Root>`
        : `${i}<Grid.Root${attrs} />`;
    }

    case 'Container': {
      const attrs = formatAttrs({
        size: typeof p.size === 'string' && p.size !== 'lg' ? p.size : undefined,
        padding: typeof p.padding === 'string' && p.padding !== 'md' ? p.padding : undefined,
      });
      const children = renderChildren(spec, element, ctx, depth + 1, visiting);
      return children.length > 0
        ? `${i}<Container${attrs}>\n${children.join('\n')}\n${i}</Container>`
        : `${i}<Container${attrs} />`;
    }

    case 'Flow': {
      const attrs = formatAttrs({
        space: typeof p.space === 'string' && p.space !== 'lg' ? p.space : undefined,
      });
      const children = renderChildren(spec, element, ctx, depth + 1, visiting);
      return children.length > 0
        ? `${i}<Flow${attrs}>\n${children.join('\n')}\n${i}</Flow>`
        : `${i}<Flow${attrs} />`;
    }

    case 'Divider':
      return `${i}<Divider${formatAttrs({ orientation: normalizeOrientation(p.orientation) === 'vertical' ? 'vertical' : undefined })} />`;

    case 'Tabs': {
      const tabs = z.array(labeledOptionSchema).catch([]).parse(p.tabs);
      const defaultValue = typeof p.value === 'string' ? p.value : tabs[0]?.value;
      const orientation = normalizeOrientation(p.orientation) ?? 'horizontal';
      const variant = typeof p.variant === 'string' && p.variant !== 'line' ? p.variant : undefined;
      const isVertical = orientation === 'vertical';
      const childDepth = isVertical ? depth + 2 : depth + 1;
      const children = renderChildren(spec, element, ctx, childDepth, visiting);
      const innerDepth = children.length > 0 ? depth + 1 : depth;
      const tabsBlock = [
        `${pad(innerDepth)}<Tabs.Root${formatAttrs({
          defaultValue,
          orientation: isVertical ? 'vertical' : undefined,
          variant,
        })}>`,
        `${pad(innerDepth + 1)}<Tabs.List>`,
        ...tabs.map(
          (tab) =>
            `${pad(innerDepth + 2)}<Tabs.Trigger${formatAttrs({ value: tab.value })}>${jsxText(tab.label)}</Tabs.Trigger>`,
        ),
        `${pad(innerDepth + 1)}</Tabs.List>`,
        `${pad(innerDepth)}</Tabs.Root>`,
      ];
      if (children.length === 0) return tabsBlock.join('\n');
      if (isVertical) {
        return [
          `${i}<HStack gap="lg" align="start" width="full">`,
          ...tabsBlock,
          `${pad(depth + 1)}<VStack gap="md" flex={1}>`,
          ...children,
          `${pad(depth + 1)}</VStack>`,
          `${i}</HStack>`,
        ].join('\n');
      }
      return [
        `${i}<VStack gap="md" width="full">`,
        ...tabsBlock,
        ...children,
        `${i}</VStack>`,
      ].join('\n');
    }

    case 'Collapsible': {
      const children = renderChildren(spec, element, ctx, depth + 2, visiting);
      return [
        `${i}<Collapsible.Root${formatAttrs({ defaultOpen: p.defaultOpen === true ? true : undefined })}>`,
        `${pad(depth + 1)}<Collapsible.Trigger width="full">${jsxText(p.title ?? 'Details')}</Collapsible.Trigger>`,
        `${pad(depth + 1)}<Collapsible.Content width="full">`,
        `${pad(depth + 2)}<VStack gap="md" width="full">`,
        ...children,
        `${pad(depth + 2)}</VStack>`,
        `${pad(depth + 1)}</Collapsible.Content>`,
        `${i}</Collapsible.Root>`,
      ].join('\n');
    }

    case 'Tooltip': {
      const children = renderChildren(spec, element, ctx, depth + 2, visiting);
      const triggerLines =
        children.length > 0
          ? [
              `${pad(depth + 1)}<Tooltip.Trigger as="span" tabIndex={0}>`,
              ...children,
              `${pad(depth + 1)}</Tooltip.Trigger>`,
            ]
          : [
              `${pad(depth + 1)}<Tooltip.Trigger${formatAttrs({
                variant: typeof p.triggerVariant === 'string' ? p.triggerVariant : 'outline',
                size: typeof p.triggerSize === 'string' ? p.triggerSize : 'sm',
              })}>${jsxText(p.triggerLabel ?? 'Info')}</Tooltip.Trigger>`,
            ];
      return [
        `${i}<Tooltip.Root${formatAttrs({
          delay: typeof p.delay === 'number' && p.delay > 0 ? p.delay : undefined,
        })}>`,
        ...triggerLines,
        `${pad(depth + 1)}<Tooltip.Content${formatAttrs({
          placement: typeof p.placement === 'string' ? p.placement : 'top',
        })}>${jsxText(p.content)}</Tooltip.Content>`,
        `${i}</Tooltip.Root>`,
      ].join('\n');
    }

    case 'Popover': {
      const children = renderChildren(spec, element, ctx, depth + 3, visiting);
      return [
        `${i}<Popover.Root>`,
        `${pad(depth + 1)}<Popover.Trigger${formatAttrs({
          variant: typeof p.triggerVariant === 'string' ? p.triggerVariant : 'outline',
          size:
            typeof p.triggerSize === 'string' && p.triggerSize !== 'md' ? p.triggerSize : undefined,
        })}>${jsxText(p.triggerLabel ?? 'Open')}</Popover.Trigger>`,
        `${pad(depth + 1)}<Popover.Content${formatAttrs({
          placement: typeof p.placement === 'string' ? p.placement : 'bottom-start',
          size: typeof p.size === 'string' && p.size !== 'md' ? p.size : undefined,
        })}>`,
        `${pad(depth + 2)}<VStack gap="sm" width="full">`,
        ...children,
        `${pad(depth + 2)}</VStack>`,
        `${pad(depth + 1)}</Popover.Content>`,
        `${i}</Popover.Root>`,
      ].join('\n');
    }

    case 'Dialog': {
      const placement = typeof p.placement === 'string' ? p.placement : 'center';
      const body = renderChildren(spec, element, ctx, depth + 3, visiting);
      const footer = renderIds(spec, element.slots?.footer, ctx, depth + 3, visiting);
      return [
        `${i}<Dialog.Root>`,
        `${pad(depth + 1)}<Dialog.Trigger${formatAttrs({
          variant: typeof p.triggerVariant === 'string' ? p.triggerVariant : 'primary',
          intent: p.triggerIntent && p.triggerIntent !== 'primary' ? p.triggerIntent : undefined,
          size:
            typeof p.triggerSize === 'string' && p.triggerSize !== 'md' ? p.triggerSize : undefined,
        })}>${jsxText(p.triggerLabel ?? 'Open Dialog')}</Dialog.Trigger>`,
        `${pad(depth + 1)}<Dialog.Content${formatAttrs({
          placement: placement !== 'center' ? placement : undefined,
          size: typeof p.size === 'string' && p.size !== 'md' ? p.size : undefined,
        })}>`,
        ...(placement !== 'center' ? [`${pad(depth + 2)}<Dialog.Handle />`] : []),
        `${pad(depth + 2)}<Dialog.Header>`,
        `${pad(depth + 3)}<Dialog.Title>${jsxText(p.title)}</Dialog.Title>`,
        ...(typeof p.description === 'string'
          ? [`${pad(depth + 3)}<Dialog.Description>${jsxText(p.description)}</Dialog.Description>`]
          : []),
        `${pad(depth + 2)}</Dialog.Header>`,
        ...(body.length > 0
          ? [`${pad(depth + 2)}<Dialog.Body>`, ...body, `${pad(depth + 2)}</Dialog.Body>`]
          : []),
        `${pad(depth + 2)}<Dialog.Footer gap="sm">`,
        `${pad(depth + 3)}<Dialog.Close variant="outline">Close</Dialog.Close>`,
        ...footer,
        `${pad(depth + 2)}</Dialog.Footer>`,
        `${pad(depth + 1)}</Dialog.Content>`,
        `${i}</Dialog.Root>`,
      ].join('\n');
    }

    case 'Menu': {
      const items = z.array(menuItemSchema).catch([]).parse(p.items);
      return [
        `${i}<Menu.Root>`,
        `${pad(depth + 1)}<Menu.Trigger${formatAttrs({
          variant: typeof p.triggerVariant === 'string' ? p.triggerVariant : 'outline',
          size:
            typeof p.triggerSize === 'string' && p.triggerSize !== 'md' ? p.triggerSize : undefined,
        })}>${jsxText(p.triggerLabel ?? 'Actions')}</Menu.Trigger>`,
        `${pad(depth + 1)}<Menu.Content${formatAttrs({
          placement:
            typeof p.placement === 'string' && p.placement !== 'bottom-start'
              ? p.placement
              : undefined,
        })}>`,
        ...items.map(
          (item) =>
            `${pad(depth + 2)}<Menu.Item${formatAttrs({
              intent: item.intent === 'error' ? 'error' : undefined,
              shortcut: item.shortcut ?? undefined,
              disabled: item.disabled === true ? true : undefined,
            })}>${jsxText(item.label)}</Menu.Item>`,
        ),
        `${pad(depth + 1)}</Menu.Content>`,
        `${i}</Menu.Root>`,
      ].join('\n');
    }

    case 'Heading': {
      const level = typeof p.level === 'string' && HEADING_SIZES[p.level] ? p.level : 'h2';
      return `${i}<Heading${formatAttrs({ as: level, size: HEADING_SIZES[level] })}>${jsxText(p.text)}</Heading>`;
    }

    case 'Text': {
      if (p.variant === 'code') return `${i}<Code>${jsxText(p.text)}</Code>`;
      const attrs = formatAttrs({
        type:
          p.variant === 'muted' ? 'caption' : typeof p.variant === 'string' ? p.variant : 'body',
        color: p.variant === 'muted' ? 'muted' : undefined,
        size: p.size,
        weight: p.weight,
      });
      return `${i}<Text${attrs}>${jsxText(p.text)}</Text>`;
    }

    case 'Code':
      return `${i}<Code${formatAttrs({
        variant: typeof p.variant === 'string' && p.variant !== 'subtle' ? p.variant : undefined,
      })}>${jsxText(p.text)}</Code>`;

    case 'Badge': {
      const color = normalizeBadgeColor(p.color);
      const size = typeof p.size === 'string' && p.size !== 'xs' ? p.size : undefined;
      const attrs = color
        ? formatAttrs({ color, size })
        : formatAttrs({
            intent: typeof p.intent === 'string' ? p.intent : 'primary',
            variant: typeof p.variant === 'string' ? p.variant : 'secondary',
            size,
          });
      return `${i}<Badge${attrs}>${jsxText(p.text)}</Badge>`;
    }

    case 'Avatar': {
      const color = normalizeAvatarColor(p.color);
      return `${i}<Avatar.Root${formatAttrs({
        name: toText(p.name),
        src: p.src,
        size: typeof p.size === 'string' ? p.size : 'md',
        color: color && color !== 'neutral' ? color : undefined,
        shape: p.shape && p.shape !== 'circle' ? p.shape : undefined,
      })} />`;
    }

    case 'Alert':
      return [
        `${i}<Alert.Root${formatAttrs({
          intent: typeof p.intent === 'string' ? p.intent : 'info',
          variant:
            typeof p.variant === 'string' && p.variant !== 'secondary' ? p.variant : undefined,
        })}>`,
        `${pad(depth + 1)}<Alert.Icon />`,
        `${pad(depth + 1)}<Alert.Content>`,
        `${pad(depth + 2)}<Alert.Title>${jsxText(p.title)}</Alert.Title>`,
        ...(typeof p.description === 'string'
          ? [`${pad(depth + 2)}<Alert.Description>${jsxText(p.description)}</Alert.Description>`]
          : []),
        `${pad(depth + 1)}</Alert.Content>`,
        `${i}</Alert.Root>`,
      ].join('\n');

    case 'Metric': {
      const intent =
        p.changeType === 'positive' ? 'success' : p.changeType === 'negative' ? 'error' : 'info';
      const displayValue = `${toText(p.prefix)}${toText(p.value)}${toText(p.suffix)}`;
      return [
        `${i}<Card.Root padding="md">`,
        `${pad(depth + 1)}<Card.Body gap="sm" width="full">`,
        `${pad(depth + 2)}<HStack justify="between" align="center" gap="sm" wrap="wrap">`,
        `${pad(depth + 3)}<Text type="caption" color="muted">${jsxText(p.label)}</Text>`,
        ...(typeof p.change === 'string'
          ? [
              `${pad(depth + 3)}<Badge${formatAttrs({ intent, variant: 'secondary' })}>${jsxText(p.change)}</Badge>`,
            ]
          : []),
        `${pad(depth + 2)}</HStack>`,
        `${pad(depth + 2)}<Heading as="h3" size="2xl">${jsxText(displayValue)}</Heading>`,
        `${pad(depth + 1)}</Card.Body>`,
        `${i}</Card.Root>`,
      ].join('\n');
    }

    case 'Progress': {
      const label = typeof p.label === 'string' ? p.label : 'Progress';
      const value = typeof p.value === 'number' ? p.value : undefined;
      return [
        `${i}<VStack gap="sm" width="full">`,
        `${pad(depth + 1)}<HStack justify="between" align="center" gap="sm">`,
        `${pad(depth + 2)}<Text type="label">${jsxText(label)}</Text>`,
        ...(value !== undefined
          ? [`${pad(depth + 2)}<Text type="caption" color="muted">${value}%</Text>`]
          : []),
        `${pad(depth + 1)}</HStack>`,
        `${pad(depth + 1)}<Progress${formatAttrs({
          label,
          value,
          size: typeof p.size === 'string' && p.size !== 'md' ? p.size : undefined,
          intent: typeof p.intent === 'string' ? p.intent : 'primary',
        })} />`,
        `${i}</VStack>`,
      ].join('\n');
    }

    case 'Table': {
      const columns = stringArraySchema.catch([]).parse(p.columns);
      const rows = tableRowsSchema.catch([]).parse(p.rows);
      const bodyLines: string[] = [];
      for (const row of rows) {
        bodyLines.push(`${pad(depth + 2)}<Table.Row>`);
        for (const cell of row) {
          bodyLines.push(`${pad(depth + 3)}<Table.Cell>${jsxText(cell)}</Table.Cell>`);
        }
        bodyLines.push(`${pad(depth + 2)}</Table.Row>`);
      }
      return [
        `${i}<Table.Root interactive>`,
        ...(typeof p.caption === 'string'
          ? [`${pad(depth + 1)}<Table.Caption>${jsxText(p.caption)}</Table.Caption>`]
          : []),
        `${pad(depth + 1)}<Table.Header>`,
        `${pad(depth + 2)}<Table.Row>`,
        ...columns.map((col) => `${pad(depth + 3)}<Table.Head>${jsxText(col)}</Table.Head>`),
        `${pad(depth + 2)}</Table.Row>`,
        `${pad(depth + 1)}</Table.Header>`,
        `${pad(depth + 1)}<Table.Body>`,
        ...bodyLines,
        `${pad(depth + 1)}</Table.Body>`,
        `${i}</Table.Root>`,
      ].join('\n');
    }

    case 'DescriptionList': {
      const items = z.array(descriptionItemSchema).catch([]).parse(p.items);
      return [
        `${i}<DescriptionList.Root${formatAttrs({ orientation: typeof p.orientation === 'string' ? p.orientation : 'horizontal' })}>`,
        ...items.flatMap((item) => [
          `${pad(depth + 1)}<DescriptionList.Item>`,
          `${pad(depth + 2)}<DescriptionList.Term>${jsxText(item.term)}</DescriptionList.Term>`,
          `${pad(depth + 2)}<DescriptionList.Description>${jsxText(item.description)}</DescriptionList.Description>`,
          `${pad(depth + 1)}</DescriptionList.Item>`,
        ]),
        `${i}</DescriptionList.Root>`,
      ].join('\n');
    }

    case 'List': {
      const variant = typeof p.variant === 'string' ? p.variant : 'bullet';
      const items = stringArraySchema.catch([]).parse(p.items);
      return [
        `${i}<List.Root${formatAttrs({ variant })}>`,
        ...items.map(
          (item) =>
            `${pad(depth + 1)}<List.Item${formatAttrs({ variant })}>${jsxText(item)}</List.Item>`,
        ),
        `${i}</List.Root>`,
      ].join('\n');
    }

    case 'Kbd':
      return `${i}<Kbd${formatAttrs({ size: p.size && p.size !== 'sm' ? p.size : undefined })}>${jsxText(p.keys)}</Kbd>`;

    case 'Spinner':
      return `${i}<Spinner${formatAttrs({
        size: p.size && p.size !== 'md' ? p.size : undefined,
        intent: p.intent && p.intent !== 'primary' ? p.intent : undefined,
        label: p.label,
      })} />`;

    case 'Skeleton':
      return `${i}<Skeleton${formatAttrs({
        variant: typeof p.variant === 'string' && p.variant !== 'rect' ? p.variant : undefined,
        size: typeof p.size === 'string' && p.size !== 'md' ? p.size : undefined,
        lines: typeof p.lines === 'number' && p.lines > 1 ? p.lines : undefined,
        width: typeof p.width === 'string' ? p.width : undefined,
        height: typeof p.height === 'string' ? p.height : undefined,
        radius: typeof p.radius === 'string' ? p.radius : undefined,
      })} />`;

    case 'Shimmer': {
      const children = renderChildren(spec, element, ctx, depth + 1, visiting);
      const shimmerAttrs = formatAttrs({
        active: p.active === false ? false : undefined,
        intensity:
          typeof p.intensity === 'string' && p.intensity !== 'medium' ? p.intensity : undefined,
      });
      return [
        `${i}<VStack gap="md" style={{ position: 'relative' }}>`,
        ...children,
        `${pad(depth + 1)}<Shimmer${shimmerAttrs} />`,
        `${i}</VStack>`,
      ].join('\n');
    }

    case 'Input':
      return [
        `${i}<Field.Root>`,
        `${pad(depth + 1)}<Field.Label>${jsxText(p.label)}</Field.Label>`,
        `${pad(depth + 1)}<Field.Input${formatAttrs({
          name: p.name,
          type: p.type && p.type !== 'text' ? p.type : undefined,
          placeholder: p.placeholder,
          defaultValue: typeof p.value === 'string' && p.value ? p.value : undefined,
        })} />`,
        `${i}</Field.Root>`,
      ].join('\n');

    case 'Textarea':
      return [
        `${i}<Field.Root>`,
        `${pad(depth + 1)}<Field.Label>${jsxText(p.label)}</Field.Label>`,
        `${pad(depth + 1)}<Field.Textarea${formatAttrs({
          name: p.name,
          rows: p.rows,
          placeholder: p.placeholder,
          defaultValue: typeof p.value === 'string' && p.value ? p.value : undefined,
        })} />`,
        `${i}</Field.Root>`,
      ].join('\n');

    case 'Select': {
      const options = stringArraySchema.catch([]).parse(p.options);
      const defaultValue = typeof p.value === 'string' ? p.value : options[0];
      return [
        `${i}<Field.Root>`,
        `${pad(depth + 1)}<Field.Label>${jsxText(p.label)}</Field.Label>`,
        `${pad(depth + 1)}<Field.Select${formatAttrs({ name: p.name, defaultValue })}>`,
        ...options.map(
          (opt) =>
            `${pad(depth + 2)}<Select.Option${formatAttrs({ value: opt })}>${jsxText(opt)}</Select.Option>`,
        ),
        `${pad(depth + 1)}</Field.Select>`,
        `${i}</Field.Root>`,
      ].join('\n');
    }

    case 'Checkbox':
      return [
        `${i}<Field.Root>`,
        `${pad(depth + 1)}<HStack gap="sm" align="center">`,
        `${pad(depth + 2)}<Field.Checkbox${formatAttrs({ name: p.name, defaultChecked: p.checked === true ? true : undefined })} />`,
        `${pad(depth + 2)}<Field.Label>${jsxText(p.label)}</Field.Label>`,
        `${pad(depth + 1)}</HStack>`,
        `${i}</Field.Root>`,
      ].join('\n');

    case 'RadioGroup': {
      const options = stringArraySchema.catch([]).parse(p.options);
      const defaultValue = typeof p.value === 'string' ? p.value : options[0];
      const orientation = normalizeOrientation(p.orientation);
      return [
        `${i}<Field.Root>`,
        `${pad(depth + 1)}<Field.Label>${jsxText(p.label)}</Field.Label>`,
        `${pad(depth + 1)}<Field.RadioGroup${formatAttrs({
          name: p.name,
          orientation: orientation === 'horizontal' ? 'horizontal' : undefined,
          defaultValue,
        })}>`,
        ...options.flatMap((opt) => [
          `${pad(depth + 2)}<Field.Root direction="row" gap="xs" align="center">`,
          `${pad(depth + 3)}<Field.Radio${formatAttrs({ value: opt })} />`,
          `${pad(depth + 3)}<Field.Label>${jsxText(opt)}</Field.Label>`,
          `${pad(depth + 2)}</Field.Root>`,
        ]),
        `${pad(depth + 1)}</Field.RadioGroup>`,
        `${i}</Field.Root>`,
      ].join('\n');
    }

    case 'Switch':
      return [
        `${i}<Field.Root>`,
        `${pad(depth + 1)}<HStack justify="between" align="center" gap="md" width="full">`,
        `${pad(depth + 2)}<VStack gap="sm">`,
        `${pad(depth + 3)}<Field.Label>${jsxText(p.label)}</Field.Label>`,
        ...(typeof p.description === 'string'
          ? [`${pad(depth + 3)}<Field.Description>${jsxText(p.description)}</Field.Description>`]
          : []),
        `${pad(depth + 2)}</VStack>`,
        `${pad(depth + 2)}<Field.Switch${formatAttrs({ name: p.name, defaultChecked: p.checked === true ? true : undefined })} />`,
        `${pad(depth + 1)}</HStack>`,
        `${i}</Field.Root>`,
      ].join('\n');

    case 'Slider': {
      const min = typeof p.min === 'number' ? p.min : 0;
      return [
        `${i}<Field.Root>`,
        ...(typeof p.label === 'string'
          ? [`${pad(depth + 1)}<Field.Label>${jsxText(p.label)}</Field.Label>`]
          : []),
        `${pad(depth + 1)}<Field.Slider${formatAttrs({
          min,
          max: typeof p.max === 'number' ? p.max : 100,
          step: typeof p.step === 'number' ? p.step : 1,
          defaultValue: typeof p.value === 'number' ? p.value : min,
        })} />`,
        `${i}</Field.Root>`,
      ].join('\n');
    }

    case 'Button':
      return `${i}<Button${formatAttrs({
        variant: typeof p.variant === 'string' ? p.variant : 'primary',
        intent: p.intent && p.intent !== 'primary' ? p.intent : undefined,
        size: p.size && p.size !== 'md' ? p.size : undefined,
        shape: p.shape === 'round' ? 'round' : undefined,
        width: p.width && p.width !== 'auto' ? p.width : undefined,
        disabled: p.disabled === true ? true : undefined,
      })}>${jsxText(p.label ?? 'Button')}</Button>`;

    case 'ButtonGroup': {
      const buttons = z.array(labeledOptionSchema).catch([]).parse(p.buttons);
      const defaultValue = typeof p.value === 'string' ? p.value : buttons[0]?.value;
      const orientation = normalizeOrientation(p.orientation);
      return [
        `${i}<ButtonGroup.Root${formatAttrs({
          defaultValue,
          orientation: orientation === 'vertical' ? 'vertical' : undefined,
          size: typeof p.size === 'string' && p.size !== 'sm' ? p.size : undefined,
          attached: p.attached === true ? true : undefined,
        })}>`,
        ...buttons.map(
          (btn) =>
            `${pad(depth + 1)}<ButtonGroup.Item${formatAttrs({ value: btn.value })}>${jsxText(btn.label)}</ButtonGroup.Item>`,
        ),
        `${i}</ButtonGroup.Root>`,
      ].join('\n');
    }

    case 'Link':
      return `${i}<Link${formatAttrs({ href: typeof p.href === 'string' ? p.href : '#' })}>${jsxText(p.label ?? 'Link')}</Link>`;

    default:
      return `${i}{/* ${element.type} */}`;
  }
}

function buildImportLines(spec: Spec, jsxBody: string): string[] {
  const usedTypes = collectUsedComponents(spec);
  const byPackage = new Map<string, { ns?: string; named: Set<string> }>();

  for (const type of usedTypes) {
    for (const statement of COMPONENT_IMPORTS[type] ?? []) {
      const nsMatch = /^import \* as (\w+) from '([^']+)';$/.exec(statement);
      if (nsMatch) {
        const [, alias, pkg] = nsMatch;
        if (!jsxBody.includes(`<${alias}.`)) continue;
        const entry = byPackage.get(pkg) ?? { named: new Set<string>() };
        entry.ns = alias;
        byPackage.set(pkg, entry);
        continue;
      }
      const namedMatch = /^import \{ ([^}]+) \} from '([^']+)';$/.exec(statement);
      if (namedMatch) {
        const [, symbols, pkg] = namedMatch;
        const entry = byPackage.get(pkg) ?? { named: new Set<string>() };
        for (const sym of symbols.split(',').map((s) => s.trim())) {
          if (jsxBody.includes(`<${sym}`)) entry.named.add(sym);
        }
        if (entry.named.size > 0 || entry.ns) byPackage.set(pkg, entry);
      }
    }
  }

  return Array.from(byPackage.keys())
    .toSorted()
    .flatMap((pkg) => {
      const entry = byPackage.get(pkg);
      if (!entry) return [];
      const lines: string[] = [];
      if (entry.ns) lines.push(`import * as ${entry.ns} from '${pkg}';`);
      if (entry.named.size > 0) {
        lines.push(`import { ${Array.from(entry.named).toSorted().join(', ')} } from '${pkg}';`);
      }
      return lines;
    });
}

/** Converts a `@json-render/core` Spec into copy-pasteable Cumulo React TSX using `@json-render/codegen`. */
export function specToCumuloTsx(spec: Spec): string {
  const rootElement = spec.elements[spec.root];
  if (!rootElement) return '';

  const jsxBody = renderElement(
    spec,
    rootElement,
    { stateModel: spec.state ?? {} },
    2,
    new Set([spec.root]),
  );
  if (!jsxBody) return '';

  const imports = buildImportLines(spec, jsxBody);
  return [
    ...imports,
    '',
    'export function GeneratedView() {',
    '  return (',
    jsxBody,
    '  );',
    '}',
  ].join('\n');
}

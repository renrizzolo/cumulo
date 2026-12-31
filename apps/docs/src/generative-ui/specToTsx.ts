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
  parseAlign,
  parseAvatarColor,
  parseBadgeColor,
  parseDirection,
  parseFlex,
  parseIconColor,
  parseIconName,
  parseIconSize,
  parseJustify,
  parseOrientation,
  parsePanelDirection,
  toPanelDivider,
} from './catalog';
import { collectTagRoots, h, jsxAttr, printJsx, raw, text, type JsxChild } from './jsx';

function toText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

/** Returns `value` when it is a string that differs from the component's default. */
function strUnless(value: unknown, fallback: string): string | undefined {
  return typeof value === 'string' && value !== fallback ? value : undefined;
}

/** Returns `value` when it is truthy and differs from the default (loosely typed props). */
function anyUnless(value: unknown, fallback: string): unknown {
  return value && value !== fallback ? value : undefined;
}

function iconAttr(name: unknown, size?: string) {
  const parsed = parseIconName(name);
  if (!parsed) return undefined;
  return jsxAttr(h('Icon', { name: parsed, size: strUnless(size, 'inherit') }));
}

const labeledOptionSchema = z.object({
  label: z.string(),
  value: z.string(),
  icon: z.string().nullable().optional(),
});
const descriptionItemSchema = z.object({
  term: z.string(),
  description: z.string(),
  icon: z.string().nullable().optional(),
});
const menuLeafItemSchema = z.object({
  label: z.string(),
  value: z.string(),
  icon: z.string().nullable().optional(),
  shortcut: z.string().nullable().optional(),
  intent: z.enum(['default', 'error']).nullable().optional(),
  disabled: z.boolean().nullable().optional(),
});
const menuSubItemSchema = menuLeafItemSchema.extend({
  children: z.array(menuLeafItemSchema).nullable().optional(),
});
const menuItemSchema = menuLeafItemSchema.extend({
  children: z.array(menuSubItemSchema).nullable().optional(),
});
type ParsedMenuEntry = z.infer<typeof menuLeafItemSchema> & {
  children?: ReadonlyArray<ParsedMenuEntry> | null;
};
const tagItemSchema = z.object({
  label: z.string(),
  value: z.string(),
  color: z.string().nullable().optional(),
  icon: z.string().nullable().optional(),
  removable: z.boolean().nullable().optional(),
});
const stringArraySchema = z.array(z.string());
const tableRowsSchema = z.array(
  z.union([
    z.array(z.unknown()).transform((row) => row.map(toText)),
    z.record(z.string(), z.unknown()).transform((row) => Object.values(row).map(toText)),
  ]),
);

/** Tags imported as a namespace (`import * as X`); everything else is a named import. */
const NAMESPACE_IMPORTS: ReadonlySet<string> = new Set([
  'Alert',
  'Avatar',
  'ButtonGroup',
  'Card',
  'Carousel',
  'Collapsible',
  'DescriptionList',
  'Dialog',
  'Field',
  'Grid',
  'List',
  'Menu',
  'Popover',
  'Select',
  'Table',
  'Tabs',
  'Tag',
  'Tooltip',
]);

/** Stack primitives share one module; every other component lives in `components/<Name>`. */
const SHARED_MODULES: Readonly<Record<string, string>> = {
  HStack: 'Stack',
  Stack: 'Stack',
  VStack: 'Stack',
};

const HEADING_SIZES: Readonly<Record<string, string>> = {
  h1: '2xl',
  h2: 'xl',
  h3: 'lg',
  h4: 'md',
};

const headingLevel = (value: unknown): string =>
  typeof value === 'string' && HEADING_SIZES[value] ? value : 'h2';

interface RenderContext {
  spec: Spec;
  props: PropResolutionContext;
  visiting: ReadonlySet<string>;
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

function renderIds(rc: RenderContext, ids: readonly string[] | undefined): JsxChild[] {
  const out: JsxChild[] = [];
  for (const id of ids ?? []) {
    if (rc.visiting.has(id)) continue;
    const child = rc.spec.elements[id];
    if (!child) continue;
    const rendered = renderElement(child, { ...rc, visiting: new Set([...rc.visiting, id]) });
    if (rendered !== null) out.push(rendered);
  }
  return out;
}

/** Renders default-slot children, expanding `repeat` against the state model. */
function renderChildren(rc: RenderContext, element: UIElement): JsxChild[] {
  if (!element.repeat) return renderIds(rc, element.children);
  const out: JsxChild[] = [];
  for (const entry of resolveRepeatEntries(element.repeat, rc.props)) {
    const itemProps: PropResolutionContext = {
      ...rc.props,
      repeatItem: entry.item,
      repeatIndex: entry.index,
      repeatBasePath: entry.basePath,
    };
    if (element.visible !== undefined && !evaluateVisibility(element.visible, itemProps)) continue;
    out.push(...renderIds({ ...rc, props: itemProps }, element.children));
  }
  return out;
}

/** Layout tags self-close when they have no children. */
const container = (
  tag: string,
  attrs: Record<string, unknown>,
  children: readonly JsxChild[],
): JsxChild => (children.length > 0 ? h(tag, attrs, children) : h(tag, attrs));

/** `<Field.Root>` wrapping a label + control, the shape shared by every form input. */
const field = (children: readonly JsxChild[]): JsxChild => h('Field.Root', undefined, children);
const fieldLabel = (value: unknown): JsxChild => h('Field.Label', undefined, toText(value));

function renderElement(element: UIElement, rc: RenderContext): JsxChild | null {
  const ctx = rc.props;
  if (
    !element.repeat &&
    element.visible !== undefined &&
    !evaluateVisibility(element.visible, ctx)
  ) {
    return null;
  }

  const p = resolveElementProps(element.props, ctx);

  switch (element.type) {
    case 'Card': {
      const title = typeof p.title === 'string' ? p.title : undefined;
      const description = typeof p.description === 'string' ? p.description : undefined;
      const body = renderChildren(rc, element);
      const footer = renderIds(rc, element.slots?.footer);
      const sections: JsxChild[] = [];

      if (title || description) {
        sections.push({
          ...h('Card.Header', {
            title: title ? jsxAttr(h('Heading', { as: 'h3', size: 'md' }, title)) : undefined,
            description: description
              ? jsxAttr(h('Text', { type: 'caption', color: 'muted' }, description))
              : undefined,
          }),
          multiline: true,
        });
      }
      if (body.length > 0) sections.push(h('Card.Body', { gap: 'md', width: 'full' }, body));
      if (footer.length > 0) {
        sections.push(
          h(
            'Card.Footer',
            {
              gap: 'sm',
              justify: footer.length === 1 ? 'end' : 'between',
              align: 'center',
              wrap: 'wrap',
              width: 'full',
            },
            footer,
          ),
        );
      }

      return container(
        'Card.Root',
        {
          padding: typeof p.padding === 'string' ? p.padding : 'lg',
          level: p.level === 0 || p.level === 1 || p.level === 2 ? p.level : undefined,
          flex: parseFlex(p.flex),
          gap: 'md',
        },
        sections,
      );
    }

    case 'Carousel': {
      const showControls = p.showControls !== false;
      const showIndicators = p.showIndicators !== false;
      const slides = renderChildren(rc, element).map((child) =>
        h('Carousel.Slide', undefined, [child]),
      );
      const slidesPerView =
        p.slidesPerView === 2 || p.slidesPerView === 3 || p.slidesPerView === 'auto'
          ? p.slidesPerView
          : undefined;
      const gap =
        p.gap === 'none' || p.gap === 'xs' || p.gap === 'sm' || p.gap === 'lg' ? p.gap : undefined;

      return h(
        'Carousel.Root',
        {
          'aria-label': typeof p.label === 'string' && p.label ? p.label : 'Carousel',
          slidesPerView,
          loop: p.loop === false ? false : undefined,
          gap,
        },
        [
          ...(showControls
            ? [
                h('HStack', { justify: 'end', align: 'center', gap: 'xs' }, [
                  h('Carousel.Prev'),
                  h('Carousel.Next'),
                ]),
              ]
            : []),
          h('Carousel.Viewport', undefined, slides),
          ...(showIndicators ? [h('Carousel.Indicators')] : []),
        ],
      );
    }

    case 'Header': {
      const level = headingLevel(p.level);
      const actions = renderIds(rc, element.slots?.actions);
      const [firstAction] = actions;
      const actionsAttr =
        actions.length === 1 && firstAction
          ? jsxAttr(firstAction, true)
          : actions.length > 1
            ? jsxAttr(h('HStack', { gap: 'sm', align: 'center', wrap: 'wrap' }, actions), true)
            : undefined;
      return {
        ...h('Header', {
          headingAs: level,
          size: HEADING_SIZES[level],
          title: toText(p.title),
          description: typeof p.description === 'string' ? p.description : undefined,
          actions: actionsAttr,
        }),
        multiline: true,
      };
    }

    case 'Panel': {
      const dir = parsePanelDirection(p.direction);
      return container(
        'Panel',
        {
          divider: toPanelDivider(p.divider),
          direction: dir === 'row' ? 'row' : undefined,
          padding: typeof p.padding === 'string' ? p.padding : 'md',
          scrollbar: p.scrollbar === 'thin' || p.scrollbar === 'default' ? p.scrollbar : undefined,
          flex: parseFlex(p.flex),
          width: p.width === 'full' ? 'full' : undefined,
        },
        renderChildren(rc, element),
      );
    }

    case 'Surface': {
      const dir = parseDirection(p.direction);
      return container(
        'Surface',
        {
          level: p.level === 0 || p.level === 1 || p.level === 2 ? p.level : 1,
          bordered: p.bordered === false ? false : undefined,
          variant: p.variant === 'primary' ? 'primary' : undefined,
          padding: typeof p.padding === 'string' ? p.padding : 'md',
          radius: typeof p.radius === 'string' ? p.radius : 'lg',
          direction: dir && dir !== 'column' ? dir : undefined,
          gap: p.gap === 'sm' || p.gap === 'md' || p.gap === 'lg' ? p.gap : 'sm',
          flex: parseFlex(p.flex),
        },
        renderChildren(rc, element),
      );
    }

    case 'Stack': {
      const dir = parseDirection(p.direction) ?? 'column';
      const isRow = dir === 'row' || dir === 'row-reverse';
      const isReversed = dir === 'row-reverse' || dir === 'column-reverse';
      const flex = parseFlex(p.flex);
      const align = parseAlign(p.align);
      const justify = parseJustify(p.justify);
      const width =
        p.width === 'auto'
          ? undefined
          : p.width === 'full'
            ? 'full'
            : flex !== undefined
              ? undefined
              : 'full';
      return container(
        isReversed ? 'Stack' : isRow ? 'HStack' : 'VStack',
        {
          direction: isReversed ? dir : undefined,
          gap: p.gap === 'sm' || p.gap === 'md' || p.gap === 'lg' ? p.gap : 'sm',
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
        },
        renderChildren(rc, element),
      );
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
      const align = parseAlign(p.align);
      const justify = parseJustify(p.justify);
      return container(
        'Grid.Root',
        {
          columns,
          gap: typeof p.gap === 'string' ? p.gap : 'md',
          align: align && align !== 'baseline' && align !== 'stretch' ? align : undefined,
          justify:
            justify === 'start' || justify === 'center' || justify === 'end' ? justify : undefined,
          flex: parseFlex(p.flex),
        },
        renderChildren(rc, element),
      );
    }

    case 'Flow':
      return container('Flow', { gap: strUnless(p.gap, 'lg') }, renderChildren(rc, element));

    case 'Divider':
      return h('Divider', {
        orientation: parseOrientation(p.orientation) === 'vertical' ? 'vertical' : undefined,
      });

    case 'Tabs': {
      const tabs = z.array(labeledOptionSchema).catch([]).parse(p.tabs);
      const isVertical = (parseOrientation(p.orientation) ?? 'horizontal') === 'vertical';
      const tabsRoot = h(
        'Tabs.Root',
        {
          defaultValue: typeof p.value === 'string' ? p.value : tabs[0]?.value,
          orientation: isVertical ? 'vertical' : undefined,
          variant: strUnless(p.variant, 'line'),
        },
        [
          h(
            'Tabs.List',
            undefined,
            tabs.map((tab) => h('Tabs.Trigger', { value: tab.value }, toText(tab.label))),
          ),
        ],
      );
      const children = renderChildren(rc, element);
      if (children.length === 0) return tabsRoot;
      if (isVertical) {
        return h('HStack', { gap: 'lg', align: 'start', width: 'full' }, [
          tabsRoot,
          h('VStack', { gap: 'md', flex: 1 }, children),
        ]);
      }
      return h('VStack', { gap: 'md', width: 'full' }, [tabsRoot, ...children]);
    }

    case 'Collapsible':
      return h(
        'Details',
        {
          summary: toText(p.title ?? 'Details'),
          defaultOpen: p.defaultOpen === true ? true : undefined,
          variant: strUnless(p.variant, 'bordered'),
          name: typeof p.name === 'string' && p.name ? p.name : undefined,
        },
        [h('VStack', { gap: 'sm', width: 'full' }, renderChildren(rc, element))],
      );

    case 'Tooltip': {
      const children = renderChildren(rc, element);
      const trigger =
        children.length > 0
          ? h('Tooltip.Trigger', { as: 'span', tabIndex: 0 }, children)
          : h(
              'Tooltip.Trigger',
              {
                variant: typeof p.triggerVariant === 'string' ? p.triggerVariant : 'outline',
                size: typeof p.triggerSize === 'string' ? p.triggerSize : 'sm',
              },
              toText(p.triggerLabel ?? 'Info'),
            );
      return h(
        'Tooltip.Root',
        { delay: typeof p.delay === 'number' && p.delay > 0 ? p.delay : undefined },
        [
          trigger,
          h(
            'Tooltip.Content',
            { placement: typeof p.placement === 'string' ? p.placement : 'top' },
            toText(p.content),
          ),
        ],
      );
    }

    case 'Popover': {
      const triggerIcon = parseIconName(p.triggerIcon);
      const triggerLabel = toText(p.triggerLabel ?? 'Open');
      return h('Popover.Root', undefined, [
        h(
          'Popover.Trigger',
          {
            variant: typeof p.triggerVariant === 'string' ? p.triggerVariant : 'outline',
            size: strUnless(p.triggerSize, 'md'),
          },
          triggerIcon ? [h('Icon', { name: triggerIcon }), text(triggerLabel)] : triggerLabel,
        ),
        h(
          'Popover.Content',
          {
            placement: typeof p.placement === 'string' ? p.placement : 'bottom-start',
            size: strUnless(p.size, 'md'),
          },
          [h('VStack', { gap: 'sm', width: 'full' }, renderChildren(rc, element))],
        ),
      ]);
    }

    case 'Dialog': {
      const placement = typeof p.placement === 'string' ? p.placement : 'center';
      const body = renderChildren(rc, element);
      const footer = renderIds(rc, element.slots?.footer);
      return h('Dialog.Root', undefined, [
        h(
          'Dialog.Trigger',
          {
            variant: typeof p.triggerVariant === 'string' ? p.triggerVariant : 'primary',
            intent: anyUnless(p.triggerIntent, 'primary'),
            size: strUnless(p.triggerSize, 'md'),
            icon: iconAttr(p.triggerIcon),
          },
          toText(p.triggerLabel ?? 'Open Dialog'),
        ),
        h(
          'Dialog.Content',
          {
            placement: placement !== 'center' ? placement : undefined,
            size: strUnless(p.size, 'md'),
          },
          [
            ...(placement !== 'center' ? [h('Dialog.Handle')] : []),
            h('Dialog.Header', undefined, [
              h('Dialog.Title', undefined, toText(p.title)),
              ...(typeof p.description === 'string'
                ? [h('Dialog.Description', undefined, p.description)]
                : []),
            ]),
            ...(body.length > 0 ? [h('Dialog.Body', undefined, body)] : []),
            h('Dialog.Footer', { gap: 'sm' }, [
              h('Dialog.Close', { variant: 'outline' }, 'Close'),
              ...footer,
            ]),
          ],
        ),
      ]);
    }

    case 'Menu': {
      const items = z.array(menuItemSchema).catch([]).parse(p.items);
      const emitMenuItems = (entries: ReadonlyArray<ParsedMenuEntry>): JsxChild[] =>
        entries.map((item) => {
          if (Array.isArray(item.children) && item.children.length > 0) {
            return h('Menu.Sub', undefined, [
              h(
                'Menu.SubTrigger',
                {
                  icon: iconAttr(item.icon, 'xs'),
                  disabled: item.disabled === true ? true : undefined,
                },
                item.label,
              ),
              h('Menu.SubContent', undefined, emitMenuItems(item.children)),
            ]);
          }
          return h(
            'Menu.Item',
            {
              intent: item.intent === 'error' ? 'error' : undefined,
              icon: iconAttr(item.icon, 'xs'),
              shortcut: item.shortcut ?? undefined,
              disabled: item.disabled === true ? true : undefined,
            },
            item.label,
          );
        });
      return h('Menu.Root', undefined, [
        h(
          'Menu.Trigger',
          {
            variant: typeof p.triggerVariant === 'string' ? p.triggerVariant : 'outline',
            size: strUnless(p.triggerSize, 'md'),
            icon: iconAttr(p.triggerIcon),
          },
          toText(p.triggerLabel ?? 'Actions'),
        ),
        h(
          'Menu.Content',
          { placement: strUnless(p.placement, 'bottom-start') },
          emitMenuItems(items),
        ),
      ]);
    }

    case 'Heading': {
      const level = headingLevel(p.level);
      return h('Heading', { as: level, size: HEADING_SIZES[level] }, toText(p.text));
    }

    case 'Text':
      if (p.variant === 'code') return h('Code', undefined, toText(p.text));
      return h(
        'Text',
        {
          type:
            p.variant === 'muted' ? 'caption' : typeof p.variant === 'string' ? p.variant : 'body',
          color: p.variant === 'muted' ? 'muted' : undefined,
          size: p.size,
          weight: p.weight,
        },
        toText(p.text),
      );

    case 'Code':
      return h('Code', { variant: strUnless(p.variant, 'subtle') }, toText(p.text));

    case 'Badge': {
      const color = parseBadgeColor(p.color);
      const size = strUnless(p.size, 'xs');
      return h(
        'Badge',
        color
          ? { color, size }
          : {
              intent: typeof p.intent === 'string' ? p.intent : 'primary',
              variant: typeof p.variant === 'string' ? p.variant : 'secondary',
              size,
            },
        toText(p.text),
      );
    }

    case 'Avatar': {
      const color = parseAvatarColor(p.color);
      return h('Avatar.Root', {
        name: toText(p.name),
        src: p.src,
        size: typeof p.size === 'string' ? p.size : 'md',
        color: color && color !== 'neutral' ? color : undefined,
        shape: anyUnless(p.shape, 'circle'),
      });
    }

    case 'Icon': {
      const name = parseIconName(p.name);
      if (!name) return null;
      const size = parseIconSize(p.size) ?? 'sm';
      const color = parseIconColor(p.color);
      return h('Icon', {
        name,
        size: strUnless(size, 'inherit'),
        color: color && color !== 'inherit' ? color : undefined,
        label: typeof p.label === 'string' && p.label ? p.label : undefined,
      });
    }

    case 'Alert': {
      const alertIcon = parseIconName(p.icon);
      return h(
        'Alert.Root',
        {
          intent: typeof p.intent === 'string' ? p.intent : 'info',
          variant: strUnless(p.variant, 'secondary'),
        },
        [
          alertIcon
            ? h('Alert.Icon', undefined, [h('Icon', { name: alertIcon, size: 'sm' })])
            : h('Alert.Icon'),
          h('Alert.Content', undefined, [
            h('Alert.Title', undefined, toText(p.title)),
            ...(typeof p.description === 'string'
              ? [h('Alert.Description', undefined, p.description)]
              : []),
          ]),
        ],
      );
    }

    case 'Metric': {
      const metricIcon = parseIconName(p.icon);
      const intent =
        p.changeType === 'positive' ? 'success' : p.changeType === 'negative' ? 'error' : 'info';
      const displayValue = `${toText(p.prefix)}${toText(p.value)}${toText(p.suffix)}`;
      const labelNode = metricIcon
        ? h('HStack', { align: 'center', gap: 'xs' }, [
            h('Icon', { name: metricIcon, size: 'xs', color: 'muted' }),
            h('Text', { type: 'caption', color: 'muted' }, toText(p.label)),
          ])
        : h('Text', { type: 'caption', color: 'muted' }, toText(p.label));
      return h('Card.Root', { padding: 'md' }, [
        h('Card.Body', { gap: 'sm', width: 'full' }, [
          h('HStack', { justify: 'between', align: 'center', gap: 'sm', wrap: 'wrap' }, [
            labelNode,
            ...(typeof p.change === 'string'
              ? [h('Badge', { intent, variant: 'secondary' }, p.change)]
              : []),
          ]),
          h('Heading', { as: 'h3', size: '2xl' }, displayValue),
        ]),
      ]);
    }

    case 'Progress': {
      const label = typeof p.label === 'string' ? p.label : 'Progress';
      const value = typeof p.value === 'number' ? p.value : undefined;
      return h('VStack', { gap: 'sm', width: 'full' }, [
        h('HStack', { justify: 'between', align: 'center', gap: 'sm' }, [
          h('Text', { type: 'label' }, label),
          ...(value !== undefined
            ? [h('Text', { type: 'caption', color: 'muted' }, `${value}%`)]
            : []),
        ]),
        h('Progress', {
          label,
          value,
          size: strUnless(p.size, 'md'),
          intent: typeof p.intent === 'string' ? p.intent : 'primary',
        }),
      ]);
    }

    case 'Table': {
      const columns = stringArraySchema.catch([]).parse(p.columns);
      const rows = tableRowsSchema.catch([]).parse(p.rows);
      return h('Table.Root', { interactive: true }, [
        ...(typeof p.caption === 'string' ? [h('Table.Caption', undefined, p.caption)] : []),
        h('Table.Header', undefined, [
          h(
            'Table.Row',
            undefined,
            columns.map((col) => h('Table.Head', undefined, col)),
          ),
        ]),
        h(
          'Table.Body',
          undefined,
          rows.map((row) =>
            h(
              'Table.Row',
              undefined,
              row.map((cell) => h('Table.Cell', undefined, cell)),
            ),
          ),
        ),
      ]);
    }

    case 'DescriptionList': {
      const items = z.array(descriptionItemSchema).catch([]).parse(p.items);
      return h(
        'DescriptionList.Root',
        { orientation: typeof p.orientation === 'string' ? p.orientation : 'horizontal' },
        items.map((item) =>
          h('DescriptionList.Item', undefined, [
            h('DescriptionList.Term', { icon: iconAttr(item.icon, 'xs') }, item.term),
            h('DescriptionList.Description', undefined, item.description),
          ]),
        ),
      );
    }

    case 'List': {
      const listIcon = iconAttr(p.icon, 'xs');
      if (listIcon) {
        return h(
          'List.Root',
          { variant: 'plain' },
          stringArraySchema
            .catch([])
            .parse(p.items)
            .map((item) => h('List.Item', { variant: 'icon', icon: listIcon }, item)),
        );
      }
      const variant = typeof p.variant === 'string' ? p.variant : 'bullet';
      return h(
        'List.Root',
        { variant },
        stringArraySchema
          .catch([])
          .parse(p.items)
          .map((item) => h('List.Item', { variant }, item)),
      );
    }

    case 'Kbd':
      return h('Kbd', { size: anyUnless(p.size, 'sm') }, toText(p.keys));

    case 'Spinner':
      return h('Spinner', {
        size: anyUnless(p.size, 'md'),
        intent: anyUnless(p.intent, 'primary'),
        label: p.label,
      });

    case 'Skeleton':
      return h('Skeleton', {
        variant: strUnless(p.variant, 'rect'),
        size: strUnless(p.size, 'md'),
        lines: typeof p.lines === 'number' && p.lines > 1 ? p.lines : undefined,
        width: typeof p.width === 'string' ? p.width : undefined,
        height: typeof p.height === 'string' ? p.height : undefined,
        radius: typeof p.radius === 'string' ? p.radius : undefined,
      });

    case 'Shimmer':
      return h('VStack', { gap: 'md', style: raw("{ position: 'relative' }") }, [
        ...renderChildren(rc, element),
        h('Shimmer', {
          active: p.active === false ? false : undefined,
          intensity: strUnless(p.intensity, 'medium'),
        }),
      ]);

    case 'Input':
      return field([
        fieldLabel(p.label),
        h('Field.Input', {
          name: p.name,
          type: anyUnless(p.type, 'text'),
          placeholder: p.placeholder,
          leading: iconAttr(p.icon, 'xs'),
          defaultValue: typeof p.value === 'string' && p.value ? p.value : undefined,
        }),
      ]);

    case 'Textarea':
      return field([
        fieldLabel(p.label),
        h('Field.Textarea', {
          name: p.name,
          rows: p.rows,
          placeholder: p.placeholder,
          defaultValue: typeof p.value === 'string' && p.value ? p.value : undefined,
        }),
      ]);

    case 'Select': {
      const options = stringArraySchema.catch([]).parse(p.options);
      return field([
        fieldLabel(p.label),
        h(
          'Field.Select',
          { name: p.name, defaultValue: typeof p.value === 'string' ? p.value : options[0] },
          options.map((opt) => h('Select.Option', { value: opt }, opt)),
        ),
      ]);
    }

    case 'Checkbox':
      return field([
        h('HStack', { gap: 'sm', align: 'center' }, [
          h('Field.Checkbox', {
            name: p.name,
            defaultChecked: p.checked === true ? true : undefined,
          }),
          fieldLabel(p.label),
        ]),
      ]);

    case 'RadioGroup': {
      const options = stringArraySchema.catch([]).parse(p.options);
      return field([
        fieldLabel(p.label),
        h(
          'Field.RadioGroup',
          {
            name: p.name,
            orientation:
              parseOrientation(p.orientation) === 'horizontal' ? 'horizontal' : undefined,
            defaultValue: typeof p.value === 'string' ? p.value : options[0],
          },
          options.map((opt) =>
            h('Field.Root', { direction: 'row', gap: 'xs', align: 'center' }, [
              h('Field.Radio', { value: opt }),
              fieldLabel(opt),
            ]),
          ),
        ),
      ]);
    }

    case 'Switch':
      return field([
        h('HStack', { justify: 'between', align: 'center', gap: 'md', width: 'full' }, [
          h('VStack', { gap: 'sm' }, [
            fieldLabel(p.label),
            ...(typeof p.description === 'string'
              ? [h('Field.Description', undefined, p.description)]
              : []),
          ]),
          h('Field.Switch', {
            name: p.name,
            defaultChecked: p.checked === true ? true : undefined,
          }),
        ]),
      ]);

    case 'Slider': {
      const min = typeof p.min === 'number' ? p.min : 0;
      return field([
        ...(typeof p.label === 'string' ? [fieldLabel(p.label)] : []),
        h('Field.Slider', {
          min,
          max: typeof p.max === 'number' ? p.max : 100,
          step: typeof p.step === 'number' ? p.step : 1,
          defaultValue: typeof p.value === 'number' ? p.value : min,
        }),
      ]);
    }

    case 'Button':
      return h(
        'Button',
        {
          variant: typeof p.variant === 'string' ? p.variant : 'primary',
          intent: anyUnless(p.intent, 'primary'),
          size: anyUnless(p.size, 'md'),
          shape: p.shape === 'round' ? 'round' : undefined,
          width: anyUnless(p.width, 'auto'),
          icon: iconAttr(p.icon),
          iconPosition: p.iconPosition === 'end' ? 'end' : undefined,
          disabled: p.disabled === true ? true : undefined,
        },
        toText(p.label ?? 'Button'),
      );

    case 'ButtonGroup': {
      const buttons = z.array(labeledOptionSchema).catch([]).parse(p.buttons);
      return h(
        'ButtonGroup.Root',
        {
          defaultValue: typeof p.value === 'string' ? p.value : buttons[0]?.value,
          orientation: parseOrientation(p.orientation) === 'vertical' ? 'vertical' : undefined,
          size: strUnless(p.size, 'sm'),
          attached: p.attached === true ? true : undefined,
        },
        buttons.map((btn) =>
          h('ButtonGroup.Item', { value: btn.value, icon: iconAttr(btn.icon) }, btn.label),
        ),
      );
    }

    case 'TagGroup': {
      const items = z.array(tagItemSchema).catch([]).parse(p.items);
      const selectionMode = strUnless(p.selectionMode, 'none');
      const defaultValue =
        selectionMode === 'multiple' && Array.isArray(p.value)
          ? stringArraySchema.catch([]).parse(p.value)
          : selectionMode === 'single' && typeof p.value === 'string'
            ? p.value
            : undefined;
      return h(
        'Tag.Group',
        {
          'aria-label': typeof p.label === 'string' ? p.label : undefined,
          selectionMode,
          size: strUnless(p.size, 'sm'),
          variant: strUnless(p.variant, 'secondary'),
          defaultValue,
        },
        items.map((item) =>
          h(
            'Tag.Item',
            {
              value: item.value,
              color: parseBadgeColor(item.color),
              icon: iconAttr(item.icon),
              removable: item.removable === true ? true : undefined,
            },
            item.label,
          ),
        ),
      );
    }

    case 'Link':
      return h(
        'Link',
        { href: typeof p.href === 'string' ? p.href : '#' },
        toText(p.label ?? 'Link'),
      );

    default:
      return { comment: element.type };
  }
}

/** Maps the tags used in the tree to sorted, de-duplicated `@cumulo/core` import lines. */
function buildImportLines(tree: JsxChild): string[] {
  const byModule = new Map<string, { namespace: boolean; named: Set<string> }>();
  for (const root of collectTagRoots(tree)) {
    if (!root) continue;
    const isNamespace = NAMESPACE_IMPORTS.has(root);
    const module = `@cumulo/core/components/${SHARED_MODULES[root] ?? root}`;
    const entry = byModule.get(module) ?? { namespace: false, named: new Set<string>() };
    if (isNamespace) entry.namespace = true;
    else entry.named.add(root);
    byModule.set(module, entry);
  }

  const lines: string[] = [];
  for (const module of Array.from(byModule.keys()).toSorted()) {
    const entry = byModule.get(module);
    if (!entry) continue;
    if (entry.namespace) lines.push(`import * as ${module.split('/').pop()} from '${module}';`);
    if (entry.named.size > 0) {
      lines.push(`import { ${Array.from(entry.named).toSorted().join(', ')} } from '${module}';`);
    }
  }
  return lines;
}

/** Converts a `@json-render/core` Spec into copy-pasteable Cumulo React TSX. */
export function specToCumuloTsx(spec: Spec): string {
  const rootElement = spec.elements[spec.root];
  if (!rootElement) return '';

  const tree = renderElement(rootElement, {
    spec,
    props: { stateModel: spec.state ?? {} },
    visiting: new Set([spec.root]),
  });
  if (!tree) return '';

  return [
    ...buildImportLines(tree),
    '',
    'export function GeneratedView() {',
    '  return (',
    printJsx(tree, 2),
    '  );',
    '}',
  ].join('\n');
}

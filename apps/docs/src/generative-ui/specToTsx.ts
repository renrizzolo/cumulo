import {
  evaluateVisibility,
  getByPath,
  resolvePropValue,
  type PropResolutionContext,
  type Spec,
  type UIElement,
} from '@json-render/core';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' ? value : undefined;
}

function asBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asStringArray(value: unknown): string[] {
  return asArray(value)
    .map((item) => asString(item))
    .filter((item): item is string => item !== undefined);
}

function jsxAttr(name: string, value: string | number | boolean | undefined): string {
  if (value === undefined) return '';
  if (typeof value === 'boolean') return value ? ` ${name}` : ` ${name}={false}`;
  if (typeof value === 'number') return ` ${name}={${value}}`;
  return ` ${name}=${JSON.stringify(value)}`;
}

function escapeJsxText(text: string): string {
  return text.replace(/[{}<>]/g, (ch) => `{'${ch}'}`);
}

function indent(level: number): string {
  return '  '.repeat(level);
}

interface RenderContext {
  spec: Spec;
  imports: Map<string, Set<string>>;
  namespaceImports: Map<string, string>;
}

function addNamedImport(ctx: RenderContext, pkg: string, symbol: string): void {
  const existing = ctx.imports.get(pkg);
  if (existing) {
    existing.add(symbol);
  } else {
    ctx.imports.set(pkg, new Set([symbol]));
  }
}

function addNamespaceImport(ctx: RenderContext, pkg: string, alias: string): void {
  ctx.namespaceImports.set(pkg, alias);
}

function resolveRepeatItems(
  repeat: NonNullable<UIElement['repeat']>,
  propCtx: PropResolutionContext,
): Array<{ item: unknown; index: number; basePath: string }> {
  const rawStatePath = repeat.statePath;
  let sourceArray: unknown;
  let parentPath = '';

  if (typeof rawStatePath === 'string') {
    sourceArray = getByPath(propCtx.stateModel, rawStatePath);
    parentPath = rawStatePath;
  } else if (isRecord(rawStatePath) && typeof rawStatePath.$item === 'string') {
    const field = rawStatePath.$item;
    sourceArray = field === '' ? propCtx.repeatItem : getByPath(propCtx.repeatItem, `/${field}`);
    parentPath = propCtx.repeatBasePath
      ? field === ''
        ? propCtx.repeatBasePath
        : `${propCtx.repeatBasePath}/${field}`
      : `/${field}`;
  }

  if (!Array.isArray(sourceArray)) return [];
  return sourceArray.map((item, index) => ({
    item,
    index,
    basePath: `${parentPath}/${index}`,
  }));
}

function renderChildList(
  ids: readonly string[] | undefined,
  ctx: RenderContext,
  propCtx: PropResolutionContext,
  depth: number,
  visiting: ReadonlySet<string>,
): string[] {
  if (!ids || ids.length === 0) return [];
  const lines: string[] = [];
  for (const id of ids) {
    if (visiting.has(id)) continue;
    const child = ctx.spec.elements[id];
    if (!child) continue;
    const nextVisiting = new Set(visiting);
    nextVisiting.add(id);
    const rendered = renderElement(child, ctx, propCtx, depth, nextVisiting);
    if (rendered !== null) {
      lines.push(rendered);
    }
  }
  return lines;
}

function renderChildrenForElement(
  element: UIElement,
  ctx: RenderContext,
  propCtx: PropResolutionContext,
  depth: number,
  visiting: ReadonlySet<string>,
): string[] {
  if (!element.repeat) {
    return renderChildList(element.children, ctx, propCtx, depth, visiting);
  }

  const repeated = resolveRepeatItems(element.repeat, propCtx);
  const lines: string[] = [];
  for (const entry of repeated) {
    const itemCtx: PropResolutionContext = {
      ...propCtx,
      repeatItem: entry.item,
      repeatIndex: entry.index,
      repeatBasePath: entry.basePath,
    };
    if (element.visible !== undefined && !evaluateVisibility(element.visible, itemCtx)) {
      continue;
    }
    lines.push(...renderChildList(element.children, ctx, itemCtx, depth, visiting));
  }
  return lines;
}

function renderElement(
  element: UIElement,
  ctx: RenderContext,
  propCtx: PropResolutionContext,
  depth: number,
  visiting: ReadonlySet<string>,
): string | null {
  if (!element.repeat && element.visible !== undefined) {
    if (!evaluateVisibility(element.visible, propCtx)) {
      return null;
    }
  }

  const pad = indent(depth);
  const prop = (key: string): unknown => resolvePropValue(element.props[key], propCtx);

  switch (element.type) {
    case 'Card': {
      addNamespaceImport(ctx, '@cumulo/core/components/Card', 'Card');
      const padding = asString(prop('padding')) ?? 'lg';
      const rawLevel = asNumber(prop('level'));
      const level = rawLevel === 0 || rawLevel === 1 || rawLevel === 2 ? rawLevel : undefined;
      const title = asString(prop('title'));
      const description = asString(prop('description'));
      const bodyLines = renderChildrenForElement(element, ctx, propCtx, depth + 2, visiting);
      const footerIds = element.slots?.footer ?? [];
      const footerLines = renderChildList(footerIds, ctx, propCtx, depth + 2, visiting);
      const inner: string[] = [];

      if (title || description) {
        if (title) addNamedImport(ctx, '@cumulo/core/components/Heading', 'Heading');
        if (description) addNamedImport(ctx, '@cumulo/core/components/Text', 'Text');
        const headerProps: string[] = [];
        if (title) {
          headerProps.push(
            `${indent(depth + 2)}title={<Heading as="h3" size="md">${escapeJsxText(title)}</Heading>}`,
          );
        }
        if (description) {
          headerProps.push(
            `${indent(depth + 2)}description={<Text type="caption" color="muted">${escapeJsxText(description)}</Text>}`,
          );
        }
        inner.push(
          `${indent(depth + 1)}<Card.Header\n${headerProps.join('\n')}\n${indent(depth + 1)}/>`,
        );
      }

      if (bodyLines.length > 0) {
        inner.push(
          `${indent(depth + 1)}<Card.Body gap="md" width="full">\n${bodyLines.join('\n')}\n${indent(depth + 1)}</Card.Body>`,
        );
      }

      if (footerLines.length > 0) {
        const justify = footerLines.length === 1 ? 'end' : 'between';
        inner.push(
          `${indent(depth + 1)}<Card.Footer gap="sm" justify="${justify}" align="center" wrap="wrap" width="full">\n${footerLines.join('\n')}\n${indent(depth + 1)}</Card.Footer>`,
        );
      }

      const levelAttr = level !== undefined ? jsxAttr('level', level) : '';
      if (inner.length === 0) {
        return `${pad}<Card.Root padding=${JSON.stringify(padding)}${levelAttr} gap="md" />`;
      }
      return `${pad}<Card.Root padding=${JSON.stringify(padding)}${levelAttr} gap="md">\n${inner.join('\n')}\n${pad}</Card.Root>`;
    }

    case 'Header': {
      addNamedImport(ctx, '@cumulo/core/components/Header', 'Header');
      const level = asString(prop('level')) ?? 'h2';
      const size = level === 'h1' ? '2xl' : level === 'h2' ? 'xl' : level === 'h3' ? 'lg' : 'md';
      const title = asString(prop('title')) ?? '';
      const description = asString(prop('description'));
      const actionIds = element.slots?.actions ?? [];
      const actionLines = renderChildList(actionIds, ctx, propCtx, depth + 2, visiting);

      const headerProps = [
        `${indent(depth + 1)}headingAs=${JSON.stringify(level)}`,
        `${indent(depth + 1)}size=${JSON.stringify(size)}`,
        `${indent(depth + 1)}title=${JSON.stringify(title)}`,
        ...(description ? [`${indent(depth + 1)}description=${JSON.stringify(description)}`] : []),
      ];

      if (actionLines.length === 1) {
        headerProps.push(`${indent(depth + 1)}actions={\n${actionLines[0]}\n${indent(depth + 1)}}`);
      } else if (actionLines.length > 1) {
        addNamedImport(ctx, '@cumulo/core/components/Stack', 'HStack');
        headerProps.push(
          [
            `${indent(depth + 1)}actions={`,
            `${indent(depth + 2)}<HStack gap="sm" align="center" wrap="wrap">`,
            ...actionLines.map((line) => `  ${line}`),
            `${indent(depth + 2)}</HStack>`,
            `${indent(depth + 1)}}`,
          ].join('\n'),
        );
      }

      return `${pad}<Header\n${headerProps.join('\n')}\n${pad}/>`;
    }

    case 'Stack': {
      const isRow = asString(prop('direction')) === 'horizontal';
      const tag = isRow ? 'HStack' : 'VStack';
      addNamedImport(ctx, '@cumulo/core/components/Stack', tag);
      const rawGap = asString(prop('gap'));
      const gap = rawGap === 'sm' || rawGap === 'md' || rawGap === 'lg' ? rawGap : 'sm';
      const align = asString(prop('align')) ?? (isRow ? 'center' : 'stretch');
      const justify = asString(prop('justify')) ?? 'start';
      const attrs = [
        jsxAttr('gap', gap),
        align !== (isRow ? 'center' : 'stretch') ? jsxAttr('align', align) : '',
        justify !== 'start' ? jsxAttr('justify', justify) : '',
        isRow ? ' wrap="wrap"' : '',
        ' width="full"',
      ].join('');
      const children = renderChildrenForElement(element, ctx, propCtx, depth + 1, visiting);
      if (children.length === 0) return `${pad}<${tag}${attrs} />`;
      return `${pad}<${tag}${attrs}>\n${children.join('\n')}\n${pad}</${tag}>`;
    }

    case 'Grid': {
      addNamespaceImport(ctx, '@cumulo/core/components/Grid', 'Grid');
      const cols = asNumber(prop('columns')) ?? 2;
      const gap = asString(prop('gap')) ?? 'md';
      const columnsAttr =
        cols >= 4
          ? ' columns={{ initial: 1, sm: 2, lg: 4 }}'
          : cols === 3
            ? ' columns={{ initial: 1, sm: 2, lg: 3 }}'
            : cols === 2
              ? ' columns={{ initial: 1, md: 2 }}'
              : ' columns={1}';
      const children = renderChildrenForElement(element, ctx, propCtx, depth + 1, visiting);
      if (children.length === 0) return `${pad}<Grid.Root${columnsAttr}${jsxAttr('gap', gap)} />`;
      return `${pad}<Grid.Root${columnsAttr}${jsxAttr('gap', gap)}>\n${children.join('\n')}\n${pad}</Grid.Root>`;
    }

    case 'Divider': {
      addNamedImport(ctx, '@cumulo/core/components/Divider', 'Divider');
      const orientation = asString(prop('orientation'));
      const attr =
        orientation && orientation !== 'horizontal' ? jsxAttr('orientation', orientation) : '';
      return `${pad}<Divider${attr} />`;
    }

    case 'Tabs': {
      addNamespaceImport(ctx, '@cumulo/core/components/Tabs', 'Tabs');
      const rawTabs = asArray(prop('tabs'));
      const tabs = rawTabs.filter(
        (item): item is { value: string; label: string } =>
          isRecord(item) && typeof item.value === 'string' && typeof item.label === 'string',
      );
      const defaultValue = asString(prop('value')) ?? tabs[0]?.value;
      const children = renderChildrenForElement(element, ctx, propCtx, depth + 1, visiting);
      if (children.length === 0) {
        const triggers = tabs
          .map(
            (tab) =>
              `${indent(depth + 2)}<Tabs.Trigger value=${JSON.stringify(tab.value)}>${escapeJsxText(tab.label)}</Tabs.Trigger>`,
          )
          .join('\n');
        return [
          `${pad}<Tabs.Root${jsxAttr('defaultValue', defaultValue)}>`,
          `${indent(depth + 1)}<Tabs.List>`,
          triggers,
          `${indent(depth + 1)}</Tabs.List>`,
          `${pad}</Tabs.Root>`,
        ].join('\n');
      }

      addNamedImport(ctx, '@cumulo/core/components/Stack', 'VStack');
      const triggers = tabs
        .map(
          (tab) =>
            `${indent(depth + 3)}<Tabs.Trigger value=${JSON.stringify(tab.value)}>${escapeJsxText(tab.label)}</Tabs.Trigger>`,
        )
        .join('\n');
      return [
        `${pad}<VStack gap="md" width="full">`,
        `${indent(depth + 1)}<Tabs.Root${jsxAttr('defaultValue', defaultValue)}>`,
        `${indent(depth + 2)}<Tabs.List>`,
        triggers,
        `${indent(depth + 2)}</Tabs.List>`,
        `${indent(depth + 1)}</Tabs.Root>`,
        ...children,
        `${pad}</VStack>`,
      ].join('\n');
    }

    case 'Collapsible': {
      addNamespaceImport(ctx, '@cumulo/core/components/Collapsible', 'Collapsible');
      addNamedImport(ctx, '@cumulo/core/components/Stack', 'VStack');
      const title = asString(prop('title')) ?? 'Details';
      const defaultOpen = asBoolean(prop('defaultOpen'));
      const children = renderChildrenForElement(element, ctx, propCtx, depth + 2, visiting);
      return [
        `${pad}<Collapsible.Root${defaultOpen ? ' defaultOpen' : ''}>`,
        `${indent(depth + 1)}<Collapsible.Trigger width="full">${escapeJsxText(title)}</Collapsible.Trigger>`,
        `${indent(depth + 1)}<Collapsible.Content width="full">`,
        `${indent(depth + 2)}<VStack gap="md" width="full">`,
        ...children,
        `${indent(depth + 2)}</VStack>`,
        `${indent(depth + 1)}</Collapsible.Content>`,
        `${pad}</Collapsible.Root>`,
      ].join('\n');
    }

    case 'Heading': {
      addNamedImport(ctx, '@cumulo/core/components/Heading', 'Heading');
      const level = asString(prop('level')) ?? 'h2';
      const size = level === 'h1' ? '2xl' : level === 'h2' ? 'xl' : level === 'h3' ? 'lg' : 'md';
      const text = asString(prop('text')) ?? '';
      return `${pad}<Heading as=${JSON.stringify(level)} size=${JSON.stringify(size)}>${escapeJsxText(text)}</Heading>`;
    }

    case 'Text': {
      const variant = asString(prop('variant')) ?? 'body';
      const text = asString(prop('text')) ?? '';
      if (variant === 'code') {
        addNamedImport(ctx, '@cumulo/core/components/Code', 'Code');
        return `${pad}<Code>${escapeJsxText(text)}</Code>`;
      }
      addNamedImport(ctx, '@cumulo/core/components/Text', 'Text');
      const size = asString(prop('size'));
      const weight = asString(prop('weight'));
      const extraAttrs = `${jsxAttr('size', size)}${jsxAttr('weight', weight)}`;
      if (variant === 'muted') {
        return `${pad}<Text type="caption" color="muted"${extraAttrs}>${escapeJsxText(text)}</Text>`;
      }
      return `${pad}<Text type=${JSON.stringify(variant)}${extraAttrs}>${escapeJsxText(text)}</Text>`;
    }

    case 'Badge': {
      addNamedImport(ctx, '@cumulo/core/components/Badge', 'Badge');
      const text = asString(prop('text')) ?? '';
      const color = asString(prop('color'));
      if (color) {
        return `${pad}<Badge color=${JSON.stringify(color)}>${escapeJsxText(text)}</Badge>`;
      }
      const intent = asString(prop('intent')) ?? 'primary';
      const variant = asString(prop('variant')) ?? 'secondary';
      return `${pad}<Badge intent=${JSON.stringify(intent)} variant=${JSON.stringify(variant)}>${escapeJsxText(text)}</Badge>`;
    }

    case 'Avatar': {
      addNamespaceImport(ctx, '@cumulo/core/components/Avatar', 'Avatar');
      const name = asString(prop('name')) ?? '';
      const src = asString(prop('src'));
      const size = asString(prop('size')) ?? 'md';
      const color = asString(prop('color'));
      const shape = asString(prop('shape'));
      const attrs = [
        jsxAttr('name', name),
        jsxAttr('src', src),
        jsxAttr('size', size),
        color && color !== 'neutral' ? jsxAttr('color', color) : '',
        shape && shape !== 'circle' ? jsxAttr('shape', shape) : '',
      ].join('');
      return `${pad}<Avatar.Root${attrs} />`;
    }

    case 'Alert': {
      addNamespaceImport(ctx, '@cumulo/core/components/Alert', 'Alert');
      const intent = asString(prop('intent')) ?? 'info';
      const title = asString(prop('title')) ?? '';
      const description = asString(prop('description'));
      const lines = [
        `${pad}<Alert.Root intent=${JSON.stringify(intent)}>`,
        `${indent(depth + 1)}<Alert.Icon />`,
        `${indent(depth + 1)}<Alert.Content>`,
        `${indent(depth + 2)}<Alert.Title>${escapeJsxText(title)}</Alert.Title>`,
      ];
      if (description) {
        lines.push(
          `${indent(depth + 2)}<Alert.Description>${escapeJsxText(description)}</Alert.Description>`,
        );
      }
      lines.push(`${indent(depth + 1)}</Alert.Content>`, `${pad}</Alert.Root>`);
      return lines.join('\n');
    }

    case 'Metric': {
      addNamespaceImport(ctx, '@cumulo/core/components/Card', 'Card');
      addNamedImport(ctx, '@cumulo/core/components/Stack', 'HStack');
      addNamedImport(ctx, '@cumulo/core/components/Text', 'Text');
      addNamedImport(ctx, '@cumulo/core/components/Heading', 'Heading');
      const label = asString(prop('label')) ?? '';
      const value = `${asString(prop('prefix')) ?? ''}${asString(prop('value')) ?? ''}${asString(prop('suffix')) ?? ''}`;
      const change = asString(prop('change'));
      const changeType = asString(prop('changeType'));
      const badgeIntent =
        changeType === 'positive' ? 'success' : changeType === 'negative' ? 'error' : 'info';
      const lines = [
        `${pad}<Card.Root padding="md">`,
        `${indent(depth + 1)}<Card.Body gap="sm" width="full">`,
        `${indent(depth + 2)}<HStack justify="between" align="center" gap="sm" wrap="wrap">`,
        `${indent(depth + 3)}<Text type="caption" color="muted">${escapeJsxText(label)}</Text>`,
      ];
      if (change) {
        addNamedImport(ctx, '@cumulo/core/components/Badge', 'Badge');
        lines.push(
          `${indent(depth + 3)}<Badge intent=${JSON.stringify(badgeIntent)} variant="secondary">${escapeJsxText(change)}</Badge>`,
        );
      }
      lines.push(
        `${indent(depth + 2)}</HStack>`,
        `${indent(depth + 2)}<Heading as="h3" size="2xl">${escapeJsxText(value)}</Heading>`,
        `${indent(depth + 1)}</Card.Body>`,
        `${pad}</Card.Root>`,
      );
      return lines.join('\n');
    }

    case 'Progress': {
      addNamedImport(ctx, '@cumulo/core/components/Progress', 'Progress');
      addNamedImport(ctx, '@cumulo/core/components/Stack', 'VStack');
      addNamedImport(ctx, '@cumulo/core/components/Stack', 'HStack');
      addNamedImport(ctx, '@cumulo/core/components/Text', 'Text');
      const label = asString(prop('label')) ?? 'Progress';
      const value = asNumber(prop('value'));
      const intent = asString(prop('intent')) ?? 'primary';
      return [
        `${pad}<VStack gap="sm" width="full">`,
        `${indent(depth + 1)}<HStack justify="between" align="center" gap="sm">`,
        `${indent(depth + 2)}<Text type="label">${escapeJsxText(label)}</Text>`,
        ...(value !== undefined
          ? [`${indent(depth + 2)}<Text type="caption" color="muted">${value}%</Text>`]
          : []),
        `${indent(depth + 1)}</HStack>`,
        `${indent(depth + 1)}<Progress${jsxAttr('label', label)}${jsxAttr('value', value)}${jsxAttr('intent', intent)} />`,
        `${pad}</VStack>`,
      ].join('\n');
    }

    case 'Table': {
      addNamespaceImport(ctx, '@cumulo/core/components/Table', 'Table');
      const columns = asStringArray(prop('columns'));
      const rawRows = asArray(prop('rows'));
      const rows = rawRows.map((row) => asStringArray(row));
      const caption = asString(prop('caption'));
      const lines = [`${pad}<Table.Root interactive>`];
      if (caption) {
        lines.push(`${indent(depth + 1)}<Table.Caption>${escapeJsxText(caption)}</Table.Caption>`);
      }
      lines.push(
        `${indent(depth + 1)}<Table.Header>`,
        `${indent(depth + 2)}<Table.Row>`,
        ...columns.map(
          (col) => `${indent(depth + 3)}<Table.Head>${escapeJsxText(col)}</Table.Head>`,
        ),
        `${indent(depth + 2)}</Table.Row>`,
        `${indent(depth + 1)}</Table.Header>`,
        `${indent(depth + 1)}<Table.Body>`,
      );
      for (const row of rows) {
        lines.push(
          `${indent(depth + 2)}<Table.Row>`,
          ...row.map(
            (cell) => `${indent(depth + 3)}<Table.Cell>${escapeJsxText(cell)}</Table.Cell>`,
          ),
          `${indent(depth + 2)}</Table.Row>`,
        );
      }
      lines.push(`${indent(depth + 1)}</Table.Body>`, `${pad}</Table.Root>`);
      return lines.join('\n');
    }

    case 'DescriptionList': {
      addNamespaceImport(ctx, '@cumulo/core/components/DescriptionList', 'DescriptionList');
      const orientation = asString(prop('orientation')) ?? 'horizontal';
      const rawItems = asArray(prop('items'));
      const items = rawItems.filter(
        (item): item is { term: string; description: string } =>
          isRecord(item) && typeof item.term === 'string' && typeof item.description === 'string',
      );
      return [
        `${pad}<DescriptionList.Root orientation=${JSON.stringify(orientation)}>`,
        ...items.flatMap((item) => [
          `${indent(depth + 1)}<DescriptionList.Item>`,
          `${indent(depth + 2)}<DescriptionList.Term>${escapeJsxText(item.term)}</DescriptionList.Term>`,
          `${indent(depth + 2)}<DescriptionList.Description>${escapeJsxText(item.description)}</DescriptionList.Description>`,
          `${indent(depth + 1)}</DescriptionList.Item>`,
        ]),
        `${pad}</DescriptionList.Root>`,
      ].join('\n');
    }

    case 'List': {
      addNamespaceImport(ctx, '@cumulo/core/components/List', 'List');
      const variant = asString(prop('variant')) ?? 'bullet';
      const items = asStringArray(prop('items'));
      return [
        `${pad}<List.Root variant=${JSON.stringify(variant)}>`,
        ...items.map(
          (item) =>
            `${indent(depth + 1)}<List.Item variant=${JSON.stringify(variant)}>${escapeJsxText(item)}</List.Item>`,
        ),
        `${pad}</List.Root>`,
      ].join('\n');
    }

    case 'Kbd': {
      addNamedImport(ctx, '@cumulo/core/components/Kbd', 'Kbd');
      const keys = asString(prop('keys')) ?? '';
      const size = asString(prop('size'));
      const attr = size && size !== 'sm' ? jsxAttr('size', size) : '';
      return `${pad}<Kbd${attr}>${escapeJsxText(keys)}</Kbd>`;
    }

    case 'Spinner': {
      addNamedImport(ctx, '@cumulo/core/components/Spinner', 'Spinner');
      const size = asString(prop('size'));
      const intent = asString(prop('intent'));
      const label = asString(prop('label'));
      const attrs = [
        size && size !== 'md' ? jsxAttr('size', size) : '',
        intent && intent !== 'primary' ? jsxAttr('intent', intent) : '',
        jsxAttr('label', label),
      ].join('');
      return `${pad}<Spinner${attrs} />`;
    }

    case 'Input': {
      addNamespaceImport(ctx, '@cumulo/core/components/Field', 'Field');
      const label = asString(prop('label')) ?? '';
      const name = asString(prop('name'));
      const type = asString(prop('type'));
      const placeholder = asString(prop('placeholder'));
      const defaultValue = asString(prop('value'));
      const attrs = [
        jsxAttr('name', name),
        type && type !== 'text' ? jsxAttr('type', type) : '',
        jsxAttr('placeholder', placeholder),
        defaultValue ? jsxAttr('defaultValue', defaultValue) : '',
      ].join('');
      return [
        `${pad}<Field.Root>`,
        `${indent(depth + 1)}<Field.Label>${escapeJsxText(label)}</Field.Label>`,
        `${indent(depth + 1)}<Field.Input${attrs} />`,
        `${pad}</Field.Root>`,
      ].join('\n');
    }

    case 'Textarea': {
      addNamespaceImport(ctx, '@cumulo/core/components/Field', 'Field');
      const label = asString(prop('label')) ?? '';
      const name = asString(prop('name'));
      const rows = asNumber(prop('rows'));
      const placeholder = asString(prop('placeholder'));
      const defaultValue = asString(prop('value'));
      const attrs = [
        jsxAttr('name', name),
        jsxAttr('rows', rows),
        jsxAttr('placeholder', placeholder),
        defaultValue ? jsxAttr('defaultValue', defaultValue) : '',
      ].join('');
      return [
        `${pad}<Field.Root>`,
        `${indent(depth + 1)}<Field.Label>${escapeJsxText(label)}</Field.Label>`,
        `${indent(depth + 1)}<Field.Textarea${attrs} />`,
        `${pad}</Field.Root>`,
      ].join('\n');
    }

    case 'Select': {
      addNamespaceImport(ctx, '@cumulo/core/components/Field', 'Field');
      addNamespaceImport(ctx, '@cumulo/core/components/Select', 'Select');
      const label = asString(prop('label')) ?? '';
      const name = asString(prop('name'));
      const options = asStringArray(prop('options'));
      const defaultValue = asString(prop('value')) ?? options[0];
      return [
        `${pad}<Field.Root>`,
        `${indent(depth + 1)}<Field.Label>${escapeJsxText(label)}</Field.Label>`,
        `${indent(depth + 1)}<Field.Select${jsxAttr('name', name)}${jsxAttr('defaultValue', defaultValue)}>`,
        ...options.map(
          (option) =>
            `${indent(depth + 2)}<Select.Option value=${JSON.stringify(option)}>${escapeJsxText(option)}</Select.Option>`,
        ),
        `${indent(depth + 1)}</Field.Select>`,
        `${pad}</Field.Root>`,
      ].join('\n');
    }

    case 'Checkbox': {
      addNamespaceImport(ctx, '@cumulo/core/components/Field', 'Field');
      addNamedImport(ctx, '@cumulo/core/components/Stack', 'HStack');
      const label = asString(prop('label')) ?? '';
      const name = asString(prop('name'));
      const defaultChecked = asBoolean(prop('checked'));
      return [
        `${pad}<Field.Root>`,
        `${indent(depth + 1)}<HStack gap="sm" align="center">`,
        `${indent(depth + 2)}<Field.Checkbox${jsxAttr('name', name)}${defaultChecked ? ' defaultChecked' : ''} />`,
        `${indent(depth + 2)}<Field.Label>${escapeJsxText(label)}</Field.Label>`,
        `${indent(depth + 1)}</HStack>`,
        `${pad}</Field.Root>`,
      ].join('\n');
    }

    case 'RadioGroup': {
      addNamespaceImport(ctx, '@cumulo/core/components/Field', 'Field');
      const label = asString(prop('label')) ?? '';
      const name = asString(prop('name'));
      const options = asStringArray(prop('options'));
      const defaultValue = asString(prop('value')) ?? options[0];
      return [
        `${pad}<Field.Root>`,
        `${indent(depth + 1)}<Field.Label>${escapeJsxText(label)}</Field.Label>`,
        `${indent(depth + 1)}<Field.RadioGroup${jsxAttr('name', name)}${jsxAttr('defaultValue', defaultValue)}>`,
        ...options.flatMap((option) => [
          `${indent(depth + 2)}<Field.Root direction="row" gap="xs" align="center">`,
          `${indent(depth + 3)}<Field.Radio value=${JSON.stringify(option)} />`,
          `${indent(depth + 3)}<Field.Label>${escapeJsxText(option)}</Field.Label>`,
          `${indent(depth + 2)}</Field.Root>`,
        ]),
        `${indent(depth + 1)}</Field.RadioGroup>`,
        `${pad}</Field.Root>`,
      ].join('\n');
    }

    case 'Switch': {
      addNamespaceImport(ctx, '@cumulo/core/components/Field', 'Field');
      addNamedImport(ctx, '@cumulo/core/components/Stack', 'HStack');
      addNamedImport(ctx, '@cumulo/core/components/Stack', 'VStack');
      const label = asString(prop('label')) ?? '';
      const description = asString(prop('description'));
      const name = asString(prop('name'));
      const defaultChecked = asBoolean(prop('checked'));
      return [
        `${pad}<Field.Root>`,
        `${indent(depth + 1)}<HStack justify="between" align="center" gap="md" width="full">`,
        `${indent(depth + 2)}<VStack gap="sm">`,
        `${indent(depth + 3)}<Field.Label>${escapeJsxText(label)}</Field.Label>`,
        ...(description
          ? [
              `${indent(depth + 3)}<Field.Description>${escapeJsxText(description)}</Field.Description>`,
            ]
          : []),
        `${indent(depth + 2)}</VStack>`,
        `${indent(depth + 2)}<Field.Switch${jsxAttr('name', name)}${defaultChecked ? ' defaultChecked' : ''} />`,
        `${indent(depth + 1)}</HStack>`,
        `${pad}</Field.Root>`,
      ].join('\n');
    }

    case 'Slider': {
      addNamespaceImport(ctx, '@cumulo/core/components/Field', 'Field');
      const label = asString(prop('label'));
      const min = asNumber(prop('min')) ?? 0;
      const max = asNumber(prop('max')) ?? 100;
      const step = asNumber(prop('step')) ?? 1;
      const defaultValue = asNumber(prop('value')) ?? min;
      return [
        `${pad}<Field.Root>`,
        ...(label
          ? [`${indent(depth + 1)}<Field.Label>${escapeJsxText(label)}</Field.Label>`]
          : []),
        `${indent(depth + 1)}<Field.Slider${jsxAttr('min', min)}${jsxAttr('max', max)}${jsxAttr('step', step)}${jsxAttr('defaultValue', defaultValue)} />`,
        `${pad}</Field.Root>`,
      ].join('\n');
    }

    case 'Button': {
      addNamedImport(ctx, '@cumulo/core/components/Button', 'Button');
      const label = asString(prop('label')) ?? 'Button';
      const variant = asString(prop('variant')) ?? 'primary';
      const intent = asString(prop('intent'));
      const size = asString(prop('size'));
      const width = asString(prop('width'));
      const disabled = asBoolean(prop('disabled'));
      const attrs = [
        jsxAttr('variant', variant),
        intent && intent !== 'primary' ? jsxAttr('intent', intent) : '',
        size && size !== 'md' ? jsxAttr('size', size) : '',
        width && width !== 'auto' ? jsxAttr('width', width) : '',
        disabled ? ' disabled' : '',
      ].join('');
      return `${pad}<Button${attrs}>${escapeJsxText(label)}</Button>`;
    }

    case 'ButtonGroup': {
      addNamespaceImport(ctx, '@cumulo/core/components/ButtonGroup', 'ButtonGroup');
      const rawButtons = asArray(prop('buttons'));
      const buttons = rawButtons.filter(
        (item): item is { value: string; label: string } =>
          isRecord(item) && typeof item.value === 'string' && typeof item.label === 'string',
      );
      const defaultValue = asString(prop('value')) ?? buttons[0]?.value;
      return [
        `${pad}<ButtonGroup.Root${jsxAttr('defaultValue', defaultValue)}>`,
        ...buttons.map(
          (button) =>
            `${indent(depth + 1)}<ButtonGroup.Item value=${JSON.stringify(button.value)}>${escapeJsxText(button.label)}</ButtonGroup.Item>`,
        ),
        `${pad}</ButtonGroup.Root>`,
      ].join('\n');
    }

    case 'Link': {
      addNamedImport(ctx, '@cumulo/core/components/Link', 'Link');
      const label = asString(prop('label')) ?? 'Link';
      const href = asString(prop('href')) ?? '#';
      return `${pad}<Link href=${JSON.stringify(href)}>${escapeJsxText(label)}</Link>`;
    }

    default:
      return `${pad}{/* ${element.type} */}`;
  }
}

/** Converts a composed `@json-render/core` Spec into clean, copy-pasteable Cumulo React TSX. */
export function specToCumuloTsx(spec: Spec): string {
  const rootElement = spec.elements[spec.root];
  if (!rootElement) return '';

  const ctx: RenderContext = {
    spec,
    imports: new Map(),
    namespaceImports: new Map(),
  };

  const propCtx: PropResolutionContext = {
    stateModel: spec.state ?? {},
  };

  const jsxBody = renderElement(rootElement, ctx, propCtx, 2, new Set([spec.root]));
  if (jsxBody === null) return '';

  const importLines: string[] = [];
  const allPackages = Array.from(
    new Set([...ctx.imports.keys(), ...ctx.namespaceImports.keys()]),
  ).toSorted();

  for (const pkg of allPackages) {
    const ns = ctx.namespaceImports.get(pkg);
    const named = ctx.imports.get(pkg);
    if (ns) {
      importLines.push(`import * as ${ns} from '${pkg}';`);
    }
    if (named && named.size > 0) {
      const sorted = Array.from(named).toSorted().join(', ');
      importLines.push(`import { ${sorted} } from '${pkg}';`);
    }
  }

  return [
    ...importLines,
    '',
    'export function GeneratedView() {',
    '  return (',
    jsxBody,
    '  );',
    '}',
  ].join('\n');
}

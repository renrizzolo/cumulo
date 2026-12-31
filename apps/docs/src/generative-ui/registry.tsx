'use client';

import * as Alert from '@cumulo/core/components/Alert';
import * as Avatar from '@cumulo/core/components/Avatar';
import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import * as ButtonGroup from '@cumulo/core/components/ButtonGroup';
import * as Card from '@cumulo/core/components/Card';
import * as Carousel from '@cumulo/core/components/Carousel';
import { Code } from '@cumulo/core/components/Code';
import * as DescriptionList from '@cumulo/core/components/DescriptionList';
import { Details } from '@cumulo/core/components/Details';
import * as Dialog from '@cumulo/core/components/Dialog';
import { Divider } from '@cumulo/core/components/Divider';
import * as Field from '@cumulo/core/components/Field';
import { Flow } from '@cumulo/core/components/Flow';
import * as Grid from '@cumulo/core/components/Grid';
import { Header } from '@cumulo/core/components/Header';
import { Heading } from '@cumulo/core/components/Heading';
import { Icon } from '@cumulo/core/components/Icon';
import { Kbd } from '@cumulo/core/components/Kbd';
import { Link } from '@cumulo/core/components/Link';
import * as List from '@cumulo/core/components/List';
import * as Menu from '@cumulo/core/components/Menu';
import { Panel } from '@cumulo/core/components/Panel';
import * as Popover from '@cumulo/core/components/Popover';
import { Progress } from '@cumulo/core/components/Progress';
import * as Select from '@cumulo/core/components/Select';
import { Shimmer } from '@cumulo/core/components/Shimmer';
import { Skeleton } from '@cumulo/core/components/Skeleton';
import { Spinner } from '@cumulo/core/components/Spinner';
import { HStack, Stack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import * as Table from '@cumulo/core/components/Table';
import * as Tabs from '@cumulo/core/components/Tabs';
import * as Tag from '@cumulo/core/components/Tag';
import { Text } from '@cumulo/core/components/Text';
import * as Tooltip from '@cumulo/core/components/Tooltip';
import { style } from '@cumulo/css';
import { defineRegistry, useBoundProp } from '@json-render/react';
import React from 'react';

import {
  catalog,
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

const tooltipInlineTriggerStyle = style({ display: 'inline-flex' });
const shimmerHostStyle = style({ position: 'relative', width: '100%' });

function toSurfaceLevel(value: number | null | undefined): 0 | 1 | 2 | undefined {
  if (value === 0 || value === 1 || value === 2) return value;
  return undefined;
}

function withUniqueKeys<T>(
  items: readonly T[],
  getBaseKey: (item: T) => string,
): Array<{
  key: string;
  item: T;
}> {
  const counts = new Map<string, number>();
  return items.map((item) => {
    const base = getBaseKey(item) || 'item';
    const count = (counts.get(base) ?? 0) + 1;
    counts.set(base, count);
    return {
      key: count === 1 ? base : `${base}#${count}`,
      item,
    };
  });
}

export function createCumuloRegistry(onActionMessage: (message: string) => void) {
  return defineRegistry(catalog, {
    components: {
      // ── Layout ────────────────────────────────────────────────────────
      Card: ({ props, children, slots }) => {
        const footerCount = React.Children.count(slots?.footer);
        const bodyCount = React.Children.count(children);
        return (
          <Card.Root
            padding={props.padding ?? 'lg'}
            level={toSurfaceLevel(props.level)}
            flex={parseFlex(props.flex)}
            gap="md"
          >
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
            {bodyCount > 0 ? (
              <Card.Body gap="md" width="full">
                {children}
              </Card.Body>
            ) : null}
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

      Carousel: ({ props, children }) => {
        const showControls = props.showControls ?? true;
        const showIndicators = props.showIndicators ?? true;
        const slides = React.Children.toArray(children);
        return (
          <Carousel.Root
            aria-label={props.label ?? 'Carousel'}
            slidesPerView={props.slidesPerView ?? 1}
            loop={props.loop ?? true}
            gap={props.gap ?? 'md'}
          >
            {showControls ? (
              <HStack justify="end" align="center" gap="xs">
                <Carousel.Prev />
                <Carousel.Next />
              </HStack>
            ) : null}
            <Carousel.Viewport>
              {slides.map((child, index) => (
                <Carousel.Slide key={React.isValidElement(child) && child.key ? child.key : index}>
                  {child}
                </Carousel.Slide>
              ))}
            </Carousel.Viewport>
            {showIndicators ? <Carousel.Indicators /> : null}
          </Carousel.Root>
        );
      },

      Header: ({ props, slots }) => {
        const level = props.level ?? 'h2';
        const size = level === 'h1' ? '2xl' : level === 'h2' ? 'xl' : level === 'h3' ? 'lg' : 'md';
        const actionsCount = React.Children.count(slots?.actions);
        const actions =
          actionsCount > 1 ? (
            <HStack gap="sm" align="center" wrap="wrap">
              {slots?.actions}
            </HStack>
          ) : actionsCount === 1 ? (
            slots?.actions
          ) : undefined;

        return (
          <Header
            title={props.title}
            description={props.description ?? undefined}
            headingAs={level}
            size={size}
            gap="sm"
            actions={actions}
          />
        );
      },

      Panel: ({ props, children }) => (
        <Panel
          divider={toPanelDivider(props.divider)}
          direction={parsePanelDirection(props.direction) ?? 'column'}
          padding={props.padding ?? 'md'}
          scrollbar={props.scrollbar ?? 'none'}
          flex={parseFlex(props.flex)}
          width={props.width === 'full' ? 'full' : undefined}
        >
          {children}
        </Panel>
      ),

      Surface: ({ props, children }) => {
        const direction = parseDirection(props.direction) ?? 'column';
        const gap =
          props.gap === 'sm' || props.gap === 'md' || props.gap === 'lg' ? props.gap : 'sm';
        return (
          <Surface
            level={toSurfaceLevel(props.level) ?? 1}
            bordered={props.bordered ?? true}
            variant={props.variant ?? 'default'}
            padding={props.padding ?? 'md'}
            radius={props.radius ?? 'lg'}
            direction={direction}
            gap={gap}
            flex={parseFlex(props.flex)}
          >
            {children}
          </Surface>
        );
      },

      Stack: ({ props, children }) => {
        const direction = parseDirection(props.direction) ?? 'column';
        const isRow = direction === 'row' || direction === 'row-reverse';
        const gap =
          props.gap === 'sm' || props.gap === 'md' || props.gap === 'lg' ? props.gap : 'sm';
        const flex = parseFlex(props.flex);
        const width =
          props.width === 'auto'
            ? undefined
            : props.width === 'full'
              ? 'full'
              : flex !== undefined
                ? undefined
                : 'full';
        return (
          <Stack
            direction={direction}
            gap={gap}
            align={parseAlign(props.align) ?? (isRow ? 'center' : 'stretch')}
            justify={parseJustify(props.justify) ?? 'start'}
            wrap={props.wrap ?? (isRow ? 'wrap' : 'nowrap')}
            flex={flex}
            width={width}
          >
            {children}
          </Stack>
        );
      },

      Grid: ({ props, children }) => {
        const cols = props.columns ?? 2;
        const align = parseAlign(props.align);
        const justify = parseJustify(props.justify);
        return (
          <Grid.Root
            columns={
              cols >= 4
                ? { initial: 1, sm: 2, lg: 4 }
                : cols === 3
                  ? { initial: 1, sm: 2, lg: 3 }
                  : cols === 2
                    ? { initial: 1, md: 2 }
                    : 1
            }
            gap={props.gap ?? 'md'}
            align={align && align !== 'baseline' ? align : undefined}
            justify={
              justify === 'start' || justify === 'center' || justify === 'end' ? justify : undefined
            }
            flex={parseFlex(props.flex)}
          >
            {children}
          </Grid.Root>
        );
      },

      Flow: ({ props, children }) => <Flow gap={props.gap ?? 'lg'}>{children}</Flow>,

      Divider: ({ props }) => (
        <Divider orientation={parseOrientation(props.orientation) ?? 'horizontal'} />
      ),

      Tabs: ({ props, children, bindings, emit }) => {
        const tabs = Array.isArray(props.tabs) ? props.tabs : [];
        const [value, setValue] = useBoundProp<string | null>(props.value, bindings?.value);
        const active = value ?? tabs[0]?.value;
        const keyedTabs = withUniqueKeys(tabs, (tab) => tab.value);
        const hasChildren = React.Children.count(children) > 0;
        const orientation = parseOrientation(props.orientation) ?? 'horizontal';
        const variant = props.variant ?? 'line';
        const tabsRoot = (
          <Tabs.Root
            orientation={orientation}
            variant={variant}
            value={active}
            onValueChange={(next) => {
              setValue(next);
              emit('change');
            }}
          >
            <Tabs.List>
              {keyedTabs.map(({ key, item: tab }) => (
                <Tabs.Trigger key={key} value={tab.value}>
                  {tab.label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </Tabs.Root>
        );
        if (orientation === 'vertical' && hasChildren) {
          return (
            <HStack gap="lg" align="start" width="full">
              {tabsRoot}
              <VStack gap="md" flex={1}>
                {children}
              </VStack>
            </HStack>
          );
        }
        return (
          <VStack gap="md" width="full">
            {tabsRoot}
            {hasChildren ? children : null}
          </VStack>
        );
      },

      Collapsible: ({ props, children }) => (
        <Details
          summary={props.title}
          defaultOpen={props.defaultOpen ?? false}
          variant={props.variant ?? 'bordered'}
          name={props.name ?? undefined}
        >
          <VStack gap="sm" width="full">
            {children}
          </VStack>
        </Details>
      ),

      // ── Overlays ──────────────────────────────────────────────────────
      Tooltip: ({ props, children }) => {
        const hasChildren = React.Children.count(children) > 0;
        return (
          <Tooltip.Root delay={props.delay ?? 0}>
            {hasChildren ? (
              <Tooltip.Trigger
                render="span"
                tabIndex={0}
                className={tooltipInlineTriggerStyle.className}
              >
                {children}
              </Tooltip.Trigger>
            ) : (
              <Tooltip.Trigger
                render={
                  <Button
                    variant={props.triggerVariant ?? 'outline'}
                    size={props.triggerSize ?? 'sm'}
                  />
                }
              >
                {props.triggerLabel ?? 'Info'}
              </Tooltip.Trigger>
            )}
            <Tooltip.Content placement={props.placement ?? 'top'}>{props.content}</Tooltip.Content>
          </Tooltip.Root>
        );
      },

      Popover: ({ props, children }) => {
        const triggerIcon = parseIconName(props.triggerIcon);
        return (
          <Popover.Root>
            <Popover.Trigger
              render={
                <Button
                  variant={props.triggerVariant ?? 'outline'}
                  size={props.triggerSize ?? 'md'}
                />
              }
            >
              {triggerIcon ? <Icon name={triggerIcon} size="inherit" /> : null}
              {props.triggerLabel}
            </Popover.Trigger>
            <Popover.Content
              placement={props.placement ?? 'bottom-start'}
              size={props.size ?? 'md'}
            >
              <VStack gap="sm" width="full">
                {children}
              </VStack>
            </Popover.Content>
          </Popover.Root>
        );
      },

      Dialog: ({ props, children, slots }) => {
        const placement = props.placement ?? 'center';
        const footerCount = React.Children.count(slots?.footer);
        const triggerIcon = parseIconName(props.triggerIcon);
        return (
          <Dialog.Root>
            <Dialog.Trigger
              render={
                <Button
                  variant={props.triggerVariant ?? 'primary'}
                  intent={props.triggerIntent ?? 'primary'}
                  size={props.triggerSize ?? 'md'}
                  icon={triggerIcon ? <Icon name={triggerIcon} size="inherit" /> : undefined}
                />
              }
            >
              {props.triggerLabel}
            </Dialog.Trigger>
            <Dialog.Content placement={placement} size={props.size ?? 'md'}>
              {placement !== 'center' ? <Dialog.Handle /> : null}
              <Dialog.Header>
                <Dialog.Title>{props.title}</Dialog.Title>
                {props.description ? (
                  <Dialog.Description>{props.description}</Dialog.Description>
                ) : null}
              </Dialog.Header>
              {React.Children.count(children) > 0 ? <Dialog.Body>{children}</Dialog.Body> : null}
              <Dialog.Footer gap="sm">
                <Dialog.Close variant="outline">Close</Dialog.Close>
                {footerCount > 0 ? slots?.footer : null}
              </Dialog.Footer>
            </Dialog.Content>
          </Dialog.Root>
        );
      },

      Menu: ({ props, emit, on }) => {
        const items = Array.isArray(props.items) ? props.items : [];
        const selectEvent = on('select');
        const triggerIcon = parseIconName(props.triggerIcon);

        type MenuEntry = {
          label: string;
          value: string;
          icon?: string | null;
          shortcut?: string | null;
          intent?: 'default' | 'error' | null;
          disabled?: boolean | null;
          children?: ReadonlyArray<MenuEntry> | null;
        };

        const renderMenuItems = (entries: ReadonlyArray<MenuEntry>): React.ReactNode => {
          const keyedEntries = withUniqueKeys(entries, (item) => item.value || item.label);
          return keyedEntries.map(({ key, item }) => {
            const itemIcon = parseIconName(item.icon);
            const iconNode = itemIcon ? <Icon name={itemIcon} size="xs" /> : undefined;
            if (Array.isArray(item.children) && item.children.length > 0) {
              return (
                <Menu.Sub key={key}>
                  <Menu.SubTrigger icon={iconNode} disabled={item.disabled ?? false}>
                    {item.label}
                  </Menu.SubTrigger>
                  <Menu.SubContent>{renderMenuItems(item.children)}</Menu.SubContent>
                </Menu.Sub>
              );
            }
            return (
              <Menu.Item
                key={key}
                intent={item.intent ?? 'default'}
                icon={iconNode}
                shortcut={item.shortcut ?? undefined}
                disabled={item.disabled ?? false}
                onSelect={() => {
                  if (selectEvent.bound) {
                    emit('select');
                  } else {
                    onActionMessage(`Selected "${item.label}".`);
                  }
                }}
              >
                {item.label}
              </Menu.Item>
            );
          });
        };

        return (
          <Menu.Root>
            <Menu.Trigger
              render={
                <Button
                  variant={props.triggerVariant ?? 'outline'}
                  size={props.triggerSize ?? 'md'}
                  icon={triggerIcon ? <Icon name={triggerIcon} size="inherit" /> : undefined}
                />
              }
            >
              {props.triggerLabel}
            </Menu.Trigger>
            <Menu.Content placement={props.placement ?? 'bottom-start'}>
              {renderMenuItems(items)}
            </Menu.Content>
          </Menu.Root>
        );
      },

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
            <Text
              type="caption"
              color="muted"
              size={props.size ?? undefined}
              weight={props.weight ?? undefined}
            >
              {props.text}
            </Text>
          );
        }
        const textType =
          props.variant === 'caption' || props.variant === 'label' || props.variant === 'body'
            ? props.variant
            : 'body';
        return (
          <Text type={textType} size={props.size ?? undefined} weight={props.weight ?? undefined}>
            {props.text}
          </Text>
        );
      },

      Code: ({ props }) => <Code variant={props.variant ?? 'subtle'}>{props.text}</Code>,

      Badge: ({ props }) => {
        if (typeof props.text !== 'string' || !props.text.trim()) return null;
        const color = parseBadgeColor(props.color);
        return (
          <Badge
            color={color}
            size={props.size ?? undefined}
            intent={color ? undefined : (props.intent ?? 'primary')}
            variant={color ? undefined : (props.variant ?? 'secondary')}
          >
            {props.text}
          </Badge>
        );
      },

      Avatar: ({ props }) => (
        <Avatar.Root
          name={props.name || 'User'}
          src={props.src ?? undefined}
          size={props.size ?? 'md'}
          color={parseAvatarColor(props.color)}
          shape={props.shape ?? undefined}
        />
      ),

      Icon: ({ props }) => {
        const name = parseIconName(props.name);
        if (!name) return null;
        return (
          <Icon
            name={name}
            size={parseIconSize(props.size) ?? 'sm'}
            color={parseIconColor(props.color) ?? 'inherit'}
            label={props.label ?? undefined}
          />
        );
      },

      Alert: ({ props }) => {
        const alertIcon = parseIconName(props.icon);
        return (
          <Alert.Root intent={props.intent ?? 'info'} variant={props.variant ?? undefined}>
            <Alert.Icon>{alertIcon ? <Icon name={alertIcon} size="sm" /> : undefined}</Alert.Icon>
            <Alert.Content>
              <Alert.Title>{props.title}</Alert.Title>
              {props.description ? (
                <Alert.Description>{props.description}</Alert.Description>
              ) : null}
            </Alert.Content>
          </Alert.Root>
        );
      },

      Metric: ({ props }) => {
        const metricIcon = parseIconName(props.icon);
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
                {metricIcon ? (
                  <HStack align="center" gap="xs">
                    <Icon name={metricIcon} size="xs" color="muted" />
                    <Text type="caption" color="muted">
                      {props.label}
                    </Text>
                  </HStack>
                ) : (
                  <Text type="caption" color="muted">
                    {props.label}
                  </Text>
                )}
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

      Progress: ({ props }) => {
        const numericValue = typeof props.value === 'number' ? props.value : null;
        return (
          <VStack gap="sm" width="full">
            {props.label || numericValue !== null ? (
              <HStack justify="between" align="center" gap="sm">
                {props.label ? <Text type="label">{props.label}</Text> : null}
                {numericValue !== null ? (
                  <Text type="caption" color="muted">
                    {numericValue}%
                  </Text>
                ) : null}
              </HStack>
            ) : null}
            <Progress
              label={props.label ?? 'Progress'}
              value={numericValue}
              size={props.size ?? undefined}
              intent={props.intent ?? 'primary'}
            />
          </VStack>
        );
      },

      Table: ({ props }) => {
        const columns = Array.isArray(props.columns) ? props.columns : [];
        const rawRows: unknown[] = Array.isArray(props.rows) ? props.rows : [];
        const rows = rawRows
          .map((row): string[] | null => {
            if (Array.isArray(row)) {
              return row.map((cell) => String(cell ?? ''));
            }
            if (typeof row === 'object' && row !== null) {
              return Object.values(row).map((cell) => String(cell ?? ''));
            }
            return null;
          })
          .filter((row): row is string[] => row !== null);
        const keyedColumns = withUniqueKeys(columns, (col) => col);
        const keyedRows = withUniqueKeys(rows, (row) => row.join('|'));
        return (
          <Table.Root interactive>
            {props.caption ? <Table.Caption>{props.caption}</Table.Caption> : null}
            <Table.Header>
              <Table.Row>
                {keyedColumns.map(({ key, item: column }) => (
                  <Table.Head key={key}>{column}</Table.Head>
                ))}
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {keyedRows.map(({ key: rowKey, item: row }) => {
                const keyedCells = withUniqueKeys(row, (cell) => `${rowKey}:${cell}`);
                return (
                  <Table.Row key={rowKey}>
                    {keyedCells.map(({ key: cellKey, item: cell }) => (
                      <Table.Cell key={cellKey}>{cell}</Table.Cell>
                    ))}
                  </Table.Row>
                );
              })}
            </Table.Body>
          </Table.Root>
        );
      },

      DescriptionList: ({ props }) => {
        const items = Array.isArray(props.items) ? props.items : [];
        const keyedItems = withUniqueKeys(items, (item) => item.term);
        return (
          <DescriptionList.Root orientation={props.orientation ?? 'horizontal'}>
            {keyedItems.map(({ key, item }) => {
              const itemIcon = parseIconName(item.icon);
              return (
                <DescriptionList.Item key={key}>
                  {itemIcon ? (
                    <DescriptionList.Term icon={<Icon name={itemIcon} size="xs" />}>
                      {item.term}
                    </DescriptionList.Term>
                  ) : (
                    <DescriptionList.Term>{item.term}</DescriptionList.Term>
                  )}
                  <DescriptionList.Description>{item.description}</DescriptionList.Description>
                </DescriptionList.Item>
              );
            })}
          </DescriptionList.Root>
        );
      },

      List: ({ props }) => {
        const listIcon = parseIconName(props.icon);
        const variant = props.variant ?? 'bullet';
        const items = Array.isArray(props.items) ? props.items : [];
        const keyedItems = withUniqueKeys(items, (item) => item);
        if (listIcon) {
          return (
            <List.Root variant="plain">
              {keyedItems.map(({ key, item }) => (
                <List.Item key={key} variant="icon" icon={<Icon name={listIcon} size="xs" />}>
                  {item}
                </List.Item>
              ))}
            </List.Root>
          );
        }
        if (variant === 'ordered') {
          return (
            <List.Root variant="ordered">
              {keyedItems.map(({ key, item }) => (
                <List.Item key={key} variant="ordered">
                  {item}
                </List.Item>
              ))}
            </List.Root>
          );
        }
        return (
          <List.Root variant={variant}>
            {keyedItems.map(({ key, item }) => (
              <List.Item key={key} variant={variant}>
                {item}
              </List.Item>
            ))}
          </List.Root>
        );
      },

      Kbd: ({ props }) => <Kbd size={props.size ?? 'sm'}>{props.keys}</Kbd>,

      Spinner: ({ props }) => (
        <Spinner
          size={props.size ?? 'md'}
          intent={props.intent ?? 'primary'}
          label={props.label ?? undefined}
        />
      ),

      Skeleton: ({ props }) => (
        <Skeleton
          variant={props.variant ?? 'rect'}
          size={props.size ?? 'md'}
          lines={props.lines ?? undefined}
          width={props.width ?? undefined}
          height={props.height ?? undefined}
          radius={props.radius ?? undefined}
        />
      ),

      Shimmer: ({ props, children }) => (
        <VStack gap="md" className={shimmerHostStyle.className}>
          {children}
          <Shimmer active={props.active ?? true} intensity={props.intensity ?? 'medium'} />
        </VStack>
      ),

      // ── Form Inputs ───────────────────────────────────────────────────
      Input: ({ props, bindings, emit }) => {
        const [value, setValue] = useBoundProp<string | null>(props.value, bindings?.value);
        const leadingIcon = parseIconName(props.icon);
        return (
          <Field.Root>
            <Field.Label>{props.label}</Field.Label>
            <Field.Input
              name={props.name}
              type={props.type ?? 'text'}
              value={value ?? ''}
              placeholder={props.placeholder ?? undefined}
              leading={leadingIcon ? <Icon name={leadingIcon} size="xs" /> : undefined}
              onValueChange={setValue}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  emit('submit');
                }
              }}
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
        const options = Array.isArray(props.options) ? props.options : [];
        const [value, setValue] = useBoundProp<string | null>(props.value, bindings?.value);
        const keyedOptions = withUniqueKeys(options, (option) => option);
        return (
          <Field.Root>
            <Field.Label>{props.label}</Field.Label>
            <Field.Select
              name={props.name}
              value={value ?? options[0] ?? ''}
              onValueChange={(next) => {
                setValue(next);
                emit('change');
              }}
            >
              {keyedOptions.map(({ key, item: option }) => (
                <Select.Option key={key} value={option}>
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
        const options = Array.isArray(props.options) ? props.options : [];
        const [value, setValue] = useBoundProp<string | null>(props.value, bindings?.value);
        const keyedOptions = withUniqueKeys(options, (option) => option);
        return (
          <Field.Root>
            <Field.Label>{props.label}</Field.Label>
            <Field.RadioGroup
              name={props.name}
              orientation={parseOrientation(props.orientation) ?? 'vertical'}
              value={value ?? options[0] ?? ''}
              onValueChange={(next) => {
                setValue(next);
                emit('change');
              }}
            >
              {keyedOptions.map(({ key, item: option }) => (
                <Field.Root key={key} direction="row" gap="xs" align="center">
                  <Field.Radio value={option} />
                  <Field.Label>{option}</Field.Label>
                </Field.Root>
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
      Button: ({ props, emit }) => {
        const buttonIcon = parseIconName(props.icon);
        return (
          <Button
            type="button"
            variant={props.variant ?? 'primary'}
            intent={props.intent ?? 'primary'}
            size={props.size ?? 'md'}
            shape={props.shape ?? 'default'}
            width={props.width ?? 'auto'}
            disabled={props.disabled ?? false}
            icon={buttonIcon ? <Icon name={buttonIcon} size="inherit" /> : undefined}
            iconPosition={props.iconPosition ?? 'start'}
            onClick={() => emit('press')}
          >
            {props.label}
          </Button>
        );
      },

      ButtonGroup: ({ props, bindings, emit }) => {
        const buttons = Array.isArray(props.buttons) ? props.buttons : [];
        const [value, setValue] = useBoundProp<string | null>(props.value, bindings?.value);
        const keyedButtons = withUniqueKeys(buttons, (button) => button.value);
        return (
          <ButtonGroup.Root
            orientation={parseOrientation(props.orientation) ?? 'horizontal'}
            size={props.size ?? 'sm'}
            attached={props.attached ?? false}
            value={value ?? buttons[0]?.value}
            onValueChange={(next) => {
              setValue(next);
              emit('change');
            }}
          >
            {keyedButtons.map(({ key, item: button }) => {
              const buttonIcon = parseIconName(button.icon);
              return (
                <ButtonGroup.Item
                  key={key}
                  value={button.value}
                  icon={buttonIcon ? <Icon name={buttonIcon} size="inherit" /> : undefined}
                >
                  {button.label}
                </ButtonGroup.Item>
              );
            })}
          </ButtonGroup.Root>
        );
      },

      TagGroup: ({ props, bindings, emit }) => {
        const items = Array.isArray(props.items) ? props.items : [];
        const [boundValue, setBoundValue] = useBoundProp<string | string[] | null>(
          props.value,
          bindings?.value,
        );
        const [removedValues, setRemovedValues] = React.useState<string[]>([]);
        const [prevItems, setPrevItems] = React.useState(props.items);
        if (prevItems !== props.items) {
          setPrevItems(props.items);
          if (removedValues.length > 0) {
            setRemovedValues([]);
          }
        }
        const visibleItems = items.filter((item) => !removedValues.includes(item.value));
        const keyedItems = withUniqueKeys(visibleItems, (item) => item.value);
        const selectionMode = props.selectionMode ?? 'none';
        const size = props.size ?? 'sm';
        const variant = props.variant ?? undefined;
        const ariaLabel = props.label ?? undefined;

        const handleRemove = (removedValue: string): void => {
          setRemovedValues((prev) =>
            prev.includes(removedValue) ? prev : [...prev, removedValue],
          );
          if (Array.isArray(boundValue) && boundValue.includes(removedValue)) {
            setBoundValue(boundValue.filter((entry) => entry !== removedValue));
          } else if (boundValue === removedValue) {
            setBoundValue('');
          }
          const matched = items.find((item) => item.value === removedValue);
          emit('remove');
          onActionMessage(`Removed ${matched?.label ?? removedValue}.`);
        };

        const renderedItems = keyedItems.map(({ key, item }) => {
          const itemIcon = parseIconName(item.icon);
          const itemColor = parseBadgeColor(item.color);
          return (
            <Tag.Item
              key={key}
              value={item.value}
              color={itemColor}
              removable={item.removable ?? false}
              icon={itemIcon ? <Icon name={itemIcon} size="inherit" /> : undefined}
            >
              {item.label}
            </Tag.Item>
          );
        });

        const isBound = Boolean(bindings?.value);

        if (selectionMode === 'multiple') {
          const multipleVal = Array.isArray(boundValue) ? boundValue : undefined;
          return (
            <Tag.Group
              aria-label={ariaLabel}
              selectionMode="multiple"
              size={size}
              variant={variant}
              value={isBound ? (multipleVal ?? []) : undefined}
              defaultValue={!isBound ? multipleVal : undefined}
              onValueChange={(next) => {
                setBoundValue(next);
                emit('change');
              }}
              onRemove={handleRemove}
            >
              {renderedItems}
            </Tag.Group>
          );
        }

        if (selectionMode === 'single') {
          const singleVal = typeof boundValue === 'string' ? boundValue : undefined;
          return (
            <Tag.Group
              aria-label={ariaLabel}
              selectionMode="single"
              size={size}
              variant={variant}
              value={isBound ? (singleVal ?? '') : undefined}
              defaultValue={!isBound ? singleVal : undefined}
              onValueChange={(next) => {
                setBoundValue(next);
                emit('change');
              }}
              onRemove={handleRemove}
            >
              {renderedItems}
            </Tag.Group>
          );
        }

        return (
          <Tag.Group
            aria-label={ariaLabel}
            selectionMode="none"
            size={size}
            variant={variant}
            onRemove={handleRemove}
          >
            {renderedItems}
          </Tag.Group>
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

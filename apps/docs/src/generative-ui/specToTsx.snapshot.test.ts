import type { Spec, UIElement } from '@json-render/core';
import { describe, expect, it } from 'vitest';

import { specToCumuloTsx } from './specToTsx';

type Props = Record<string, unknown>;

const leaf = (id: string, text: string): Record<string, UIElement> => ({
  [id]: { type: 'Text', props: { text }, children: [] },
});

/** Builds a one-root spec; `children` / `footer` / `actions` reference shared leaf elements. */
function build(
  type: string,
  props: Props,
  options: { children?: boolean; slots?: Record<string, string[]>; state?: Props } = {},
): Spec {
  return {
    root: 'root',
    elements: {
      root: {
        type,
        props,
        children: options.children ? ['a', 'b'] : [],
        ...(options.slots ? { slots: options.slots } : {}),
      },
      ...leaf('a', 'First child'),
      ...leaf('b', 'Second {child} <b>'),
      btn: { type: 'Button', props: { label: 'Save', intent: 'success' }, children: [] },
      btn2: { type: 'Button', props: { label: 'Cancel', variant: 'outline' }, children: [] },
    },
    ...(options.state ? { state: options.state } : {}),
  };
}

const kids = { children: true };

const CASES: Record<string, Spec> = {
  Card: build(
    'Card',
    { title: 'Plan', description: 'Pro tier', padding: 'md', level: 1, flex: 1 },
    {
      children: true,
      slots: { footer: ['btn2', 'btn'] },
    },
  ),
  CardBare: build('Card', {}),
  Header: build(
    'Header',
    { title: 'Settings', description: 'Manage', level: 'h1' },
    {
      slots: { actions: ['btn'] },
    },
  ),
  HeaderMulti: build('Header', { title: 'Team' }, { slots: { actions: ['btn2', 'btn'] } }),
  Panel: build(
    'Panel',
    { divider: 'x', direction: 'row', padding: 'lg', scrollbar: 'thin', flex: 1, width: 'full' },
    kids,
  ),
  PanelBare: build('Panel', {}),
  Surface: build(
    'Surface',
    { level: 2, bordered: false, variant: 'primary', direction: 'row', gap: 'lg', flex: 'none' },
    kids,
  ),
  StackColumn: build('Stack', { direction: 'vertical', gap: 'md' }, kids),
  StackRow: build(
    'Stack',
    { direction: 'horizontal', align: 'start', justify: 'between', wrap: 'nowrap' },
    kids,
  ),
  StackReverse: build('Stack', { direction: 'row-reverse', flex: 1 }, kids),
  Grid4: build('Grid', { columns: 4, gap: 'lg', align: 'center', justify: 'end' }, kids),
  Grid3: build('Grid', { columns: 3 }, kids),
  Grid2: build('Grid', {}, kids),
  Grid1: build('Grid', { columns: 1 }, kids),
  Container: build('Container', { size: 'sm', padding: 'lg' }, kids),
  ContainerDefault: build('Container', { size: 'lg', padding: 'md' }, kids),
  Flow: build('Flow', { space: 'sm' }, kids),
  Divider: build('Divider', { orientation: 'vertical' }),
  DividerDefault: build('Divider', {}),
  Tabs: build(
    'Tabs',
    {
      tabs: [
        { label: 'One', value: 'one' },
        { label: 'Two', value: 'two' },
      ],
      value: 'two',
      variant: 'pill',
    },
    kids,
  ),
  TabsVertical: build(
    'Tabs',
    { tabs: [{ label: 'One', value: 'one' }], orientation: 'vertical' },
    kids,
  ),
  TabsNoChildren: build('Tabs', { tabs: [{ label: 'One', value: 'one' }] }),
  Collapsible: build('Collapsible', { title: 'More', defaultOpen: true }, kids),
  TooltipLabel: build('Tooltip', {
    content: 'Hint',
    triggerLabel: 'Help',
    delay: 300,
    placement: 'bottom',
  }),
  TooltipWrap: build('Tooltip', { content: 'Hint' }, kids),
  Popover: build(
    'Popover',
    {
      triggerLabel: 'Open',
      triggerVariant: 'primary',
      triggerSize: 'sm',
      placement: 'top',
      size: 'lg',
    },
    kids,
  ),
  Dialog: build(
    'Dialog',
    {
      title: 'Delete?',
      description: 'Cannot undo',
      placement: 'bottom',
      triggerLabel: 'Delete',
      triggerIntent: 'error',
      triggerSize: 'lg',
      size: 'sm',
    },
    {
      children: true,
      slots: { footer: ['btn'] },
    },
  ),
  DialogDefault: build('Dialog', { title: 'Hi' }),
  Menu: build('Menu', {
    triggerLabel: 'Actions',
    placement: 'bottom-end',
    items: [
      { label: 'Edit', value: 'edit', shortcut: '⌘E' },
      { label: 'Delete', value: 'del', intent: 'error', disabled: true },
    ],
  }),
  Heading: build('Heading', { text: 'Title', level: 'h3' }),
  Text: build('Text', { text: 'Body', variant: 'muted', size: 'sm', weight: 'bold' }),
  TextCode: build('Text', { text: 'npm i', variant: 'code' }),
  Code: build('Code', { text: 'x', variant: 'outline' }),
  BadgeColor: build('Badge', { text: 'New', color: 'orange', size: 'sm' }),
  BadgeIntent: build('Badge', { text: 'Ok', intent: 'success', variant: 'outline' }),
  Avatar: build('Avatar', {
    name: 'Maya Chen',
    color: 'teal',
    shape: 'square',
    size: 'lg',
    src: 'https://x.test/a.png',
  }),
  Alert: build('Alert', {
    title: 'Heads up',
    description: 'Details',
    intent: 'warning',
    variant: 'outline',
  }),
  AlertTitleOnly: build('Alert', { title: 'Only' }),
  Metric: build('Metric', {
    label: 'Revenue',
    value: '12',
    prefix: '$',
    suffix: 'k',
    change: '+4%',
    changeType: 'positive',
  }),
  Progress: build('Progress', { label: 'Upload', value: 40, size: 'lg', intent: 'success' }),
  ProgressBare: build('Progress', {}),
  Table: build('Table', {
    caption: 'Orders',
    columns: ['ID', 'Total'],
    rows: [['1', '$5'], { a: 2, b: '<x>' }],
  }),
  DescriptionList: build('DescriptionList', {
    orientation: 'vertical',
    items: [{ term: 'Plan', description: 'Pro' }],
  }),
  List: build('List', { variant: 'number', items: ['a', 'b'] }),
  Kbd: build('Kbd', { keys: '⌘K', size: 'lg' }),
  Spinner: build('Spinner', { size: 'lg', intent: 'success', label: 'Loading' }),
  Skeleton: build('Skeleton', {
    variant: 'text',
    size: 'lg',
    lines: 3,
    width: '40%',
    height: '2rem',
    radius: 'lg',
  }),
  Shimmer: build('Shimmer', { active: false, intensity: 'strong' }, kids),
  Input: build('Input', {
    label: 'Email',
    name: 'email',
    type: 'email',
    placeholder: 'you@x.test',
    value: 'a@b.c',
  }),
  Textarea: build('Textarea', {
    label: 'Bio',
    name: 'bio',
    rows: 4,
    placeholder: '...',
    value: 'hello',
  }),
  Select: build('Select', {
    label: 'Role',
    name: 'role',
    options: ['Admin', 'User'],
    value: 'User',
  }),
  Checkbox: build('Checkbox', { label: 'Agree', name: 'agree', checked: true }),
  RadioGroup: build('RadioGroup', {
    label: 'Speed',
    name: 'speed',
    options: ['Std', 'Express'],
    orientation: 'horizontal',
    value: 'Std',
  }),
  Switch: build('Switch', { label: 'Notify', description: 'Email me', name: 'n', checked: true }),
  Slider: build('Slider', { label: 'Volume', min: 10, max: 50, step: 5, value: 20 }),
  SliderBare: build('Slider', {}),
  Button: build('Button', {
    label: 'Go',
    variant: 'outline',
    intent: 'error',
    size: 'lg',
    shape: 'round',
    width: 'full',
    disabled: true,
  }),
  ButtonGroup: build('ButtonGroup', {
    buttons: [
      { label: 'A', value: 'a' },
      { label: 'B', value: 'b' },
    ],
    value: 'b',
    orientation: 'vertical',
    size: 'md',
    attached: true,
  }),
  Link: build('Link', { href: '/docs', label: 'Docs' }),
  Repeat: {
    root: 'list',
    elements: {
      list: {
        type: 'Stack',
        props: { direction: 'vertical' },
        repeat: { statePath: '/items', key: 'id' },
        children: ['row'],
      },
      row: {
        type: 'Checkbox',
        props: { label: { $item: 'title' }, name: 'item', checked: { $bindItem: 'done' } },
        children: [],
      },
    },
    state: {
      items: [
        { id: '1', title: 'One', done: true },
        { id: '2', title: 'Two', done: false },
      ],
    },
  },
  Visibility: {
    root: 'root',
    elements: {
      root: { type: 'Stack', props: {}, children: ['shown', 'hidden'] },
      shown: {
        type: 'Text',
        props: { text: 'Shown' },
        children: [],
        visible: { $state: '/tab', eq: 'a' },
      },
      hidden: {
        type: 'Text',
        props: { text: 'Hidden' },
        children: [],
        visible: { $state: '/tab', eq: 'b' },
      },
    },
    state: { tab: 'a' },
  },
  Unknown: build('Mystery', {}),
};

describe('specToCumuloTsx output (refactor guard)', () => {
  for (const [name, spec] of Object.entries(CASES)) {
    it(`renders ${name}`, () => {
      expect(specToCumuloTsx(spec)).toMatchSnapshot();
    });
  }
});

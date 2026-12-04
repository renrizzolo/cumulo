import {
  ActionBindingSchema,
  VisibilityConditionSchema,
  autoFixSpec,
  validateSpec,
  type Spec,
  type UIElement,
} from '@json-render/core';
import { z } from 'zod';

import { catalog } from './catalog';

const ALLOWED_COMPONENT_TYPES: ReadonlySet<string> = new Set(catalog.componentNames);
const TAB_PANEL_ALIASES: ReadonlySet<string> = new Set([
  'TabPanel',
  'TabContent',
  'TabsContent',
  'TabPane',
]);

export type BadgeColor = 'yellow' | 'blue' | 'green' | 'beige' | 'pink' | 'purple' | 'sky';
export type AvatarColor = BadgeColor | 'neutral';

const BADGE_COLOR_MAP: Readonly<Record<string, BadgeColor>> = {
  yellow: 'yellow',
  orange: 'yellow',
  amber: 'yellow',
  gold: 'yellow',
  blue: 'blue',
  navy: 'blue',
  cobalt: 'blue',
  green: 'green',
  teal: 'green',
  emerald: 'green',
  mint: 'green',
  lime: 'green',
  olive: 'green',
  beige: 'beige',
  tan: 'beige',
  sand: 'beige',
  brown: 'beige',
  gray: 'beige',
  grey: 'beige',
  slate: 'beige',
  stone: 'beige',
  neutral: 'beige',
  pink: 'pink',
  red: 'pink',
  rose: 'pink',
  coral: 'pink',
  crimson: 'pink',
  magenta: 'pink',
  purple: 'purple',
  violet: 'purple',
  indigo: 'purple',
  lavender: 'purple',
  sky: 'sky',
  cyan: 'sky',
  aqua: 'sky',
  azure: 'sky',
};

export function normalizeBadgeColor(value: unknown): BadgeColor | undefined {
  if (typeof value !== 'string') return undefined;
  return BADGE_COLOR_MAP[value.trim().toLowerCase()];
}

export function normalizeAvatarColor(value: unknown): AvatarColor | undefined {
  if (typeof value !== 'string') return undefined;
  const key = value.trim().toLowerCase();
  if (key === 'neutral' || key === 'gray' || key === 'grey' || key === 'slate') return 'neutral';
  return BADGE_COLOR_MAP[key];
}

const actionBindingSchema = ActionBindingSchema.extend({
  params: z.record(z.string(), z.unknown()).optional(),
});

const actionMapSchema = z.record(
  z.string(),
  z.union([actionBindingSchema, z.array(actionBindingSchema)]),
);

const repeatSchema = z.object({
  statePath: z.union([z.string().min(1), z.object({ $item: z.string() }).strict()]),
  key: z.string().optional(),
});

export const specElementSchema = z.object({
  type: z.string().min(1),
  props: z.record(z.string(), z.unknown()),
  children: z.array(z.string()).optional(),
  slots: z.record(z.string(), z.array(z.string())).optional(),
  visible: VisibilityConditionSchema.optional(),
  on: actionMapSchema.optional(),
  repeat: repeatSchema.optional(),
  watch: actionMapSchema.optional(),
});

export const specSchema = z.object({
  root: z.string(),
  elements: z
    .record(z.string(), specElementSchema)
    .refine((elements) => Object.keys(elements).length <= 150, 'Spec exceeds 150 elements.'),
  state: z.record(z.string(), z.unknown()).optional(),
});

export const composeRequestSchema = z.object({
  prompt: z.string().trim().min(1, 'A non-empty prompt is required.').max(1_000),
  currentSpec: specSchema.optional(),
  context: z
    .object({
      previousSpec: specSchema.optional(),
    })
    .passthrough()
    .optional(),
});

const stateRefSchema = z.object({
  $bindState: z.string().optional(),
  $state: z.string().optional(),
});

function findTabsStatePath(elements: Record<string, UIElement>): string {
  for (const element of Object.values(elements)) {
    if (element.type !== 'Tabs') continue;
    const ref = stateRefSchema.safeParse(element.props.value);
    if (ref.success && ref.data.$bindState) return ref.data.$bindState;
    if (ref.success && ref.data.$state) return ref.data.$state;
  }
  return '/activeTab';
}

function isEmptyCollection(value: unknown): boolean {
  return value === undefined || value === null || (Array.isArray(value) && value.length === 0);
}

/**
 * Applies `@json-render/core`'s `autoFixSpec` plus Cumulo-specific normalizations:
 * - Converts invented TabPanel/TabContent wrappers into visible-gated Stacks.
 * - Clamps tight/zero Stack gaps to `"sm"` so trimmed typography never collides.
 * - Moves accidental `repeat` on leaf `Table`/`List`/`DescriptionList` to `$state` props.
 * - Prunes unknown component types and dangling child references.
 */
export function normalizeSpec(input: Spec): Spec {
  const fixed = autoFixSpec(structuredClone(input), { lossy: true }).spec;
  const tabsStatePath = findTabsStatePath(fixed.elements);
  const elements: Record<string, UIElement> = {};

  for (const [id, rawElement] of Object.entries(fixed.elements)) {
    const element: UIElement = {
      ...rawElement,
      props: { ...rawElement.props },
      children: rawElement.children ? [...rawElement.children] : [],
    };

    if (TAB_PANEL_ALIASES.has(element.type)) {
      const tabValue =
        typeof element.props.value === 'string'
          ? element.props.value
          : typeof element.props.tab === 'string'
            ? element.props.tab
            : typeof element.props.id === 'string'
              ? element.props.id
              : undefined;
      element.type = 'Stack';
      element.props = { direction: 'vertical', gap: 'md' };
      if (element.visible === undefined && tabValue) {
        element.visible = { $state: tabsStatePath, eq: tabValue };
      }
    }

    if (!ALLOWED_COMPONENT_TYPES.has(element.type)) continue;

    if (
      (element.type === 'Stack' || element.type === 'Surface') &&
      (element.props.gap === 'none' || element.props.gap === 'xs' || element.props.gap === '2xs')
    ) {
      element.props.gap = 'sm';
    }

    if (
      (element.type === 'Stack' ||
        element.type === 'Card' ||
        element.type === 'Panel' ||
        element.type === 'Surface') &&
      element.props.flex === '1'
    ) {
      element.props.flex = 1;
    }

    if (element.type === 'Badge' && typeof element.props.color === 'string') {
      const normalizedColor = normalizeBadgeColor(element.props.color);
      if (normalizedColor) {
        element.props.color = normalizedColor;
      } else {
        delete element.props.color;
      }
    }

    if (element.type === 'Avatar' && typeof element.props.color === 'string') {
      const normalizedColor = normalizeAvatarColor(element.props.color);
      if (normalizedColor) {
        element.props.color = normalizedColor;
      } else {
        delete element.props.color;
      }
    }

    if (element.repeat) {
      const { statePath } = element.repeat;
      if (element.type === 'Table') {
        if (isEmptyCollection(element.props.rows) && typeof statePath === 'string') {
          element.props.rows = { $state: statePath };
        }
        element.children = [];
        delete element.repeat;
      } else if (element.type === 'List' || element.type === 'DescriptionList') {
        if (isEmptyCollection(element.props.items) && typeof statePath === 'string') {
          element.props.items = { $state: statePath };
        }
        element.children = [];
        delete element.repeat;
      }
    }

    elements[id] = element;
  }

  for (const element of Object.values(elements)) {
    if (element.children) {
      element.children = element.children.filter((childId) => Object.hasOwn(elements, childId));
    }
    if (element.slots) {
      for (const [slotName, slotIds] of Object.entries(element.slots)) {
        element.slots[slotName] = slotIds.filter((childId) => Object.hasOwn(elements, childId));
      }
    }
    if (element.repeat && (!element.children || element.children.length === 0)) {
      delete element.repeat;
    }
  }

  return {
    root: fixed.root,
    elements,
    ...(fixed.state ? { state: fixed.state } : {}),
  };
}

export function parseAndValidateSpec(
  value: unknown,
): { spec: Spec; error?: never } | { spec?: never; error: string } {
  const parsed = specSchema.safeParse(value);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const path = first?.path.length ? ` at "${first.path.join('.')}"` : '';
    return { error: `${first?.message ?? 'Invalid spec'}${path}` };
  }
  if (!parsed.data.root) {
    return { error: 'Spec is missing a root element.' };
  }

  const normalized = normalizeSpec(parsed.data);
  const validation = validateSpec(normalized);
  if (!validation.valid) {
    return { error: validation.issues[0]?.message ?? 'Spec failed structural validation.' };
  }

  return { spec: normalized };
}

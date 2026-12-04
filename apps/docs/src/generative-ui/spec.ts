import type { PanelDividerProp } from '@cumulo/core/components/Panel';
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

export function toFlexProp(value: unknown): 1 | 'auto' | 'initial' | 'none' | undefined {
  if (value === 1 || value === '1') return 1;
  if (value === 'auto' || value === 'initial' || value === 'none') return value;
  return undefined;
}

export function toPanelDivider(value: unknown): PanelDividerProp | undefined {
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

/**
 * Builds a forgiving normalizer: each canonical value lists the synonyms models tend to
 * invent (`'flex-start'` → `'start'`). Matching is case/whitespace-insensitive.
 */
function createNormalizer<T extends string>(
  groups: Readonly<Record<T, readonly string[]>>,
): (value: unknown) => T | undefined {
  const lookup = new Map<string, T>();
  // Object.entries widens keys to `string`; the guard re-narrows them (all keys come from `groups`).
  const isKey = (key: string): key is T => key in groups;
  for (const [key, aliases] of Object.entries<readonly string[]>(groups)) {
    if (!isKey(key)) continue;
    for (const alias of [key, ...aliases]) lookup.set(alias, key);
  }
  return (value) =>
    typeof value === 'string' ? lookup.get(value.trim().toLowerCase()) : undefined;
}

const BADGE_COLOR_GROUPS = {
  yellow: ['orange', 'amber', 'gold'],
  blue: ['navy', 'cobalt'],
  green: ['teal', 'emerald', 'mint', 'lime', 'olive'],
  beige: ['tan', 'sand', 'brown', 'gray', 'grey', 'slate', 'stone', 'neutral'],
  pink: ['red', 'rose', 'coral', 'crimson', 'magenta'],
  purple: ['violet', 'indigo', 'lavender'],
  sky: ['cyan', 'aqua', 'azure'],
} as const;

export type BadgeColor = keyof typeof BADGE_COLOR_GROUPS;
export type AvatarColor = BadgeColor | 'neutral';

export const normalizeBadgeColor = createNormalizer<BadgeColor>(BADGE_COLOR_GROUPS);

/** Avatars add a real `neutral` color, so the grey-ish aliases map there instead of `beige`. */
export const normalizeAvatarColor = createNormalizer<AvatarColor>({
  ...BADGE_COLOR_GROUPS,
  beige: ['tan', 'sand', 'brown', 'stone'],
  neutral: ['gray', 'grey', 'slate'],
});

export type FlexDirection = 'row' | 'column' | 'row-reverse' | 'column-reverse';
export type FlexAlign = 'start' | 'center' | 'end' | 'stretch' | 'baseline';
export type FlexJustify = 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly';
export type AxisOrientation = 'horizontal' | 'vertical';

export const normalizeDirection = createNormalizer<FlexDirection>({
  row: ['horizontal'],
  column: ['vertical'],
  'row-reverse': ['horizontal-reverse'],
  'column-reverse': ['vertical-reverse'],
});

export const normalizeAlign = createNormalizer<FlexAlign>({
  start: ['flex-start'],
  center: [],
  end: ['flex-end'],
  stretch: [],
  baseline: [],
});

export const normalizeJustify = createNormalizer<FlexJustify>({
  start: ['flex-start'],
  center: [],
  end: ['flex-end'],
  between: ['space-between'],
  around: ['space-around'],
  evenly: ['space-evenly'],
});

export const normalizeOrientation = createNormalizer<AxisOrientation>({
  horizontal: ['row'],
  vertical: ['column'],
});

export function normalizePanelDirection(value: unknown): 'row' | 'column' | undefined {
  const dir = normalizeDirection(value);
  if (dir === 'row' || dir === 'row-reverse') return 'row';
  if (dir === 'column' || dir === 'column-reverse') return 'column';
  return undefined;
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

const GAP_SENSITIVE_TYPES: ReadonlySet<string> = new Set(['Stack', 'Surface']);
const TIGHT_GAPS: ReadonlySet<string> = new Set(['none', 'xs', '2xs']);
const FLEX_TYPES: ReadonlySet<string> = new Set(['Stack', 'Card', 'Panel', 'Grid', 'Surface']);
const DIRECTION_TYPES: ReadonlySet<string> = new Set(['Stack', 'Surface', 'Panel']);
const ORIENTATION_TYPES: ReadonlySet<string> = new Set([
  'Tabs',
  'RadioGroup',
  'ButtonGroup',
  'Divider',
  'DescriptionList',
]);
const COLOR_NORMALIZERS: Readonly<Record<string, (value: unknown) => string | undefined>> = {
  Badge: normalizeBadgeColor,
  Avatar: normalizeAvatarColor,
};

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
      element.props = { direction: 'column', gap: 'md' };
      if (element.visible === undefined && tabValue) {
        element.visible = { $state: tabsStatePath, eq: tabValue };
      }
    } else if (element.type === 'VStack') {
      element.type = 'Stack';
      element.props.direction = 'column';
    } else if (element.type === 'HStack') {
      element.type = 'Stack';
      element.props.direction = 'row';
    } else if (element.type === 'Card.Root') {
      element.type = 'Card';
    } else if (element.type === 'Grid.Root') {
      element.type = 'Grid';
    } else if (!ALLOWED_COMPONENT_TYPES.has(element.type)) {
      const slotEntries = element.slots ? Object.entries(element.slots) : [];
      const hasSlots = slotEntries.some(([, ids]) => ids.length > 0);
      const hasChildren = (element.children?.length ?? 0) > 0;
      if (!hasChildren && !hasSlots) continue;

      const hasFooterSlot = (element.slots?.footer?.length ?? 0) > 0;
      const isCardLike =
        typeof element.props.title === 'string' ||
        typeof element.props.description === 'string' ||
        hasFooterSlot;

      if (isCardLike) {
        const extraChildren = slotEntries
          .filter(([name]) => name !== 'footer')
          .flatMap(([, ids]) => ids);
        element.type = 'Card';
        element.children = [...(element.children ?? []), ...extraChildren];
        element.slots = hasFooterSlot ? { footer: [...(element.slots?.footer ?? [])] } : undefined;
      } else {
        const slotChildren = slotEntries.flatMap(([, ids]) => ids);
        const defaultDirection = element.type.toLowerCase() === 'row' ? 'row' : 'column';
        element.type = 'Stack';
        element.props = {
          direction: normalizeDirection(element.props.direction) ?? defaultDirection,
          gap: typeof element.props.gap === 'string' ? element.props.gap : 'md',
          ...(element.props.align !== undefined ? { align: element.props.align } : {}),
          ...(element.props.justify !== undefined ? { justify: element.props.justify } : {}),
          ...(element.props.flex !== undefined ? { flex: element.props.flex } : {}),
        };
        element.children = [...(element.children ?? []), ...slotChildren];
        delete element.slots;
      }
    }

    if (GAP_SENSITIVE_TYPES.has(element.type) && TIGHT_GAPS.has(String(element.props.gap))) {
      element.props.gap = 'sm';
    }

    if (FLEX_TYPES.has(element.type) && element.props.flex === '1') {
      element.props.flex = 1;
    }

    if (DIRECTION_TYPES.has(element.type)) {
      const rawDirection = element.props.direction ?? element.props.flexDirection;
      delete element.props.flexDirection;
      const dir =
        element.type === 'Panel'
          ? normalizePanelDirection(rawDirection)
          : normalizeDirection(rawDirection);
      if (dir) element.props.direction = dir;
    }

    if (element.type === 'Stack' || element.type === 'Grid') {
      element.props.align = normalizeAlign(element.props.align) ?? element.props.align;
      element.props.justify = normalizeJustify(element.props.justify) ?? element.props.justify;
      if (element.props.align === undefined) delete element.props.align;
      if (element.props.justify === undefined) delete element.props.justify;
    }

    if (ORIENTATION_TYPES.has(element.type)) {
      const rawOrientation = element.props.orientation ?? element.props.direction;
      delete element.props.direction;
      const orientation = normalizeOrientation(rawOrientation);
      if (orientation) element.props.orientation = orientation;
    }

    // Unknown colors are dropped so the component falls back to its intent/variant styling.
    const colorNormalizer = COLOR_NORMALIZERS[element.type];
    if (colorNormalizer && typeof element.props.color === 'string') {
      const color = colorNormalizer(element.props.color);
      if (color) element.props.color = color;
      else delete element.props.color;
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

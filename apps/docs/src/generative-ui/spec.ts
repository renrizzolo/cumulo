import {
  ActionBindingSchema,
  VisibilityConditionSchema,
  autoFixSpec,
  validateSpec,
  type Spec,
  type UIElement,
} from '@json-render/core';
import { z } from 'zod';

import { catalog, parseDirection, parseFlex, parsePanelDirection } from './catalog';

const ALLOWED_COMPONENT_TYPES: ReadonlySet<string> = new Set(catalog.componentNames);
const GAP_SENSITIVE_TYPES: ReadonlySet<string> = new Set(['Stack', 'Surface']);
const TIGHT_GAPS: ReadonlySet<string> = new Set(['none', 'xs', '2xs']);
const FLEX_TYPES: ReadonlySet<string> = new Set(['Stack', 'Card', 'Panel', 'Grid', 'Surface']);
const REPEATABLE_CONTAINER_TYPES: ReadonlySet<string> = new Set([
  'Stack',
  'Grid',
  'Card',
  'Surface',
  'Panel',
  'Flow',
]);
const ELEMENT_META_KEYS: ReadonlySet<string> = new Set([
  'type',
  'props',
  'children',
  'slots',
  'visible',
  'on',
  'repeat',
  'watch',
]);
const DEDUP_PRUNABLE_CONTAINERS: ReadonlySet<string> = new Set(['Stack', 'Surface', 'Flow']);

const itemRefSchema = z.union([
  z.object({ $item: z.string() }),
  z.object({ $bindItem: z.string() }),
]);
const plainRecordSchema = z.record(z.string(), z.unknown());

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

export const specElementSchema = z
  .object({
    type: z.string().min(1),
    props: z.record(z.string(), z.unknown()).optional().default({}),
    children: z.array(z.string()).optional(),
    slots: z.record(z.string(), z.array(z.string())).optional(),
    visible: VisibilityConditionSchema.optional(),
    on: actionMapSchema.optional(),
    repeat: repeatSchema.optional(),
    watch: actionMapSchema.optional(),
  })
  .passthrough();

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

function isEmptyCollection(value: unknown): boolean {
  return value === undefined || value === null || (Array.isArray(value) && value.length === 0);
}

/**
 * Applies `@json-render/core`'s `autoFixSpec` plus minimal structural guards:
 * - Rescues misplaced root-level element props into `props` while keeping explicit `props` precedence.
 * - Rescues unknown wrapper containers that hold children/slots as `Card` or `Stack`.
 * - Clamps tight/zero gaps on `Stack`/`Surface` to `"sm"` (Cumulo typography trim invariant).
 * - Coerces string `flex: "1"` to numeric `1`.
 * - Strips redundant `Metric` `prefix`/`suffix` already included in `value`.
 * - Moves accidental `repeat` on leaf `Table`/`List`/`DescriptionList` to `$state` props.
 * - Prunes unknown leaf types and dangling child/slot references.
 * - Deduplicates `Tabs` panels that are also mounted in non-`Tabs` containers.
 */
export function normalizeSpec(input: Spec): Spec {
  const fixed = autoFixSpec(structuredClone(input), { lossy: true }).spec;
  const elements: Record<string, UIElement> = {};

  for (const [id, rawElement] of Object.entries(fixed.elements)) {
    const props: Record<string, unknown> = {
      ...plainRecordSchema.safeParse(rawElement.props).data,
    };
    for (const [key, value] of Object.entries(rawElement)) {
      if (!ELEMENT_META_KEYS.has(key) && value !== undefined && !Object.hasOwn(props, key)) {
        props[key] = value;
      }
    }

    const element: UIElement = {
      type: rawElement.type,
      props,
      children: rawElement.children ? [...rawElement.children] : [],
      ...(rawElement.slots !== undefined ? { slots: rawElement.slots } : {}),
      ...(rawElement.visible !== undefined ? { visible: rawElement.visible } : {}),
      ...(rawElement.on !== undefined ? { on: rawElement.on } : {}),
      ...(rawElement.repeat !== undefined ? { repeat: rawElement.repeat } : {}),
      ...(rawElement.watch !== undefined ? { watch: rawElement.watch } : {}),
    };

    if (!ALLOWED_COMPONENT_TYPES.has(element.type)) {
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
        element.type = 'Stack';
        element.props = {
          direction: parseDirection(element.props.direction) ?? 'column',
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

    if (FLEX_TYPES.has(element.type) && element.props.flex !== undefined) {
      const flex = parseFlex(element.props.flex);
      if (flex !== undefined) element.props.flex = flex;
      else delete element.props.flex;
    }

    if (element.type === 'Metric' && typeof element.props.value === 'string') {
      if (
        typeof element.props.prefix === 'string' &&
        element.props.prefix.length > 0 &&
        element.props.value.startsWith(element.props.prefix)
      ) {
        delete element.props.prefix;
      }
      if (
        typeof element.props.suffix === 'string' &&
        element.props.suffix.length > 0 &&
        element.props.value.endsWith(element.props.suffix)
      ) {
        delete element.props.suffix;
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

  deduplicateTabPanels(fixed.root, elements);
  if (fixed.state) {
    recoverOrphanedRepeats(fixed.root, elements, fixed.state);
  }
  ensurePanelContentSpacing(elements);

  return {
    root: fixed.root,
    elements,
    ...(fixed.state ? { state: fixed.state } : {}),
  };
}

/**
 * Prevents tab panel elements owned by `Tabs` from rendering a second time when a model
 * also lists those same panel IDs inside a sibling layout container.
 */
function deduplicateTabPanels(rootId: string, elements: Record<string, UIElement>): void {
  const tabPanelIds = new Set<string>();
  for (const element of Object.values(elements)) {
    if (element.type !== 'Tabs') continue;
    for (const childId of element.children ?? []) {
      tabPanelIds.add(childId);
    }
  }
  if (tabPanelIds.size === 0) return;

  const emptiedIds = new Set<string>();
  for (const [id, element] of Object.entries(elements)) {
    if (element.type === 'Tabs' || !element.children || element.children.length === 0) continue;
    const filtered = element.children.filter((childId) => !tabPanelIds.has(childId));
    if (filtered.length === element.children.length) continue;

    element.children = filtered;
    const hasNonEmptySlot =
      element.slots !== undefined && Object.values(element.slots).some((ids) => ids.length > 0);
    if (
      filtered.length === 0 &&
      id !== rootId &&
      DEDUP_PRUNABLE_CONTAINERS.has(element.type) &&
      !element.repeat &&
      !hasNonEmptySlot
    ) {
      emptiedIds.add(id);
    }
  }

  if (emptiedIds.size === 0) return;

  for (const id of emptiedIds) {
    delete elements[id];
  }
  for (const element of Object.values(elements)) {
    if (element.children) {
      element.children = element.children.filter((childId) => !emptiedIds.has(childId));
    }
    if (element.slots) {
      for (const [slotName, slotIds] of Object.entries(element.slots)) {
        element.slots[slotName] = slotIds.filter((childId) => !emptiedIds.has(childId));
      }
    }
  }
}

/**
 * `Panel` is a structural divider/scroll container with no CSS `gap`.
 * When a `Panel` directly holds multiple non-`Panel` children (or repeats a non-`Panel` child),
 * wrap those children in a spaced `Stack` so sections/cards/dividers never touch with 0px gap.
 * Split-pane `Panel`s whose children are all `Panel`s are left untouched so dividers sit flush.
 */
function ensurePanelContentSpacing(elements: Record<string, UIElement>): void {
  for (const [id, element] of Object.entries(elements)) {
    if (element.type !== 'Panel') continue;
    const children = element.children ?? [];
    const hasMultiple = children.length > 1 || (Boolean(element.repeat) && children.length > 0);
    if (!hasMultiple) continue;

    const allPanels = children.every((childId) => elements[childId]?.type === 'Panel');
    if (allPanels) continue;

    let wrapperId = `${id}__content`;
    let suffix = 2;
    while (Object.hasOwn(elements, wrapperId)) {
      wrapperId = `${id}__content_${suffix}`;
      suffix += 1;
    }

    const direction = parsePanelDirection(element.props.direction) ?? 'column';
    const wrapper: UIElement = {
      type: 'Stack',
      props: {
        direction,
        gap: direction === 'row' ? 'md' : 'lg',
        width: 'full',
      },
      children: [...children],
    };
    if (element.repeat) {
      wrapper.repeat = element.repeat;
      delete element.repeat;
    }

    elements[wrapperId] = wrapper;
    element.children = [wrapperId];
  }
}

interface StateArrayCandidate {
  path: string;
  items: readonly unknown[];
}

function collectStateArrays(state: Record<string, unknown>, prefix = ''): StateArrayCandidate[] {
  const result: StateArrayCandidate[] = [];
  for (const [key, value] of Object.entries(state)) {
    const path = `${prefix}/${key}`;
    if (Array.isArray(value) && value.length > 0) {
      result.push({ path, items: value });
    } else {
      const nested = plainRecordSchema.safeParse(value);
      if (nested.success) {
        result.push(...collectStateArrays(nested.data, path));
      }
    }
  }
  return result;
}

function collectItemFields(props: Record<string, unknown>): string[] {
  const fields: string[] = [];
  for (const value of Object.values(props)) {
    const parsed = itemRefSchema.safeParse(value);
    if (!parsed.success) continue;
    fields.push('$item' in parsed.data ? parsed.data.$item : parsed.data.$bindItem);
  }
  return fields;
}

function tokenizeId(value: string): Set<string> {
  return new Set(
    value
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
      .map((token) => (token.length > 3 && token.endsWith('s') ? token.slice(0, -1) : token)),
  );
}

function matchStateArray(
  fields: readonly string[],
  hintIds: readonly string[],
  candidates: readonly StateArrayCandidate[],
): { statePath: string; key?: string } | null {
  const hintTokens = new Set(hintIds.flatMap((id) => [...tokenizeId(id)]));
  const nonEmptyFields = fields.filter((field) => field.length > 0);

  let best: { statePath: string; key?: string; score: number } | null = null;

  for (const candidate of candidates) {
    const first = candidate.items[0];
    let key: string | undefined;

    if (nonEmptyFields.length === 0) {
      if (typeof first !== 'string' && typeof first !== 'number') continue;
    } else {
      const firstRecord = plainRecordSchema.safeParse(first);
      if (!firstRecord.success) continue;
      const matchesAll = nonEmptyFields.every((field) => {
        const topField = field.split('/')[0] ?? field;
        return Object.hasOwn(firstRecord.data, topField);
      });
      if (!matchesAll) continue;
      if (typeof firstRecord.data.id === 'string' || typeof firstRecord.data.id === 'number') {
        key = 'id';
      }
    }

    let score = 0;
    for (const token of tokenizeId(candidate.path)) {
      if (hintTokens.has(token)) score += 1;
    }
    if (!best || score > best.score) {
      best = { statePath: candidate.path, key, score };
    }
  }

  return best ? { statePath: best.statePath, ...(best.key ? { key: best.key } : {}) } : null;
}

/**
 * Recovers a missing `repeat` on a parent container when a child uses `$item` / `$bindItem`
 * outside any `repeat` ancestor and `state` contains an array whose item shape matches.
 */
function recoverOrphanedRepeats(
  rootId: string,
  elements: Record<string, UIElement>,
  state: Record<string, unknown>,
): void {
  const candidates = collectStateArrays(state);
  if (candidates.length === 0) return;

  const visited = new Set<string>();

  const walk = (id: string, parentId: string | null, inRepeat: boolean): void => {
    if (visited.has(id)) return;
    visited.add(id);

    const element = elements[id];
    if (!element) return;

    let effectiveInRepeat = inRepeat || Boolean(element.repeat);
    if (!effectiveInRepeat && parentId) {
      const parent = elements[parentId];
      if (parent && !parent.repeat && REPEATABLE_CONTAINER_TYPES.has(parent.type)) {
        const fields = collectItemFields(element.props);
        if (fields.length > 0) {
          const matched = matchStateArray(fields, [parentId, id], candidates);
          if (matched) {
            parent.repeat = matched;
            effectiveInRepeat = true;
          }
        }
      }
    }

    for (const childId of element.children ?? []) {
      walk(childId, id, effectiveInRepeat);
    }
    if (element.slots) {
      for (const slotIds of Object.values(element.slots)) {
        for (const slotChildId of slotIds) {
          walk(slotChildId, null, inRepeat);
        }
      }
    }
  };

  walk(rootId, null, false);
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

import {
  ActionBindingSchema,
  VisibilityConditionSchema,
  autoFixSpec,
  validateSpec,
  type Spec,
  type UIElement,
} from '@json-render/core';
import { z } from 'zod';

import { catalog, parseDirection, parseFlex } from './catalog';

const ALLOWED_COMPONENT_TYPES: ReadonlySet<string> = new Set(catalog.componentNames);
const GAP_SENSITIVE_TYPES: ReadonlySet<string> = new Set(['Stack', 'Surface']);
const TIGHT_GAPS: ReadonlySet<string> = new Set(['none', 'xs', '2xs']);
const FLEX_TYPES: ReadonlySet<string> = new Set(['Stack', 'Card', 'Panel', 'Grid', 'Surface']);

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

function isEmptyCollection(value: unknown): boolean {
  return value === undefined || value === null || (Array.isArray(value) && value.length === 0);
}

/**
 * Applies `@json-render/core`'s `autoFixSpec` plus minimal structural guards:
 * - Rescues unknown wrapper containers that hold children/slots as `Card` or `Stack`.
 * - Clamps tight/zero gaps on `Stack`/`Surface` to `"sm"` (Cumulo typography trim invariant).
 * - Coerces string `flex: "1"` to numeric `1`.
 * - Moves accidental `repeat` on leaf `Table`/`List`/`DescriptionList` to `$state` props.
 * - Prunes unknown leaf types and dangling child/slot references.
 */
export function normalizeSpec(input: Spec): Spec {
  const fixed = autoFixSpec(structuredClone(input), { lossy: true }).spec;
  const elements: Record<string, UIElement> = {};

  for (const [id, rawElement] of Object.entries(fixed.elements)) {
    const element: UIElement = {
      ...rawElement,
      props: { ...rawElement.props },
      children: rawElement.children ? [...rawElement.children] : [],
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

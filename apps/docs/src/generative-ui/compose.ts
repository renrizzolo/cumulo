import { ApiError, GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  ActionBindingSchema,
  VisibilityConditionSchema,
  autoFixSpec,
  buildUserPrompt,
  createSpecStreamCompiler,
  formatSpecIssues,
  validateSpec,
  type Spec,
  type UIElement,
} from '@json-render/core';
import { z } from 'zod';

import { catalog } from './catalog';

export const GEMINI_DECISION_MODEL = 'gemini-decision-1';
export const DEFAULT_FAST_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_QUALITY_MODEL = 'gemini-3.5-flash-lite';

const ROUTER_TIMEOUT_MS = 4_000;
const DEFAULT_TOTAL_TIMEOUT_MS = 25_000;
const MIN_REPAIR_BUDGET_MS = 7_000;
const ALLOWED_COMPONENT_TYPES: ReadonlySet<string> = new Set(catalog.componentNames);

const actionBindingSchema = ActionBindingSchema.extend({
  params: z.record(z.string(), z.unknown()).optional(),
});

const actionMapSchema = z.record(
  z.string(),
  z.union([actionBindingSchema, z.array(actionBindingSchema)]),
);

const repeatStatePathSchema = z.union([
  z.string().min(1),
  z.object({ $item: z.string() }).strict(),
]);

const initialSpecSchema = z
  .object({
    root: z.string().min(1),
    elements: z
      .record(
        z.string(),
        z.object({
          type: z.string().min(1),
          props: z.record(z.string(), z.unknown()),
          children: z.array(z.string()).optional(),
          slots: z.record(z.string(), z.array(z.string())).optional(),
          visible: VisibilityConditionSchema.optional(),
          on: actionMapSchema.optional(),
          repeat: z
            .object({
              statePath: repeatStatePathSchema,
              key: z.string().optional(),
            })
            .optional(),
          watch: actionMapSchema.optional(),
        }),
      )
      .refine((elements) => Object.keys(elements).length <= 150),
    state: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const CUMULO_CUSTOM_RULES = [
  'You are generating a live Cumulo Design System interface. Produce polished, realistic, production-quality UIs with rich domain-specific copy, numbers, dates, names, statuses, and options tailored to the user request. Never use "Lorem ipsum" or generic placeholders like "Item 1".',
  'FORM & CARD FOOTER PLACEMENT: When a Card contains form buttons, dialog/card actions, footer links, or a save status, ALWAYS put those action elements in Card\'s named footer slot ("slots": { "footer": [...] }) and NEVER inside children (default slot). Place secondary/reset/cancel actions first and the primary CTA button last so Card.Footer aligns them cleanly at the bottom. Never put headings or form inputs in slots.footer.',
  'STRICT CATALOG COMPLIANCE: Use ONLY the 29 listed Cumulo component types and ONLY valid enum values for every prop. Valid Badge colors: "yellow", "blue", "green", "beige", "pink", "purple", "sky". Valid Avatar colors: "yellow", "blue", "green", "beige", "pink", "purple", "sky", "neutral". Valid Avatar shapes: "circle", "square", "squircle", "rounded". Valid intents: "primary", "success", "warning", "error", "info" (Alert omits "primary").',
  'HEADERS & TYPOGRAPHY SPACING: Always use the Header component (with title, optional description, level, and optional slots.actions for right-aligned buttons/badges) for page or section title/description pairs instead of wrapping Heading + Text in a Stack. Never use gap "none" or "xs" on Stack — always use at least "sm" so Cumulo\'s trimmed typography never collides.',
  'INTERACTIVE FORMS: Seed realistic default values under /state and bind every Input, Textarea, Select, Checkbox, RadioGroup, Switch, Slider, and ButtonGroup with { "$bindState": "/..." }. Wire submit buttons to { "action": "formSubmit", "params": { "formName": "..." } } or "buttonClick" with a helpful confirmation message, and wire Reset buttons to "setState" restoring default values.',
  'INTERACTIVE LISTS & APPS: For todo lists, carts, trackers, or dynamic collections, seed 3-5 realistic items in a /state array and use "repeat" on a Stack or Card container with "$item", "$bindItem", "$index", "pushState" (with "$id" and "clearStatePath"), and "removeState".',
  'TABBED VIEWS: Bind Tabs "value" to { "$bindState": "/activeTab" } and seed "/activeTab" in /state to the first tab value. There is NO TabPanel or TabContent component — render each tab panel as a Stack or Card (either as children of Tabs or as siblings) with visible: { "$state": "/activeTab", "eq": "<tabValue>" }.',
  'LAYOUT DISCIPLINE: Use Grid (2-4 columns) for KPI Metric cards and pricing tier cards. Use horizontal Stack for compact header/avatar/badge rows and inline keycap/action rows. Use vertical Stack for multi-section pages and Card for cohesive form/profile/section containers.',
  'SURGICAL EDITS: When CURRENT UI STATE is provided, output ONLY the minimal RFC 6902 JSON Patch lines needed to apply the requested change (replace, add, remove). Preserve existing element keys, slots, layout structure, and unrelated state. For color or style edits (e.g. "make the avatar yellow"), replace that element\'s props directly (e.g. /elements/<id>/props/color).',
];

const CUMULO_SYSTEM_PROMPT = catalog.prompt({
  mode: 'standalone',
  customRules: CUMULO_CUSTOM_RULES,
});

export type RouteComplexity = 'simple' | 'standard' | 'complex';
export type RouteInteraction = 'static' | 'form' | 'app';

export interface RouteDecision {
  allow: boolean;
  complexity: RouteComplexity;
  interaction: RouteInteraction;
}

export interface GenerationTarget {
  model: string;
  thinkingLevel: ThinkingLevel;
}

export interface GeminiComposeClient {
  decisions: {
    create: GoogleGenAI['decisions']['create'];
  };
  models: {
    generateContentStream: (
      params: Parameters<GoogleGenAI['models']['generateContentStream']>[0],
    ) => Promise<AsyncIterable<{ text?: string }>>;
  };
}

export type ComposeStage = 'router' | 'generate' | 'fallback' | 'repair' | 'highlight';

export interface ComposeErrorDetail {
  stage: ComposeStage;
  model?: string;
  status?: number;
  code?: string;
  elapsedMs: number;
  patchCount?: number;
  issues?: string[];
}

export class ComposeError extends Error {
  readonly detail: ComposeErrorDetail;

  constructor(message: string, detail: ComposeErrorDetail, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'ComposeError';
    this.detail = detail;
  }
}

export type ComposeStopReason = 'complete' | 'rejected' | 'empty';

export type ComposeEvent =
  | { type: 'step'; spec: Spec }
  | {
      type: 'complete';
      spec: Spec | null;
      stopReason: ComposeStopReason;
      message?: string;
      detail?: ComposeErrorDetail;
    };

export type ComposeSpec = Spec;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError');
}

function redactSecrets(text: string): string {
  return text.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[redacted-key]');
}

/**
 * Extracts a concise, user-actionable diagnostic message, HTTP status, and
 * upstream code from `@google/genai` `ApiError`s and generic errors.
 */
export function describeUpstreamError(error: unknown): {
  message: string;
  status?: number;
  code?: string;
} {
  if (error instanceof ComposeError) {
    return {
      message: error.message,
      status: error.detail.status,
      code: error.detail.code,
    };
  }

  let status: number | undefined;
  let code: string | undefined;
  let rawMessage = error instanceof Error ? error.message : String(error);

  if (error instanceof ApiError) {
    status = error.status;
  } else if (isRecord(error) && typeof error.status === 'number') {
    status = error.status;
  }

  if (error instanceof Error && error.name === 'TimeoutError') {
    return {
      message: 'Generation timed out before completing.',
      status: 504,
      code: 'TIMEOUT',
    };
  }

  // @google/genai ApiError often embeds raw JSON in error.message
  const jsonStart = rawMessage.indexOf('{');
  if (jsonStart >= 0) {
    try {
      const parsed: unknown = JSON.parse(rawMessage.slice(jsonStart));
      if (isRecord(parsed)) {
        const inner = isRecord(parsed.error) ? parsed.error : parsed;
        if (typeof inner.code === 'number' && status === undefined) {
          status = inner.code;
        }
        if (typeof inner.status === 'string') {
          code = inner.status;
        }
        if (typeof inner.message === 'string' && inner.message.trim().length > 0) {
          rawMessage = inner.message.trim();
        }
      }
    } catch {
      // Keep original message if not valid JSON
    }
  }

  const cleaned = redactSecrets(rawMessage).trim() || 'Unexpected generation error.';
  return { message: cleaned, status, code };
}

export function resolveServerClient(): GeminiComposeClient | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      // Fail fast on transient 429/503 so our own fallback runs well inside serverless timeouts
      retryOptions: {
        attempts: 1,
      },
    },
  });
}

export function parseInitialSpecResult(
  value: unknown,
): { spec: Spec; error?: never } | { spec?: never; error: string } {
  const parsed = initialSpecSchema.safeParse(value);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const path = first?.path.length ? ` at "${first.path.join('.')}"` : '';
    return { error: `${first?.message ?? 'Schema mismatch'}${path}` };
  }

  const sanitized = sanitizeSpec(parsed.data, true);
  if (!sanitized) {
    return { error: 'Root element is missing or not a valid Cumulo component.' };
  }

  const fixed = autoFixSpec(sanitized, { lossy: true }).spec;
  const validation = validateSpec(fixed);
  if (!validation.valid) {
    const firstIssue = validation.issues[0]?.message ?? 'Failed structural spec validation.';
    return { error: firstIssue };
  }

  return { spec: fixed };
}

export function parseInitialSpec(value: unknown): Spec | undefined {
  const result = parseInitialSpecResult(value);
  return 'spec' in result ? result.spec : undefined;
}

export function selectGenerationTarget(
  complexity: RouteComplexity,
  env: NodeJS.ProcessEnv = process.env,
): GenerationTarget {
  const fastModel = env.GEMINI_FAST_MODEL || DEFAULT_FAST_MODEL;
  const qualityModel = env.GEMINI_QUALITY_MODEL || DEFAULT_QUALITY_MODEL;

  if (complexity === 'complex') {
    return { model: qualityModel, thinkingLevel: ThinkingLevel.LOW };
  }
  return { model: fastModel, thinkingLevel: ThinkingLevel.MINIMAL };
}

/**
 * Evaluates intent/safety, layout complexity, and interactivity in a single
 * zero-output-token pass via `gemini-decision-1`.
 */
export async function routePromptWithDecisions(
  client: GeminiComposeClient,
  options: {
    prompt: string;
    isEdit: boolean;
    signal?: AbortSignal;
  },
): Promise<RouteDecision> {
  const defaultDecision: RouteDecision = {
    allow: true,
    complexity: options.isEdit ? 'simple' : 'standard',
    interaction: 'static',
  };

  const routerSignal = options.signal
    ? AbortSignal.any([options.signal, AbortSignal.timeout(ROUTER_TIMEOUT_MS)])
    : AbortSignal.timeout(ROUTER_TIMEOUT_MS);

  try {
    const response = await client.decisions.create(
      {
        model: GEMINI_DECISION_MODEL,
        input: JSON.stringify({
          mode: options.isEdit ? 'edit' : 'generate',
          prompt: options.prompt,
        }),
        questions: {
          is_ui_request: {
            type: 'noul',
            instructions:
              'Determine whether the user prompt is a safe, valid request to build, modify, style, or preview a user interface, component, form, card, page, table, dashboard, or widget.',
            criteria: {
              true_description:
                'Requests a UI, screen, component, widget, form, card, dashboard, table, or edit/styling change to an interface — including terse phrases like "weather card", "pricing page", "invoice", "make it yellow", or "remove reset".',
              false_description:
                'Clearly unrelated to UI generation (e.g. general trivia, math homework, essays, poems, unrelated code debugging) or requests harmful, abusive, or unsafe content.',
            },
          },
          complexity: {
            type: 'choice',
            instructions: 'Estimate the UI complexity of this request.',
            criteria: {
              simple:
                'A single compact card, simple profile/login form, or small targeted edit (changing colors, labels, sizes, or adding/removing 1-2 elements).',
              standard:
                'A multi-section form, settings view, pricing comparison, status page, data table, or moderate multi-part edit.',
              complex:
                'A rich multi-panel dashboard, interactive tabbed workspace, dynamic todo/kanban/cart app with add/remove lists, checkout flow, or major redesign.',
            },
          },
          interaction: {
            type: 'choice',
            instructions: 'Classify the primary interaction pattern needed.',
            criteria: {
              static:
                'Mostly display-oriented UI (profile card, pricing cards, KPI overview, status page, metadata summary).',
              form: 'Form or settings UI with bound inputs, selects, switches, checkboxes, sliders, and submit/reset actions.',
              app: 'Interactive stateful UI with tabs switching views, dynamic add/remove lists, filters, or live toggles.',
            },
          },
        },
      },
      { fetchOptions: { signal: routerSignal } },
    );

    const answers = response.answers;
    if (!answers) return defaultDecision;

    const uiAnswer = answers.is_ui_request;
    const rejected =
      uiAnswer?.type === 'noul' && uiAnswer.noul < 0.35 && uiAnswer.confidence >= 0.7;

    const complexityAnswer = answers.complexity;
    const complexity: RouteComplexity =
      complexityAnswer?.type === 'choice' &&
      (complexityAnswer.choice === 'simple' ||
        complexityAnswer.choice === 'standard' ||
        complexityAnswer.choice === 'complex')
        ? complexityAnswer.choice
        : defaultDecision.complexity;

    const interactionAnswer = answers.interaction;
    const interaction: RouteInteraction =
      interactionAnswer?.type === 'choice' &&
      (interactionAnswer.choice === 'static' ||
        interactionAnswer.choice === 'form' ||
        interactionAnswer.choice === 'app')
        ? interactionAnswer.choice
        : defaultDecision.interaction;

    return {
      allow: !rejected,
      complexity,
      interaction,
    };
  } catch (error) {
    if (options.signal?.aborted) {
      throw error;
    }
    console.warn('[compose] Decision router fallback:', describeUpstreamError(error).message);
    return defaultDecision;
  }
}

const TAB_PANEL_ALIASES = new Set(['TabPanel', 'TabContent', 'TabsContent', 'TabPane']);

function findTabsStatePath(elements: Record<string, unknown>): string {
  for (const raw of Object.values(elements)) {
    if (!isRecord(raw) || raw.type !== 'Tabs' || !isRecord(raw.props)) continue;
    const valueProp = raw.props.value;
    if (isRecord(valueProp) && typeof valueProp.$bindState === 'string') {
      return valueProp.$bindState;
    }
    if (isRecord(valueProp) && typeof valueProp.$state === 'string') {
      return valueProp.$state;
    }
  }
  return '/activeTab';
}

function sanitizeElement(raw: unknown, tabsStatePath: string): UIElement | null {
  if (!isRecord(raw) || typeof raw.type !== 'string') {
    return null;
  }

  const isTabPanelAlias = TAB_PANEL_ALIASES.has(raw.type);
  const resolvedType = isTabPanelAlias ? 'Stack' : raw.type;
  let inferredTabVisible: { $state: string; eq: string } | undefined;

  if (isTabPanelAlias && isRecord(raw.props)) {
    const tabValue =
      typeof raw.props.value === 'string'
        ? raw.props.value
        : typeof raw.props.tab === 'string'
          ? raw.props.tab
          : typeof raw.props.id === 'string'
            ? raw.props.id
            : undefined;
    if (tabValue) {
      inferredTabVisible = { $state: tabsStatePath, eq: tabValue };
    }
  }

  if (!ALLOWED_COMPONENT_TYPES.has(resolvedType)) {
    return null;
  }

  const props: Record<string, unknown> = isTabPanelAlias
    ? { direction: 'vertical', gap: 'md' }
    : isRecord(raw.props)
      ? { ...raw.props }
      : {};
  if (
    resolvedType === 'Stack' &&
    (props.gap === 'none' || props.gap === 'xs' || props.gap === '2xs')
  ) {
    props.gap = 'sm';
  }
  const children = Array.isArray(raw.children)
    ? raw.children.filter((id): id is string => typeof id === 'string')
    : [];

  const element: UIElement = {
    type: resolvedType,
    props,
    children,
  };

  if (isRecord(raw.slots)) {
    const cleanSlots: Record<string, string[]> = {};
    for (const [slotName, slotIds] of Object.entries(raw.slots)) {
      if (slotName === 'default' || !Array.isArray(slotIds)) continue;
      cleanSlots[slotName] = slotIds.filter((id): id is string => typeof id === 'string');
    }
    if (Object.keys(cleanSlots).length > 0) {
      element.slots = cleanSlots;
    }
  }

  if (raw.visible !== undefined) {
    const parsedVisible = VisibilityConditionSchema.safeParse(raw.visible);
    if (parsedVisible.success) {
      element.visible = parsedVisible.data;
    }
  } else if (inferredTabVisible) {
    element.visible = inferredTabVisible;
  }

  if (raw.on !== undefined) {
    const parsedOn = actionMapSchema.safeParse(raw.on);
    if (parsedOn.success) {
      element.on = parsedOn.data;
    }
  }

  if (isRecord(raw.repeat)) {
    const parsedStatePath = repeatStatePathSchema.safeParse(raw.repeat.statePath);
    if (parsedStatePath.success) {
      const statePath = parsedStatePath.data;
      if (element.type === 'Table') {
        const currentRows = element.props.rows;
        const isEmptyRows =
          currentRows === undefined ||
          currentRows === null ||
          (Array.isArray(currentRows) && currentRows.length === 0);
        if (isEmptyRows && typeof statePath === 'string') {
          element.props.rows = { $state: statePath };
        }
        element.children = [];
      } else if (element.type === 'List' || element.type === 'DescriptionList') {
        const currentItems = element.props.items;
        const isEmptyItems =
          currentItems === undefined ||
          currentItems === null ||
          (Array.isArray(currentItems) && currentItems.length === 0);
        if (isEmptyItems && typeof statePath === 'string') {
          element.props.items = { $state: statePath };
        }
        element.children = [];
      } else {
        element.repeat = {
          statePath,
          ...(typeof raw.repeat.key === 'string' ? { key: raw.repeat.key } : {}),
        };
      }
    }
  }

  if (raw.watch !== undefined) {
    const parsedWatch = actionMapSchema.safeParse(raw.watch);
    if (parsedWatch.success) {
      element.watch = parsedWatch.data;
    }
  }

  return element;
}

function sanitizeSpec(raw: unknown, pruneMissingChildren: boolean): Spec | null {
  if (!isRecord(raw) || typeof raw.root !== 'string' || !raw.root || !isRecord(raw.elements)) {
    return null;
  }

  const tabsStatePath = findTabsStatePath(raw.elements);
  const cleanElements: Record<string, UIElement> = {};
  for (const [id, value] of Object.entries(raw.elements)) {
    const sanitized = sanitizeElement(value, tabsStatePath);
    if (sanitized) {
      cleanElements[id] = sanitized;
    }
  }

  if (!cleanElements[raw.root]) {
    return null;
  }

  if (pruneMissingChildren) {
    for (const element of Object.values(cleanElements)) {
      if (element.children) {
        element.children = element.children.filter((childId) =>
          Object.hasOwn(cleanElements, childId),
        );
      }
      if (element.slots) {
        for (const [slotName, slotIds] of Object.entries(element.slots)) {
          element.slots[slotName] = slotIds.filter((childId) =>
            Object.hasOwn(cleanElements, childId),
          );
        }
      }
      if (element.repeat && (!element.children || element.children.length === 0)) {
        delete element.repeat;
      }
    }
  }

  const spec: Spec = {
    root: raw.root,
    elements: cleanElements,
    ...(isRecord(raw.state) ? { state: structuredClone(raw.state) } : {}),
  };

  return spec;
}

/**
 * Fallback parser when a model outputs a single complete JSON spec object
 * instead of line-delimited JSON Patch operations.
 */
function tryParseFullSpecJson(rawText: string): unknown {
  const stripped = rawText
    .trim()
    .replace(/^```(?:json|jsonl)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!stripped.startsWith('{') || !stripped.endsWith('}')) return null;
  try {
    const parsed: unknown = JSON.parse(stripped);
    if (isRecord(parsed) && typeof parsed.root === 'string' && isRecord(parsed.elements)) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

function buildGenerationPrompt(
  prompt: string,
  interaction: RouteInteraction,
  initialSpec?: Spec,
): string {
  if (initialSpec) {
    return buildUserPrompt({
      prompt,
      currentSpec: initialSpec,
      serializer: (spec) => JSON.stringify(spec),
    });
  }

  const hint =
    interaction === 'app'
      ? '\n\nGuidance: Include interactive /state with realistic seeded data, two-way bindings ($bindState / $bindItem), and working controls (Tabs with visible panels, or repeat + pushState/removeState where appropriate).'
      : interaction === 'form'
        ? '\n\nGuidance: Seed realistic default form values in /state with $bindState bindings, and put Save/Submit/Reset action buttons in Card slots.footer.'
        : '\n\nGuidance: Include rich, realistic domain data and strong visual hierarchy using Cumulo layout and display components.';

  return buildUserPrompt({
    prompt: `${prompt}${hint}`,
  });
}

async function* streamPatchesIntoCompiler(options: {
  client: GeminiComposeClient;
  target: GenerationTarget;
  contents: string;
  compiler: ReturnType<typeof createSpecStreamCompiler<Spec>>;
  signal: AbortSignal;
  stage: ComposeStage;
  startedAt: number;
  rawTextRef: { value: string };
}): AsyncGenerator<Spec> {
  let response: AsyncIterable<{ text?: string }>;
  try {
    response = await options.client.models.generateContentStream({
      model: options.target.model,
      contents: options.contents,
      config: {
        systemInstruction: CUMULO_SYSTEM_PROMPT,
        thinkingConfig: {
          thinkingLevel: options.target.thinkingLevel,
        },
        maxOutputTokens: 16_384,
        abortSignal: options.signal,
      },
    });
  } catch (error) {
    const info = describeUpstreamError(error);
    throw new ComposeError(
      info.message,
      {
        stage: options.stage,
        model: options.target.model,
        status: info.status,
        code: info.code,
        elapsedMs: Date.now() - options.startedAt,
      },
      { cause: error },
    );
  }

  try {
    for await (const chunk of response) {
      const text = chunk.text;
      if (!text) continue;
      options.rawTextRef.value += text;

      const { result, newPatches } = options.compiler.push(text);
      if (newPatches.length > 0) {
        const preview = sanitizeSpec(result, false);
        if (preview) {
          yield preview;
        }
      }
    }
  } catch (error) {
    const info = describeUpstreamError(error);
    throw new ComposeError(
      info.message,
      {
        stage: options.stage,
        model: options.target.model,
        status: info.status,
        code: info.code,
        elapsedMs: Date.now() - options.startedAt,
        patchCount: options.compiler.getPatches().length,
      },
      { cause: error },
    );
  }
}

export async function* composeCumuloUi(options: {
  prompt: string;
  initialSpec?: Spec;
  client: GeminiComposeClient;
  signal?: AbortSignal;
  timeoutMs?: number;
}): AsyncGenerator<ComposeEvent> {
  const startedAt = Date.now();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TOTAL_TIMEOUT_MS;
  const deadlineAt = startedAt + timeoutMs;
  const signal = options.signal ?? AbortSignal.timeout(timeoutMs);
  const isEdit = Boolean(options.initialSpec);

  const decision = await routePromptWithDecisions(options.client, {
    prompt: options.prompt,
    isEdit,
    signal,
  });

  if (!decision.allow) {
    yield {
      type: 'complete',
      spec: null,
      stopReason: 'rejected',
      message:
        'Please describe a user interface, component, form, dashboard, or layout change to generate.',
      detail: {
        stage: 'router',
        model: GEMINI_DECISION_MODEL,
        elapsedMs: Date.now() - startedAt,
      },
    };
    return;
  }

  const target = selectGenerationTarget(decision.complexity);
  const fallbackModel = process.env.GEMINI_FAST_MODEL || DEFAULT_FAST_MODEL;
  const userPrompt = buildGenerationPrompt(
    options.prompt,
    decision.interaction,
    options.initialSpec,
  );

  let activeModel = target.model;
  let compiler = createSpecStreamCompiler<Spec>(
    options.initialSpec ? structuredClone(options.initialSpec) : undefined,
  );
  const rawTextRef = { value: '' };

  try {
    for await (const partialSpec of streamPatchesIntoCompiler({
      client: options.client,
      target,
      contents: userPrompt,
      compiler,
      signal,
      stage: 'generate',
      startedAt,
      rawTextRef,
    })) {
      yield { type: 'step', spec: partialSpec };
    }
  } catch (error) {
    const canFallback =
      target.model !== fallbackModel &&
      !signal.aborted &&
      !isAbortError(error) &&
      deadlineAt - Date.now() >= MIN_REPAIR_BUDGET_MS;

    if (!canFallback) {
      throw error;
    }

    console.warn(
      `[compose] Primary model ${target.model} failed (${describeUpstreamError(error).message}); falling back to ${fallbackModel}`,
    );

    activeModel = fallbackModel;
    compiler = createSpecStreamCompiler<Spec>(
      options.initialSpec ? structuredClone(options.initialSpec) : undefined,
    );
    rawTextRef.value = '';

    for await (const partialSpec of streamPatchesIntoCompiler({
      client: options.client,
      target: { model: fallbackModel, thinkingLevel: ThinkingLevel.LOW },
      contents: userPrompt,
      compiler,
      signal,
      stage: 'fallback',
      startedAt,
      rawTextRef,
    })) {
      yield { type: 'step', spec: partialSpec };
    }
  }

  let rawResult: unknown = compiler.getResult();
  let patchCount = compiler.getPatches().length;

  if (patchCount === 0 && !isEdit) {
    const parsedFull = tryParseFullSpecJson(rawTextRef.value);
    if (parsedFull) {
      rawResult = parsedFull;
    }
  }

  // First try non-lossy fix; if only dangling child refs remain, try lossy pruning
  // before spending time on a second model roundtrip.
  const rawCandidate = sanitizeSpec(rawResult, false);
  const strictFixed = rawCandidate ? autoFixSpec(rawCandidate, { lossy: false }).spec : null;
  const strictValidation = strictFixed ? validateSpec(strictFixed) : null;

  let finalCandidate: Spec | null = null;
  let finalValidation = strictValidation;

  if (strictFixed && strictValidation?.valid) {
    finalCandidate = strictFixed;
  } else {
    const prunedCandidate = sanitizeSpec(rawResult, true);
    const lossyFixed = prunedCandidate ? autoFixSpec(prunedCandidate, { lossy: true }).spec : null;
    const lossyValidation = lossyFixed ? validateSpec(lossyFixed) : null;
    if (lossyFixed && lossyValidation?.valid) {
      finalCandidate = lossyFixed;
      finalValidation = lossyValidation;
    }
  }

  const needsRepair =
    !finalCandidate && !signal.aborted && deadlineAt - Date.now() >= MIN_REPAIR_BUDGET_MS;

  if (needsRepair) {
    const issueMessages = strictValidation?.issues.map((issue) => issue.message) ?? [];
    const repairPrompt =
      strictFixed && strictValidation && !strictValidation.valid
        ? buildUserPrompt({
            prompt: `Fix these validation issues while preserving the requested UI (${options.prompt}):\n${formatSpecIssues(strictValidation.issues)}`,
            currentSpec: strictFixed,
            serializer: (spec) => JSON.stringify(spec),
          })
        : `${userPrompt}\n\nIMPORTANT: Output ONLY raw RFC 6902 JSONL patch lines starting with {"op":...} (no markdown fences, no commentary).`;

    const repairCompiler = createSpecStreamCompiler<Spec>(
      strictFixed
        ? structuredClone(strictFixed)
        : options.initialSpec
          ? structuredClone(options.initialSpec)
          : undefined,
    );
    const repairRawTextRef = { value: '' };
    const repairTarget: GenerationTarget = {
      model: fallbackModel,
      thinkingLevel: ThinkingLevel.LOW,
    };
    activeModel = repairTarget.model;

    for await (const partialSpec of streamPatchesIntoCompiler({
      client: options.client,
      target: repairTarget,
      contents: repairPrompt,
      compiler: repairCompiler,
      signal,
      stage: 'repair',
      startedAt,
      rawTextRef: repairRawTextRef,
    })) {
      yield { type: 'step', spec: partialSpec };
    }

    let repairedRaw: unknown = repairCompiler.getResult();
    patchCount += repairCompiler.getPatches().length;
    if (repairCompiler.getPatches().length === 0 && !isEdit) {
      const parsedFull = tryParseFullSpecJson(repairRawTextRef.value);
      if (parsedFull) {
        repairedRaw = parsedFull;
      }
    }

    const prunedRepair = sanitizeSpec(repairedRaw, true);
    const fixedRepair = prunedRepair ? autoFixSpec(prunedRepair, { lossy: true }).spec : null;
    const repairValidation = fixedRepair ? validateSpec(fixedRepair) : null;

    if (fixedRepair && repairValidation?.valid) {
      finalCandidate = fixedRepair;
      finalValidation = repairValidation;
    } else {
      finalValidation = repairValidation ?? strictValidation;
      if (issueMessages.length > 0 && !finalValidation) {
        finalValidation = strictValidation;
      }
    }
  }

  if (finalCandidate) {
    yield {
      type: 'complete',
      spec: finalCandidate,
      stopReason: 'complete',
    };
    return;
  }

  const issues = finalValidation?.issues.map((issue) => issue.message) ?? [];
  const diagnosticMessage =
    issues.length > 0
      ? `Generated UI failed validation (${issues[0]}).`
      : patchCount === 0
        ? `Model (${activeModel}) returned no valid UI patches.`
        : `Unable to assemble a valid Cumulo UI from ${patchCount} patches.`;

  yield {
    type: 'complete',
    spec: null,
    stopReason: 'empty',
    message: diagnosticMessage,
    detail: {
      stage: needsRepair ? 'repair' : 'generate',
      model: activeModel,
      elapsedMs: Date.now() - startedAt,
      patchCount,
      ...(issues.length > 0 ? { issues } : {}),
    },
  };
}

import {
  createGoogleGenerativeAI,
  type GoogleGenerativeAIProvider,
  type GoogleLanguageModelOptions,
} from '@ai-sdk/google';
import { buildUserPrompt, type Spec } from '@json-render/core';
import { APICallError, experimental_decide, streamText } from 'ai';

import { DOCS_ICON_NAMES } from '../iconNames';
import {
  avatarColorSchema,
  avatarShapeSchema,
  badgeColorSchema,
  catalog,
  flexAlignSchema,
  flexDirectionSchema,
  flexJustifySchema,
  intentSchema,
} from './catalog';

export const GEMINI_DECISION_MODEL = 'gemini-decision-1';
export const DEFAULT_FAST_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_QUALITY_MODEL = 'gemini-3.5-flash-lite';

const ROUTER_TIMEOUT_MS = 4_000;

const quotedList = (values: readonly string[]): string => values.map((v) => `"${v}"`).join(', ');

const CUMULO_CUSTOM_RULES = [
  'You are generating a live Cumulo Design System interface. Produce polished, realistic, production-quality UIs with rich domain-specific copy, numbers, dates, names, statuses, and options tailored to the user request. Never use "Lorem ipsum" or generic placeholders like "Item 1".',
  'FORM & CARD FOOTER PLACEMENT: When a Card contains form buttons, dialog/card actions, footer links, or a save status, ALWAYS put those action elements in Card\'s named footer slot ("slots": { "footer": [...] }) and NEVER inside children (default slot). Place secondary/reset/cancel actions first and the primary CTA button last so Card.Footer aligns them cleanly at the bottom. Never put headings or form inputs in slots.footer.',
  `STRICT CATALOG COMPLIANCE: Use ONLY the ${catalog.componentNames.length} listed Cumulo component types — NEVER invent wrapper components like TabPanel, TabContent, GridItem, VStack, HStack, or Card.Root. Put all component properties inside "props": { ... } (never at the element root), and wire every element you add under /elements into its parent's "children" or "slots" so nothing is orphaned. Use ONLY exact enum values: Badge colors (${quotedList(badgeColorSchema.options)}), Avatar colors (${quotedList(avatarColorSchema.options)}), Avatar shapes (${quotedList(avatarShapeSchema.options)}), intents (${quotedList(intentSchema.options)}; Alert omits "primary"), Stack/Surface direction (${quotedList(flexDirectionSchema.options)}), align (${quotedList(flexAlignSchema.options)}), and justify (${quotedList(flexJustifySchema.options)}).`,
  `ICONS: Use context-specific icons purposefully to improve scannability — e.g. leading icon on search/email/password Inputs, action icons on primary Buttons and Menu items, domain icons on Metric cards and DescriptionList items, "check" on pricing/feature Lists, or standalone Icon elements inside Stack/Card/Surface/Tooltip. Use ONLY exact registered icon names: ${quotedList(DOCS_ICON_NAMES)}.`,
  'HEADERS & TYPOGRAPHY SPACING: Always use the Header component (with title, optional description, level, and optional slots.actions for right-aligned buttons/badges) for page or section title/description pairs instead of wrapping Heading + Text in a Stack. Never use gap "none" or "xs" on Stack or Surface — always use at least "sm" so Cumulo\'s trimmed typography never collides.',
  'INTERACTIVE FORMS: Seed realistic default values under /state and bind every Input, Textarea, Select, Checkbox, RadioGroup, Switch, Slider, and ButtonGroup with { "$bindState": "/..." }. Wire submit buttons to { "action": "formSubmit", "params": { "formName": "..." } } or "buttonClick" with a helpful confirmation message, and wire Reset buttons to "setState" restoring default values.',
  'INTERACTIVE LISTS & APPS: For todo lists, carts, trackers, or dynamic collections, seed 3-5 realistic items in a /state array and ALWAYS put "repeat": { "statePath": "/..." } on the parent Stack, Grid, or Card container before using "$item", "$bindItem", or "$index" on any child. NEVER use "$item" or "$bindItem" without a "repeat" on an ancestor element — orphaned "$item" bindings resolve to undefined and render empty components.',
  'TABLE & LIST DATA: Table, List, and DescriptionList are LEAF components ("children": []). NEVER put "repeat" or child elements on Table, List, or DescriptionList. For Table, pass realistic string[][] directly in props.rows OR bind props.rows to { "$state": "/orders" } where /orders in /state is string[][]. For List, pass string[] in props.items (or { "$state": "/..." }). For DescriptionList, pass Array<{ term, description }> in props.items.',
  'TABBED VIEWS: Bind Tabs "value" to { "$bindState": "/activeTab" } and seed "/activeTab" in /state to the first tab value. Tabs natively supports orientation ("horizontal" | "vertical") and variant ("line" | "pill" | "bordered"). Put tab panel Stack or Card elements (each with visible: { "$state": "/activeTab", "eq": "<tabValue>" }) inside Tabs\'s "children" ONLY — NEVER also list those panel IDs inside a sibling Stack or container (otherwise the active panel renders twice). For vertical tabs, Tabs children automatically render beside the vertical tab list. There is no TabPanel component.',
  'CAROUSELS: Use Carousel for swipeable galleries, featured card rails, or step-by-step highlights. Pass children directly (each child is wrapped automatically in Carousel.Slide — there is no CarouselSlide component). Configure label (accessible region name), slidesPerView (1 | 2 | 3 | "auto"), loop (default true), gap ("none" | "xs" | "sm" | "md" | "lg"), showControls (default true), and showIndicators (default true).',
  'LAYOUT, PANELS & FLEX DISTRIBUTION: Stack, Surface, and Panel use Cumulo flex direction values ("row" | "column", plus "row-reverse" | "column-reverse" on Stack/Surface; NEVER CSS aliases like "flex-start" or "space-between"). Panel, Stack, Card, Grid, and Surface support Cumulo "flex" (1 | "auto" | "initial" | "none"). Use Panel (with edge dividers like "bottom", "right", "left", "all", and scrollbar "thin") for split-pane workspaces, sidebars, and toolbars instead of nesting Cards everywhere — IMPORTANT: Panel has NO gap between children, so only put child Panels directly inside a Panel (for flush dividers) or wrap content children in a single Stack with gap ("sm" | "md" | "lg"). For vertical page/section layouts without split panes, use Stack (direction: "column", gap: "lg") as the root. Use flex: 1 on primary expanding panes or equal-width horizontal siblings (with wrap: "nowrap" on row Stack or direction: "row" on Panel) and flex: "none" on fixed headers/sidebars. Use Surface (with level 0/1/2 and bordered: false for borderless tinted insets) for recessed callouts or highlighted blocks, Grid (2-4 columns; put children directly in Grid with no GridItem wrapper) for KPI Metric cards and pricing tiers, and Flow for article prose. Do NOT wrap the root UI in an extra outer padded container.',
  `BADGES, TAGS & PER-ITEM VARIATIONS: For static skill, tag, or category badge rows (3-8 items), ALWAYS emit distinct static Badge child elements directly with literal text and varied Cumulo palette colors (${quotedList(badgeColorSchema.options)}, omitting intent/variant) — do NOT use "repeat" or "$item" for static badge lists. For interactive removable tags or selectable filter chips (single or multiple selection), use TagGroup with items[] ({ label, value, color?, icon?, removable? }), selectionMode ("none" | "single" | "multiple"), size ("xs" | "sm" | "md"), variant ("primary" | "secondary" | "outline"), optional label, and { "$bindState": "/..." } on value. Only use "repeat" + { "$item": "label" } / { "$item": "color" } when a Badge list is dynamically editable via pushState/removeState, and ALWAYS set "repeat": { "statePath": "/..." } on the parent Stack.`,
  'OVERLAYS & LOADING STATES: Use Tooltip for hover/focus hints (either with triggerLabel or wrapping a child element like a Badge/Button/Kbd), Popover for rich click-triggered overlays, Dialog for modals or slide-over sheets (placement: "center" | "bottom" | "left" | "right" with optional slots.footer), Menu for dropdown action menus with shortcuts, destructive items, and nested submenus (up to 2 levels via optional children arrays on items), Code for inline monospace tokens/commands, Skeleton for loading placeholders, and Shimmer to wrap loading content with a sweeping shimmer overlay.',
  'SURGICAL EDITS: When CURRENT UI STATE is provided, carefully inspect the element keys, children, slots, and props before outputting RFC 6902 JSON Patch lines. Always patch the EXACT element and EXACT prop requested — e.g. patch /elements/<stackId>/props/direction to "row" or "column" on Stack/Panel/Surface (never change align/justify instead of direction), patch /elements/<tabsId>/props/orientation to "vertical" or "horizontal" on Tabs/RadioGroup/ButtonGroup, or patch variant/size/color/flex directly. Preserve unrelated elements, slots, and state. IMPORTANT — per-item variations on repeated elements: if a parent uses "repeat" over a string array or shares one static prop (like color) across repeated children and the user asks for different/independent values per item (e.g. different badge colors), NEVER just change the shared color to another single color — instead EITHER replace the /state array with objects containing per-item fields (e.g. { "label": "...", "color": "blue" }) and bind the child props with { "$item": "label" } and { "$item": "color" } (removing intent/variant if set), OR remove "repeat" and replace the parent\'s children with individual elements each having its own distinct props.',
];

export const CUMULO_SYSTEM_PROMPT = catalog.prompt({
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
  thinkingLevel: NonNullable<
    NonNullable<GoogleLanguageModelOptions['thinkingConfig']>['thinkingLevel']
  >;
}

export function resolveGoogleProvider(
  env: NodeJS.ProcessEnv = process.env,
): GoogleGenerativeAIProvider | null {
  const apiKey = env.GEMINI_API_KEY || env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) return null;
  return createGoogleGenerativeAI({ apiKey });
}

export function selectGenerationTarget(
  complexity: RouteComplexity,
  env: NodeJS.ProcessEnv = process.env,
  isEdit = false,
): GenerationTarget {
  const fastModel = env.GEMINI_FAST_MODEL || DEFAULT_FAST_MODEL;
  const qualityModel = env.GEMINI_QUALITY_MODEL || DEFAULT_QUALITY_MODEL;

  if (isEdit) {
    return { model: complexity === 'complex' ? qualityModel : fastModel, thinkingLevel: 'medium' };
  }
  if (complexity === 'complex') {
    return { model: qualityModel, thinkingLevel: 'low' };
  }
  return { model: fastModel, thinkingLevel: 'minimal' };
}

export function formatErrorMessage(error: unknown): { message: string; status: number } {
  if (APICallError.isInstance(error)) {
    const cleaned = error.message.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[redacted-key]');
    return { message: cleaned, status: error.statusCode ?? 502 };
  }
  if (error instanceof Error && error.name === 'TimeoutError') {
    return { message: 'Generation timed out before completing.', status: 504 };
  }
  const raw = error instanceof Error ? error.message : String(error);
  return {
    message:
      raw.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[redacted-key]') || 'Unexpected generation error.',
    status: 500,
  };
}

/**
 * Evaluates intent/safety, layout complexity, and interactivity in a single
 * zero-output-token pass via `gemini-decision-1` using AI SDK `experimental_decide`.
 */
export async function routePrompt(
  google: GoogleGenerativeAIProvider,
  options: {
    prompt: string;
    isEdit: boolean;
    signal?: AbortSignal;
  },
): Promise<RouteDecision> {
  const fallback: RouteDecision = {
    allow: true,
    complexity: options.isEdit ? 'simple' : 'standard',
    interaction: 'static',
  };

  const abortSignal = options.signal
    ? AbortSignal.any([options.signal, AbortSignal.timeout(ROUTER_TIMEOUT_MS)])
    : AbortSignal.timeout(ROUTER_TIMEOUT_MS);

  try {
    const { answers } = await experimental_decide({
      model: google.decisionModel(GEMINI_DECISION_MODEL),
      state: { mode: options.isEdit ? 'edit' : 'generate', prompt: options.prompt },
      questions: {
        is_ui_request: {
          type: 'boolean',
          instructions:
            'Determine whether the prompt is a safe, valid request to build, modify, style, or preview a user interface, component, form, card, page, table, dashboard, or widget.',
          criteria: {
            true: 'Requests a UI, screen, component, widget, form, card, dashboard, table, or edit/styling change to an interface — including terse phrases like "weather card", "pricing page", "invoice", "make it yellow", or "remove reset".',
            false:
              'Clearly unrelated to UI generation (e.g. trivia, math homework, essays, poems, unrelated code debugging) or requests harmful, abusive, or unsafe content.',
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
      maxRetries: 0,
      abortSignal,
    });

    const isUiProbability = answers.is_ui_request.probability;
    const confidence = Math.max(isUiProbability, 1 - isUiProbability);
    const rejected = isUiProbability < 0.35 && confidence >= 0.7;

    return {
      allow: !rejected,
      complexity: answers.complexity.choice,
      interaction: answers.interaction.choice,
    };
  } catch (error) {
    if (options.signal?.aborted) throw error;
    console.warn('[compose] Decision router fallback:', formatErrorMessage(error).message);
    return fallback;
  }
}

export function buildComposePrompt(
  prompt: string,
  interaction: RouteInteraction,
  currentSpec?: Spec,
): string {
  if (currentSpec) {
    const editPrompt = buildUserPrompt({
      prompt,
      currentSpec,
    });
    const hasRepeat = Object.values(currentSpec.elements).some((el) => Boolean(el.repeat));
    if (!hasRepeat) return editPrompt;
    return `${editPrompt}\n\nNote: If the user asks for independent or different colors/styles across items currently rendered via "repeat", either update the /state array to objects with per-item fields and bind them via {"$item": "..."} (removing conflicting intent/variant props), or remove "repeat" and replace children with individual elements.`;
  }

  const hint =
    interaction === 'app'
      ? '\n\nGuidance: Include interactive /state with realistic seeded data, two-way bindings ($bindState / $bindItem), and working controls (Tabs with visible panels, or repeat + pushState/removeState where appropriate).'
      : interaction === 'form'
        ? '\n\nGuidance: Seed realistic default form values in /state with $bindState bindings, and put Save/Submit/Reset action buttons in Card slots.footer.'
        : '\n\nGuidance: Include rich, realistic domain data and strong visual hierarchy using Cumulo layout and display components.';

  return buildUserPrompt({ prompt: `${prompt}${hint}` });
}

export type ComposeStreamOutcome =
  | { rejected: true; message: string }
  | {
      rejected: false;
      target: GenerationTarget;
      toTextStreamResponse: (init?: ResponseInit) => Response;
    };

export async function createComposeStream(options: {
  google: GoogleGenerativeAIProvider;
  prompt: string;
  currentSpec?: Spec;
  signal?: AbortSignal;
}): Promise<ComposeStreamOutcome> {
  const isEdit = Boolean(options.currentSpec);
  const decision = await routePrompt(options.google, {
    prompt: options.prompt,
    isEdit,
    signal: options.signal,
  });

  if (!decision.allow) {
    return {
      rejected: true,
      message:
        'Please describe a user interface, component, form, dashboard, or layout change to generate.',
    };
  }

  const target = selectGenerationTarget(decision.complexity, process.env, isEdit);
  const prompt = buildComposePrompt(options.prompt, decision.interaction, options.currentSpec);

  const googleOptions: GoogleLanguageModelOptions = {
    thinkingConfig: {
      thinkingLevel: target.thinkingLevel,
    },
  };

  const result = streamText({
    model: options.google(target.model),
    system: CUMULO_SYSTEM_PROMPT,
    prompt,
    maxRetries: 0,
    abortSignal: options.signal,
    providerOptions: {
      google: googleOptions,
    },
    onError: ({ error }) => {
      console.error('[compose]', target.model, formatErrorMessage(error).message);
    },
  });

  return {
    rejected: false,
    target,
    toTextStreamResponse: (init?: ResponseInit): Response => result.toTextStreamResponse(init),
  };
}

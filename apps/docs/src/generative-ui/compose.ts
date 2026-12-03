import { GoogleGenAI } from '@google/genai';
import {
  ActionBindingSchema,
  VisibilityConditionSchema,
  experimental_composeSpec,
  experimental_createEvaluator,
  validateSpec,
  type Experimental_ChoiceQuestion,
  type Experimental_CompositionEvaluation,
  type Experimental_CompositionEvaluator,
  type Experimental_CompositionEvent,
  type Spec,
} from '@json-render/core';
import { z } from 'zod';

import { MAX_ELEMENTS, buildCandidates, platformState } from './candidates';
import { catalog } from './catalog';

const GEMINI_DECISION_MODEL = 'gemini-decision-1';

const actionBindingSchema = ActionBindingSchema.extend({
  params: z.record(z.string(), z.unknown()).optional(),
});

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
          on: z
            .record(z.string(), z.union([actionBindingSchema, z.array(actionBindingSchema)]))
            .optional(),
        }),
      )
      .refine((elements) => Object.keys(elements).length <= 100),
    state: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export interface DecisionsClient {
  decisions: {
    create: GoogleGenAI['decisions']['create'];
  };
}

interface SanitizedQuestionSet {
  questions: Record<string, Experimental_ChoiceQuestion>;
  questionKeyMap: Map<string, string>;
  reverseChoiceMaps: Map<string, Map<string, string>>;
}

function sanitizeKey(raw: string, used: Set<string>): string {
  const base = raw.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 60) || 'opt';
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let suffix = 1;
  while (used.has(`${base}_${suffix}`)) {
    suffix += 1;
  }
  const unique = `${base}_${suffix}`;
  used.add(unique);
  return unique;
}

/**
 * Gemini Decisions API question and option keys must match `[A-Za-z0-9_-]{1,64}`.
 * `@json-render/core` emits criteria keys containing colons (e.g. `use:card`,
 * `node_0:default`, `remove:node_2`), so we map them reversibly per request.
 */
function sanitizeQuestionsForGemini(
  questions: Record<string, Experimental_ChoiceQuestion>,
): SanitizedQuestionSet {
  const sanitizedQuestions: Record<string, Experimental_ChoiceQuestion> = {};
  const usedQuestionKeys = new Set<string>();
  const questionKeyMap = new Map<string, string>();
  const reverseChoiceMaps = new Map<string, Map<string, string>>();

  for (const [questionKey, question] of Object.entries(questions)) {
    const safeQuestionKey = sanitizeKey(questionKey, usedQuestionKeys);
    const usedOptionKeys = new Set<string>();
    const reverseMap = new Map<string, string>();
    const sanitizedCriteria: Record<string, string> = {};

    for (const [optionKey, description] of Object.entries(question.criteria)) {
      const safeOptionKey = sanitizeKey(optionKey, usedOptionKeys);
      sanitizedCriteria[safeOptionKey] = description;
      reverseMap.set(safeOptionKey, optionKey);
    }

    sanitizedQuestions[safeQuestionKey] = {
      type: 'choice',
      instructions: question.instructions.trim() || 'Select the best matching option.',
      criteria: sanitizedCriteria,
    };
    questionKeyMap.set(questionKey, safeQuestionKey);
    reverseChoiceMaps.set(questionKey, reverseMap);
  }

  return { questions: sanitizedQuestions, questionKeyMap, reverseChoiceMaps };
}

export function createGeminiDecisionEvaluator(
  apiKey: string,
  client?: DecisionsClient,
): Experimental_CompositionEvaluator {
  const ai: DecisionsClient =
    client ??
    new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
    });

  return async ({ state, questions, signal }): Promise<Experimental_CompositionEvaluation> => {
    const {
      questions: safeQuestions,
      questionKeyMap,
      reverseChoiceMaps,
    } = sanitizeQuestionsForGemini(questions);

    const response = await ai.decisions.create(
      {
        model: GEMINI_DECISION_MODEL,
        input: JSON.stringify(state, null, 2),
        questions: safeQuestions,
      },
      {
        fetchOptions: { signal },
      },
    );

    if (!response.answers) {
      throw new Error('Decision model response is missing answers.');
    }

    const answers: Experimental_CompositionEvaluation['answers'] = {};
    for (const [key, question] of Object.entries(questions)) {
      const safeKey = questionKeyMap.get(key) ?? key;
      const answer = response.answers[safeKey];
      const reverseMap = reverseChoiceMaps.get(key);
      if (!answer || answer.type !== 'choice') {
        throw new Error(`Missing choice answer for "${key}".`);
      }
      const originalChoice = reverseMap?.get(answer.choice);
      if (!originalChoice || !Object.hasOwn(question.criteria, originalChoice)) {
        throw new Error(`Unexpected choice "${answer.choice}" for "${key}".`);
      }
      answers[key] = {
        choice: originalChoice,
        confidence: answer.confidence,
      };
    }

    const inputTokens = response.usage?.total_input_tokens;
    return {
      answers,
      ...(typeof inputTokens === 'number' ? { usage: { inputTokens } } : {}),
    };
  };
}

export function resolveServerEvaluator(): Experimental_CompositionEvaluator | null {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    return createGeminiDecisionEvaluator(geminiKey);
  }

  const gatewayKey = process.env.JEV_AI_GATEWAY_API_KEY || process.env.AI_GATEWAY_API_KEY;
  if (gatewayKey) {
    return experimental_createEvaluator({
      model: 'typesafe-ai/jev',
      apiKey: gatewayKey,
    });
  }

  return null;
}

export type ComposeSpec = Spec;

export function parseInitialSpec(value: unknown): Spec | undefined {
  const parsed = initialSpecSchema.safeParse(value);
  if (!parsed.success) return undefined;
  return validateSpec(parsed.data).valid ? parsed.data : undefined;
}

function buildElementDescriptions(initialSpec?: Spec): Record<string, string> | undefined {
  if (!initialSpec) return undefined;
  const entries: Array<[string, string]> = [];
  for (const [id, element] of Object.entries(initialSpec.elements)) {
    const labels: string[] = [];
    for (const key of [
      'title',
      'text',
      'label',
      'name',
      'direction',
      'size',
      'color',
      'shape',
      'intent',
      'variant',
    ]) {
      const propVal = element.props[key];
      if (typeof propVal === 'string') {
        labels.push(`${key}: ${JSON.stringify(propVal)}`);
      }
    }
    if (labels.length > 0) {
      entries.push([id, [element.type, ...labels].join('; ')]);
    }
  }
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

export function composeCumuloUi(options: {
  prompt: string;
  initialSpec?: Spec;
  evaluate: Experimental_CompositionEvaluator;
  signal?: AbortSignal;
}): AsyncGenerator<Experimental_CompositionEvent> {
  return experimental_composeSpec({
    catalog,
    candidates: buildCandidates(options.prompt, options.initialSpec),
    prompt: options.prompt,
    initialSpec: options.initialSpec,
    initialState: { ...platformState, ...options.initialSpec?.state },
    elementDescriptions: buildElementDescriptions(options.initialSpec),
    evaluate: options.evaluate,
    maxSteps: MAX_ELEMENTS,
    maxElements: MAX_ELEMENTS,
    maxDepth: 4,
    signal: options.signal ?? AbortSignal.timeout(45_000),
    context: {
      platform:
        'Available: a user profile (avatar in lg/md/sm, circle or rounded-square shape, and colors yellow/blue/green/beige/pink/purple/sky/neutral; display name, role, biography, email, location; membership badge in default or yellow/blue/green/beige/pink/purple/sky/red); account, billing, sign-in, and contact fields (name, email, password, message, topic, plan select or radio group, billing period button group, remember-me, email notifications switch or checkbox, product updates switch, rate-limit slider, view tabs); form submit, save, reset, export, cancel actions and links; sales and workspace metrics (revenue, orders, new customers, uptime), orders and team tables, API quota and setup progress bars, status alerts (operational, warning, error, info), account details description list, checklist, collapsible details, and dividers. Quoted titles may be copied from the request.',
    },
    instructions: {
      root: 'Use Card for a compact form or profile card. Use vertical Stack for a page with a heading and several sections, including dashboards with a metric grid followed by tables, alerts, or progress bars. Use Grid as root only when the entire page is one uniform grid of peers.',
      next: 'Card already has a built-in horizontal footer slot for action buttons (Save changes, Reset, Cancel, Sign in, Send message, Submit, Export) and footer links, so do NOT add a horizontal Stack or bottom action bar just to hold buttons inside a Card. Use horizontal Stack only for side-by-side content items (like an avatar beside a name). Use bottom action bar only for footer actions inside a vertical Stack page. Include only requested content or conventional essentials (sign-in needs email, password, and Sign in; a profile card displays avatar, name, role, and bio; account settings includes fields and Save changes). Use display elements for viewing data and form fields when the user asks to enter or edit data. Prefer a compact tree.',
      parent:
        "Put headings, form fields, metrics, tables, alerts, and main content in the default slot. Put action buttons (Save changes, Reset, Cancel, Submit, Sign in, Send message, Export), footer links (Forgot password?), and save status in Card's footer slot when inside a Card, or in the bottom action bar (placed last) when inside a vertical Stack. Never put headings or form fields inside a footer slot or horizontal row. Choose the root for a new top-level section.",
    },
  });
}

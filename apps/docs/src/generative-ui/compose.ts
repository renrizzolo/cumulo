import {
  experimental_composeSpec,
  experimental_createEvaluator,
  type Experimental_CompositionEvaluation,
  type Experimental_CompositionEvaluator,
  type Experimental_CompositionEvent,
  type Spec,
} from '@json-render/core';

import { INITIAL_STATE, candidates } from './candidates';
import { catalog } from './catalog';

const GEMINI_DECISIONS_URL = 'https://generativelanguage.googleapis.com/v1beta/decisions';
const GEMINI_DECISION_MODEL = 'gemini-decision-1';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function createGeminiDecisionEvaluator(
  apiKey: string,
  fetchImpl: typeof globalThis.fetch = globalThis.fetch,
): Experimental_CompositionEvaluator {
  return async ({ state, questions, signal }): Promise<Experimental_CompositionEvaluation> => {
    const response = await fetchImpl(GEMINI_DECISIONS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        model: GEMINI_DECISION_MODEL,
        input: JSON.stringify(state),
        questions,
      }),
      signal,
    });

    if (!response.ok) {
      throw new Error(`Decision model request failed with HTTP ${response.status}`);
    }

    const raw: unknown = await response.json();
    if (!isRecord(raw) || !isRecord(raw.answers)) {
      throw new Error('Decision model response is missing answers.');
    }

    const answers: Experimental_CompositionEvaluation['answers'] = {};
    for (const [key, question] of Object.entries(questions)) {
      const answer = raw.answers[key];
      const allowedKeys = Object.keys(question.criteria);
      if (!isRecord(answer) || typeof answer.choice !== 'string') {
        throw new Error(`Missing choice answer for "${key}".`);
      }
      if (!allowedKeys.includes(answer.choice)) {
        throw new Error(`Unexpected choice "${answer.choice}" for "${key}".`);
      }
      answers[key] = {
        choice: answer.choice,
        ...(typeof answer.confidence === 'number' ? { confidence: answer.confidence } : {}),
      };
    }

    const rawUsage = isRecord(raw.usage) ? raw.usage : undefined;
    const inputTokens =
      rawUsage && typeof rawUsage.total_input_tokens === 'number'
        ? rawUsage.total_input_tokens
        : undefined;

    return {
      answers,
      ...(inputTokens !== undefined ? { usage: { inputTokens } } : {}),
    };
  };
}

export function resolveServerEvaluator(): Experimental_CompositionEvaluator | null {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    return createGeminiDecisionEvaluator(geminiKey);
  }

  const gatewayKey =
    process.env.JEV_AI_GATEWAY_API_KEY?.trim() || process.env.AI_GATEWAY_API_KEY?.trim();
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
  if (!isRecord(value) || typeof value.root !== 'string' || !isRecord(value.elements)) {
    return undefined;
  }
  const validated = catalog.validate(value);
  if (!validated.success) {
    return undefined;
  }
  return validated.data;
}

export function composeCumuloUi(options: {
  prompt: string;
  initialSpec?: Spec;
  evaluate: Experimental_CompositionEvaluator;
  signal?: AbortSignal;
}): AsyncGenerator<Experimental_CompositionEvent> {
  return experimental_composeSpec({
    catalog,
    candidates,
    prompt: options.prompt,
    initialSpec: options.initialSpec,
    initialState: options.initialSpec ? undefined : INITIAL_STATE,
    evaluate: options.evaluate,
    maxSteps: 14,
    maxElements: 16,
    maxDepth: 4,
    signal: options.signal ?? AbortSignal.timeout(30_000),
  });
}

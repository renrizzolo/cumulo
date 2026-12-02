import { GoogleGenAI } from '@google/genai';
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

const GEMINI_DECISION_MODEL = 'gemini-decision-1';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export interface DecisionsClient {
  decisions: {
    create: GoogleGenAI['decisions']['create'];
  };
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
    const response = await ai.decisions.create(
      {
        model: GEMINI_DECISION_MODEL,
        input: JSON.stringify(state),
        questions,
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
      const answer = response.answers[key];
      const allowedKeys = Object.keys(question.criteria);
      if (!answer || answer.type !== 'choice') {
        throw new Error(`Missing choice answer for "${key}".`);
      }
      if (!allowedKeys.includes(answer.choice)) {
        throw new Error(`Unexpected choice "${answer.choice}" for "${key}".`);
      }
      answers[key] = {
        choice: answer.choice,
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

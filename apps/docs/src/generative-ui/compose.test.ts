import type { Experimental_CompositionEvaluator, Spec } from '@json-render/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import handler, { config } from '../../../../netlify/functions/compose.mts';
import { composeCumuloUi, createGeminiDecisionEvaluator, type DecisionsClient } from './compose';

const mockEvaluator: Experimental_CompositionEvaluator = async ({ questions }) => {
  const answers: Record<string, { choice: string; confidence: number }> = {};
  for (const [key, question] of Object.entries(questions)) {
    const optionKeys = Object.keys(question.criteria);
    if (optionKeys.includes('settings-card')) {
      answers[key] = { choice: 'settings-card', confidence: 0.95 };
    } else if (
      optionKeys.includes('include') &&
      (key.includes('name-input') || key.includes('save-button'))
    ) {
      answers[key] = { choice: 'include', confidence: 0.92 };
    } else if (optionKeys.includes('skip')) {
      answers[key] = { choice: 'skip', confidence: 0.9 };
    } else {
      answers[key] = { choice: optionKeys[0], confidence: 0.9 };
    }
  }
  return { answers, usage: { inputTokens: 120 } };
};

describe('Cumulo @json-render/core composition', () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalGatewayKey = process.env.AI_GATEWAY_API_KEY;
  const originalJevKey = process.env.JEV_AI_GATEWAY_API_KEY;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalGeminiKey;
    if (originalGatewayKey === undefined) delete process.env.AI_GATEWAY_API_KEY;
    else process.env.AI_GATEWAY_API_KEY = originalGatewayKey;
    if (originalJevKey === undefined) delete process.env.JEV_AI_GATEWAY_API_KEY;
    else process.env.JEV_AI_GATEWAY_API_KEY = originalJevKey;
  });

  it('composes a valid Cumulo spec from simplified candidates using experimental_composeSpec', async () => {
    let finalSpec: Spec | null = null;
    for await (const event of composeCumuloUi({
      prompt: 'Create account settings with a name field and Save button',
      evaluate: mockEvaluator,
    })) {
      if (event.type === 'complete') {
        finalSpec = event.spec;
      }
    }

    expect(finalSpec).not.toBeNull();
    expect(finalSpec?.root).toBeTruthy();
    expect(finalSpec?.state).toMatchObject({ name: 'Alex Rivera' });
  });

  it('calls @google/genai decisions.create with gemini-decision-1 and maps choice answers', async () => {
    const createMock = vi.fn<DecisionsClient['decisions']['create']>().mockResolvedValueOnce({
      answers: {
        root: {
          type: 'choice',
          choice: 'settings-card',
          confidence: 0.94,
          probabilities: { 'settings-card': 0.94, 'contact-card': 0.06 },
        },
      },
      usage: { total_input_tokens: 210, total_output_tokens: 0, total_tokens: 210 },
    });

    const evaluate = createGeminiDecisionEvaluator('test-gemini-key', {
      decisions: { create: createMock },
    });

    const signal = AbortSignal.timeout(5_000);
    const result = await evaluate({
      state: { prompt: 'Account settings' },
      questions: {
        root: {
          type: 'choice',
          instructions: 'Choose root container',
          criteria: {
            'settings-card': 'Account settings card',
            'contact-card': 'Contact card',
          },
        },
      },
      signal,
    });

    expect(result.answers.root).toEqual({ choice: 'settings-card', confidence: 0.94 });
    expect(result.usage?.inputTokens).toBe(210);
    expect(createMock).toHaveBeenCalledWith(
      {
        model: 'gemini-decision-1',
        input: JSON.stringify({ prompt: 'Account settings' }),
        questions: {
          root: {
            type: 'choice',
            instructions: 'Choose root container',
            criteria: {
              'settings-card': 'Account settings card',
              'contact-card': 'Contact card',
            },
          },
        },
      },
      { fetchOptions: { signal } },
    );
  });

  it('exposes the Netlify Function at /api/compose and validates method & config', async () => {
    expect(config.path).toBe('/api/compose');

    const getRes = await handler(new Request('https://cumulo.dev/api/compose', { method: 'GET' }));
    expect(getRes.status).toBe(405);

    delete process.env.GEMINI_API_KEY;
    delete process.env.AI_GATEWAY_API_KEY;
    delete process.env.JEV_AI_GATEWAY_API_KEY;

    const missingKeyRes = await handler(
      new Request('https://cumulo.dev/api/compose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Account settings' }),
      }),
    );
    expect(missingKeyRes.status).toBe(503);
  });
});

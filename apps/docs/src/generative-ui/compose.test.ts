import type { Experimental_CompositionEvaluator, Spec } from '@json-render/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import handler, { config } from '../../../../netlify/functions/compose.mts';
import { buildCandidates, platformState } from './candidates';
import {
  composeCumuloUi,
  createGeminiDecisionEvaluator,
  parseInitialSpec,
  type DecisionsClient,
} from './compose';
import { highlightComposeOutputs } from './highlightServer';

function createFreshMockEvaluator(wantedIds: string[]): Experimental_CompositionEvaluator {
  const remaining = new Set(wantedIds);
  return async ({ questions }) => {
    const answers: Record<string, { choice: string; confidence: number }> = {};
    for (const [key, question] of Object.entries(questions)) {
      const optionKeys = Object.keys(question.criteria);
      if (key === 'root' && optionKeys.includes('card')) {
        answers[key] = { choice: 'card', confidence: 0.95 };
        continue;
      }

      if (
        key.startsWith('parent_') &&
        question.instructions.includes('Button:') &&
        optionKeys.includes('node_0:footer')
      ) {
        answers[key] = { choice: 'node_0:footer', confidence: 0.95 };
        continue;
      }

      const useMatch = optionKeys.find((option) => {
        if (!option.startsWith('use:')) return false;
        const candidateId = option.slice(4);
        return remaining.has(candidateId);
      });

      if (useMatch) {
        remaining.delete(useMatch.slice(4));
        answers[key] = { choice: useMatch, confidence: 0.94 };
      } else if (optionKeys.includes('done')) {
        answers[key] = { choice: 'done', confidence: 0.92 };
      } else {
        answers[key] = { choice: optionKeys[0], confidence: 0.9 };
      }
    }
    return { answers, usage: { inputTokens: 120 } };
  };
}

function createEditMockEvaluator(addCandidateId: string): Experimental_CompositionEvaluator {
  let added = false;
  return async ({ questions }) => {
    const answers: Record<string, { choice: string; confidence: number }> = {};
    for (const [key, question] of Object.entries(questions)) {
      const optionKeys = Object.keys(question.criteria);
      if (!added && optionKeys.includes(addCandidateId)) {
        added = true;
        answers[key] = { choice: addCandidateId, confidence: 0.93 };
      } else if (optionKeys.includes('finish')) {
        answers[key] = { choice: 'finish', confidence: 0.92 };
      } else {
        answers[key] = { choice: optionKeys[0], confidence: 0.9 };
      }
    }
    return { answers, usage: { inputTokens: 110 } };
  };
}

function createColorReplaceEvaluator(
  replacements: Array<{ targetMatch: string; candidateId: string }>,
): Experimental_CompositionEvaluator {
  let stepIndex = 0;
  let awaitingReplacementFor: string | null = null;

  return async ({ questions }) => {
    const answers: Record<string, { choice: string; confidence: number }> = {};
    for (const [key, question] of Object.entries(questions)) {
      const optionKeys = Object.keys(question.criteria);
      if (awaitingReplacementFor && optionKeys.includes(awaitingReplacementFor)) {
        answers[key] = { choice: awaitingReplacementFor, confidence: 0.96 };
        awaitingReplacementFor = null;
        stepIndex += 1;
        continue;
      }

      const nextTask = replacements[stepIndex];
      if (nextTask) {
        const replaceKey = Object.entries(question.criteria).find(
          ([opt, desc]) => opt.startsWith('replace:') && desc.includes(nextTask.targetMatch),
        )?.[0];
        if (replaceKey) {
          awaitingReplacementFor = nextTask.candidateId;
          answers[key] = { choice: replaceKey, confidence: 0.95 };
          continue;
        }
      }

      if (optionKeys.includes('finish')) {
        answers[key] = { choice: 'finish', confidence: 0.94 };
      } else {
        answers[key] = { choice: optionKeys[0], confidence: 0.9 };
      }
    }
    return { answers, usage: { inputTokens: 115 } };
  };
}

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

  it('extracts quoted headings from the prompt into candidates', () => {
    const candidates = buildCandidates('Build a "Billing Preferences" card with a Save button');
    const headingCandidate = candidates.find((c) => c.id === 'heading_0');
    expect(headingCandidate).toBeDefined();
    expect(headingCandidate?.description).toContain('Billing Preferences');
    expect(headingCandidate?.element.props).toMatchObject({
      text: 'Billing Preferences',
    });
  });

  it('composes a valid Cumulo spec with footer actions placed in Card footer slot', async () => {
    let finalSpec: Spec | null = null;
    for await (const event of composeCumuloUi({
      prompt: 'Create a "Billing" form with a name field, Reset and Save changes buttons',
      evaluate: createFreshMockEvaluator(['heading_0', 'input_name', 'reset', 'save']),
    })) {
      if (event.type === 'complete') {
        finalSpec = event.spec;
      }
    }

    expect(finalSpec).not.toBeNull();
    expect(finalSpec?.root).toBeTruthy();
    expect(finalSpec?.state).toMatchObject({
      profile: { name: platformState.profile.name },
      form: { name: platformState.form.name },
    });

    const rootElement = finalSpec ? finalSpec.elements[finalSpec.root] : undefined;
    const footerIds = rootElement?.slots?.footer ?? [];
    const footerTypes = footerIds.map((id) => finalSpec?.elements[id]?.type);
    const bodyTypes = (rootElement?.children ?? []).map((id) => finalSpec?.elements[id]?.type);

    expect(bodyTypes).toContain('Heading');
    expect(bodyTypes).toContain('Input');
    expect(footerTypes).toEqual(['Button', 'Button']);
  });

  it('accepts initialSpec with $bindState, $state, and Card footer slots for iterative edits', async () => {
    let initialSpec: Spec | null = null;
    for await (const event of composeCumuloUi({
      prompt: 'Show profile name, full name input, and Reset button',
      evaluate: createFreshMockEvaluator(['profile_name', 'input_name', 'reset']),
    })) {
      if (event.type === 'complete') {
        initialSpec = event.spec;
      }
    }

    expect(initialSpec).not.toBeNull();
    const parsed = parseInitialSpec(initialSpec);
    expect(parsed).toEqual(initialSpec);

    let editedSpec: Spec | null = null;
    for await (const event of composeCumuloUi({
      prompt: 'Add a Save changes button',
      initialSpec: parsed,
      evaluate: createEditMockEvaluator('save'),
    })) {
      if (event.type === 'complete') {
        editedSpec = event.spec;
      }
    }

    expect(editedSpec).not.toBeNull();
    const elementTypes = Object.values(editedSpec?.elements ?? {}).map((el) => el.type);
    expect(elementTypes).toContain('Heading');
    expect(elementTypes).toContain('Input');
    expect(elementTypes.filter((type) => type === 'Button')).toHaveLength(2);
  });

  it('supports replacing avatar and badge colors via iterative edits while preserving avatar size', async () => {
    let initialSpec: Spec | null = null;
    for await (const event of composeCumuloUi({
      prompt: 'Design a user profile card with medium avatar and membership badge',
      evaluate: createFreshMockEvaluator(['profile_avatar_md', 'profile_membership']),
    })) {
      if (event.type === 'complete') {
        initialSpec = event.spec;
      }
    }

    expect(initialSpec).not.toBeNull();
    const parsed = parseInitialSpec(initialSpec);
    expect(parsed).toEqual(initialSpec);

    let editedSpec: Spec | null = null;
    for await (const event of composeCumuloUi({
      prompt: 'Make the avatar and badge yellow',
      initialSpec: parsed,
      evaluate: createColorReplaceEvaluator([
        { targetMatch: 'Avatar; size: "md"', candidateId: 'profile_avatar_yellow' },
        { targetMatch: 'Badge; intent: "primary"', candidateId: 'profile_membership_yellow' },
      ]),
    })) {
      if (event.type === 'complete') {
        editedSpec = event.spec;
      }
    }

    const elements = Object.values(editedSpec?.elements ?? {});
    const avatar = elements.find((el) => el.type === 'Avatar');
    const badge = elements.find((el) => el.type === 'Badge');

    expect(avatar?.props).toMatchObject({ size: 'md', color: 'yellow' });
    expect(badge?.props).toMatchObject({ color: 'yellow' });

    if (!editedSpec) throw new Error('Expected editedSpec');
    const highlighted = await highlightComposeOutputs(editedSpec);
    expect(highlighted.code).toContain("import * as Avatar from '@cumulo/core/components/Avatar';");
    expect(highlighted.code).toContain('<Avatar.Root');
    expect(highlighted.code).toContain('color="yellow"');
    expect(highlighted.code).toContain('<Badge color="yellow">');
    expect(highlighted.codeHtml).toContain('class="shiki cumulo-theme"');
    expect(highlighted.codeHtml).toContain('--shiki-');
    expect(highlighted.specHtml).toContain('class="shiki cumulo-theme"');
  });

  it('prunes unrelated colors and default titles during edits to minimize input tokens', () => {
    const dummySpec: Spec = {
      root: 'node_0',
      elements: {
        node_0: {
          type: 'Card',
          props: { title: null, description: null, padding: 'lg' },
          children: [],
        },
      },
    };
    const editCandidates = buildCandidates('Remove the Reset button', dummySpec);
    const ids = editCandidates.map((c) => c.id);
    expect(ids).not.toContain('profile_avatar_yellow');
    expect(ids).not.toContain('profile_membership_yellow');
    expect(ids).not.toContain('heading_0');

    const yellowEditCandidates = buildCandidates('Make the badge yellow', dummySpec);
    const yellowIds = yellowEditCandidates.map((c) => c.id);
    expect(yellowIds).toContain('profile_avatar_yellow');
    expect(yellowIds).toContain('profile_membership_yellow');
    expect(yellowIds).not.toContain('profile_avatar_purple');
  });

  it('reversibly sanitizes colon-containing criteria keys for gemini-decision-1', async () => {
    const createMock = vi.fn<DecisionsClient['decisions']['create']>().mockResolvedValueOnce({
      answers: {
        next: {
          type: 'choice',
          choice: 'use_input_name',
          confidence: 0.94,
          probabilities: { use_input_name: 0.94, done: 0.06 },
        },
        parent: {
          type: 'choice',
          choice: 'node_0_default',
          confidence: 0.91,
          probabilities: { node_0_default: 0.91 },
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
        next: {
          type: 'choice',
          instructions: 'Choose next action',
          criteria: {
            'use:input_name': 'Full name input field',
            done: 'Finish composing',
          },
        },
        parent: {
          type: 'choice',
          instructions: 'Choose parent slot',
          criteria: {
            'node_0:default': 'Inside Card',
          },
        },
      },
      signal,
    });

    expect(result.answers.next).toEqual({ choice: 'use:input_name', confidence: 0.94 });
    expect(result.answers.parent).toEqual({ choice: 'node_0:default', confidence: 0.91 });
    expect(result.usage?.inputTokens).toBe(210);
    expect(createMock).toHaveBeenCalledWith(
      {
        model: 'gemini-decision-1',
        input: JSON.stringify({ prompt: 'Account settings' }),
        questions: {
          next: {
            type: 'choice',
            instructions: 'Choose next action',
            criteria: {
              use_input_name: 'Full name input field',
              done: 'Finish composing',
            },
          },
          parent: {
            type: 'choice',
            instructions: 'Choose parent slot',
            criteria: {
              node_0_default: 'Inside Card',
            },
          },
        },
      },
      { fetchOptions: { signal } },
    );
  });

  it('exposes the Netlify Function at /api/compose and validates method, payload, & config', async () => {
    expect(config.path).toBe('/api/compose');

    const getRes = await handler(new Request('https://cumulo.dev/api/compose', { method: 'GET' }));
    expect(getRes.status).toBe(405);

    const invalidSpecRes = await handler(
      new Request('https://cumulo.dev/api/compose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Update', initialSpec: { invalid: true } }),
      }),
    );
    expect(invalidSpecRes.status).toBe(400);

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

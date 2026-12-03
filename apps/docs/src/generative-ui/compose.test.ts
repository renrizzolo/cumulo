import { createGoogleGenerativeAI } from '@ai-sdk/google';
import type { Spec } from '@json-render/core';
import { APICallError } from 'ai';
import { afterEach, describe, expect, it, vi } from 'vitest';

import composeHandler, { config as composeConfig } from '../../../../netlify/functions/compose.mts';
import highlightHandler, {
  config as highlightConfig,
} from '../../../../netlify/functions/highlight.mts';
import {
  DEFAULT_FAST_MODEL,
  DEFAULT_QUALITY_MODEL,
  createComposeStream,
  formatErrorMessage,
  selectGenerationTarget,
} from './compose';
import { highlightComposeOutputs } from './highlightServer';
import { normalizeSpec, parseAndValidateSpec } from './spec';
import { specToCumuloTsx } from './specToTsx';

function createGeminiSseResponse(textChunks: readonly string[]): Response {
  const body = textChunks
    .map(
      (text) =>
        `data: ${JSON.stringify({
          candidates: [
            {
              content: { role: 'model', parts: [{ text }] },
              finishReason: 'STOP',
            },
          ],
          usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 40, totalTokenCount: 140 },
        })}\n\n`,
    )
    .join('');

  return new Response(body, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

function createDecisionResponse(options: {
  noul: number;
  complexity?: 'simple' | 'standard' | 'complex';
  interaction?: 'static' | 'form' | 'app';
}): Response {
  const complexity = options.complexity ?? 'standard';
  const interaction = options.interaction ?? 'form';
  return Response.json({
    answers: {
      is_ui_request: {
        type: 'noul',
        noul: options.noul,
        confidence: Math.max(options.noul, 1 - options.noul),
      },
      complexity: {
        type: 'choice',
        choice: complexity,
        confidence: 0.8,
        probabilities: {
          simple: complexity === 'simple' ? 0.8 : 0.1,
          standard: complexity === 'standard' ? 0.8 : 0.1,
          complex: complexity === 'complex' ? 0.8 : 0.1,
        },
      },
      interaction: {
        type: 'choice',
        choice: interaction,
        confidence: 0.8,
        probabilities: {
          static: interaction === 'static' ? 0.8 : 0.1,
          form: interaction === 'form' ? 0.8 : 0.1,
          app: interaction === 'app' ? 0.8 : 0.1,
        },
      },
    },
    usage: { total_input_tokens: 180, total_output_tokens: 0, total_tokens: 180 },
  });
}

describe('Cumulo AI SDK + @json-render/codegen pipeline', () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalGoogleKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalGeminiKey;
    if (originalGoogleKey === undefined) delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    else process.env.GOOGLE_GENERATIVE_AI_API_KEY = originalGoogleKey;
  });

  it('routes complexity tiers to fast models and low-latency thinking levels', () => {
    expect(selectGenerationTarget('simple', {})).toEqual({
      model: DEFAULT_FAST_MODEL,
      thinkingLevel: 'minimal',
    });
    expect(selectGenerationTarget('standard', {})).toEqual({
      model: DEFAULT_FAST_MODEL,
      thinkingLevel: 'minimal',
    });
    expect(selectGenerationTarget('complex', {})).toEqual({
      model: DEFAULT_QUALITY_MODEL,
      thinkingLevel: 'low',
    });
    expect(selectGenerationTarget('complex', { GEMINI_QUALITY_MODEL: 'gemini-3.6-flash' })).toEqual(
      {
        model: 'gemini-3.6-flash',
        thinkingLevel: 'low',
      },
    );
  });

  it('rejects non-UI prompts via experimental_decide without streaming text', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        createDecisionResponse({ noul: 0.08, complexity: 'simple', interaction: 'static' }),
      );
    const google = createGoogleGenerativeAI({ apiKey: 'test-key', fetch: fetchMock });

    const outcome = await createComposeStream({
      google,
      prompt: 'Write me a poem about the Roman Empire',
    });

    expect(outcome.rejected).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const requestInput = fetchMock.mock.calls[0][0];
    const requestUrl =
      typeof requestInput === 'string'
        ? requestInput
        : requestInput instanceof URL
          ? requestInput.href
          : requestInput.url;
    expect(requestUrl).toContain('/decisions');
  });

  it('streams JSONL patches via AI SDK streamText after decision routing', async () => {
    const patches = [
      '{"op":"add","path":"/root","value":"profile"}\n',
      '{"op":"add","path":"/elements/profile","value":{"type":"Header","props":{"title":"Maya Chen","description":"Product Designer","level":"h2"},"children":[]}}\n',
    ];

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        createDecisionResponse({ noul: 0.97, complexity: 'simple', interaction: 'static' }),
      )
      .mockResolvedValueOnce(createGeminiSseResponse(patches));

    const google = createGoogleGenerativeAI({ apiKey: 'test-key', fetch: fetchMock });
    const outcome = await createComposeStream({
      google,
      prompt: 'Create a profile header',
    });

    expect(outcome.rejected).toBe(false);
    if (outcome.rejected) throw new Error('Expected accepted stream');

    const response = outcome.toTextStreamResponse();
    const streamedText = await response.text();
    expect(streamedText).toContain('"/root"');
    expect(streamedText).toContain('"Maya Chen"');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('redacts API keys in formatted APICallError messages', () => {
    const formatted = formatErrorMessage(
      new APICallError({
        message: 'Quota exceeded for key AIzaSySecretKeyValue1234567890',
        url: 'https://generativelanguage.googleapis.com',
        requestBodyValues: {},
        statusCode: 429,
      }),
    );

    expect(formatted).toEqual({
      status: 429,
      message: 'Quota exceeded for key [redacted-key]',
    });
  });

  it('normalizes Table repeat, TabPanel aliases, and Stack gap:"none" cleanly', () => {
    const messySpec: Spec = {
      root: 'layout',
      elements: {
        layout: {
          type: 'Stack',
          props: { direction: 'vertical', gap: 'none' },
          children: ['tabs', 'orders-table'],
        },
        tabs: {
          type: 'Tabs',
          props: {
            tabs: [
              { label: 'Overview', value: 'overview' },
              { label: 'Settings', value: 'settings' },
            ],
            value: { $bindState: '/currentTab' },
          },
          children: ['overview-panel'],
        },
        'overview-panel': {
          type: 'TabPanel',
          props: { value: 'overview' },
          children: ['note'],
        },
        note: {
          type: 'Text',
          props: { text: 'Welcome back' },
          children: [],
        },
        'orders-table': {
          type: 'Table',
          props: { columns: ['ID', 'Customer'], rows: [] },
          children: ['missing-row'],
          repeat: { statePath: '/orders', key: 'id' },
        },
      },
      state: {
        currentTab: 'overview',
        orders: [['#101', 'Sarah Jenkins']],
      },
    };

    const normalized = normalizeSpec(messySpec);
    expect(normalized.elements.layout?.props.gap).toBe('sm');
    expect(normalized.elements['overview-panel']?.type).toBe('Stack');
    expect(normalized.elements['overview-panel']?.visible).toEqual({
      $state: '/currentTab',
      eq: 'overview',
    });
    expect(normalized.elements['orders-table']?.repeat).toBeUndefined();
    expect(normalized.elements['orders-table']?.children).toEqual([]);
    expect(normalized.elements['orders-table']?.props.rows).toEqual({ $state: '/orders' });
  });

  it('generates clean Cumulo TSX via @json-render/codegen and highlights via Shiki', async () => {
    const spec: Spec = {
      root: 'page',
      elements: {
        page: {
          type: 'Stack',
          props: { direction: 'vertical', gap: 'md' },
          children: ['hdr', 'delivery', 'tasks', 'badge', 'avatar'],
        },
        hdr: {
          type: 'Header',
          props: { title: 'Checkout', description: 'Confirm delivery options', level: 'h1' },
          children: [],
          slots: { actions: ['kbd'] },
        },
        kbd: {
          type: 'Kbd',
          props: { keys: '⌘K', size: 'sm' },
          children: [],
        },
        delivery: {
          type: 'RadioGroup',
          props: {
            label: 'Delivery speed',
            name: 'deliverySpeed',
            options: ['Standard', 'Express'],
            value: 'Standard',
          },
          children: [],
        },
        tasks: {
          type: 'Stack',
          props: { direction: 'vertical', gap: 'sm' },
          repeat: { statePath: '/items', key: 'id' },
          children: ['task-check'],
        },
        'task-check': {
          type: 'Checkbox',
          props: { label: { $item: 'title' }, name: 'item', checked: { $bindItem: 'done' } },
          children: [],
        },
        badge: {
          type: 'Badge',
          props: { text: 'Pro', color: 'yellow' },
          children: [],
        },
        avatar: {
          type: 'Avatar',
          props: { name: 'Maya Chen', size: 'md', color: 'yellow' },
          children: [],
        },
      },
      state: {
        items: [
          { id: '1', title: 'Pack order', done: true },
          { id: '2', title: 'Send tracking', done: false },
        ],
      },
    };

    const validated = parseAndValidateSpec(spec);
    expect('spec' in validated).toBe(true);

    const tsx = specToCumuloTsx(spec);
    expect(tsx).toContain("import { Header } from '@cumulo/core/components/Header';");
    expect(tsx).toContain("import * as Avatar from '@cumulo/core/components/Avatar';");
    expect(tsx).toContain('<Field.Radio value="Standard" />');
    expect(tsx).not.toContain('</Field.Radio>');
    expect(tsx).toContain('Pack order');
    expect(tsx).toContain('Send tracking');
    expect(tsx).toContain('<Badge color="yellow">Pro</Badge>');
    expect(tsx).toContain('color="yellow"');

    const highlighted = await highlightComposeOutputs(spec);
    expect(highlighted.codeHtml).toContain('class="shiki cumulo-theme"');
    expect(highlighted.specHtml).toContain('class="shiki cumulo-theme"');
  });

  it('validates /api/compose and /api/highlight Netlify functions', async () => {
    expect(composeConfig.path).toBe('/api/compose');
    expect(highlightConfig.path).toBe('/api/highlight');

    const getRes = await composeHandler(
      new Request('https://cumulo.dev/api/compose', { method: 'GET' }),
    );
    expect(getRes.status).toBe(405);

    const badPayloadRes = await composeHandler(
      new Request('https://cumulo.dev/api/compose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: '' }),
      }),
    );
    expect(badPayloadRes.status).toBe(400);

    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;

    const missingKeyRes = await composeHandler(
      new Request('https://cumulo.dev/api/compose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Account settings' }),
      }),
    );
    expect(missingKeyRes.status).toBe(503);

    const highlightRes = await highlightHandler(
      new Request('https://cumulo.dev/api/highlight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          spec: {
            root: 'h',
            elements: {
              h: { type: 'Heading', props: { text: 'Hello', level: 'h2' }, children: [] },
            },
          },
        }),
      }),
    );
    expect(highlightRes.status).toBe(200);
    expect(await highlightRes.json()).toMatchObject({
      code: expect.stringContaining('<Heading'),
      codeHtml: expect.stringContaining('shiki'),
      specHtml: expect.stringContaining('shiki'),
    });
  });
});

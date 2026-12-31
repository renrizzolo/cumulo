import { createGoogleGenerativeAI } from '@ai-sdk/google';
import type { Spec } from '@json-render/core';
import { APICallError } from 'ai';
import { afterEach, describe, expect, it, vi } from 'vitest';

import composeHandler, { config as composeConfig } from '../../netlify/functions/compose.mts';
import { parseIconName } from './catalog';
import {
  CUMULO_SYSTEM_PROMPT,
  DEFAULT_FAST_MODEL,
  DEFAULT_QUALITY_MODEL,
  buildComposePrompt,
  createComposeStream,
  formatErrorMessage,
  selectGenerationTarget,
} from './compose';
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

  it('normalizes Table repeat, Stack gap:"none", and rescues unknown container wrappers', () => {
    const messySpec: Spec = {
      root: 'layout',
      elements: {
        layout: {
          type: 'Stack',
          props: { direction: 'column', gap: 'none' },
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
          type: 'UnknownWrapper',
          props: {},
          visible: { $state: '/currentTab', eq: 'overview' },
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
    expect(normalized.elements['overview-panel']?.children).toEqual(['note']);
    expect(normalized.elements['orders-table']?.repeat).toBeUndefined();
    expect(normalized.elements['orders-table']?.children).toEqual([]);
    expect(normalized.elements['orders-table']?.props.rows).toEqual({ $state: '/orders' });
  });

  it('generates clean Cumulo TSX via @json-render/codegen', () => {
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
  });

  it('validates the /api/compose Netlify function', async () => {
    expect(composeConfig.path).toBe('/api/compose');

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
  });

  it('supports Panel, Surface, Tooltip, Popover, Dialog, Menu, Skeleton, Shimmer, Code, Flow, and flex prop', () => {
    expect(CUMULO_SYSTEM_PROMPT).toContain('Panel');
    expect(CUMULO_SYSTEM_PROMPT).toContain('Tooltip');
    expect(CUMULO_SYSTEM_PROMPT).toContain('flex');

    const rawSpec: Spec = {
      root: 'shell',
      elements: {
        shell: {
          type: 'Stack',
          props: { direction: 'column', gap: 'md' },
          children: ['split'],
        },
        split: {
          type: 'Panel',
          props: { direction: 'row', divider: 'all', padding: 'none' },
          children: ['sidebar', 'main'],
        },
        sidebar: {
          type: 'Panel',
          props: { divider: 'right', scrollbar: 'thin', padding: 'md', flex: 'none' },
          children: ['callout', 'tip-wrap'],
        },
        callout: {
          type: 'Surface',
          props: { level: 1, bordered: false, gap: 'none', padding: 'sm', radius: 'md' },
          children: ['cmd'],
        },
        cmd: {
          type: 'Code',
          props: { text: 'pnpm check', variant: 'primary' },
          children: [],
        },
        'tip-wrap': {
          type: 'Tooltip',
          props: { content: 'Run full workspace validation', placement: 'right' },
          children: ['tip-badge'],
        },
        'tip-badge': {
          type: 'Badge',
          props: { text: 'CI', intent: 'info', variant: 'secondary' },
          children: [],
        },
        main: {
          type: 'Panel',
          props: { padding: 'lg', flex: '1' },
          children: ['toolbar', 'prose', 'loading-box'],
        },
        toolbar: {
          type: 'Stack',
          props: { direction: 'horizontal', gap: 'sm', wrap: 'nowrap', flex: 'none' },
          children: ['info-pop', 'actions-menu', 'drawer'],
        },
        'info-pop': {
          type: 'Popover',
          props: { triggerLabel: 'Details', placement: 'bottom-start', size: 'sm' },
          children: ['pop-text'],
        },
        'pop-text': {
          type: 'Text',
          props: { text: 'Live telemetry enabled.' },
          children: [],
        },
        'actions-menu': {
          type: 'Menu',
          props: {
            triggerLabel: 'Actions',
            items: [
              { label: 'Duplicate', value: 'duplicate', shortcut: '⌘D' },
              { label: 'Delete', value: 'delete', intent: 'error' },
            ],
          },
          children: [],
        },
        drawer: {
          type: 'Dialog',
          props: {
            triggerLabel: 'Inspect',
            title: 'Deployment Inspector',
            description: 'Review edge rollout details.',
            placement: 'right',
          },
          children: ['drawer-note'],
          slots: { footer: ['confirm-btn'] },
        },
        'drawer-note': {
          type: 'Text',
          props: { text: 'All regions healthy.' },
          children: [],
        },
        'confirm-btn': {
          type: 'Button',
          props: { label: 'Promote', variant: 'primary' },
          children: [],
        },
        prose: {
          type: 'Flow',
          props: { gap: 'md' },
          children: ['prose-text'],
        },
        'prose-text': {
          type: 'Text',
          props: { text: 'Release notes summary.' },
          children: [],
        },
        'loading-box': {
          type: 'Shimmer',
          props: { active: true, intensity: 'subtle' },
          children: ['skel'],
        },
        skel: {
          type: 'Skeleton',
          props: { variant: 'text', lines: 3, size: 'sm' },
          children: [],
        },
      },
    };

    const normalized = normalizeSpec(rawSpec);
    expect(normalized.elements.callout?.props.gap).toBe('sm');
    expect(normalized.elements.main?.props.flex).toBe(1);

    const validated = parseAndValidateSpec(normalized);
    expect('spec' in validated).toBe(true);

    const tsx = specToCumuloTsx(normalized);
    expect(tsx).toContain("import { Panel } from '@cumulo/core/components/Panel';");
    expect(tsx).toContain("import { Surface } from '@cumulo/core/components/Surface';");
    expect(tsx).toContain("import * as Tooltip from '@cumulo/core/components/Tooltip';");
    expect(tsx).toContain("import * as Popover from '@cumulo/core/components/Popover';");
    expect(tsx).toContain("import * as Dialog from '@cumulo/core/components/Dialog';");
    expect(tsx).toContain("import * as Menu from '@cumulo/core/components/Menu';");
    expect(tsx).toContain("import { Skeleton } from '@cumulo/core/components/Skeleton';");
    expect(tsx).toContain("import { Shimmer } from '@cumulo/core/components/Shimmer';");
    expect(tsx).toContain("import { Flow } from '@cumulo/core/components/Flow';");
    expect(tsx).toContain('flex={1}');
    expect(tsx).toContain('flex="none"');
    expect(tsx).toContain('bordered={false}');
    expect(tsx).toContain('divider={["right"]}');
    expect(tsx).toContain('<Dialog.Handle />');
    expect(tsx).toContain('<Tooltip.Trigger as="span" tabIndex={0}>');
    expect(tsx).toContain('<Menu.Item intent="error">Delete</Menu.Item>');
    expect(tsx).toContain('<Shimmer intensity="subtle" />');
  });

  it('supports independent per-item Badge colors via repeat, normalizes color aliases, and guides repeat edits', () => {
    expect(selectGenerationTarget('simple', {}, true)).toEqual({
      model: DEFAULT_FAST_MODEL,
      thinkingLevel: 'medium',
    });

    const repeatBadgesSpec: Spec = {
      root: 'skills',
      elements: {
        skills: {
          type: 'Stack',
          props: { direction: 'row', gap: 'sm' },
          repeat: { statePath: '/skills', key: 'label' },
          children: ['skill-badge'],
        },
        'skill-badge': {
          type: 'Badge',
          props: {
            text: { $item: 'label' },
            color: { $item: 'color' },
            intent: 'primary',
            variant: 'secondary',
          },
          children: [],
        },
      },
      state: {
        skills: [
          { label: 'React', color: 'BLUE' },
          { label: 'TypeScript', color: 'purple' },
          { label: 'CSS', color: 'yellow' },
          { label: 'Accessibility', color: 'not-a-color' },
        ],
      },
    };

    const normalized = normalizeSpec(repeatBadgesSpec);
    const tsx = specToCumuloTsx(normalized);
    expect(tsx).toContain('<HStack gap="sm" wrap="wrap" width="full">');
    expect(tsx).toContain('<Badge color="blue">React</Badge>');
    expect(tsx).toContain('<Badge color="purple">TypeScript</Badge>');
    expect(tsx).toContain('<Badge color="yellow">CSS</Badge>');
    expect(tsx).toContain('<Badge intent="primary" variant="secondary">Accessibility</Badge>');

    const editPrompt = buildComposePrompt(
      'Give each skill badge a different color',
      'static',
      normalized,
    );
    expect(editPrompt).toContain('$item');
    expect(editPrompt).toContain('repeat');
    expect(editPrompt).toContain('\n  "root": "skills"');
  });

  it('emits exact catalog enums in CUMULO_SYSTEM_PROMPT and renders row Stacks and vertical Tabs', () => {
    expect(CUMULO_SYSTEM_PROMPT).toContain('"row" | "column" | "row-reverse" | "column-reverse"');
    expect(CUMULO_SYSTEM_PROMPT).toContain('"yellow" | "blue" | "green"');
    expect(CUMULO_SYSTEM_PROMPT).not.toContain('direction?: unknown');

    const spec: Spec = {
      root: 'root',
      elements: {
        root: {
          type: 'Stack',
          props: { direction: 'column', gap: 'lg' },
          children: ['btn-row', 'nav-tabs'],
        },
        'btn-row': {
          type: 'Stack',
          props: { direction: 'ROW', justify: 'between', align: 'end', gap: 'sm' },
          children: ['save-btn', 'cancel-btn'],
        },
        'save-btn': {
          type: 'Button',
          props: { label: 'Save', variant: 'primary', shape: 'round' },
          children: [],
        },
        'cancel-btn': {
          type: 'Button',
          props: { label: 'Cancel', variant: 'outline' },
          children: [],
        },
        'nav-tabs': {
          type: 'Tabs',
          props: {
            orientation: 'vertical',
            variant: 'pill',
            tabs: [
              { label: 'General', value: 'general' },
              { label: 'Security', value: 'security' },
            ],
            value: { $bindState: '/activeTab' },
          },
          children: ['general-pane'],
        },
        'general-pane': {
          type: 'Text',
          props: { text: 'General settings' },
          children: [],
          visible: { $state: '/activeTab', eq: 'general' },
        },
      },
      state: { activeTab: 'general' },
    };

    const normalized = normalizeSpec(spec);
    const tsx = specToCumuloTsx(normalized);
    expect(tsx).toContain(
      '<HStack gap="sm" align="end" justify="between" wrap="wrap" width="full">',
    );
    expect(tsx).toContain('shape="round"');
    expect(tsx).toContain(
      '<Tabs.Root defaultValue="general" orientation="vertical" variant="pill">',
    );
    expect(tsx).toContain('<HStack gap="lg" align="start" width="full">');
  });

  it('rescues unknown container wrappers inside Grid instead of emptying children', () => {
    const spec: Spec = {
      root: 'main-layout',
      elements: {
        'main-layout': {
          type: 'Container',
          props: { size: 'lg', padding: 'md' },
          children: ['checkout-grid'],
        },
        'checkout-grid': {
          type: 'Grid',
          props: { columns: 2, gap: 'lg' },
          children: ['shipping-col', 'summary-col'],
        },
        'shipping-col': {
          type: 'GridItem',
          props: { title: 'Shipping Details' },
          children: ['shipping-form'],
          slots: { footer: ['place-order-btn'] },
        },
        'shipping-form': {
          type: 'Stack',
          props: { direction: 'column', gap: 'md' },
          children: ['name-input'],
        },
        'name-input': {
          type: 'Input',
          props: { label: 'Full Name', name: 'name', value: 'Jane Doe' },
          children: [],
        },
        'place-order-btn': {
          type: 'Button',
          props: { label: 'Place Order', variant: 'primary' },
          children: [],
        },
        'summary-col': {
          type: 'Grid.Item',
          props: {},
          children: ['summary-row'],
        },
        'summary-row': {
          type: 'Stack',
          props: { direction: 'row', justify: 'between' },
          children: ['total-label'],
        },
        'total-label': {
          type: 'Heading',
          props: { text: '$250.98', level: 'h3' },
          children: [],
        },
      },
    };

    const normalized = normalizeSpec(spec);
    expect(normalized.elements['checkout-grid']?.children).toEqual(['shipping-col', 'summary-col']);
    expect(normalized.elements['shipping-col']?.type).toBe('Card');
    expect(normalized.elements['shipping-col']?.slots?.footer).toEqual(['place-order-btn']);
    expect(normalized.elements['summary-col']?.type).toBe('Stack');

    const tsx = specToCumuloTsx(normalized);
    expect(tsx).toContain('<Grid.Root columns={{ initial: 1, md: 2 }} gap="lg">');
    expect(tsx).toContain('Shipping Details');
    expect(tsx).toContain('Place Order');
    expect(tsx).toContain('$250.98');
  });

  it('recovers missing parent repeat when a child uses $item and state has a matching array', () => {
    const spec: Spec = {
      root: 'skills-section',
      state: {
        tags: [{ label: 'Internal', color: 'gray' }],
        skills: [
          { id: 'ts', label: 'TypeScript', color: 'blue' },
          { id: 'react', label: 'React', color: 'cyan' },
        ],
      },
      elements: {
        'skills-section': {
          type: 'Stack',
          props: { direction: 'column', gap: 'sm' },
          children: ['skills-heading', 'skills-grid'],
        },
        'skills-heading': {
          type: 'Text',
          props: { text: 'Core Skills', variant: 'label', size: 'sm', weight: 'bold' },
          children: [],
        },
        'skills-grid': {
          type: 'Stack',
          props: { direction: 'row', gap: 'sm', wrap: 'wrap' },
          children: ['skill-badge'],
        },
        'skill-badge': {
          type: 'Badge',
          props: {
            text: { $item: 'label' },
            color: { $item: 'color' },
            variant: 'primary',
            size: 'sm',
          },
          children: [],
        },
      },
    };

    const normalized = normalizeSpec(spec);
    expect(normalized.elements['skills-grid']?.repeat).toEqual({
      statePath: '/skills',
      key: 'id',
    });
  });

  it('does not invent repeat when an ancestor already repeats or state has no matching array', () => {
    const spec: Spec = {
      root: 'root',
      state: {
        count: 3,
        users: [{ name: 'Ada' }],
      },
      elements: {
        root: {
          type: 'Stack',
          props: { direction: 'column', gap: 'sm' },
          children: ['unmatched-grid'],
        },
        'unmatched-grid': {
          type: 'Stack',
          props: { direction: 'row', gap: 'sm' },
          children: ['orphan-badge'],
        },
        'orphan-badge': {
          type: 'Badge',
          props: { text: { $item: 'label' }, color: { $item: 'color' } },
          children: [],
        },
      },
    };

    const normalized = normalizeSpec(spec);
    expect(normalized.elements['unmatched-grid']?.repeat).toBeUndefined();
  });

  it('wraps multi-child non-Panel content inside Panel in a spaced Stack while keeping split-pane Panels flush', () => {
    const spec: Spec = {
      root: 'workspace',
      elements: {
        workspace: {
          type: 'Panel',
          props: { direction: 'row', padding: 'none' },
          children: ['sidebar-panel', 'main-panel'],
        },
        'sidebar-panel': {
          type: 'Panel',
          props: { direction: 'column', divider: 'right', padding: 'md' },
          children: ['sidebar-title'],
        },
        'sidebar-title': {
          type: 'Heading',
          props: { text: 'Status', level: 'h3' },
          children: [],
        },
        'main-panel': {
          type: 'Panel',
          props: { direction: 'column', padding: 'lg' },
          children: ['alert-1', 'divider-1', 'heading-1'],
        },
        'alert-1': {
          type: 'Alert',
          props: { title: 'High Latency', intent: 'warning' },
          children: [],
        },
        'divider-1': {
          type: 'Divider',
          props: {},
          children: [],
        },
        'heading-1': {
          type: 'Heading',
          props: { text: 'Regional Uptime', level: 'h2' },
          children: [],
        },
      },
    };

    const normalized = normalizeSpec(spec);
    // Split-pane Panel holding child Panels stays flush (no extra Stack wrapper)
    expect(normalized.elements.workspace?.children).toEqual(['sidebar-panel', 'main-panel']);
    // Single-child Panel stays untouched
    expect(normalized.elements['sidebar-panel']?.children).toEqual(['sidebar-title']);
    // Multi-child content Panel gets a spaced Stack wrapper
    expect(normalized.elements['main-panel']?.children).toEqual(['main-panel__content']);
    expect(normalized.elements['main-panel__content']).toEqual({
      type: 'Stack',
      props: { direction: 'column', gap: 'lg', width: 'full' },
      children: ['alert-1', 'divider-1', 'heading-1'],
    });
  });

  it('registers every DOCS_ICON_NAMES entry and exposes Icon in system prompt and TSX codegen', async () => {
    const { getIcon } = await import('@cumulo/core/icons');
    const { DOCS_ICON_NAMES } = await import('../iconNames');
    await import('../icons');

    for (const name of DOCS_ICON_NAMES) {
      expect(getIcon(name), `Expected docs icon "${name}" to be registered`).toBeDefined();
    }

    expect(CUMULO_SYSTEM_PROMPT).toContain('Icon');
    expect(CUMULO_SYSTEM_PROMPT).toContain('"search"');
    expect(CUMULO_SYSTEM_PROMPT).toContain('"rocket"');

    const spec: Spec = {
      root: 'root',
      elements: {
        root: {
          type: 'Stack',
          props: { direction: 'column', gap: 'md' },
          children: ['icon', 'metric', 'search', 'list', 'dl', 'btn'],
        },
        icon: {
          type: 'Icon',
          props: { name: 'sparkles', size: 'md', color: 'primary', label: 'Featured' },
          children: [],
        },
        metric: {
          type: 'Metric',
          props: { label: 'Revenue', value: '$48.2k', icon: 'banknotes', change: '+12%' },
          children: [],
        },
        search: {
          type: 'Input',
          props: { label: 'Search', name: 'q', icon: 'search', placeholder: 'Filter...' },
          children: [],
        },
        list: {
          type: 'List',
          props: { items: ['Unlimited projects', 'SSO'], icon: 'check' },
          children: [],
        },
        dl: {
          type: 'DescriptionList',
          props: { items: [{ term: 'Email', description: 'ada@example.com', icon: 'mail' }] },
          children: [],
        },
        btn: {
          type: 'Button',
          props: { label: 'Deploy', icon: 'rocket', iconPosition: 'end' },
          children: [],
        },
      },
    };

    const tsx = specToCumuloTsx(spec);
    expect(tsx).toContain("import { Icon } from '@cumulo/core/components/Icon';");
    expect(tsx).toContain('<Icon name="sparkles" size="md" color="primary" label="Featured" />');
    expect(tsx).toContain('<Icon name="banknotes" size="xs" color="muted" />');
    expect(tsx).toContain('leading={<Icon name="search" size="xs" />}');
    expect(tsx).toContain('variant="icon" icon={<Icon name="check" size="xs" />}');
    expect(tsx).toContain('<DescriptionList.Term icon={<Icon name="mail" size="xs" />}>');
    expect(tsx).toContain('icon={<Icon name="rocket" />}');
    expect(tsx).toContain('iconPosition="end"');
  });

  it('resolves Lucide, Heroicon, and generic icon aliases in parseIconName and specToCumuloTsx', () => {
    expect(parseIconName('alertTriangle')).toBe('warning');
    expect(parseIconName('alert-triangle')).toBe('warning');
    expect(parseIconName('AlertTriangleIcon')).toBe('warning');
    expect(parseIconName('zap')).toBe('bolt');
    expect(parseIconName('activity')).toBe('trendingUp');
    expect(parseIconName('alert')).toBe('error');
    expect(parseIconName('shoppingCart')).toBe('cart');
    expect(parseIconName('swatch')).toBe('palette');
    expect(parseIconName('doesNotExist')).toBeUndefined();

    const spec: Spec = {
      root: 'root',
      elements: {
        root: {
          type: 'Stack',
          props: { direction: 'column', gap: 'md' },
          children: ['energy-metric', 'escalate-btn'],
        },
        'energy-metric': {
          type: 'Metric',
          props: { label: 'Grid Draw', value: '1.2 kW', icon: 'zap' },
          children: [],
        },
        'escalate-btn': {
          type: 'Button',
          props: { label: 'Escalate', icon: 'alertTriangle', intent: 'error' },
          children: [],
        },
      },
    };

    const tsx = specToCumuloTsx(spec);
    expect(tsx).toContain('<Icon name="bolt" size="xs" color="muted" />');
    expect(tsx).toContain('icon={<Icon name="warning" />}');
  });

  it('rescues misplaced root-level props while preserving explicit props precedence', () => {
    const rawSpec = {
      root: 'root',
      elements: {
        root: {
          type: 'Stack',
          props: { direction: 'column', gap: 'md' },
          children: ['stream-switch', 'json-switch'],
        },
        'stream-switch': {
          type: 'Switch',
          label: 'Stream responses',
          checked: { $bindState: '/stream' },
          props: { name: 'stream' },
          children: [],
        },
        'json-switch': {
          type: 'Switch',
          label: 'Fallback root label',
          props: { label: 'Explicit JSON mode', name: 'jsonMode', checked: false },
          children: [],
        },
      },
      state: { stream: true },
    };

    const validated = parseAndValidateSpec(rawSpec);
    expect(validated.spec).toBeDefined();
    if (!validated.spec) throw new Error(validated.error);

    const streamSwitch = validated.spec.elements['stream-switch'];
    expect(streamSwitch?.props).toEqual({
      name: 'stream',
      label: 'Stream responses',
      checked: { $bindState: '/stream' },
    });
    expect(streamSwitch && Object.hasOwn(streamSwitch, 'label')).toBe(false);
    expect(streamSwitch && Object.hasOwn(streamSwitch, 'checked')).toBe(false);

    const jsonSwitch = validated.spec.elements['json-switch'];
    expect(jsonSwitch?.props.label).toBe('Explicit JSON mode');
    expect(jsonSwitch && Object.hasOwn(jsonSwitch, 'label')).toBe(false);
  });

  it('strips redundant Metric prefix and suffix already embedded in value', () => {
    const spec: Spec = {
      root: 'metrics',
      elements: {
        metrics: {
          type: 'Grid',
          props: { columns: 3, gap: 'md' },
          children: ['capital', 'sla', 'latency'],
        },
        capital: {
          type: 'Metric',
          props: { label: 'Committed Capital', value: '$8.4M', prefix: '$' },
          children: [],
        },
        sla: {
          type: 'Metric',
          props: { label: 'Fulfillment SLA', value: '98.4%', suffix: '%' },
          children: [],
        },
        latency: {
          type: 'Metric',
          props: { label: 'Latency', value: '142', prefix: '~', suffix: 'ms' },
          children: [],
        },
      },
    };

    const normalized = normalizeSpec(spec);
    expect(normalized.elements.capital?.props.prefix).toBeUndefined();
    expect(normalized.elements.sla?.props.suffix).toBeUndefined();
    expect(normalized.elements.latency?.props.prefix).toBe('~');
    expect(normalized.elements.latency?.props.suffix).toBe('ms');
  });

  it('deduplicates tab panels mounted outside Tabs and prunes emptied sibling wrapper Stacks', () => {
    const spec: Spec = {
      root: 'hub',
      elements: {
        hub: {
          type: 'Stack',
          props: { direction: 'column', gap: 'lg' },
          children: ['room-tabs', 'duplicate-display'],
        },
        'room-tabs': {
          type: 'Tabs',
          props: {
            orientation: 'vertical',
            tabs: [
              { label: 'Living Room', value: 'living' },
              { label: 'Kitchen', value: 'kitchen' },
            ],
            value: { $bindState: '/activeRoom' },
          },
          children: ['living-panel', 'kitchen-panel'],
        },
        'duplicate-display': {
          type: 'Stack',
          props: { direction: 'column', gap: 'md' },
          children: ['living-panel', 'kitchen-panel'],
        },
        'living-panel': {
          type: 'Card',
          props: { title: 'Living Room Climate' },
          visible: { $state: '/activeRoom', eq: 'living' },
          children: ['living-note'],
        },
        'kitchen-panel': {
          type: 'Card',
          props: { title: 'Kitchen Appliances' },
          visible: { $state: '/activeRoom', eq: 'kitchen' },
          children: ['kitchen-note'],
        },
        'living-note': {
          type: 'Text',
          props: { text: 'Target 72°F' },
          children: [],
        },
        'kitchen-note': {
          type: 'Text',
          props: { text: 'Eco ventilation active' },
          children: [],
        },
      },
      state: { activeRoom: 'living' },
    };

    const normalized = normalizeSpec(spec);
    expect(normalized.elements['room-tabs']?.children).toEqual(['living-panel', 'kitchen-panel']);
    expect(normalized.elements['duplicate-display']).toBeUndefined();
    expect(normalized.elements.hub?.children).toEqual(['room-tabs']);
    expect(normalized.elements['living-panel']).toBeDefined();
    expect(normalized.elements['kitchen-panel']).toBeDefined();
  });

  it('validates and emits nested Menu submenus up to 2 levels', () => {
    const spec: Spec = {
      root: 'doc-menu',
      elements: {
        'doc-menu': {
          type: 'Menu',
          props: {
            triggerLabel: 'Document',
            triggerIcon: null,
            triggerVariant: null,
            triggerSize: null,
            placement: 'bottom-start',
            items: [
              { label: 'Open', value: 'open', shortcut: '⌘O' },
              {
                label: 'Export',
                value: 'export',
                children: [
                  { label: 'PDF', value: 'pdf' },
                  {
                    label: 'Image',
                    value: 'image',
                    children: [
                      { label: 'PNG', value: 'png' },
                      { label: 'SVG', value: 'svg' },
                    ],
                  },
                ],
              },
              { label: 'Delete', value: 'delete', intent: 'error' },
            ],
          },
          children: [],
        },
      },
    };

    const validated = parseAndValidateSpec(spec);
    expect('spec' in validated).toBe(true);
    expect(CUMULO_SYSTEM_PROMPT).toContain('nested submenus');

    const tsx = specToCumuloTsx(spec);
    expect(tsx).toContain('<Menu.Sub>');
    expect(tsx).toContain('<Menu.SubTrigger>Export</Menu.SubTrigger>');
    expect(tsx).toContain('<Menu.SubTrigger>Image</Menu.SubTrigger>');
    expect(tsx).toContain('<Menu.SubContent>');
    expect(tsx).toContain('<Menu.Item>PNG</Menu.Item>');
    expect(tsx).toContain('<Menu.Item>SVG</Menu.Item>');
    expect(tsx).toContain('<Menu.Item intent="error">Delete</Menu.Item>');
  });

  it('documents TagGroup and emits valid Tag.Group/Tag.Item TSX', () => {
    expect(CUMULO_SYSTEM_PROMPT).toContain('TagGroup');
    const spec: Spec = {
      root: 'tags',
      elements: {
        tags: {
          type: 'TagGroup',
          props: {
            label: 'Topic filters',
            selectionMode: 'multiple',
            variant: 'outline',
            size: 'sm',
            value: ['react'],
            items: [
              { label: 'React', value: 'react', color: 'blue', removable: true },
              { label: 'CSS', value: 'css' },
            ],
          },
          children: [],
        },
      },
    };

    const tsx = specToCumuloTsx(spec);
    expect(tsx).toContain("import * as Tag from '@cumulo/core/components/Tag';");
    expect(tsx).toContain(
      '<Tag.Group aria-label="Topic filters" selectionMode="multiple" variant="outline" defaultValue={["react"]}>',
    );
    expect(tsx).toContain('<Tag.Item value="react" color="blue" removable>React</Tag.Item>');
    expect(tsx).toContain('<Tag.Item value="css">CSS</Tag.Item>');
  });

  it('validates and emits Carousel TSX with controls, viewport slides, and indicators', () => {
    const rawSpec = {
      root: 'gallery',
      elements: {
        gallery: {
          type: 'Carousel',
          props: {
            label: 'Featured cards',
            slidesPerView: 2,
            loop: false,
            gap: 'lg',
            showControls: true,
            showIndicators: true,
          },
          children: ['slide-a', 'slide-b', 'slide-c'],
        },
        'slide-a': { type: 'Text', props: { text: 'Alpha' }, children: [] },
        'slide-b': { type: 'Text', props: { text: 'Beta' }, children: [] },
        'slide-c': { type: 'Text', props: { text: 'Gamma' }, children: [] },
      },
    };

    const validated = parseAndValidateSpec(rawSpec);
    expect(validated.spec).toBeDefined();
    if (!validated.spec) throw new Error(validated.error);

    const tsx = specToCumuloTsx(validated.spec);
    expect(tsx).toContain("import * as Carousel from '@cumulo/core/components/Carousel';");
    expect(tsx).toContain('<Carousel.Root');
    expect(tsx).toContain('aria-label="Featured cards"');
    expect(tsx).toContain('slidesPerView={2}');
    expect(tsx).toContain('loop={false}');
    expect(tsx).toContain('gap="lg"');
    expect(tsx).toContain('<Carousel.Prev />');
    expect(tsx).toContain('<Carousel.Next />');
    expect(tsx).toContain('<Carousel.Viewport>');
    expect(tsx).toContain('<Carousel.Slide>');
    expect(tsx).toContain('<Carousel.Indicators />');
    expect(CUMULO_SYSTEM_PROMPT).toContain('Carousel');
  });
});

import { ApiError, ThinkingLevel } from '@google/genai';
import type { Spec } from '@json-render/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import handler, { config } from '../../../../netlify/functions/compose.mts';
import {
  ComposeError,
  DEFAULT_FAST_MODEL,
  DEFAULT_QUALITY_MODEL,
  GEMINI_DECISION_MODEL,
  composeCumuloUi,
  describeUpstreamError,
  parseInitialSpec,
  selectGenerationTarget,
  type ComposeEvent,
  type GeminiComposeClient,
} from './compose';
import { highlightComposeOutputs } from './highlightServer';
import { specToCumuloTsx } from './specToTsx';

async function* streamFromStrings(chunks: readonly string[]): AsyncGenerator<{ text: string }> {
  for (const text of chunks) {
    yield { text };
  }
}

function createMockClient(options: {
  decision?: {
    noul: number;
    confidence: number;
    complexity?: 'simple' | 'standard' | 'complex';
    interaction?: 'static' | 'form' | 'app';
  };
  decisionError?: Error;
  streamBatches?: readonly (readonly string[] | Error)[];
}): {
  client: GeminiComposeClient;
  decisionMock: ReturnType<typeof vi.fn<GeminiComposeClient['decisions']['create']>>;
  generateMock: ReturnType<typeof vi.fn<GeminiComposeClient['models']['generateContentStream']>>;
} {
  const decisionMock = vi.fn<GeminiComposeClient['decisions']['create']>();
  if (options.decisionError) {
    decisionMock.mockRejectedValue(options.decisionError);
  } else {
    const decision = options.decision ?? {
      noul: 0.96,
      confidence: 0.96,
      complexity: 'standard',
      interaction: 'form',
    };
    decisionMock.mockResolvedValue({
      answers: {
        is_ui_request: {
          type: 'noul',
          noul: decision.noul,
          confidence: decision.confidence,
        },
        complexity: {
          type: 'choice',
          choice: decision.complexity ?? 'standard',
          confidence: 0.9,
          probabilities: { simple: 0.1, standard: 0.8, complex: 0.1 },
        },
        interaction: {
          type: 'choice',
          choice: decision.interaction ?? 'form',
          confidence: 0.88,
          probabilities: { static: 0.1, form: 0.8, app: 0.1 },
        },
      },
      usage: { total_input_tokens: 180, total_output_tokens: 0, total_tokens: 180 },
    });
  }

  let callIndex = 0;
  const batches = options.streamBatches ?? [];
  const generateMock = vi
    .fn<GeminiComposeClient['models']['generateContentStream']>()
    .mockImplementation(async () => {
      const batch = batches[callIndex] ?? [];
      callIndex += 1;
      if (batch instanceof Error) {
        throw batch;
      }
      return streamFromStrings(batch);
    });

  return {
    client: {
      decisions: { create: decisionMock },
      models: { generateContentStream: generateMock },
    },
    decisionMock,
    generateMock,
  };
}

describe('Cumulo hybrid generative UI composition', () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalQualityModel = process.env.GEMINI_QUALITY_MODEL;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalGeminiKey;
    if (originalQualityModel === undefined) delete process.env.GEMINI_QUALITY_MODEL;
    else process.env.GEMINI_QUALITY_MODEL = originalQualityModel;
  });

  it('rejects non-UI prompts via gemini-decision-1 without calling the generative model', async () => {
    const { client, decisionMock, generateMock } = createMockClient({
      decision: { noul: 0.08, confidence: 0.92, complexity: 'simple', interaction: 'static' },
    });

    const events: ComposeEvent[] = [];
    for await (const event of composeCumuloUi({
      prompt: 'Write me a poem about the Roman Empire',
      client,
    })) {
      events.push(event);
    }

    expect(decisionMock).toHaveBeenCalledTimes(1);
    expect(decisionMock.mock.calls[0][0].model).toBe(GEMINI_DECISION_MODEL);
    expect(generateMock).not.toHaveBeenCalled();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: 'complete',
      spec: null,
      stopReason: 'rejected',
    });
  });

  it('routes complexity to fast reliable models and low-latency thinking levels', () => {
    expect(selectGenerationTarget('simple', {})).toEqual({
      model: DEFAULT_FAST_MODEL,
      thinkingLevel: ThinkingLevel.MINIMAL,
    });
    expect(selectGenerationTarget('standard', {})).toEqual({
      model: DEFAULT_FAST_MODEL,
      thinkingLevel: ThinkingLevel.MINIMAL,
    });
    expect(selectGenerationTarget('complex', {})).toEqual({
      model: DEFAULT_QUALITY_MODEL,
      thinkingLevel: ThinkingLevel.LOW,
    });
  });

  it('streams progressive Cumulo specs and validates Card footer slots and state bindings', async () => {
    const jsonlChunks = [
      '```jsonl\n{"op":"add","path":"/root","value":"settings-card"}\n',
      '{"op":"add","path":"/elements/settings-card","value":{"type":"Card","props":{"title":"Account settings","description":"Update your profile preferences.","padding":"lg","level":1},"children":["name-input"],"slots":{"footer":["reset-btn","save-btn"]}}}\n',
      '{"op":"add","path":"/elements/name-input","value":{"type":"Input","props":{"label":"Full name","name":"fullName","type":"text","placeholder":"Maya Chen","value":{"$bindState":"/form/fullName"}},"children":[]}}\n',
      '{"op":"add","path":"/elements/reset-btn","value":{"type":"Button","props":{"label":"Reset","variant":"outline","intent":"primary","size":"md","width":"auto","disabled":false},"on":{"press":{"action":"setState","params":{"statePath":"/form/fullName","value":"Maya Chen"}}},"children":[]}}\n',
      '{"op":"add","path":"/elements/save-btn","value":{"type":"Button","props":{"label":"Save changes","variant":"primary","intent":"primary","size":"md","width":"auto","disabled":false},"on":{"press":{"action":"formSubmit","params":{"formName":"Account settings"}}},"children":[]}}\n',
      '{"op":"add","path":"/state/form","value":{"fullName":"Maya Chen"}}\n```\n',
    ];

    const { client, generateMock } = createMockClient({
      decision: { noul: 0.98, confidence: 0.98, complexity: 'complex', interaction: 'form' },
      streamBatches: [jsonlChunks],
    });

    const stepSpecs: Spec[] = [];
    let finalSpec: Spec | null = null;
    let stopReason: string | undefined;

    for await (const event of composeCumuloUi({
      prompt: 'Create account settings with full name, Save changes and Reset buttons',
      client,
    })) {
      if (event.type === 'step') {
        stepSpecs.push(event.spec);
      } else {
        finalSpec = event.spec;
        stopReason = event.stopReason;
      }
    }

    expect(stepSpecs.length).toBeGreaterThanOrEqual(2);
    expect(stopReason).toBe('complete');
    expect(finalSpec).not.toBeNull();
    expect(finalSpec?.root).toBe('settings-card');
    expect(finalSpec?.elements['settings-card']?.slots?.footer).toEqual(['reset-btn', 'save-btn']);
    expect(finalSpec?.state).toEqual({ form: { fullName: 'Maya Chen' } });

    expect(generateMock).toHaveBeenCalledTimes(1);
    const callParams = generateMock.mock.calls[0][0];
    expect(callParams.model).toBe(DEFAULT_QUALITY_MODEL);
    expect(callParams.config?.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.LOW });
    expect(callParams.config?.temperature).toBeUndefined();
    expect(callParams.config?.topP).toBeUndefined();
    expect(callParams.config?.topK).toBeUndefined();
  });

  it('automatically falls back to the fast model when an overridden quality model returns 503', async () => {
    process.env.GEMINI_QUALITY_MODEL = 'gemini-3.6-flash';
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fallbackChunks = [
      '{"op":"add","path":"/root","value":"dash"}\n',
      '{"op":"add","path":"/elements/dash","value":{"type":"Heading","props":{"text":"Sales Overview","level":"h2"},"children":[]}}\n',
    ];

    const { client, generateMock } = createMockClient({
      decision: { noul: 0.99, confidence: 0.99, complexity: 'complex', interaction: 'app' },
      streamBatches: [
        new ApiError({
          status: 503,
          message: JSON.stringify({
            error: {
              code: 503,
              status: 'UNAVAILABLE',
              message: 'The model is overloaded. Please try again later.',
            },
          }),
        }),
        fallbackChunks,
      ],
    });

    let finalSpec: Spec | null = null;
    for await (const event of composeCumuloUi({
      prompt: 'Generate a sales overview dashboard',
      client,
    })) {
      if (event.type === 'complete') {
        finalSpec = event.spec;
      }
    }

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(generateMock).toHaveBeenCalledTimes(2);
    expect(generateMock.mock.calls[0][0].model).toBe('gemini-3.6-flash');
    expect(generateMock.mock.calls[1][0].model).toBe(DEFAULT_FAST_MODEL);
    expect(finalSpec?.elements.dash?.props).toMatchObject({ text: 'Sales Overview' });
  });

  it('throws a structured ComposeError and parses upstream ApiError JSON while redacting keys', async () => {
    const parsed = describeUpstreamError(
      new ApiError({
        status: 429,
        message: JSON.stringify({
          error: {
            code: 429,
            status: 'RESOURCE_EXHAUSTED',
            message: 'Quota exceeded for key AIzaSySecretKeyValue1234567890',
          },
        }),
      }),
    );

    expect(parsed).toEqual({
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'Quota exceeded for key [redacted-key]',
    });

    const { client } = createMockClient({
      decision: { noul: 0.99, confidence: 0.99, complexity: 'simple', interaction: 'static' },
      streamBatches: [
        new ApiError({
          status: 429,
          message: JSON.stringify({
            error: {
              code: 429,
              status: 'RESOURCE_EXHAUSTED',
              message: 'Rate limit exceeded.',
            },
          }),
        }),
      ],
    });

    let caught: unknown;
    try {
      for await (const _event of composeCumuloUi({
        prompt: 'Build a profile card',
        client,
      })) {
        // exhaust stream
      }
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ComposeError);
    if (!(caught instanceof ComposeError)) throw new Error('Expected ComposeError');
    expect(caught.message).toBe('Rate limit exceeded.');
    expect(caught.detail).toMatchObject({
      stage: 'generate',
      model: DEFAULT_FAST_MODEL,
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
    });
  });

  it('applies single-call surgical edits without mutating initialSpec and highlights TSX output', async () => {
    const initialSpec: Spec = {
      root: 'profile-card',
      elements: {
        'profile-card': {
          type: 'Card',
          props: { title: 'Maya Chen', description: 'Product Designer', padding: 'lg', level: 1 },
          children: ['header-row'],
        },
        'header-row': {
          type: 'Stack',
          props: { direction: 'horizontal', gap: 'md', align: 'center', justify: 'start' },
          children: ['avatar', 'membership-badge'],
        },
        avatar: {
          type: 'Avatar',
          props: { src: null, name: 'Maya Chen', size: 'md', color: 'neutral', shape: 'circle' },
          children: [],
        },
        'membership-badge': {
          type: 'Badge',
          props: { text: 'Pro member', intent: 'primary', variant: 'secondary', color: null },
          children: [],
        },
      },
    };

    const parsed = parseInitialSpec(initialSpec);
    expect(parsed).toEqual(initialSpec);

    const { client, generateMock } = createMockClient({
      decision: { noul: 0.95, confidence: 0.95, complexity: 'simple', interaction: 'static' },
      streamBatches: [
        [
          '{"op":"replace","path":"/elements/avatar/props/color","value":"yellow"}\n',
          '{"op":"replace","path":"/elements/membership-badge/props/color","value":"yellow"}\n',
        ],
      ],
    });

    let editedSpec: Spec | null = null;
    for await (const event of composeCumuloUi({
      prompt: 'Make the avatar and badge yellow',
      initialSpec: parsed,
      client,
    })) {
      if (event.type === 'complete') {
        editedSpec = event.spec;
      }
    }

    expect(generateMock).toHaveBeenCalledTimes(1);
    expect(generateMock.mock.calls[0][0].model).toBe(DEFAULT_FAST_MODEL);
    expect(initialSpec.elements.avatar.props.color).toBe('neutral');
    expect(editedSpec?.elements.avatar.props).toMatchObject({ size: 'md', color: 'yellow' });
    expect(editedSpec?.elements['membership-badge'].props).toMatchObject({ color: 'yellow' });

    if (!editedSpec) throw new Error('Expected editedSpec');
    const highlighted = await highlightComposeOutputs(editedSpec);
    expect(highlighted.code).toContain("import * as Avatar from '@cumulo/core/components/Avatar';");
    expect(highlighted.code).toContain('color="yellow"');
    expect(highlighted.code).toContain('<Badge color="yellow">Pro member</Badge>');
    expect(highlighted.codeHtml).toContain('class="shiki cumulo-theme"');
    expect(highlighted.codeHtml).toContain('--shiki-');
    expect(highlighted.specHtml).toContain('class="shiki cumulo-theme"');
  });

  it('repairs empty first-pass output and falls back gracefully on router errors', async () => {
    const nonPatchFirstPass = ['Here is your dashboard layout.'];
    const repairSecondPass = [
      '{"op":"add","path":"/root","value":"root-heading"}\n',
      '{"op":"add","path":"/elements/root-heading","value":{"type":"Heading","props":{"text":"Recovered Dashboard","level":"h2"},"children":[]}}\n',
    ];

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { client, generateMock } = createMockClient({
      decisionError: new Error('Temporary router outage'),
      streamBatches: [nonPatchFirstPass, repairSecondPass],
    });

    let finalSpec: Spec | null = null;
    for await (const event of composeCumuloUi({
      prompt: 'Build a dashboard header',
      client,
    })) {
      if (event.type === 'complete') {
        finalSpec = event.spec;
      }
    }

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(generateMock).toHaveBeenCalledTimes(2);
    expect(finalSpec?.elements['root-heading']?.props).toMatchObject({
      text: 'Recovered Dashboard',
    });
  });

  it('accepts a full JSON spec fallback when the model emits a single JSON object', async () => {
    const fullSpecJson = JSON.stringify({
      root: 'pricing-heading',
      elements: {
        'pricing-heading': {
          type: 'Heading',
          props: { text: 'Pricing Plans', level: 'h2' },
          children: [],
        },
      },
    });

    const { client, generateMock } = createMockClient({
      decision: { noul: 0.99, confidence: 0.99, complexity: 'standard', interaction: 'static' },
      streamBatches: [['```json\n', fullSpecJson, '\n```']],
    });

    let finalSpec: Spec | null = null;
    for await (const event of composeCumuloUi({
      prompt: 'Build a pricing page',
      client,
    })) {
      if (event.type === 'complete') {
        finalSpec = event.spec;
      }
    }

    expect(generateMock).toHaveBeenCalledTimes(1);
    expect(finalSpec?.elements['pricing-heading']?.props).toMatchObject({
      text: 'Pricing Plans',
    });
  });

  it('parses specs with repeat and visible and renders them cleanly in specToCumuloTsx', () => {
    const interactiveSpec: Spec = {
      root: 'tasks-card',
      elements: {
        'tasks-card': {
          type: 'Card',
          props: { title: 'Sprint Tasks', description: null, padding: 'lg', level: 1 },
          children: ['shortcut-row', 'task-list', 'hidden-panel'],
        },
        'shortcut-row': {
          type: 'Stack',
          props: { direction: 'horizontal', gap: 'sm', align: 'center', justify: 'start' },
          children: ['kbd-add', 'spinner-sync'],
        },
        'kbd-add': {
          type: 'Kbd',
          props: { keys: '⌘K', size: 'sm' },
          children: [],
        },
        'spinner-sync': {
          type: 'Spinner',
          props: { size: 'sm', intent: 'muted', label: 'Syncing' },
          children: [],
        },
        'task-list': {
          type: 'Stack',
          props: { direction: 'vertical', gap: 'sm', align: 'stretch', justify: 'start' },
          repeat: { statePath: '/tasks', key: 'id' },
          children: ['task-item'],
        },
        'task-item': {
          type: 'Checkbox',
          props: {
            label: { $item: 'title' },
            name: 'task',
            checked: { $bindItem: 'done' },
          },
          children: [],
        },
        'hidden-panel': {
          type: 'Text',
          props: { text: 'Archived tasks', variant: 'muted', size: null, weight: null },
          visible: { $state: '/showArchived', eq: true },
          children: [],
        },
      },
      state: {
        showArchived: false,
        tasks: [
          { id: '1', title: 'Ship hybrid router', done: true },
          { id: '2', title: 'Review TSX preview', done: false },
        ],
      },
    };

    expect(parseInitialSpec(interactiveSpec)).toEqual(interactiveSpec);

    const tsx = specToCumuloTsx(interactiveSpec);
    expect(tsx).toContain("import { Kbd } from '@cumulo/core/components/Kbd';");
    expect(tsx).toContain("import { Spinner } from '@cumulo/core/components/Spinner';");
    expect(tsx).toContain('<Kbd>⌘K</Kbd>');
    expect(tsx).toContain('<Spinner size="sm" intent="muted" label="Syncing" />');
    expect(tsx).toContain('Ship hybrid router');
    expect(tsx).toContain('Review TSX preview');
    expect(tsx).not.toContain('Archived tasks');
  });

  it('auto-heals Table elements that mistakenly use repeat with empty rows and missing child refs', async () => {
    const brokenTableSpec = {
      root: 'orders-table',
      elements: {
        'orders-table': {
          type: 'Table',
          props: {
            columns: ['Order ID', 'Customer', 'Amount'],
            rows: [],
          },
          children: ['order-row'],
          repeat: {
            statePath: '/orders',
            key: 'id',
          },
        },
      },
      state: {
        orders: [
          ['#ORD-9421', 'Sarah Jenkins', '$142.00'],
          ['#ORD-9420', 'Michael Chang', '$89.50'],
        ],
      },
    };

    const parsed = parseInitialSpec(brokenTableSpec);
    expect(parsed).toBeDefined();
    expect(parsed?.elements['orders-table']?.repeat).toBeUndefined();
    expect(parsed?.elements['orders-table']?.children).toEqual([]);
    expect(parsed?.elements['orders-table']?.props.rows).toEqual({ $state: '/orders' });

    if (!parsed) throw new Error('Expected healed spec');
    const tsx = specToCumuloTsx(parsed);
    expect(tsx).toContain('#ORD-9421');
    expect(tsx).toContain('Sarah Jenkins');

    const { client, generateMock } = createMockClient({
      decision: { noul: 0.99, confidence: 0.99, complexity: 'standard', interaction: 'static' },
      streamBatches: [
        [
          '{"op":"add","path":"/root","value":"orders-table"}\n',
          '{"op":"add","path":"/elements/orders-table","value":{"type":"Table","props":{"columns":["Order ID","Customer"],"rows":[]},"children":["order-row"],"repeat":{"statePath":"/orders"}}}\n',
          '{"op":"add","path":"/state/orders","value":[["#ORD-9421","Sarah Jenkins"]]}\n',
        ],
      ],
    });

    let finalSpec: Spec | null = null;
    for await (const event of composeCumuloUi({
      prompt: 'Show recent orders table',
      client,
    })) {
      if (event.type === 'complete') {
        finalSpec = event.spec;
      }
    }

    expect(generateMock).toHaveBeenCalledTimes(1);
    expect(finalSpec?.elements['orders-table']?.repeat).toBeUndefined();
    expect(finalSpec?.elements['orders-table']?.props.rows).toEqual({ $state: '/orders' });
  });

  it('renders RadioGroup options as self-closing Field.Radio inputs paired with Field.Label', () => {
    const radioSpec: Spec = {
      root: 'delivery',
      elements: {
        delivery: {
          type: 'RadioGroup',
          props: {
            label: 'Delivery speed',
            name: 'deliverySpeed',
            options: ['Standard (3-5 days)', 'Express ($15)'],
            value: 'Standard (3-5 days)',
          },
          children: [],
        },
      },
    };

    const tsx = specToCumuloTsx(radioSpec);
    expect(tsx).toContain('<Field.Root direction="row" gap="xs" align="center">');
    expect(tsx).toContain('<Field.Radio value="Standard (3-5 days)" />');
    expect(tsx).toContain('<Field.Label>Standard (3-5 days)</Field.Label>');
    expect(tsx).not.toContain('</Field.Radio>');
  });

  it('renders Header with actions slot and clamps Stack gap "none" to "sm"', () => {
    const headerAndStackSpec: Spec = {
      root: 'page',
      elements: {
        page: {
          type: 'Stack',
          props: { direction: 'vertical', gap: 'none' },
          children: ['top-header'],
        },
        'top-header': {
          type: 'Header',
          props: {
            title: 'Sales Overview',
            description: 'Real-time quarterly analytics.',
            level: 'h1',
          },
          children: [],
          slots: {
            actions: ['export-btn'],
          },
        },
        'export-btn': {
          type: 'Button',
          props: { label: 'Export', variant: 'outline' },
          children: [],
        },
      },
    };

    const parsed = parseInitialSpec(headerAndStackSpec);
    expect(parsed?.elements.page?.props.gap).toBe('sm');

    if (!parsed) throw new Error('Expected parsed spec');
    const tsx = specToCumuloTsx(parsed);
    expect(tsx).toContain("import { Header } from '@cumulo/core/components/Header';");
    expect(tsx).toContain('<VStack gap="sm" width="full">');
    expect(tsx).toContain('title="Sales Overview"');
    expect(tsx).toContain('description="Real-time quarterly analytics."');
    expect(tsx).toContain('<Button variant="outline">Export</Button>');
  });

  it('auto-converts invented TabPanel elements into visible-gated Stacks and renders Tabs children', () => {
    const tabPanelSpec = {
      root: 'prefs-tabs',
      elements: {
        'prefs-tabs': {
          type: 'Tabs',
          props: {
            tabs: [
              { label: 'Keybindings', value: 'shortcuts' },
              { label: 'Editor Settings', value: 'settings' },
            ],
            value: { $bindState: '/currentTab' },
          },
          children: ['shortcuts-panel', 'settings-panel'],
        },
        'shortcuts-panel': {
          type: 'TabPanel',
          props: { value: 'shortcuts' },
          children: ['shortcuts-text'],
        },
        'shortcuts-text': {
          type: 'Text',
          props: { text: 'Press ⌘K to open commands' },
          children: [],
        },
        'settings-panel': {
          type: 'TabContent',
          props: { value: 'settings' },
          children: ['settings-text'],
        },
        'settings-text': {
          type: 'Text',
          props: { text: 'Font size 14px' },
          children: [],
        },
      },
      state: {
        currentTab: 'shortcuts',
      },
    };

    const parsed = parseInitialSpec(tabPanelSpec);
    expect(parsed?.elements['shortcuts-panel']?.type).toBe('Stack');
    expect(parsed?.elements['shortcuts-panel']?.visible).toEqual({
      $state: '/currentTab',
      eq: 'shortcuts',
    });
    expect(parsed?.elements['settings-panel']?.type).toBe('Stack');
    expect(parsed?.elements['settings-panel']?.visible).toEqual({
      $state: '/currentTab',
      eq: 'settings',
    });

    if (!parsed) throw new Error('Expected parsed spec');
    const tsx = specToCumuloTsx(parsed);
    expect(tsx).toContain('<Tabs.Root defaultValue="shortcuts">');
    expect(tsx).toContain('Press ⌘K to open commands');
    expect(tsx).not.toContain('Font size 14px');
  });

  it('exposes /api/compose and returns detailed error messages for invalid requests and missing config', async () => {
    expect(config.path).toBe('/api/compose');

    const getRes = await handler(new Request('https://cumulo.dev/api/compose', { method: 'GET' }));
    expect(getRes.status).toBe(405);
    expect(await getRes.json()).toMatchObject({
      error: expect.stringContaining('Method "GET" not allowed'),
    });

    const invalidSpecRes = await handler(
      new Request('https://cumulo.dev/api/compose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Update', initialSpec: { invalid: true } }),
      }),
    );
    expect(invalidSpecRes.status).toBe(400);
    expect(await invalidSpecRes.json()).toMatchObject({
      error: expect.stringContaining('initialSpec'),
    });

    delete process.env.GEMINI_API_KEY;

    const missingKeyRes = await handler(
      new Request('https://cumulo.dev/api/compose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Account settings' }),
      }),
    );
    expect(missingKeyRes.status).toBe(503);
    expect(await missingKeyRes.json()).toMatchObject({
      error: expect.stringContaining('GEMINI_API_KEY'),
    });
  });
});

'use client';

import * as Alert from '@cumulo/core/components/Alert';
import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import * as Card from '@cumulo/core/components/Card';
import { Divider } from '@cumulo/core/components/Divider';
import * as Field from '@cumulo/core/components/Field';
import * as Grid from '@cumulo/core/components/Grid';
import { Heading } from '@cumulo/core/components/Heading';
import { Skeleton } from '@cumulo/core/components/Skeleton';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import * as Tabs from '@cumulo/core/components/Tabs';
import { Text } from '@cumulo/core/components/Text';
import { vars } from '@cumulo/core/contract';
import { createTheme, createThemeContract, style } from '@cumulo/css';
import {
  JSONUIProvider,
  Renderer,
  createStateStore,
  type Spec,
  type StateModel,
} from '@json-render/react';
import React, { useCallback, useMemo, useRef, useState } from 'react';

import { EXAMPLE_PROMPTS } from '../generative-ui/examples';
import { createCumuloRegistry } from '../generative-ui/registry';
import { specToCumuloTsx } from '../generative-ui/specToTsx';
import { ComponentPreviewClient } from './ComponentPreviewClient';
import { CopyButton } from './CopyButton';

type WorkspaceTab = 'preview' | 'json';

interface SpecVersion {
  id: string;
  prompt: string;
  spec: Spec;
  code: string;
  codeHtml: string | null;
  specHtml: string | null;
}

interface GenerationGroup {
  id: string;
  initialPrompt: string;
  label?: string;
  versions: SpecVersion[];
}

interface RunComposeOptions {
  targetGroupId?: string;
  baseSpec?: Spec;
  label?: string;
}

const WorkspaceTabs = Tabs.create<WorkspaceTab>();

const layoutContract = createThemeContract({
  railWidth: null,
});

const layoutTheme = createTheme(layoutContract, {
  railWidth: '380px',
});

const workbenchGridStyle = style(
  {
    display: 'grid',
    gridTemplateColumns: '1fr',
    gap: vars.spacing.lg,
    width: '100%',
    alignItems: 'start',
    '@media': {
      '(min-width: 1280px)': {
        gridTemplateColumns: `${layoutContract.railWidth} minmax(0, 1fr)`,
      },
    },
  },
  'genui-workbench-grid',
);

const controlRailStyle = style(
  {
    width: '100%',
    minWidth: 0,
    '@media': {
      '(min-width: 1280px)': {
        position: 'sticky',
        top: `calc(53px + ${vars.spacing.md})`,
        maxHeight: `calc(100vh - 53px - (${vars.spacing.md} * 2))`,
        overflowY: 'auto',
      },
    },
  },
  'genui-control-rail',
);

const canvasColumnStyle = style(
  {
    minWidth: 0,
    width: '100%',
  },
  'genui-canvas-column',
);

const previewSurfaceStyle = style(
  {
    padding: vars.spacing.lg,
    borderRadius: vars.radius.lg,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: vars.surface.border,
    minHeight: '420px',
    '@media': {
      '(max-width: 768px)': {
        padding: vars.spacing.md,
      },
    },
  },
  'genui-preview-surface',
);

const emptyStateStyle = style(
  {
    minHeight: '340px',
    justifyContent: 'center',
    alignItems: 'center',
    textAlign: 'center',
    padding: vars.spacing.xl,
  },
  'genui-empty-state',
);

const promptInputStyle = style({
  minHeight: '80px',
});

const previewDisabledStyle = style({
  pointerEvents: 'none',
  opacity: 0.7,
});

const tabBodyStyle = style({
  paddingTop: vars.spacing.md,
});

const codeBlockContainerStyle = style({
  fontFamily: vars.font.mono,
  fontSize: vars.font.size.xs,
  lineHeight: vars.line.height.relaxed,
  overflowX: 'auto',
  position: 'relative',
  maxHeight: '36rem',
});

const copyButtonStyle = style({
  position: 'absolute',
  top: vars.spacing.sm,
  right: vars.spacing.sm,
});

const fallbackPreStyle = style({
  margin: 0,
  fontFamily: 'inherit',
  fontSize: 'inherit',
  lineHeight: 'inherit',
});

const previewContentStyle = style({
  width: '100%',
});

const historyItemStyle = style({
  justifyContent: 'flex-start',
  textAlign: 'left',
  minWidth: 0,
  maxWidth: '100%',
  overflow: 'hidden',
});

const truncateFlexStyle = style({
  minWidth: 0,
  flex: 1,
  display: 'block',
});

const minWidthZeroStyle = style({
  minWidth: 0,
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSpecLike(value: unknown): value is Spec {
  return isRecord(value) && typeof value.root === 'string' && isRecord(value.elements);
}

function canonicalize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalize(item)).join(',')}]`;
  }
  if (isRecord(value)) {
    const entries = Object.keys(value)
      .toSorted()
      .map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function areSpecsEqual(a: Spec, b: Spec): boolean {
  return (
    canonicalize({ root: a.root, elements: a.elements, state: a.state ?? {} }) ===
    canonicalize({ root: b.root, elements: b.elements, state: b.state ?? {} })
  );
}

function formatServerError(message: string, detail: unknown): string {
  if (!isRecord(detail)) return message;
  const parts: string[] = [];
  if (typeof detail.status === 'number') {
    parts.push(`HTTP ${detail.status}`);
  }
  if (typeof detail.code === 'string' && detail.code) {
    parts.push(detail.code);
  }
  if (typeof detail.stage === 'string' && detail.stage) {
    parts.push(`stage: ${detail.stage}`);
  }
  if (typeof detail.elapsedMs === 'number') {
    parts.push(`${(detail.elapsedMs / 1000).toFixed(1)}s`);
  }
  return parts.length > 0 ? `${message} (${parts.join(' · ')})` : message;
}

function HighlightedCodePanel({
  code,
  html,
}: {
  code: string;
  html: string | null | undefined;
}): React.JSX.Element {
  return (
    <Surface level={0} padding="md" className={codeBlockContainerStyle.className}>
      {html ? (
        <div dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <pre className={fallbackPreStyle.className}>
          <code>{code}</code>
        </pre>
      )}
      <CopyButton text={code} className={copyButtonStyle.className} />
    </Surface>
  );
}

function LoadingCanvas(): React.JSX.Element {
  return (
    <VStack gap="md">
      <Skeleton variant="text" size="xl" width="38%" />
      <Grid.Root columns={{ initial: 1, sm: 3 }} gap="md">
        <Skeleton variant="rect" height="6rem" radius="lg" />
        <Skeleton variant="rect" height="6rem" radius="lg" />
        <Skeleton variant="rect" height="6rem" radius="lg" />
      </Grid.Root>
      <Card.Root>
        <Card.Body>
          <Skeleton variant="text" lines={4} size="md" />
        </Card.Body>
      </Card.Root>
    </VStack>
  );
}

export function GenerativeUiPlayground(): React.JSX.Element {
  const [prompt, setPrompt] = useState(EXAMPLE_PROMPTS[0].prompt);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('preview');
  const [isComposing, setIsComposing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [unchangedNotice, setUnchangedNotice] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [streamingSpec, setStreamingSpec] = useState<Spec | null>(null);
  const [pendingInitialPrompt, setPendingInitialPrompt] = useState<{
    prompt: string;
    label?: string;
  } | null>(null);
  const [groups, setGroups] = useState<GenerationGroup[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [activeVersionId, setActiveVersionId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const activeGroup = useMemo(
    () => groups.find((group) => group.id === activeGroupId) ?? null,
    [groups, activeGroupId],
  );

  const activeVersionIndex = useMemo(
    () =>
      activeGroup
        ? activeGroup.versions.findIndex((version) => version.id === activeVersionId)
        : -1,
    [activeGroup, activeVersionId],
  );

  const activeVersion =
    activeGroup && activeVersionIndex >= 0 ? activeGroup.versions[activeVersionIndex] : null;

  const basePromptInfo = useMemo(
    () =>
      activeGroup
        ? { prompt: activeGroup.initialPrompt, label: activeGroup.label }
        : pendingInitialPrompt,
    [activeGroup, pendingInitialPrompt],
  );

  const displaySpec = streamingSpec ?? activeVersion?.spec ?? null;

  const registryResult = useMemo(
    () => createCumuloRegistry((message) => setActionNotice(message)),
    [],
  );

  const store = useMemo(() => createStateStore(displaySpec?.state ?? {}), [displaySpec]);

  const setState = useCallback(
    (updater: (prev: StateModel) => StateModel): void => {
      const next = updater(store.getSnapshot());
      const updates: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(next)) {
        updates[`/${key}`] = value;
      }
      store.update(updates);
    },
    [store],
  );

  const actionHandlers = useMemo(
    () =>
      registryResult.handlers(
        () => setState,
        () => store.getSnapshot(),
      ),
    [registryResult, setState, store],
  );

  const runCompose = useCallback(
    async (rawPrompt: string, options?: RunComposeOptions): Promise<void> => {
      const trimmed = rawPrompt.trim();
      if (!trimmed) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const baseSpec = options?.baseSpec;
      const targetGroupId = options?.targetGroupId;

      if (!baseSpec) {
        setActiveGroupId(null);
        setActiveVersionId(null);
        setPendingInitialPrompt({
          prompt: trimmed,
          ...(options?.label ? { label: options.label } : {}),
        });
      }

      setIsComposing(true);
      setErrorMessage(null);
      setUnchangedNotice(null);
      setActionNotice(null);
      setStreamingSpec(null);

      let latestSpec: Spec | null = null;
      let latestCode: string | null = null;
      let latestCodeHtml: string | null = null;
      let latestSpecHtml: string | null = null;
      let hadError = false;
      let receivedComplete = false;

      try {
        const response = await fetch('/api/compose', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: trimmed,
            ...(baseSpec ? { initialSpec: baseSpec } : {}),
          }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          hadError = true;
          let serverError = `Request failed with HTTP ${response.status}.`;
          try {
            const rawBody = await response.text();
            if (rawBody.trim()) {
              const parsed: unknown = JSON.parse(rawBody);
              if (isRecord(parsed) && typeof parsed.error === 'string' && parsed.error.trim()) {
                serverError = formatServerError(parsed.error.trim(), parsed.detail);
              } else {
                serverError = `${serverError} ${rawBody.trim().slice(0, 240)}`;
              }
            }
          } catch {
            // Keep HTTP status fallback
          }
          setErrorMessage(serverError);
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        const processLine = (rawLine: string): void => {
          const trimmedLine = rawLine.trim();
          if (!trimmedLine) return;
          const event: unknown = JSON.parse(trimmedLine);
          if (!isRecord(event)) return;

          if (event.type === 'status') {
            return;
          }

          if (event.type === 'step' && isSpecLike(event.spec)) {
            latestSpec = event.spec;
            setStreamingSpec(event.spec);
          } else if (event.type === 'complete') {
            receivedComplete = true;
            if (isSpecLike(event.spec)) {
              latestSpec = event.spec;
            } else {
              latestSpec = null;
            }
            if (typeof event.code === 'string') {
              latestCode = event.code;
            }
            if (typeof event.codeHtml === 'string') {
              latestCodeHtml = event.codeHtml;
            }
            if (typeof event.specHtml === 'string') {
              latestSpecHtml = event.specHtml;
            }
            if (event.stopReason === 'rejected') {
              hadError = true;
              setErrorMessage(
                typeof event.message === 'string' && event.message.trim()
                  ? event.message
                  : 'Please describe a user interface, component, form, dashboard, or layout change to generate.',
              );
            } else if (
              (event.stopReason === 'empty' || event.stopReason === 'unavailable') &&
              !latestSpec
            ) {
              hadError = true;
              const fallbackMsg = 'Unable to generate UI for this prompt. Try rephrasing.';
              const msg =
                typeof event.message === 'string' && event.message.trim()
                  ? formatServerError(event.message.trim(), event.detail)
                  : fallbackMsg;
              setErrorMessage(msg);
            }
          } else if (event.type === 'error') {
            hadError = true;
            const msg =
              typeof event.message === 'string' && event.message.trim()
                ? formatServerError(event.message.trim(), event.detail)
                : 'Unable to generate UI right now. Please try again.';
            setErrorMessage(msg);
          }
        };

        const readNext = async (): Promise<void> => {
          const { done, value } = await reader.read();
          if (done) {
            if (buffer.trim()) {
              processLine(buffer);
            }
            return;
          }
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const line of lines) {
            processLine(line);
          }
          await readNext();
        };

        await readNext();

        if (!hadError && !receivedComplete && !latestSpec) {
          setErrorMessage(
            'The response stream ended before generation finished (likely timed out). Please try again.',
          );
          return;
        }

        if (baseSpec && targetGroupId) {
          if (!hadError && (!latestSpec || areSpecsEqual(latestSpec, baseSpec))) {
            setUnchangedNotice(
              'No changes were made to the current UI, so no new version was added. Try asking for a different component, color, size, or layout.',
            );
            return;
          }
          if (latestSpec) {
            const version: SpecVersion = {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              prompt: trimmed,
              spec: latestSpec,
              code: latestCode ?? specToCumuloTsx(latestSpec),
              codeHtml: latestCodeHtml,
              specHtml: latestSpecHtml,
            };
            setGroups((prev) =>
              prev.map((group) =>
                group.id === targetGroupId
                  ? { ...group, versions: [...group.versions, version] }
                  : group,
              ),
            );
            setActiveGroupId(targetGroupId);
            setActiveVersionId(version.id);
            setPrompt('');
          }
        } else if (latestSpec) {
          const version: SpecVersion = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            prompt: trimmed,
            spec: latestSpec,
            code: latestCode ?? specToCumuloTsx(latestSpec),
            codeHtml: latestCodeHtml,
            specHtml: latestSpecHtml,
          };
          const groupId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          const newGroup: GenerationGroup = {
            id: groupId,
            initialPrompt: trimmed,
            ...(options?.label ? { label: options.label } : {}),
            versions: [version],
          };
          setGroups((prev) => [newGroup, ...prev]);
          setActiveGroupId(groupId);
          setActiveVersionId(version.id);
          setPrompt('');
        }
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
        const reason = error instanceof Error && error.message ? ` (${error.message})` : '';
        setErrorMessage(`Unable to generate UI right now${reason}.`);
      } finally {
        setPendingInitialPrompt(null);
        setStreamingSpec(null);
        setIsComposing(false);
      }
    },
    [],
  );

  const handleStartOver = useCallback((): void => {
    abortRef.current?.abort();
    setIsComposing(false);
    setPendingInitialPrompt(null);
    setStreamingSpec(null);
    setActiveGroupId(null);
    setActiveVersionId(null);
    setErrorMessage(null);
    setUnchangedNotice(null);
    setActionNotice(null);
  }, []);

  const handleClearHistory = useCallback((): void => {
    abortRef.current?.abort();
    setIsComposing(false);
    setPendingInitialPrompt(null);
    setStreamingSpec(null);
    setGroups([]);
    setActiveGroupId(null);
    setActiveVersionId(null);
    setErrorMessage(null);
    setUnchangedNotice(null);
    setActionNotice(null);
  }, []);

  return (
    <div className={layoutTheme.className}>
      <div className={workbenchGridStyle.className}>
        {/* Left Control Rail */}
        <VStack gap="lg" className={controlRailStyle.className}>
          <Card.Root gap="md" padding="lg" level={1} flex="none">
            <Card.Header
              gap="sm"
              title={
                <Heading as="h1" size="lg">
                  Generative UI Playground
                </Heading>
              }
              description={
                <Text type="caption" color="muted">
                  Describe an interface and iterate on it with Cumulo components.
                </Text>
              }
            />

            <Card.Body gap="md" width="full">
              {basePromptInfo ? (
                <Surface level={2} padding="sm" radius="md">
                  <VStack gap="sm" width="full">
                    <HStack justify="between" align="center" gap="sm" width="full">
                      <Text type="caption" color="muted">
                        {basePromptInfo.label
                          ? `Base prompt · ${basePromptInfo.label}`
                          : 'Base prompt'}
                      </Text>
                      {activeGroup && activeGroup.versions.length > 1 ? (
                        <Badge variant="secondary" intent="primary">
                          v{activeVersionIndex + 1} of {activeGroup.versions.length}
                        </Badge>
                      ) : null}
                    </HStack>
                    <Text type="body" size="sm">
                      {basePromptInfo.prompt}
                    </Text>
                  </VStack>
                </Surface>
              ) : null}

              <Field.Root>
                <Field.Label>{activeVersion ? 'Update prompt' : 'Prompt'}</Field.Label>
                <Field.Textarea
                  className={promptInputStyle.className}
                  value={prompt}
                  placeholder={
                    activeVersion
                      ? 'Describe a change, e.g. "Make the avatar yellow" or "Remove Reset"...'
                      : 'Describe the UI you want to build...'
                  }
                  onValueChange={setPrompt}
                />
              </Field.Root>

              <HStack gap="sm" align="center" wrap="wrap">
                <Button
                  type="button"
                  variant="primary"
                  loading={isComposing}
                  onClick={() =>
                    void runCompose(
                      prompt,
                      activeVersion && activeGroup
                        ? { targetGroupId: activeGroup.id, baseSpec: activeVersion.spec }
                        : undefined,
                    )
                  }
                >
                  {activeVersion ? 'Update UI' : 'Generate UI'}
                </Button>

                {activeVersion || isComposing ? (
                  <Button type="button" variant="outline" onClick={handleStartOver}>
                    Start over
                  </Button>
                ) : null}
              </HStack>

              <Divider />

              <VStack gap="sm" width="full">
                <Text type="caption" color="muted">
                  Examples
                </Text>
                <HStack gap="xs" wrap="wrap">
                  {EXAMPLE_PROMPTS.map((example) => (
                    <Button
                      key={example.id}
                      type="button"
                      size="xs"
                      variant={
                        basePromptInfo?.label === example.label ||
                        (!basePromptInfo && prompt === example.prompt)
                          ? 'secondary'
                          : 'outline'
                      }
                      onClick={() => {
                        setPrompt('');
                        void runCompose(example.prompt, { label: example.label });
                      }}
                    >
                      {example.label}
                    </Button>
                  ))}
                </HStack>
              </VStack>
            </Card.Body>
          </Card.Root>

          {groups.length > 0 ? (
            <Card.Root padding="lg" level={1} gap="md" flex="none">
              <Card.Header
                title={
                  <Heading as="h2" size="sm">
                    History
                  </Heading>
                }
                actions={
                  <Button type="button" size="xs" variant="ghost" onClick={handleClearHistory}>
                    Clear
                  </Button>
                }
              />

              <Card.Body gap="md" width="full" className={minWidthZeroStyle.className}>
                {groups.map((group, groupIndex) => {
                  const groupHeader = group.label ?? group.initialPrompt;
                  return (
                    <React.Fragment key={group.id}>
                      {groupIndex > 0 ? <Divider /> : null}
                      <VStack gap="sm" width="full" className={minWidthZeroStyle.className}>
                        <HStack
                          justify="between"
                          align="center"
                          gap="sm"
                          width="full"
                          className={minWidthZeroStyle.className}
                        >
                          <Text
                            type="caption"
                            color="muted"
                            truncate
                            className={truncateFlexStyle.className}
                          >
                            {groupHeader}
                          </Text>
                          {group.versions.length > 1 ? (
                            <Badge variant="secondary" intent="primary">
                              {group.versions.length} versions
                            </Badge>
                          ) : null}
                        </HStack>

                        <VStack gap="xs" width="full" className={minWidthZeroStyle.className}>
                          {group.versions
                            .map((version, index) => ({ version, number: index + 1 }))
                            .toReversed()
                            .map(({ version, number }) => {
                              const isSelected =
                                group.id === activeGroupId && version.id === activeVersionId;
                              const label = `v${number}: ${version.prompt}`;
                              return (
                                <Button
                                  key={version.id}
                                  type="button"
                                  size="sm"
                                  width="full"
                                  variant={isSelected ? 'secondary' : 'ghost'}
                                  className={historyItemStyle.className}
                                  onClick={() => {
                                    setActiveGroupId(group.id);
                                    setActiveVersionId(version.id);
                                    setUnchangedNotice(null);
                                    setActionNotice(null);
                                  }}
                                >
                                  <Text
                                    as="span"
                                    size="sm"
                                    color="inherit"
                                    truncate
                                    className={truncateFlexStyle.className}
                                  >
                                    {label}
                                  </Text>
                                </Button>
                              );
                            })}
                        </VStack>
                      </VStack>
                    </React.Fragment>
                  );
                })}
              </Card.Body>
            </Card.Root>
          ) : null}
        </VStack>

        {/* Right Preview Canvas */}
        <VStack gap="md" className={canvasColumnStyle.className}>
          {errorMessage ? (
            <Alert.Root intent="error">
              <Alert.Icon />
              <Alert.Content>
                <Alert.Title>Generation error</Alert.Title>
                <Alert.Description>{errorMessage}</Alert.Description>
              </Alert.Content>
            </Alert.Root>
          ) : null}

          {unchangedNotice ? (
            <Alert.Root intent="info">
              <Alert.Icon />
              <Alert.Content>
                <Alert.Title>No changes applied</Alert.Title>
                <Alert.Description>{unchangedNotice}</Alert.Description>
              </Alert.Content>
            </Alert.Root>
          ) : null}

          {actionNotice ? (
            <Alert.Root intent="success">
              <Alert.Icon />
              <Alert.Content>
                <Alert.Title>{actionNotice}</Alert.Title>
              </Alert.Content>
            </Alert.Root>
          ) : null}

          <WorkspaceTabs.Root value={activeTab} onValueChange={setActiveTab}>
            <WorkspaceTabs.List>
              <WorkspaceTabs.Trigger value="preview">Preview</WorkspaceTabs.Trigger>
              <WorkspaceTabs.Trigger value="json">Spec JSON</WorkspaceTabs.Trigger>
            </WorkspaceTabs.List>

            <WorkspaceTabs.Content value="preview" className={tabBodyStyle.className}>
              {isComposing && !displaySpec ? (
                <Surface level={0} className={previewSurfaceStyle.className}>
                  <LoadingCanvas />
                </Surface>
              ) : displaySpec ? (
                <ComponentPreviewClient
                  code={
                    <HighlightedCodePanel
                      code={
                        streamingSpec !== null
                          ? specToCumuloTsx(streamingSpec)
                          : (activeVersion?.code ?? specToCumuloTsx(displaySpec))
                      }
                      html={streamingSpec !== null ? null : activeVersion?.codeHtml}
                    />
                  }
                >
                  <div
                    className={
                      isComposing
                        ? `${previewContentStyle.className} ${previewDisabledStyle.className}`
                        : previewContentStyle.className
                    }
                  >
                    <JSONUIProvider
                      registry={registryResult.registry}
                      store={store}
                      handlers={actionHandlers}
                    >
                      <Renderer
                        spec={displaySpec}
                        registry={registryResult.registry}
                        loading={isComposing}
                      />
                    </JSONUIProvider>
                  </div>
                </ComponentPreviewClient>
              ) : (
                <Surface level={0} className={previewSurfaceStyle.className}>
                  <VStack gap="sm" className={emptyStateStyle.className}>
                    <Heading as="h2" size="lg">
                      Ready to compose
                    </Heading>
                    <Text type="body" color="muted">
                      Enter a prompt or pick an example to generate a live Cumulo interface.
                    </Text>
                  </VStack>
                </Surface>
              )}
            </WorkspaceTabs.Content>

            <WorkspaceTabs.Content value="json" className={tabBodyStyle.className}>
              {displaySpec ? (
                <HighlightedCodePanel
                  code={JSON.stringify(displaySpec, null, 2)}
                  html={streamingSpec !== null ? null : activeVersion?.specHtml}
                />
              ) : (
                <Surface level={0} padding="md" className={codeBlockContainerStyle.className}>
                  <pre className={fallbackPreStyle.className}>
                    <code>{'// No UI generated yet'}</code>
                  </pre>
                </Surface>
              )}
            </WorkspaceTabs.Content>
          </WorkspaceTabs.Root>
        </VStack>
      </div>
    </div>
  );
}

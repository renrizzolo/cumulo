'use client';

import * as Alert from '@cumulo/core/components/Alert';
import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import * as Card from '@cumulo/core/components/Card';
import * as Dialog from '@cumulo/core/components/Dialog';
import { Divider } from '@cumulo/core/components/Divider';
import * as Field from '@cumulo/core/components/Field';
import * as Grid from '@cumulo/core/components/Grid';
import { Header } from '@cumulo/core/components/Header';
import { Heading } from '@cumulo/core/components/Heading';
import { Panel } from '@cumulo/core/components/Panel';
import { Shimmer } from '@cumulo/core/components/Shimmer';
import { Skeleton } from '@cumulo/core/components/Skeleton';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import * as Tabs from '@cumulo/core/components/Tabs';
import { Text } from '@cumulo/core/components/Text';
import { vars } from '@cumulo/core/contract';
import { createTheme, createThemeContract, cx, style } from '@cumulo/css';
import { validateSpec } from '@json-render/core';
import {
  JSONUIProvider,
  Renderer,
  createStateStore,
  useUIStream,
  type Spec,
  type StateModel,
} from '@json-render/react';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { highlight } from 'sugar-high';

import { EXAMPLE_PROMPTS } from '../generative-ui/examples';
import { createCumuloRegistry } from '../generative-ui/registry';
import { normalizeSpec, parseAndValidateSpec } from '../generative-ui/spec';
import { specToCumuloTsx } from '../generative-ui/specToTsx';
import { ComponentPreviewClient } from './ComponentPreviewClient';
import { CopyButton } from './CopyButton';

type WorkspaceTab = 'preview' | 'json';

interface SpecVersion {
  id: string;
  prompt: string;
  spec: Spec;
  code: string;
}

interface GenerationGroup {
  id: string;
  initialPrompt: string;
  label?: string;
  versions: SpecVersion[];
}

interface PendingRun {
  prompt: string;
  label?: string;
  targetGroupId?: string;
  baseSpec?: Spec;
}

const WorkspaceTabs = Tabs.create<WorkspaceTab>();

const layoutContract = createThemeContract({
  railWidth: null,
});

const layoutTheme = createTheme(layoutContract, {
  railWidth: '380px',
});

const workbenchStyle = style(
  {
    minHeight: 0,
    minWidth: 0,
    flexDirection: 'column',
    '@media': {
      '(min-width: 1024px)': {
        flexDirection: 'row',
        height: '100%',
      },
    },
  },
  'genui-workbench',
);

const controlRailStyle = style(
  {
    width: '100%',
    minWidth: 0,
    minHeight: 0,
    flexShrink: 0,
    '@media': {
      '(max-width: 1023px)': {
        borderRightWidth: 0,
        borderBottomWidth: 1,
        borderBottomStyle: 'solid',
        borderBottomColor: vars.surface.border,
      },
      '(min-width: 1024px)': {
        width: layoutContract.railWidth,
        height: '100%',
      },
    },
  },
  'genui-control-rail',
);

const canvasPaneStyle = style(
  {
    minWidth: 0,
    minHeight: 0,
    width: '100%',
    '@media': {
      '(min-width: 1024px)': {
        height: '100%',
      },
    },
  },
  'genui-canvas-pane',
);

const workspaceTabsStyle = style(
  {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    width: '100%',
  },
  'genui-workspace-tabs',
);

const canvasToolbarStyle = style(
  {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: vars.spacing.sm,
    paddingInline: vars.spacing.lg,
    '@media': {
      '(max-width: 768px)': {
        paddingInline: vars.spacing.md,
      },
    },
  },
  'genui-canvas-toolbar',
);

const canvasBodyPanelStyle = style(
  {
    minHeight: 0,
    minWidth: 0,
    width: '100%',
  },
  'genui-canvas-body-panel',
);

const canvasBodyStackStyle = style(
  {
    minHeight: '100%',
    minWidth: 0,
  },
  'genui-canvas-body-stack',
);

const tabPanelFillStyle = style(
  {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minHeight: 0,
    width: '100%',
    selectors: {
      '&[hidden]': {
        display: 'none',
      },
    },
  },
  'genui-tab-panel-fill',
);

const previewSurfaceStyle = style(
  {
    position: 'relative',
    padding: vars.spacing.lg,
    borderRadius: vars.radius.lg,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: vars.surface.border,
    minHeight: '360px',
    width: '100%',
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
    minHeight: '320px',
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

const pasteSpecInputStyle = style({
  minHeight: '280px',
  fontFamily: vars.font.mono,
  fontSize: vars.font.size.xs,
  lineHeight: vars.line.height.relaxed,
});

const previewDisabledStyle = style({
  pointerEvents: 'none',
});

const codeBlockContainerStyle = style({
  fontFamily: vars.font.mono,
  fontSize: vars.font.size.xs,
  lineHeight: vars.line.height.relaxed,
  overflowX: 'auto',
  position: 'relative',
  maxHeight: '36rem',
  width: '100%',
});

const codeBlockFullHeightStyle = style({
  maxHeight: 'none',
  flex: 1,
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

function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, val: unknown) => {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      return Object.fromEntries(Object.entries(val).toSorted(([a], [b]) => a.localeCompare(b)));
    }
    return val;
  });
}

function areSpecsEqual(a: Spec, b: Spec): boolean {
  return (
    stableStringify({ root: a.root, elements: a.elements, state: a.state ?? {} }) ===
    stableStringify({ root: b.root, elements: b.elements, state: b.state ?? {} })
  );
}

function HighlightedCodePanel({
  code,
  stretch = false,
}: {
  code: string;
  stretch?: boolean;
}): React.JSX.Element {
  // sugar-high is synchronous and tiny, so highlighting on every streamed update is cheap.
  const html = useMemo(() => highlight(code), [code]);

  return (
    <Surface
      level={0}
      padding="md"
      flex={stretch ? 1 : undefined}
      className={cx(codeBlockContainerStyle, stretch && codeBlockFullHeightStyle)}
    >
      <pre className={fallbackPreStyle.className}>
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
      <CopyButton text={code} className={copyButtonStyle.className} />
    </Surface>
  );
}

function LoadingCanvas(): React.JSX.Element {
  return (
    <VStack gap="md">
      <Skeleton variant="text" size="xl" width="38%" animated={false} />
      <Grid.Root columns={{ initial: 1, sm: 3 }} gap="md">
        <Skeleton variant="rect" height="6rem" radius="lg" animated={false} />
        <Skeleton variant="rect" height="6rem" radius="lg" animated={false} />
        <Skeleton variant="rect" height="6rem" radius="lg" animated={false} />
      </Grid.Root>
      <Card.Root>
        <Card.Body>
          <Skeleton variant="text" lines={4} size="md" animated={false} />
        </Card.Body>
      </Card.Root>
    </VStack>
  );
}

export function GenerativeUiPlayground(): React.JSX.Element {
  const [prompt, setPrompt] = useState(EXAMPLE_PROMPTS[0].prompt);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('preview');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [unchangedNotice, setUnchangedNotice] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [pendingInitialPrompt, setPendingInitialPrompt] = useState<{
    prompt: string;
    label?: string;
  } | null>(null);
  const [groups, setGroups] = useState<GenerationGroup[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [activeVersionId, setActiveVersionId] = useState<string | null>(null);
  const [pasteDialogOpen, setPasteDialogOpen] = useState(false);
  const [pastedSpecText, setPastedSpecText] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  const pendingRunRef = useRef<PendingRun | null>(null);

  const {
    spec: streamSpec,
    isStreaming,
    send,
    clear,
  } = useUIStream({
    api: '/api/compose',
    onComplete: (rawSpec) => {
      const pending = pendingRunRef.current;
      pendingRunRef.current = null;
      setPendingInitialPrompt(null);
      if (!pending) return;

      const normalized = normalizeSpec(rawSpec);
      const validation = validateSpec(normalized);
      const hasValidSpec = Boolean(normalized.root) && validation.valid;

      if (!hasValidSpec) {
        const issue = validation.issues[0]?.message;
        setErrorMessage(
          issue
            ? `Unable to generate a valid UI (${issue}).`
            : 'Unable to generate UI for this prompt. Try rephrasing.',
        );
        return;
      }

      if (pending.baseSpec && pending.targetGroupId) {
        if (areSpecsEqual(normalized, pending.baseSpec)) {
          setUnchangedNotice(
            'No changes were made to the current UI, so no new version was added. Try asking for a different component, color, size, or layout.',
          );
          return;
        }
        const versionId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const version: SpecVersion = {
          id: versionId,
          prompt: pending.prompt,
          spec: normalized,
          code: specToCumuloTsx(normalized),
        };
        setGroups((prev) =>
          prev.map((group) =>
            group.id === pending.targetGroupId
              ? { ...group, versions: [...group.versions, version] }
              : group,
          ),
        );
        setActiveGroupId(pending.targetGroupId);
        setActiveVersionId(versionId);
        setPrompt('');
        return;
      }

      const groupId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const versionId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const version: SpecVersion = {
        id: versionId,
        prompt: pending.prompt,
        spec: normalized,
        code: specToCumuloTsx(normalized),
      };
      const newGroup: GenerationGroup = {
        id: groupId,
        initialPrompt: pending.prompt,
        ...(pending.label ? { label: pending.label } : {}),
        versions: [version],
      };
      setGroups((prev) => [newGroup, ...prev]);
      setActiveGroupId(groupId);
      setActiveVersionId(versionId);
      setPrompt('');
    },
    onError: (err) => {
      pendingRunRef.current = null;
      setPendingInitialPrompt(null);
      setErrorMessage(err.message || 'Unable to generate UI right now. Please try again.');
    },
  });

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

  const streamingPreviewSpec = useMemo(
    () =>
      isStreaming && streamSpec?.root && streamSpec.elements[streamSpec.root]
        ? normalizeSpec(streamSpec)
        : null,
    [isStreaming, streamSpec],
  );

  const displaySpec = streamingPreviewSpec ?? activeVersion?.spec ?? null;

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
    (rawPrompt: string, options?: { targetGroupId?: string; baseSpec?: Spec; label?: string }) => {
      const trimmed = rawPrompt.trim();
      if (!trimmed) return;

      if (!options?.baseSpec) {
        setActiveGroupId(null);
        setActiveVersionId(null);
        setPendingInitialPrompt({
          prompt: trimmed,
          ...(options?.label ? { label: options.label } : {}),
        });
      }

      setErrorMessage(null);
      setUnchangedNotice(null);
      setActionNotice(null);

      const baseSpecSnapshot = options?.baseSpec ? structuredClone(options.baseSpec) : undefined;
      pendingRunRef.current = {
        prompt: trimmed,
        label: options?.label,
        targetGroupId: options?.targetGroupId,
        baseSpec: baseSpecSnapshot,
      };

      void send(
        trimmed,
        baseSpecSnapshot ? { previousSpec: structuredClone(baseSpecSnapshot) } : undefined,
      );
    },
    [send],
  );

  const handleStartOver = useCallback((): void => {
    pendingRunRef.current = null;
    clear();
    setPendingInitialPrompt(null);
    setActiveGroupId(null);
    setActiveVersionId(null);
    setErrorMessage(null);
    setUnchangedNotice(null);
    setActionNotice(null);
  }, [clear]);

  const handleClearHistory = useCallback((): void => {
    pendingRunRef.current = null;
    clear();
    setPendingInitialPrompt(null);
    setGroups([]);
    setActiveGroupId(null);
    setActiveVersionId(null);
    setErrorMessage(null);
    setUnchangedNotice(null);
    setActionNotice(null);
  }, [clear]);

  const handleApplyPastedSpec = useCallback((): void => {
    const trimmed = pastedSpecText.trim();
    if (!trimmed) {
      setPasteError('Paste a Spec JSON object to load.');
      return;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(trimmed);
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Invalid JSON.';
      setPasteError(`Invalid JSON: ${reason}`);
      return;
    }

    const validated = parseAndValidateSpec(parsedJson);
    if (validated.error !== undefined) {
      setPasteError(validated.error);
      return;
    }

    pendingRunRef.current = null;
    clear();
    setPendingInitialPrompt(null);
    setErrorMessage(null);
    setUnchangedNotice(null);
    setActionNotice(null);

    const groupId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const versionId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const version: SpecVersion = {
      id: versionId,
      prompt: 'Pasted spec',
      spec: validated.spec,
      code: specToCumuloTsx(validated.spec),
    };
    const newGroup: GenerationGroup = {
      id: groupId,
      initialPrompt: `Loaded spec (${validated.spec.root})`,
      label: 'Pasted spec',
      versions: [version],
    };

    setGroups((prev) => [newGroup, ...prev]);
    setActiveGroupId(groupId);
    setActiveVersionId(versionId);
    setPrompt('');
    setActiveTab('preview');
    setPasteError(null);
    setPastedSpecText('');
    setPasteDialogOpen(false);
  }, [clear, pastedSpecText]);

  return (
    <Panel flex={1} width="full" className={cx(layoutTheme, workbenchStyle)}>
      {/* Left Control Rail */}
      <Panel divider={['right']} scrollbar="thin" className={controlRailStyle.className}>
        <Panel divider="bottom" padding="lg" flex="none">
          <VStack gap="md" width="full">
            <Header
              headingAs="h1"
              size="lg"
              gap="sm"
              title="Generative UI Playground"
              description="Describe an interface and iterate on it with Cumulo components."
            />

            {basePromptInfo ? (
              <Surface level={1} bordered={false} padding="sm" radius="md">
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
                loading={isStreaming}
                onClick={() =>
                  runCompose(
                    prompt,
                    activeVersion && activeGroup
                      ? { targetGroupId: activeGroup.id, baseSpec: activeVersion.spec }
                      : undefined,
                  )
                }
              >
                {activeVersion ? 'Update UI' : 'Generate UI'}
              </Button>

              {activeVersion || isStreaming ? (
                <Button type="button" variant="outline" onClick={handleStartOver}>
                  Start over
                </Button>
              ) : null}
            </HStack>
          </VStack>
        </Panel>

        <Panel divider={groups.length > 0 ? 'bottom' : false} padding="lg" flex="none">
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
                    runCompose(example.prompt, { label: example.label });
                  }}
                >
                  {example.label}
                </Button>
              ))}
            </HStack>
          </VStack>
        </Panel>

        {groups.length > 0 ? (
          <Panel flex={1} padding="lg" className={minWidthZeroStyle.className}>
            <VStack gap="md" width="full" className={minWidthZeroStyle.className}>
              <Header
                headingAs="h2"
                size="sm"
                title="History"
                actions={
                  <Button type="button" size="xs" variant="ghost" onClick={handleClearHistory}>
                    Clear
                  </Button>
                }
              />

              <VStack gap="md" width="full" className={minWidthZeroStyle.className}>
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
              </VStack>
            </VStack>
          </Panel>
        ) : null}
      </Panel>

      {/* Right Preview Canvas */}
      <Panel flex={1} className={canvasPaneStyle.className}>
        <WorkspaceTabs.Root
          value={activeTab}
          onValueChange={setActiveTab}
          variant="pill"
          className={workspaceTabsStyle.className}
        >
          <Panel
            direction="row"
            divider="bottom"
            padding="sm"
            flex="none"
            className={canvasToolbarStyle.className}
          >
            <WorkspaceTabs.List>
              <WorkspaceTabs.Trigger value="preview">Preview</WorkspaceTabs.Trigger>
              <WorkspaceTabs.Trigger value="json">Spec JSON</WorkspaceTabs.Trigger>
            </WorkspaceTabs.List>

            <Dialog.Root
              open={pasteDialogOpen}
              onOpenChange={(open) => {
                setPasteDialogOpen(open);
                if (!open) setPasteError(null);
              }}
            >
              <Dialog.Trigger size="xs" variant="outline" disabled={isStreaming}>
                Paste spec
              </Dialog.Trigger>
              <Dialog.Content size="lg">
                <Dialog.Header>
                  <Dialog.Title>Paste Spec JSON</Dialog.Title>
                  <Dialog.Description>
                    Paste a Cumulo spec JSON object to preview it directly and iterate with prompts.
                  </Dialog.Description>
                </Dialog.Header>
                <Dialog.Body>
                  <Field.Root isInvalid={Boolean(pasteError)}>
                    <Field.Label>Spec JSON</Field.Label>
                    <Field.Textarea
                      className={pasteSpecInputStyle.className}
                      value={pastedSpecText}
                      placeholder={'{\n  "root": "main",\n  "elements": { ... }\n}'}
                      onValueChange={(value) => {
                        setPastedSpecText(value);
                        if (pasteError) setPasteError(null);
                      }}
                    />
                    {pasteError ? <Field.Error>{pasteError}</Field.Error> : null}
                  </Field.Root>
                </Dialog.Body>
                <Dialog.Footer gap="sm">
                  {displaySpec ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setPastedSpecText(JSON.stringify(displaySpec, null, 2));
                        setPasteError(null);
                      }}
                    >
                      Load current
                    </Button>
                  ) : null}
                  <Dialog.Close variant="outline">Cancel</Dialog.Close>
                  <Button type="button" variant="primary" onClick={handleApplyPastedSpec}>
                    Apply spec
                  </Button>
                </Dialog.Footer>
              </Dialog.Content>
            </Dialog.Root>
          </Panel>

          <Panel flex={1} scrollbar="thin" padding="lg" className={canvasBodyPanelStyle.className}>
            <VStack gap="md" flex={1} width="full" className={canvasBodyStackStyle.className}>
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

              <WorkspaceTabs.Content value="preview" className={tabPanelFillStyle.className}>
                {isStreaming && !displaySpec ? (
                  <Surface level={0} flex={1} aria-busy className={previewSurfaceStyle.className}>
                    <LoadingCanvas />
                    <Shimmer active />
                  </Surface>
                ) : displaySpec ? (
                  <ComponentPreviewClient
                    stretch
                    loading={isStreaming}
                    code={
                      <HighlightedCodePanel
                        code={
                          streamingPreviewSpec !== null
                            ? specToCumuloTsx(streamingPreviewSpec)
                            : (activeVersion?.code ?? specToCumuloTsx(displaySpec))
                        }
                      />
                    }
                  >
                    <div
                      className={
                        isStreaming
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
                          loading={isStreaming}
                        />
                      </JSONUIProvider>
                    </div>
                  </ComponentPreviewClient>
                ) : (
                  <Surface level={0} flex={1} className={previewSurfaceStyle.className}>
                    <VStack gap="sm" flex={1} className={emptyStateStyle.className}>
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

              <WorkspaceTabs.Content value="json" className={tabPanelFillStyle.className}>
                {displaySpec ? (
                  <HighlightedCodePanel stretch code={JSON.stringify(displaySpec, null, 2)} />
                ) : (
                  <Surface
                    level={0}
                    padding="md"
                    flex={1}
                    className={cx(codeBlockContainerStyle, codeBlockFullHeightStyle)}
                  >
                    <pre className={fallbackPreStyle.className}>
                      <code>{'// No UI generated yet'}</code>
                    </pre>
                  </Surface>
                )}
              </WorkspaceTabs.Content>
            </VStack>
          </Panel>
        </WorkspaceTabs.Root>
      </Panel>
    </Panel>
  );
}

'use client';

import * as Alert from '@cumulo/core/components/Alert';
import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import * as Card from '@cumulo/core/components/Card';
import * as Collapsible from '@cumulo/core/components/Collapsible';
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
import { JSONUIProvider, Renderer, type Spec } from '@json-render/react';
import React, { useMemo, useState } from 'react';
import { highlight } from 'sugar-high';

import { EXAMPLE_PROMPTS } from '../generative-ui/examples';
import { specToCumuloTsx } from '../generative-ui/specToTsx';
import { useCompose } from '../generative-ui/useCompose';
import type { GenerationGroup } from '../generative-ui/useSpecHistory';
import { ComponentPreviewClient } from './ComponentPreviewClient';
import { CopyButton } from './CopyButton';

type WorkspaceTab = 'preview' | 'json';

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

const desktopOnlyStyle = style(
  {
    display: 'none',
    '@media': {
      '(min-width: 1024px)': {
        display: 'flex',
      },
    },
  },
  'genui-desktop-only',
);

const mobileOnlyStyle = style(
  {
    display: 'flex',
    '@media': {
      '(min-width: 1024px)': {
        display: 'none',
      },
    },
  },
  'genui-mobile-only',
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
    paddingInline: vars.spacing.md,
  },
  'genui-canvas-toolbar',
);

const canvasBodyPanelStyle = style(
  {
    minHeight: 0,
    minWidth: 0,
    width: '100%',
    padding: vars.spacing.md,
    '@media': {
      '(max-width: 768px)': {
        padding: vars.spacing.sm,
      },
    },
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
    minHeight: '320px',
    width: '100%',
  },
  'genui-preview-surface',
);

const emptyStateStyle = style(
  {
    minHeight: '320px',
    justifyContent: 'center',
    alignItems: 'center',
    textAlign: 'center',
    padding: vars.spacing.lg,
  },
  'genui-empty-state',
);

const promptInputStyle = style({
  minHeight: '80px',
});

const specEditorFieldStyle = style({
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
});

const specEditorTextareaStyle = style({
  flex: 1,
  minHeight: '360px',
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

const mobileCollapsibleContentStyle = style({
  paddingTop: vars.spacing.sm,
});

function HighlightedCodePanel({ code }: { code: string }): React.JSX.Element {
  const html = useMemo(() => highlight(code), [code]);
  return (
    <Surface level={0} padding="md" className={codeBlockContainerStyle.className}>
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

function HistoryList({
  groups,
  activeGroupId,
  activeVersionId,
  onSelect,
}: {
  groups: GenerationGroup[];
  activeGroupId: string | null;
  activeVersionId: string | null;
  onSelect: (groupId: string, versionId: string) => void;
}): React.JSX.Element {
  return (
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
                <Text type="caption" color="muted" truncate className={truncateFlexStyle.className}>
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
                    const isSelected = group.id === activeGroupId && version.id === activeVersionId;
                    return (
                      <Button
                        key={version.id}
                        type="button"
                        size="sm"
                        width="full"
                        variant={isSelected ? 'secondary' : 'ghost'}
                        className={historyItemStyle.className}
                        onClick={() => onSelect(group.id, version.id)}
                      >
                        <Text
                          as="span"
                          size="sm"
                          color="inherit"
                          truncate
                          className={truncateFlexStyle.className}
                        >
                          {`v${number}: ${version.prompt}`}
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
  );
}

function SpecJsonEditor({
  displaySpec,
  disabled,
  onApply,
}: {
  displaySpec: Spec | null;
  disabled: boolean;
  onApply: (rawJson: string) => string | null;
}): React.JSX.Element {
  const serialized = useMemo(
    () => (displaySpec ? JSON.stringify(displaySpec, null, 2) : ''),
    [displaySpec],
  );
  const [editState, setEditState] = useState<{
    base: string;
    text: string;
    error: string | null;
  } | null>(null);

  const activeEdit = editState?.base === serialized ? editState : null;
  const draft = activeEdit ? activeEdit.text : serialized;
  const error = activeEdit ? activeEdit.error : null;
  const isDirty = draft !== serialized;

  return (
    <VStack gap="sm" flex={1} width="full" className={minWidthZeroStyle.className}>
      <HStack justify="between" align="center" gap="sm" wrap="wrap" width="full">
        <HStack gap="xs" align="center">
          <Button
            type="button"
            size="xs"
            variant="primary"
            disabled={disabled || !draft.trim()}
            onClick={() => {
              const validationError = onApply(draft);
              if (validationError) {
                setEditState({ base: serialized, text: draft, error: validationError });
              } else {
                setEditState(null);
              }
            }}
          >
            Apply
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={disabled || !isDirty}
            onClick={() => setEditState(null)}
          >
            Reset
          </Button>
        </HStack>
        {draft.trim() ? <CopyButton text={draft} /> : null}
      </HStack>

      <Field.Root isInvalid={Boolean(error)} className={specEditorFieldStyle.className}>
        <Field.Textarea
          aria-label="Spec JSON"
          className={specEditorTextareaStyle.className}
          value={draft}
          disabled={disabled}
          placeholder={'{\n  "root": "main",\n  "elements": { ... }\n}'}
          onValueChange={(value) => {
            setEditState({ base: serialized, text: value, error: null });
          }}
        />
        {error ? <Field.Error>{error}</Field.Error> : null}
      </Field.Root>
    </VStack>
  );
}

export function GenerativeUiPlayground(): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('preview');
  const compose = useCompose();
  const { history } = compose;

  const totalVersions = useMemo(
    () => history.groups.reduce((sum, group) => sum + group.versions.length, 0),
    [history.groups],
  );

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

            {compose.basePromptInfo ? (
              <Surface level={1} bordered={false} padding="sm" radius="md">
                <VStack gap="sm" width="full">
                  <HStack justify="between" align="center" gap="sm" width="full">
                    <Text type="caption" color="muted">
                      {compose.basePromptInfo.label
                        ? `Base prompt · ${compose.basePromptInfo.label}`
                        : 'Base prompt'}
                    </Text>
                    {history.activeGroup && history.activeGroup.versions.length > 1 ? (
                      <Badge variant="secondary" intent="primary">
                        v{history.activeVersionIndex + 1} of {history.activeGroup.versions.length}
                      </Badge>
                    ) : null}
                  </HStack>
                  <Text type="body" size="sm">
                    {compose.basePromptInfo.prompt}
                  </Text>
                </VStack>
              </Surface>
            ) : null}

            <Field.Root>
              <Field.Label>{history.activeVersion ? 'Update prompt' : 'Prompt'}</Field.Label>
              <Field.Textarea
                className={promptInputStyle.className}
                value={compose.prompt}
                placeholder={
                  history.activeVersion
                    ? 'Describe a change, e.g. "Make the avatar yellow" or "Remove Reset"...'
                    : 'Describe the UI you want to build...'
                }
                onValueChange={compose.setPrompt}
              />
            </Field.Root>

            <HStack gap="sm" align="center" wrap="wrap">
              <Button
                type="button"
                variant="primary"
                loading={compose.isStreaming}
                onClick={() =>
                  compose.runCompose(
                    compose.prompt,
                    history.activeVersion && history.activeGroup
                      ? {
                          targetGroupId: history.activeGroup.id,
                          baseSpec: history.activeVersion.spec,
                        }
                      : undefined,
                  )
                }
              >
                {history.activeVersion ? 'Update UI' : 'Generate UI'}
              </Button>

              {history.activeVersion || compose.isStreaming ? (
                <Button type="button" variant="outline" onClick={compose.startOver}>
                  Start over
                </Button>
              ) : null}
            </HStack>
          </VStack>
        </Panel>

        <Panel divider={history.groups.length > 0 ? 'bottom' : false} padding="lg" flex="none">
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
                    compose.basePromptInfo?.label === example.label ||
                    (!compose.basePromptInfo && compose.prompt === example.prompt)
                      ? 'secondary'
                      : 'outline'
                  }
                  onClick={() => {
                    compose.setPrompt('');
                    compose.runCompose(example.prompt, { label: example.label });
                  }}
                >
                  {example.label}
                </Button>
              ))}
            </HStack>
          </VStack>
        </Panel>

        {history.groups.length > 0 ? (
          <>
            {/* Desktop: expanded History panel */}
            <Panel flex={1} padding="lg" className={cx(minWidthZeroStyle, desktopOnlyStyle)}>
              <VStack gap="md" width="full" className={minWidthZeroStyle.className}>
                <Header
                  headingAs="h2"
                  size="sm"
                  title="History"
                  actions={
                    <Button type="button" size="xs" variant="ghost" onClick={compose.clearHistory}>
                      Clear
                    </Button>
                  }
                />
                <HistoryList
                  groups={history.groups}
                  activeGroupId={history.activeGroupId}
                  activeVersionId={history.activeVersionId}
                  onSelect={compose.selectVersion}
                />
              </VStack>
            </Panel>

            {/* Mobile: collapsed History so output stays right below prompt/examples */}
            <Panel flex="none" padding="md" className={cx(minWidthZeroStyle, mobileOnlyStyle)}>
              <Collapsible.Root defaultOpen={false}>
                <HStack justify="between" align="center" gap="sm" width="full">
                  <Collapsible.Trigger size="sm" variant="ghost">
                    {`History (${totalVersions})`}
                  </Collapsible.Trigger>
                  <Button type="button" size="xs" variant="ghost" onClick={compose.clearHistory}>
                    Clear
                  </Button>
                </HStack>
                <Collapsible.Content
                  width="full"
                  className={mobileCollapsibleContentStyle.className}
                >
                  <HistoryList
                    groups={history.groups}
                    activeGroupId={history.activeGroupId}
                    activeVersionId={history.activeVersionId}
                    onSelect={compose.selectVersion}
                  />
                </Collapsible.Content>
              </Collapsible.Root>
            </Panel>
          </>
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
          </Panel>

          <Panel flex={1} scrollbar="thin" className={canvasBodyPanelStyle.className}>
            <VStack gap="md" flex={1} width="full" className={canvasBodyStackStyle.className}>
              {compose.errorMessage ? (
                <Alert.Root intent="error">
                  <Alert.Icon />
                  <Alert.Content>
                    <Alert.Title>Generation error</Alert.Title>
                    <Alert.Description>{compose.errorMessage}</Alert.Description>
                  </Alert.Content>
                </Alert.Root>
              ) : null}

              {compose.unchangedNotice ? (
                <Alert.Root intent="info">
                  <Alert.Icon />
                  <Alert.Content>
                    <Alert.Title>No changes applied</Alert.Title>
                    <Alert.Description>{compose.unchangedNotice}</Alert.Description>
                  </Alert.Content>
                </Alert.Root>
              ) : null}

              {compose.actionNotice ? (
                <Alert.Root intent="success">
                  <Alert.Icon />
                  <Alert.Content>
                    <Alert.Title>{compose.actionNotice}</Alert.Title>
                  </Alert.Content>
                </Alert.Root>
              ) : null}

              <WorkspaceTabs.Content value="preview" className={tabPanelFillStyle.className}>
                {compose.isStreaming && !compose.displaySpec ? (
                  <Surface
                    level={0}
                    bordered={false}
                    flex={1}
                    aria-busy
                    className={previewSurfaceStyle.className}
                  >
                    <LoadingCanvas />
                    <Shimmer active />
                  </Surface>
                ) : compose.displaySpec ? (
                  <ComponentPreviewClient
                    stretch
                    frameless
                    loading={compose.isStreaming}
                    code={
                      <HighlightedCodePanel
                        code={
                          compose.streamingPreviewSpec !== null
                            ? specToCumuloTsx(compose.streamingPreviewSpec)
                            : (history.activeVersion?.code ?? specToCumuloTsx(compose.displaySpec))
                        }
                      />
                    }
                  >
                    <div
                      className={
                        compose.isStreaming
                          ? `${previewContentStyle.className} ${previewDisabledStyle.className}`
                          : previewContentStyle.className
                      }
                    >
                      <JSONUIProvider
                        registry={compose.registry}
                        store={compose.store}
                        handlers={compose.actionHandlers}
                      >
                        <Renderer
                          spec={compose.displaySpec}
                          registry={compose.registry}
                          loading={compose.isStreaming}
                        />
                      </JSONUIProvider>
                    </div>
                  </ComponentPreviewClient>
                ) : (
                  <Surface
                    level={0}
                    bordered={false}
                    flex={1}
                    className={previewSurfaceStyle.className}
                  >
                    <VStack gap="sm" flex={1} className={emptyStateStyle.className}>
                      <Heading as="h2" size="lg">
                        Ready to compose
                      </Heading>
                      <Text type="body" color="muted">
                        Enter a prompt, pick an example, or paste a spec in the Spec JSON tab.
                      </Text>
                    </VStack>
                  </Surface>
                )}
              </WorkspaceTabs.Content>

              <WorkspaceTabs.Content value="json" className={tabPanelFillStyle.className}>
                <SpecJsonEditor
                  displaySpec={compose.displaySpec}
                  disabled={compose.isStreaming}
                  onApply={(rawJson) => {
                    const err = compose.applyPastedSpec(rawJson);
                    if (!err) setActiveTab('preview');
                    return err;
                  }}
                />
              </WorkspaceTabs.Content>
            </VStack>
          </Panel>
        </WorkspaceTabs.Root>
      </Panel>
    </Panel>
  );
}

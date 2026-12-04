'use client';

import { validateSpec } from '@json-render/core';
import {
  createStateStore,
  useUIStream,
  type Spec,
  type StateModel,
  type StateStore,
} from '@json-render/react';
import { useCallback, useMemo, useRef, useState } from 'react';

import { EXAMPLE_PROMPTS } from './examples';
import { createCumuloRegistry } from './registry';
import { normalizeSpec, parseAndValidateSpec } from './spec';
import { areSpecsEqual, useSpecHistory, type SpecHistoryState } from './useSpecHistory';

interface PendingRun {
  prompt: string;
  label?: string;
  targetGroupId?: string;
  baseSpec?: Spec;
}

export interface BasePromptInfo {
  prompt: string;
  label?: string;
}

export interface ComposeRunOptions {
  targetGroupId?: string;
  baseSpec?: Spec;
  label?: string;
}

export interface ComposeSession {
  prompt: string;
  setPrompt: (value: string) => void;
  isStreaming: boolean;
  errorMessage: string | null;
  unchangedNotice: string | null;
  actionNotice: string | null;
  basePromptInfo: BasePromptInfo | null;
  streamingPreviewSpec: Spec | null;
  displaySpec: Spec | null;
  history: SpecHistoryState;
  registry: ReturnType<typeof createCumuloRegistry>['registry'];
  store: StateStore;
  actionHandlers: ReturnType<ReturnType<typeof createCumuloRegistry>['handlers']>;
  runCompose: (rawPrompt: string, options?: ComposeRunOptions) => void;
  applyPastedSpec: (rawJson: string) => string | null;
  selectVersion: (groupId: string, versionId: string) => void;
  startOver: () => void;
  clearHistory: () => void;
}

export function useCompose(): ComposeSession {
  const [prompt, setPrompt] = useState(EXAMPLE_PROMPTS[0].prompt);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [unchangedNotice, setUnchangedNotice] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [pendingInitialPrompt, setPendingInitialPrompt] = useState<BasePromptInfo | null>(null);
  const pendingRunRef = useRef<PendingRun | null>(null);

  const history = useSpecHistory();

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
      if (!normalized.root || !validation.valid) {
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
        history.appendVersion(pending.targetGroupId, pending.prompt, normalized);
        setPrompt('');
        return;
      }

      history.addGroup({
        initialPrompt: pending.prompt,
        label: pending.label,
        spec: normalized,
      });
      setPrompt('');
    },
    onError: (err) => {
      pendingRunRef.current = null;
      setPendingInitialPrompt(null);
      setErrorMessage(err.message || 'Unable to generate UI right now. Please try again.');
    },
  });

  const basePromptInfo = useMemo(
    (): BasePromptInfo | null =>
      history.activeGroup
        ? { prompt: history.activeGroup.initialPrompt, label: history.activeGroup.label }
        : pendingInitialPrompt,
    [history.activeGroup, pendingInitialPrompt],
  );

  const streamingPreviewSpec = useMemo(
    (): Spec | null =>
      isStreaming && streamSpec?.root && streamSpec.elements[streamSpec.root]
        ? normalizeSpec(streamSpec)
        : null,
    [isStreaming, streamSpec],
  );

  const displaySpec = streamingPreviewSpec ?? history.activeVersion?.spec ?? null;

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

  const resetNotices = useCallback((): void => {
    setErrorMessage(null);
    setUnchangedNotice(null);
    setActionNotice(null);
  }, []);

  const runCompose = useCallback(
    (rawPrompt: string, options?: ComposeRunOptions): void => {
      const trimmed = rawPrompt.trim();
      if (!trimmed) return;

      if (!options?.baseSpec) {
        history.clearSelection();
        setPendingInitialPrompt({
          prompt: trimmed,
          ...(options?.label ? { label: options.label } : {}),
        });
      }

      resetNotices();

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
    [history, resetNotices, send],
  );

  const applyPastedSpec = useCallback(
    (rawJson: string): string | null => {
      const trimmed = rawJson.trim();
      if (!trimmed) return 'Paste a Spec JSON object to load.';

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(trimmed);
      } catch (error) {
        const reason = error instanceof Error ? error.message : 'Invalid JSON.';
        return `Invalid JSON: ${reason}`;
      }

      const validated = parseAndValidateSpec(parsedJson);
      if (validated.error !== undefined) return validated.error;

      pendingRunRef.current = null;
      clear();
      setPendingInitialPrompt(null);
      resetNotices();

      history.addGroup({
        initialPrompt: `Loaded spec (${validated.spec.root})`,
        versionPrompt: 'Pasted spec',
        label: 'Pasted spec',
        spec: validated.spec,
      });
      setPrompt('');
      return null;
    },
    [clear, history, resetNotices],
  );

  const selectVersion = useCallback(
    (groupId: string, versionId: string): void => {
      history.selectVersion(groupId, versionId);
      setUnchangedNotice(null);
      setActionNotice(null);
    },
    [history],
  );

  const startOver = useCallback((): void => {
    pendingRunRef.current = null;
    clear();
    setPendingInitialPrompt(null);
    history.clearSelection();
    resetNotices();
  }, [clear, history, resetNotices]);

  const clearHistory = useCallback((): void => {
    pendingRunRef.current = null;
    clear();
    setPendingInitialPrompt(null);
    history.clearHistory();
    resetNotices();
  }, [clear, history, resetNotices]);

  return {
    prompt,
    setPrompt,
    isStreaming,
    errorMessage,
    unchangedNotice,
    actionNotice,
    basePromptInfo,
    streamingPreviewSpec,
    displaySpec,
    history,
    registry: registryResult.registry,
    store,
    actionHandlers,
    runCompose,
    applyPastedSpec,
    selectVersion,
    startOver,
    clearHistory,
  };
}

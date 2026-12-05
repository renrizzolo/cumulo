'use client';

import {
  createStateStore,
  useUIStream,
  type Spec,
  type StateModel,
  type StateStore,
} from '@json-render/react';
import { useSelector } from '@xstate/store-react';
import { isHydrated, rehydrateStore } from '@xstate/store/persist';
import { useCallback, useEffect, useMemo } from 'react';

import {
  generativeUiStore,
  selectActiveVersion,
  type GenerativeUiStore,
} from './generativeUiStore';
import { createCumuloRegistry } from './registry';
import { normalizeSpec } from './spec';

export interface ComposeRunOptions {
  targetGroupId?: string;
  baseSpec?: Spec;
  label?: string;
  clearPrompt?: boolean;
}

export interface ComposeRuntime {
  store: GenerativeUiStore;
  isStreaming: boolean;
  streamingPreviewSpec: Spec | null;
  displaySpec: Spec | null;
  registry: ReturnType<typeof createCumuloRegistry>['registry'];
  jsonUiStore: StateStore;
  actionHandlers: ReturnType<ReturnType<typeof createCumuloRegistry>['handlers']>;
  runCompose: (rawPrompt: string, options?: ComposeRunOptions) => void;
  applySpecDraft: () => void;
  startOver: () => void;
  clearHistory: () => void;
}

export function useCompose(): ComposeRuntime {
  useEffect(() => {
    if (!isHydrated(generativeUiStore)) {
      void rehydrateStore(generativeUiStore);
    }
  }, []);

  const {
    spec: streamSpec,
    isStreaming,
    send,
    clear,
  } = useUIStream({
    api: '/api/compose',
    onComplete: (rawSpec) => {
      generativeUiStore.trigger.streamCompleted({ rawSpec });
    },
    onError: (err) => {
      generativeUiStore.trigger.streamFailed({ message: err.message });
    },
  });

  const activeVersion = useSelector(generativeUiStore, (snapshot) =>
    selectActiveVersion(snapshot.context),
  );

  const streamingPreviewSpec = useMemo(
    (): Spec | null =>
      isStreaming && streamSpec?.root && streamSpec.elements[streamSpec.root]
        ? normalizeSpec(streamSpec)
        : null,
    [isStreaming, streamSpec],
  );

  const displaySpec = streamingPreviewSpec ?? activeVersion?.spec ?? null;

  const registryResult = useMemo(
    () => createCumuloRegistry((message) => generativeUiStore.trigger.actionNotified({ message })),
    [],
  );

  const jsonUiStore = useMemo(() => createStateStore(displaySpec?.state ?? {}), [displaySpec]);

  const setState = useCallback(
    (updater: (prev: StateModel) => StateModel): void => {
      const next = updater(jsonUiStore.getSnapshot());
      const updates: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(next)) {
        updates[`/${key}`] = value;
      }
      jsonUiStore.update(updates);
    },
    [jsonUiStore],
  );

  const actionHandlers = useMemo(
    () =>
      registryResult.handlers(
        () => setState,
        () => jsonUiStore.getSnapshot(),
      ),
    [registryResult, setState, jsonUiStore],
  );

  const runCompose = useCallback(
    (rawPrompt: string, options?: ComposeRunOptions): void => {
      const trimmed = rawPrompt.trim();
      if (!trimmed) return;

      const baseSpecSnapshot = options?.baseSpec ? structuredClone(options.baseSpec) : undefined;
      generativeUiStore.trigger.composeStarted({
        prompt: trimmed,
        label: options?.label,
        targetGroupId: options?.targetGroupId,
        baseSpec: baseSpecSnapshot,
        clearPrompt: options?.clearPrompt,
      });

      void send(
        trimmed,
        baseSpecSnapshot ? { previousSpec: structuredClone(baseSpecSnapshot) } : undefined,
      );
    },
    [send],
  );

  const applySpecDraft = useCallback((): void => {
    const prevVersionId = generativeUiStore.getSnapshot().context.activeVersionId;
    generativeUiStore.trigger.specDraftApplied();
    const next = generativeUiStore.getSnapshot().context;
    if (next.specDraftError === null && next.activeVersionId !== prevVersionId) {
      clear();
    }
  }, [clear]);

  const startOver = useCallback((): void => {
    clear();
    generativeUiStore.trigger.startedOver();
  }, [clear]);

  const clearHistory = useCallback((): void => {
    clear();
    generativeUiStore.trigger.historyCleared();
  }, [clear]);

  return {
    store: generativeUiStore,
    isStreaming,
    streamingPreviewSpec,
    displaySpec,
    registry: registryResult.registry,
    jsonUiStore,
    actionHandlers,
    runCompose,
    applySpecDraft,
    startOver,
    clearHistory,
  };
}

import { validateSpec } from '@json-render/core';
import type { Spec } from '@json-render/react';
import { createStore } from '@xstate/store';
import { createJSONStorage, persist, type StateStorage } from '@xstate/store/persist';
import { undoRedo } from '@xstate/store/undo';
import { dequal } from 'dequal/lite';
import { z } from 'zod';

import { EXAMPLE_PROMPTS } from './examples';
import { normalizeSpec, parseAndValidateSpec, specSchema } from './spec';
import { specToCumuloTsx } from './specToTsx';

export type WorkspaceTab = 'preview' | 'json';

export interface SpecVersion {
  id: string;
  prompt: string;
  spec: Spec;
  code: string;
}

export interface GenerationGroup {
  id: string;
  initialPrompt: string;
  label?: string;
  versions: SpecVersion[];
}

export interface BasePromptInfo {
  prompt: string;
  label?: string;
}

export interface PendingRun {
  prompt: string;
  label?: string;
  targetGroupId?: string;
  baseSpec?: Spec;
}

export interface GenerativeUiContext {
  activeTab: WorkspaceTab;
  prompt: string;
  groups: GenerationGroup[];
  activeGroupId: string | null;
  activeVersionId: string | null;
  pendingRun: PendingRun | null;
  errorMessage: string | null;
  unchangedNotice: string | null;
  actionNotice: string | null;
  specDraft: string;
  specDraftError: string | null;
}

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function areSpecsEqual(a: Spec, b: Spec): boolean {
  return dequal(
    { root: a.root, elements: a.elements, state: a.state ?? {} },
    { root: b.root, elements: b.elements, state: b.state ?? {} },
  );
}

export function serializeSpec(spec: Spec | null): string {
  return spec ? JSON.stringify(spec, null, 2) : '';
}

export function selectActiveGroup(context: GenerativeUiContext): GenerationGroup | null {
  return context.groups.find((group) => group.id === context.activeGroupId) ?? null;
}

export function selectActiveVersionIndex(context: GenerativeUiContext): number {
  const group = selectActiveGroup(context);
  return group ? group.versions.findIndex((version) => version.id === context.activeVersionId) : -1;
}

export function selectActiveVersion(context: GenerativeUiContext): SpecVersion | null {
  const group = selectActiveGroup(context);
  if (!group) return null;
  const index = group.versions.findIndex((version) => version.id === context.activeVersionId);
  return index >= 0 ? (group.versions[index] ?? null) : null;
}

export function selectBasePromptInfo(context: GenerativeUiContext): BasePromptInfo | null {
  const activeGroup = selectActiveGroup(context);
  if (activeGroup) {
    return { prompt: activeGroup.initialPrompt, label: activeGroup.label };
  }
  if (context.pendingRun && !context.pendingRun.baseSpec) {
    return {
      prompt: context.pendingRun.prompt,
      ...(context.pendingRun.label ? { label: context.pendingRun.label } : {}),
    };
  }
  return null;
}

export function selectTotalVersions(context: GenerativeUiContext): number {
  return context.groups.reduce((sum, group) => sum + group.versions.length, 0);
}

export function selectCanUndo(snapshot: unknown): boolean {
  return (
    typeof snapshot === 'object' &&
    snapshot !== null &&
    'past' in snapshot &&
    Array.isArray(snapshot.past) &&
    snapshot.past.length > 0
  );
}

export function selectCanRedo(snapshot: unknown): boolean {
  return (
    typeof snapshot === 'object' &&
    snapshot !== null &&
    'future' in snapshot &&
    Array.isArray(snapshot.future) &&
    snapshot.future.length > 0
  );
}

export const MAX_PERSISTED_GROUPS = 20;
export const MAX_PERSISTED_VERSIONS_PER_GROUP = 15;

const persistedSpecVersionSchema = z.object({
  id: z.string().min(1),
  prompt: z.string(),
  spec: specSchema,
  code: z.string().optional(),
});

const persistedGenerationGroupSchema = z.object({
  id: z.string().min(1),
  initialPrompt: z.string(),
  label: z.string().optional(),
  versions: z.array(persistedSpecVersionSchema).min(1),
});

const persistedGenerativeUiSchema = z.object({
  groups: z.array(persistedGenerationGroupSchema).optional().catch(undefined),
  activeGroupId: z.string().nullable().optional().catch(undefined),
  activeVersionId: z.string().nullable().optional().catch(undefined),
  prompt: z.string().optional().catch(undefined),
});

function validateSpecDraft(
  draft: string,
): { spec: Spec; error?: never } | { spec?: never; error: string } {
  const trimmed = draft.trim();
  if (!trimmed) {
    return { error: 'Paste a Spec JSON object to load.' };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(trimmed);
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Invalid JSON.';
    return { error: `Invalid JSON: ${reason}` };
  }

  return parseAndValidateSpec(parsedJson);
}

function createInitialContext(): GenerativeUiContext {
  return {
    activeTab: 'preview',
    prompt: EXAMPLE_PROMPTS[0].prompt,
    groups: [],
    activeGroupId: null,
    activeVersionId: null,
    pendingRun: null,
    errorMessage: null,
    unchangedNotice: null,
    actionNotice: null,
    specDraft: '',
    specDraftError: null,
  };
}

function clearNotices(context: GenerativeUiContext): GenerativeUiContext {
  return {
    ...context,
    errorMessage: null,
    unchangedNotice: null,
    actionNotice: null,
  };
}

export const GENERATIVE_UI_STORAGE_KEY = 'cumulo-docs-generative-ui';

const SKIP_UNDO_EVENTS: ReadonlySet<string> = new Set([
  'tabChanged',
  'promptChanged',
  'composeStarted',
  'streamFailed',
  'actionNotified',
  'specDraftChanged',
  'specDraftReset',
]);

export interface CreateGenerativeUiStoreOptions {
  storage?: StateStorage;
  skipHydration?: boolean;
  throttle?: number;
}

export function createGenerativeUiStore(options?: CreateGenerativeUiStoreOptions) {
  const storage = options?.storage ?? createJSONStorage(() => localStorage);
  const skipHydration = options?.skipHydration ?? true;
  const throttle = options?.throttle ?? 0;

  return createStore({
    context: createInitialContext(),
    on: {
      tabChanged: (context, event: { tab: WorkspaceTab }): GenerativeUiContext => ({
        ...context,
        activeTab: event.tab,
      }),

      promptChanged: (context, event: { prompt: string }): GenerativeUiContext => ({
        ...context,
        prompt: event.prompt,
      }),

      composeStarted: (
        context,
        event: {
          prompt: string;
          label?: string;
          targetGroupId?: string;
          baseSpec?: Spec;
          clearPrompt?: boolean;
        },
      ): GenerativeUiContext => {
        const next: GenerativeUiContext = {
          ...clearNotices(context),
          pendingRun: {
            prompt: event.prompt,
            ...(event.label ? { label: event.label } : {}),
            ...(event.targetGroupId ? { targetGroupId: event.targetGroupId } : {}),
            ...(event.baseSpec ? { baseSpec: event.baseSpec } : {}),
          },
          ...(event.clearPrompt ? { prompt: '' } : {}),
        };
        if (!event.baseSpec) {
          return {
            ...next,
            activeGroupId: null,
            activeVersionId: null,
            specDraft: '',
            specDraftError: null,
          };
        }
        return next;
      },

      streamCompleted: (context, event: { rawSpec: Spec }): GenerativeUiContext => {
        const pending = context.pendingRun;
        if (!pending) return context;

        const normalized = normalizeSpec(event.rawSpec);
        const validation = validateSpec(normalized);
        if (!normalized.root || !validation.valid) {
          const issue = validation.issues[0]?.message;
          return {
            ...context,
            pendingRun: null,
            errorMessage: issue
              ? `Unable to generate a valid UI (${issue}).`
              : 'Unable to generate UI for this prompt. Try rephrasing.',
          };
        }

        if (pending.baseSpec && pending.targetGroupId) {
          if (areSpecsEqual(normalized, pending.baseSpec)) {
            return {
              ...context,
              pendingRun: null,
              unchangedNotice:
                'No changes were made to the current UI, so no new version was added. Try asking for a different component, color, size, or layout.',
            };
          }

          const versionId = createId();
          const version: SpecVersion = {
            id: versionId,
            prompt: pending.prompt,
            spec: normalized,
            code: specToCumuloTsx(normalized),
          };
          return {
            ...context,
            pendingRun: null,
            prompt: '',
            groups: context.groups.map((group) =>
              group.id === pending.targetGroupId
                ? { ...group, versions: [...group.versions, version] }
                : group,
            ),
            activeGroupId: pending.targetGroupId,
            activeVersionId: versionId,
            specDraft: serializeSpec(normalized),
            specDraftError: null,
          };
        }

        const groupId = createId();
        const versionId = createId();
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

        return {
          ...context,
          pendingRun: null,
          prompt: '',
          groups: [newGroup, ...context.groups],
          activeGroupId: groupId,
          activeVersionId: versionId,
          specDraft: serializeSpec(normalized),
          specDraftError: null,
        };
      },

      streamFailed: (context, event: { message: string }): GenerativeUiContext => ({
        ...context,
        pendingRun: null,
        errorMessage: event.message || 'Unable to generate UI right now. Please try again.',
      }),

      versionSelected: (
        context,
        event: { groupId: string; versionId: string },
      ): GenerativeUiContext => {
        const group = context.groups.find((item) => item.id === event.groupId);
        const version = group?.versions.find((item) => item.id === event.versionId) ?? null;
        return {
          ...context,
          activeGroupId: event.groupId,
          activeVersionId: event.versionId,
          unchangedNotice: null,
          actionNotice: null,
          specDraft: serializeSpec(version?.spec ?? null),
          specDraftError: null,
        };
      },

      actionNotified: (context, event: { message: string }): GenerativeUiContext => ({
        ...context,
        actionNotice: event.message,
      }),

      specDraftChanged: (context, event: { text: string }): GenerativeUiContext => ({
        ...context,
        specDraft: event.text,
        specDraftError: null,
      }),

      specDraftReset: (context): GenerativeUiContext => {
        const activeVersion = selectActiveVersion(context);
        return {
          ...context,
          specDraft: serializeSpec(activeVersion?.spec ?? null),
          specDraftError: null,
        };
      },

      specDraftApplied: (context): GenerativeUiContext => {
        const validated = validateSpecDraft(context.specDraft);
        if (validated.error !== undefined) {
          return {
            ...context,
            specDraftError: validated.error,
          };
        }

        const groupId = createId();
        const versionId = createId();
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

        return {
          ...clearNotices(context),
          activeTab: 'preview',
          prompt: '',
          pendingRun: null,
          groups: [newGroup, ...context.groups],
          activeGroupId: groupId,
          activeVersionId: versionId,
          specDraft: serializeSpec(validated.spec),
          specDraftError: null,
        };
      },

      startedOver: (context): GenerativeUiContext => ({
        ...clearNotices(context),
        pendingRun: null,
        activeGroupId: null,
        activeVersionId: null,
        specDraft: '',
        specDraftError: null,
      }),

      historyCleared: (context): GenerativeUiContext => ({
        ...clearNotices(context),
        groups: [],
        pendingRun: null,
        activeGroupId: null,
        activeVersionId: null,
        specDraft: '',
        specDraftError: null,
      }),
    },
  })
    .with(
      undoRedo({
        strategy: 'snapshot',
        historyLimit: 30,
        skipEvent: (event, snapshot): boolean => {
          if (SKIP_UNDO_EVENTS.has(event.type)) return true;
          // Skip undo for spec drafts that have validation errors
          if (event.type === 'specDraftApplied') {
            return validateSpecDraft(snapshot.context.specDraft).error !== undefined;
          }
          // Skip undo for stream completed if the spec is invalid
          if (event.type === 'streamCompleted') {
            const pending = snapshot.context.pendingRun;
            if (!pending) return true;
            const normalized = normalizeSpec(event.rawSpec);
            const validation = validateSpec(normalized);
            if (!normalized.root || !validation.valid) return true;
            if (
              pending.baseSpec &&
              pending.targetGroupId &&
              areSpecsEqual(normalized, pending.baseSpec)
            ) {
              return true;
            }
            return false;
          }
          // Skip undo for started over if there is nothing to reset
          if (event.type === 'startedOver') {
            return (
              snapshot.context.activeGroupId === null && snapshot.context.activeVersionId === null
            );
          }
          // Skip undo for history cleared if there is nothing to clear
          if (event.type === 'historyCleared') {
            return snapshot.context.groups.length === 0;
          }
          // Skip undo for version selected if the version is already active
          if (event.type === 'versionSelected') {
            return (
              snapshot.context.activeGroupId === event.groupId &&
              snapshot.context.activeVersionId === event.versionId
            );
          }
          return false;
        },
        restore: ({ current, next }): GenerativeUiContext => {
          const nextActiveVersion = selectActiveVersion(next);
          return {
            ...current,
            groups: next.groups,
            activeGroupId: next.activeGroupId,
            activeVersionId: next.activeVersionId,
            specDraft: serializeSpec(nextActiveVersion?.spec ?? null),
            specDraftError: null,
          };
        },
      }),
    )
    .with(
      persist({
        name: GENERATIVE_UI_STORAGE_KEY,
        version: 1,
        storage,
        skipHydration,
        throttle,
        pick: (context): Partial<GenerativeUiContext> => ({
          groups: context.groups.slice(0, MAX_PERSISTED_GROUPS).map((group): GenerationGroup => {
            const next: GenerationGroup = {
              id: group.id,
              initialPrompt: group.initialPrompt,
              versions: group.versions.slice(-MAX_PERSISTED_VERSIONS_PER_GROUP).map((version) => ({
                id: version.id,
                prompt: version.prompt,
                spec: version.spec,
                code: '',
              })),
            };
            if (group.label !== undefined) next.label = group.label;
            return next;
          }),
          activeGroupId: context.activeGroupId,
          activeVersionId: context.activeVersionId,
          prompt: context.prompt,
        }),
        merge: (persisted, current): GenerativeUiContext => {
          const parsed = persistedGenerativeUiSchema.safeParse(persisted);
          if (!parsed.success) return current;
          const groups: GenerationGroup[] = parsed.data.groups
            ? parsed.data.groups.slice(0, MAX_PERSISTED_GROUPS).map((group): GenerationGroup => {
                const next: GenerationGroup = {
                  id: group.id,
                  initialPrompt: group.initialPrompt,
                  versions: group.versions
                    .slice(-MAX_PERSISTED_VERSIONS_PER_GROUP)
                    .map((version) => ({
                      id: version.id,
                      prompt: version.prompt,
                      spec: version.spec,
                      code: specToCumuloTsx(version.spec),
                    })),
                };
                if (group.label !== undefined) next.label = group.label;
                return next;
              })
            : current.groups;
          const matchedGroup = groups.find((group) => group.id === parsed.data.activeGroupId);
          const matchedVersion = matchedGroup?.versions.find(
            (version) => version.id === parsed.data.activeVersionId,
          );
          return {
            ...current,
            groups,
            activeGroupId: matchedGroup && matchedVersion ? matchedGroup.id : null,
            activeVersionId: matchedGroup && matchedVersion ? matchedVersion.id : null,
            prompt: parsed.data.prompt ?? current.prompt,
            specDraft: serializeSpec(matchedVersion?.spec ?? null),
            specDraftError: null,
          };
        },
      }),
    );
}

export type GenerativeUiStore = ReturnType<typeof createGenerativeUiStore>;

export const generativeUiStore: GenerativeUiStore = createGenerativeUiStore();

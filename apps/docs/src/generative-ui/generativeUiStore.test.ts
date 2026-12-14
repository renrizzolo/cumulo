import type { Spec } from '@json-render/react';
import { rehydrateStore, type StateStorage } from '@xstate/store/persist';
import { describe, expect, it } from 'vitest';

import {
  GENERATIVE_UI_STORAGE_KEY,
  MAX_PERSISTED_GROUPS,
  MAX_PERSISTED_VERSIONS_PER_GROUP,
  createGenerativeUiStore,
  selectActiveGroup,
  selectActiveVersion,
  selectActiveVersionIndex,
  selectBasePromptInfo,
  selectCanRedo,
  selectCanUndo,
  selectTotalVersions,
} from './generativeUiStore';

function createMemoryStorage(): StateStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (name): string | null => map.get(name) ?? null,
    setItem: (name, value): void => {
      map.set(name, value);
    },
    removeItem: (name): void => {
      map.delete(name);
    },
  };
}

const INITIAL_SPEC: Spec = {
  root: 'root',
  elements: {
    root: {
      type: 'Stack',
      props: { direction: 'column', gap: 'md' },
      children: ['title'],
    },
    title: {
      type: 'Heading',
      props: { text: 'Hello', level: 'h2' },
      children: [],
    },
  },
};

const UPDATED_SPEC: Spec = {
  root: 'root',
  elements: {
    root: {
      type: 'Stack',
      props: { direction: 'row', gap: 'md' },
      children: ['title'],
    },
    title: {
      type: 'Heading',
      props: { text: 'Hello updated', level: 'h2' },
      children: [],
    },
  },
};

describe('generativeUiStore', () => {
  it('handles initial compose lifecycle, history grouping, and specDraft sync', () => {
    const store = createGenerativeUiStore({ storage: createMemoryStorage() });

    store.trigger.composeStarted({
      prompt: 'Build a welcome banner',
      label: 'Welcome',
      clearPrompt: true,
    });

    const pendingContext = store.getSnapshot().context;
    expect(pendingContext.prompt).toBe('');
    expect(selectBasePromptInfo(pendingContext)).toEqual({
      prompt: 'Build a welcome banner',
      label: 'Welcome',
    });

    store.trigger.streamCompleted({ rawSpec: INITIAL_SPEC });

    const doneContext = store.getSnapshot().context;
    expect(doneContext.pendingRun).toBeNull();
    expect(doneContext.groups).toHaveLength(1);
    expect(selectTotalVersions(doneContext)).toBe(1);
    expect(selectActiveVersionIndex(doneContext)).toBe(0);
    expect(selectActiveVersion(doneContext)?.spec.root).toBe('root');
    expect(doneContext.specDraft).toContain('"root": "root"');
    expect(doneContext.specDraftError).toBeNull();
  });

  it('appends a new version on edit and reports unchangedNotice when spec is identical', () => {
    const store = createGenerativeUiStore({ storage: createMemoryStorage() });

    store.trigger.composeStarted({ prompt: 'Initial UI' });
    store.trigger.streamCompleted({ rawSpec: INITIAL_SPEC });

    const group = selectActiveGroup(store.getSnapshot().context);
    const v1 = selectActiveVersion(store.getSnapshot().context);
    if (!group || !v1) throw new Error('Expected initial group and version');

    // No-op edit sets unchangedNotice without adding a version
    store.trigger.composeStarted({
      prompt: 'Do nothing',
      targetGroupId: group.id,
      baseSpec: v1.spec,
    });
    store.trigger.streamCompleted({ rawSpec: INITIAL_SPEC });

    expect(store.getSnapshot().context.unchangedNotice).toContain('No changes were made');
    expect(selectTotalVersions(store.getSnapshot().context)).toBe(1);

    // Real edit appends v2
    store.trigger.composeStarted({
      prompt: 'Make it horizontal',
      targetGroupId: group.id,
      baseSpec: v1.spec,
    });
    store.trigger.streamCompleted({ rawSpec: UPDATED_SPEC });

    const updatedContext = store.getSnapshot().context;
    expect(updatedContext.unchangedNotice).toBeNull();
    expect(selectTotalVersions(updatedContext)).toBe(2);
    expect(selectActiveVersionIndex(updatedContext)).toBe(1);
    expect(updatedContext.specDraft).toContain('Hello updated');

    // Selecting v1 restores v1's specDraft
    store.trigger.versionSelected({ groupId: group.id, versionId: v1.id });
    expect(selectActiveVersionIndex(store.getSnapshot().context)).toBe(0);
    expect(store.getSnapshot().context.specDraft).toContain('"text": "Hello"');
  });

  it('validates, resets, and applies Spec JSON drafts and switches back to preview', () => {
    const store = createGenerativeUiStore({ storage: createMemoryStorage() });

    store.trigger.tabChanged({ tab: 'json' });
    store.trigger.specDraftChanged({ text: '{ invalid json' });
    store.trigger.specDraftApplied();

    expect(store.getSnapshot().context.specDraftError).toContain('Invalid JSON');
    expect(store.getSnapshot().context.activeTab).toBe('json');
    expect(selectCanUndo(store.getSnapshot())).toBe(false);

    store.trigger.specDraftChanged({ text: JSON.stringify(INITIAL_SPEC) });
    store.trigger.specDraftApplied();

    const applied = store.getSnapshot().context;
    expect(applied.specDraftError).toBeNull();
    expect(applied.activeTab).toBe('preview');
    expect(applied.groups).toHaveLength(1);
    expect(applied.groups[0]?.label).toBe('Pasted spec');
    expect(selectCanUndo(store.getSnapshot())).toBe(true);

    // Dirty edit + reset restores active spec JSON
    store.trigger.specDraftChanged({ text: '{"dirty": true}' });
    expect(store.getSnapshot().context.specDraft).toBe('{"dirty": true}');
    store.trigger.specDraftReset();
    expect(store.getSnapshot().context.specDraft).toContain('"root": "root"');
  });

  it('clears active selection on startedOver and wipes groups on historyCleared', () => {
    const store = createGenerativeUiStore({ storage: createMemoryStorage() });

    store.trigger.composeStarted({ prompt: 'Initial UI' });
    store.trigger.streamCompleted({ rawSpec: INITIAL_SPEC });
    store.trigger.actionNotified({ message: 'Saved!' });

    store.trigger.startedOver();
    expect(store.getSnapshot().context.groups).toHaveLength(1);
    expect(store.getSnapshot().context.activeVersionId).toBeNull();
    expect(store.getSnapshot().context.actionNotice).toBeNull();
    expect(store.getSnapshot().context.specDraft).toBe('');

    store.trigger.historyCleared();
    expect(store.getSnapshot().context.groups).toHaveLength(0);
  });

  it('supports undo and redo across generations, edits, and history clears while preserving UI state', () => {
    const store = createGenerativeUiStore({ storage: createMemoryStorage() });

    expect(selectCanUndo(store.getSnapshot())).toBe(false);
    expect(selectCanRedo(store.getSnapshot())).toBe(false);

    // UI-only and no-op events do not record undo snapshots
    store.trigger.tabChanged({ tab: 'json' });
    store.trigger.promptChanged({ prompt: 'Draft prompt' });
    store.trigger.historyCleared();
    store.trigger.startedOver();
    expect(selectCanUndo(store.getSnapshot())).toBe(false);

    // Compose v1
    store.trigger.composeStarted({ prompt: 'Initial UI' });
    store.trigger.streamCompleted({ rawSpec: INITIAL_SPEC });
    expect(selectCanUndo(store.getSnapshot())).toBe(true);
    expect(selectTotalVersions(store.getSnapshot().context)).toBe(1);

    const group = selectActiveGroup(store.getSnapshot().context);
    const v1 = selectActiveVersion(store.getSnapshot().context);
    if (!group || !v1) throw new Error('Expected initial group and version');

    // Compose v2
    store.trigger.composeStarted({
      prompt: 'Make it horizontal',
      targetGroupId: group.id,
      baseSpec: v1.spec,
    });
    store.trigger.streamCompleted({ rawSpec: UPDATED_SPEC });
    expect(selectTotalVersions(store.getSnapshot().context)).toBe(2);

    // Clear history, then undo -> restores both versions and preserves activeTab
    store.trigger.historyCleared();
    expect(store.getSnapshot().context.groups).toHaveLength(0);

    store.trigger.undo();
    expect(selectTotalVersions(store.getSnapshot().context)).toBe(2);
    expect(store.getSnapshot().context.activeTab).toBe('json');
    expect(store.getSnapshot().context.specDraft).toContain('Hello updated');
    expect(selectCanRedo(store.getSnapshot())).toBe(true);

    // Undo v2 -> restores v1
    store.trigger.undo();
    expect(selectTotalVersions(store.getSnapshot().context)).toBe(1);
    expect(store.getSnapshot().context.specDraft).toContain('"text": "Hello"');

    // Redo -> restores v2
    store.trigger.redo();
    expect(selectTotalVersions(store.getSnapshot().context)).toBe(2);
    expect(store.getSnapshot().context.specDraft).toContain('Hello updated');
  });

  it('persists and rehydrates groups, active version, and prompt cleanly across store instances', async () => {
    const storage = createMemoryStorage();
    const writer = createGenerativeUiStore({ storage, skipHydration: false });

    writer.trigger.composeStarted({ prompt: 'Welcome dashboard', label: 'Dashboard' });
    writer.trigger.streamCompleted({ rawSpec: INITIAL_SPEC });
    writer.trigger.promptChanged({ prompt: 'Add a footer' });

    const reader = createGenerativeUiStore({ storage, skipHydration: true });
    expect(reader.getSnapshot().context.groups).toHaveLength(0);

    await rehydrateStore(reader);

    const hydrated = reader.getSnapshot().context;
    expect(hydrated.groups).toHaveLength(1);
    expect(hydrated.groups[0]?.label).toBe('Dashboard');
    expect(hydrated.prompt).toBe('Add a footer');
    expect(selectActiveVersion(hydrated)?.spec.root).toBe('root');
    expect(hydrated.specDraft).toContain('"root": "root"');
    expect(selectCanUndo(reader.getSnapshot())).toBe(false);

    // Corrupted or dangling storage safely falls back
    storage.map.set(
      GENERATIVE_UI_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        context: {
          groups: [{ bad: true }],
          activeGroupId: 'missing-id',
          activeVersionId: 'missing-v',
          prompt: 12345,
        },
      }),
    );
    const recovered = createGenerativeUiStore({ storage, skipHydration: true });
    await rehydrateStore(recovered);
    expect(recovered.getSnapshot().context.groups).toHaveLength(0);
    expect(recovered.getSnapshot().context.activeGroupId).toBeNull();
    expect(recovered.getSnapshot().context.activeVersionId).toBeNull();
  });

  it('caps persisted groups and versions and strips derived TSX code from storage', async () => {
    const storage = createMemoryStorage();
    const writer = createGenerativeUiStore({ storage, skipHydration: false });

    const totalGroups = MAX_PERSISTED_GROUPS + 3;
    for (let i = 0; i < totalGroups; i += 1) {
      writer.trigger.composeStarted({ prompt: `Group ${i}` });
      writer.trigger.streamCompleted({
        rawSpec: {
          root: 'root',
          elements: {
            root: { type: 'Text', props: { text: `Group ${i} v0` } },
          },
        },
      });
    }

    const newestGroupId = writer.getSnapshot().context.activeGroupId;
    if (!newestGroupId) {
      throw new Error('Expected activeGroupId to be set');
    }

    const extraVersions = MAX_PERSISTED_VERSIONS_PER_GROUP + 2;
    for (let v = 1; v <= extraVersions; v += 1) {
      writer.trigger.composeStarted({
        prompt: `Update ${v}`,
        targetGroupId: newestGroupId,
        baseSpec: selectActiveVersion(writer.getSnapshot().context)?.spec,
      });
      writer.trigger.streamCompleted({
        rawSpec: {
          root: 'root',
          elements: {
            root: { type: 'Text', props: { text: `Newest v${v}` } },
          },
        },
      });
    }

    const rawStored = storage.map.get(GENERATIVE_UI_STORAGE_KEY);
    if (!rawStored) {
      throw new Error('Expected persisted snapshot in storage');
    }
    expect(rawStored).not.toContain('import { Text }');

    const reader = createGenerativeUiStore({ storage, skipHydration: true });
    await rehydrateStore(reader);

    const hydrated = reader.getSnapshot().context;
    expect(hydrated.groups).toHaveLength(MAX_PERSISTED_GROUPS);
    expect(hydrated.groups[0]?.initialPrompt).toBe(`Group ${totalGroups - 1}`);
    expect(hydrated.groups[0]?.versions).toHaveLength(MAX_PERSISTED_VERSIONS_PER_GROUP);
    expect(hydrated.groups[0]?.versions.at(-1)?.prompt).toBe(`Update ${extraVersions}`);
    expect(selectActiveVersion(hydrated)?.code).toContain('<Text');
  });
});

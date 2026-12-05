import type { Spec } from '@json-render/react';
import { describe, expect, it } from 'vitest';

import {
  generativeUiStoreLogic,
  selectActiveGroup,
  selectActiveVersion,
  selectActiveVersionIndex,
  selectBasePromptInfo,
  selectTotalVersions,
} from './generativeUiStore';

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

describe('generativeUiStoreLogic', () => {
  it('handles initial compose lifecycle, history grouping, and specDraft sync', () => {
    const store = generativeUiStoreLogic.createStore();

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
    const store = generativeUiStoreLogic.createStore();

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
    const store = generativeUiStoreLogic.createStore();

    store.trigger.tabChanged({ tab: 'json' });
    store.trigger.specDraftChanged({ text: '{ invalid json' });
    store.trigger.specDraftApplied();

    expect(store.getSnapshot().context.specDraftError).toContain('Invalid JSON');
    expect(store.getSnapshot().context.activeTab).toBe('json');

    store.trigger.specDraftChanged({ text: JSON.stringify(INITIAL_SPEC) });
    store.trigger.specDraftApplied();

    const applied = store.getSnapshot().context;
    expect(applied.specDraftError).toBeNull();
    expect(applied.activeTab).toBe('preview');
    expect(applied.groups).toHaveLength(1);
    expect(applied.groups[0]?.label).toBe('Pasted spec');

    // Dirty edit + reset restores active spec JSON
    store.trigger.specDraftChanged({ text: '{"dirty": true}' });
    expect(store.getSnapshot().context.specDraft).toBe('{"dirty": true}');
    store.trigger.specDraftReset();
    expect(store.getSnapshot().context.specDraft).toContain('"root": "root"');
  });

  it('clears active selection on startedOver and wipes groups on historyCleared', () => {
    const store = generativeUiStoreLogic.createStore();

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
});

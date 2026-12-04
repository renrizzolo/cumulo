'use client';

import type { Spec } from '@json-render/react';
import { useCallback, useMemo, useState } from 'react';

import { specToCumuloTsx } from './specToTsx';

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

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, val: unknown) => {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      return Object.fromEntries(Object.entries(val).toSorted(([a], [b]) => a.localeCompare(b)));
    }
    return val;
  });
}

export function areSpecsEqual(a: Spec, b: Spec): boolean {
  return (
    stableStringify({ root: a.root, elements: a.elements, state: a.state ?? {} }) ===
    stableStringify({ root: b.root, elements: b.elements, state: b.state ?? {} })
  );
}

export interface SpecHistoryState {
  groups: GenerationGroup[];
  activeGroupId: string | null;
  activeVersionId: string | null;
  activeGroup: GenerationGroup | null;
  activeVersionIndex: number;
  activeVersion: SpecVersion | null;
  addGroup: (options: {
    initialPrompt: string;
    versionPrompt?: string;
    label?: string;
    spec: Spec;
  }) => void;
  appendVersion: (groupId: string, prompt: string, spec: Spec) => void;
  selectVersion: (groupId: string, versionId: string) => void;
  clearSelection: () => void;
  clearHistory: () => void;
}

export function useSpecHistory(): SpecHistoryState {
  const [groups, setGroups] = useState<GenerationGroup[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [activeVersionId, setActiveVersionId] = useState<string | null>(null);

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

  const addGroup = useCallback(
    (options: { initialPrompt: string; versionPrompt?: string; label?: string; spec: Spec }) => {
      const groupId = createId();
      const versionId = createId();
      const version: SpecVersion = {
        id: versionId,
        prompt: options.versionPrompt ?? options.initialPrompt,
        spec: options.spec,
        code: specToCumuloTsx(options.spec),
      };
      const newGroup: GenerationGroup = {
        id: groupId,
        initialPrompt: options.initialPrompt,
        ...(options.label ? { label: options.label } : {}),
        versions: [version],
      };
      setGroups((prev) => [newGroup, ...prev]);
      setActiveGroupId(groupId);
      setActiveVersionId(versionId);
    },
    [],
  );

  const appendVersion = useCallback((groupId: string, prompt: string, spec: Spec) => {
    const versionId = createId();
    const version: SpecVersion = {
      id: versionId,
      prompt,
      spec,
      code: specToCumuloTsx(spec),
    };
    setGroups((prev) =>
      prev.map((group) =>
        group.id === groupId ? { ...group, versions: [...group.versions, version] } : group,
      ),
    );
    setActiveGroupId(groupId);
    setActiveVersionId(versionId);
  }, []);

  const selectVersion = useCallback((groupId: string, versionId: string) => {
    setActiveGroupId(groupId);
    setActiveVersionId(versionId);
  }, []);

  const clearSelection = useCallback(() => {
    setActiveGroupId(null);
    setActiveVersionId(null);
  }, []);

  const clearHistory = useCallback(() => {
    setGroups([]);
    setActiveGroupId(null);
    setActiveVersionId(null);
  }, []);

  return {
    groups,
    activeGroupId,
    activeVersionId,
    activeGroup,
    activeVersionIndex,
    activeVersion,
    addGroup,
    appendVersion,
    selectVersion,
    clearSelection,
    clearHistory,
  };
}

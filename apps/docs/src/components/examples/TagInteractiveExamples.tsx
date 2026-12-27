'use client';

import { Button } from '@cumulo/core/components/Button';
import { Input } from '@cumulo/core/components/Input';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import * as Tag from '@cumulo/core/components/Tag';
import { Text } from '@cumulo/core/components/Text';
import React, { useState, type FormEvent } from 'react';

const INITIAL_TAGS = ['React 19', 'TypeScript', 'Accessibility', 'Zero-Runtime CSS'];

export function RemovableTagsExample(): React.JSX.Element {
  const [tags, setTags] = useState<string[]>(INITIAL_TAGS);
  const [draft, setDraft] = useState('');

  const handleRemove = (value: string): void => {
    setTags((prev) => prev.filter((item) => item !== value));
  };

  const handleAdd = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || tags.includes(trimmed)) return;
    setTags((prev) => [...prev, trimmed]);
    setDraft('');
  };

  return (
    <VStack gap="md" align="start" width="full">
      <form onSubmit={handleAdd}>
        <HStack gap="xs" align="center" wrap="wrap">
          <Input
            size="sm"
            value={draft}
            placeholder="Add a tag..."
            aria-label="New tag name"
            onChange={(event) => setDraft(event.target.value)}
          />
          <Button type="submit" size="sm" variant="secondary">
            Add
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setTags(INITIAL_TAGS)}>
            Reset
          </Button>
        </HStack>
      </form>

      {tags.length > 0 ? (
        <Tag.Group aria-label="Project tags" onRemove={handleRemove}>
          {tags.map((tag) => (
            <Tag.Item key={tag} value={tag} removable>
              {tag}
            </Tag.Item>
          ))}
        </Tag.Group>
      ) : (
        <Text size="sm" color="muted">
          No tags remaining. Add a tag or click Reset.
        </Text>
      )}
    </VStack>
  );
}

export function SelectableTagsExample(): React.JSX.Element {
  const [category, setCategory] = useState('all');
  const [filters, setFilters] = useState<string[]>(['accessible', 'rsc']);

  return (
    <VStack gap="lg" align="start" width="full">
      <VStack gap="sm" align="start">
        <Text type="label" size="xs" color="muted">
          Single selection: {category || 'None'}
        </Text>
        <Tag.Group
          aria-label="Category filter"
          selectionMode="single"
          variant="outline"
          value={category}
          onValueChange={setCategory}
        >
          <Tag.Item value="all">All</Tag.Item>
          <Tag.Item value="layout">Layout</Tag.Item>
          <Tag.Item value="forms">Forms</Tag.Item>
          <Tag.Item value="overlays">Overlays</Tag.Item>
        </Tag.Group>
      </VStack>

      <VStack gap="sm" align="start">
        <Text type="label" size="xs" color="muted">
          Multiple selection: {filters.length > 0 ? filters.join(', ') : 'None'}
        </Text>
        <Tag.Group
          aria-label="Feature filters"
          selectionMode="multiple"
          value={filters}
          onValueChange={setFilters}
        >
          <Tag.Item value="accessible">Accessible</Tag.Item>
          <Tag.Item value="rsc">RSC-ready</Tag.Item>
          <Tag.Item value="responsive">Responsive</Tag.Item>
          <Tag.Item value="themed">Themed</Tag.Item>
        </Tag.Group>
      </VStack>
    </VStack>
  );
}

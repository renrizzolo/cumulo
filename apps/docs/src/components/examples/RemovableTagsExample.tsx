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

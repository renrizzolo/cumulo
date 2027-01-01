'use client';

import { Button } from '@cumulo/core/components/Button';
import * as Field from '@cumulo/core/components/Field';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import * as Tag from '@cumulo/core/components/Tag';
import { Text } from '@cumulo/core/components/Text';
import React, { useState, type FormEvent } from 'react';

interface TagEntry {
  value: string;
  color: Tag.TagColor;
}

const PALETTE: readonly Tag.TagColor[] = ['blue', 'green', 'purple', 'pink', 'yellow', 'sky'];

const INITIAL_TAGS: readonly TagEntry[] = [
  { value: 'React 19', color: 'blue' },
  { value: 'TypeScript', color: 'purple' },
  { value: 'Accessibility', color: 'green' },
  { value: 'Zero-Runtime CSS', color: 'sky' },
];

export function RemovableTagsExample(): React.JSX.Element {
  const [tags, setTags] = useState<readonly TagEntry[]>(INITIAL_TAGS);
  const [draft, setDraft] = useState('');

  const handleRemove = (value: string): void => {
    setTags((prev) => prev.filter((item) => item.value !== value));
  };

  const handleAdd = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || tags.some((item) => item.value === trimmed)) return;
    const color = PALETTE[tags.length % PALETTE.length] ?? 'blue';
    setTags((prev) => [...prev, { value: trimmed, color }]);
    setDraft('');
  };

  const isUnchanged =
    tags.length === INITIAL_TAGS.length &&
    tags.every((item, index) => item.value === INITIAL_TAGS[index]?.value);

  return (
    <VStack gap="md" align="start" width="full">
      <form onSubmit={handleAdd}>
        <Field.Root>
          <Field.Label>Tag name</Field.Label>
          <HStack gap="xs" align="center" wrap="wrap">
            <Field.Input
              size="sm"
              value={draft}
              placeholder="Design"
              onChange={(event) => setDraft(event.target.value)}
            />
            <Button type="submit" size="sm" variant="secondary">
              Add tag
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isUnchanged}
              onClick={() => setTags(INITIAL_TAGS)}
            >
              Reset
            </Button>
          </HStack>
        </Field.Root>
      </form>

      {tags.length > 0 ? (
        <Tag.Group aria-label="Project tags" variant="outline" onRemove={handleRemove}>
          {tags.map((tag) => (
            <Tag.Item key={tag.value} value={tag.value} color={tag.color} removable>
              {tag.value}
            </Tag.Item>
          ))}
        </Tag.Group>
      ) : (
        <Text size="sm" color="muted">
          No tags left. Add a tag or select Reset.
        </Text>
      )}
    </VStack>
  );
}

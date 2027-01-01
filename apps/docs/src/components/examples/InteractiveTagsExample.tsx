'use client';

import { Button } from '@cumulo/core/components/Button';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import * as Tag from '@cumulo/core/components/Tag';
import { Text } from '@cumulo/core/components/Text';
import React, { useState } from 'react';

interface FilterTag {
  value: string;
  label: string;
  color: Tag.TagColor;
}

interface StatusTag {
  value: string;
  label: string;
  intent: Tag.TagIntent;
}

const INITIAL_TOPICS: readonly FilterTag[] = [
  { value: 'design', label: 'Design', color: 'blue' },
  { value: 'accessibility', label: 'Accessibility', color: 'green' },
  { value: 'typography', label: 'Typography', color: 'purple' },
  { value: 'motion', label: 'Motion', color: 'pink' },
  { value: 'tokens', label: 'Tokens', color: 'yellow' },
];

const INITIAL_STATUSES: readonly StatusTag[] = [
  { value: 'active', label: 'Active', intent: 'primary' },
  { value: 'shipped', label: 'Shipped', intent: 'success' },
  { value: 'pending', label: 'Pending', intent: 'warning' },
  { value: 'blocked', label: 'Blocked', intent: 'error' },
  { value: 'draft', label: 'Draft', intent: 'info' },
];

export function InteractiveTagsExample(): React.JSX.Element {
  const [topics, setTopics] = useState<readonly FilterTag[]>(INITIAL_TOPICS);
  const [activeTopics, setActiveTopics] = useState<string[]>(['design', 'accessibility']);

  const [statuses, setStatuses] = useState<readonly StatusTag[]>(INITIAL_STATUSES);
  const [activeStatuses, setActiveStatuses] = useState<string[]>(['shipped']);

  const handleRemoveTopic = (value: string): void => {
    setTopics((prev) => prev.filter((item) => item.value !== value));
    setActiveTopics((prev) => prev.filter((item) => item !== value));
  };

  const handleRemoveStatus = (value: string): void => {
    setStatuses((prev) => prev.filter((item) => item.value !== value));
    setActiveStatuses((prev) => prev.filter((item) => item !== value));
  };

  const handleReset = (): void => {
    setTopics(INITIAL_TOPICS);
    setActiveTopics(['design', 'accessibility']);
    setStatuses(INITIAL_STATUSES);
    setActiveStatuses(['shipped']);
  };

  const hasRemovedTags =
    topics.length < INITIAL_TOPICS.length || statuses.length < INITIAL_STATUSES.length;
  const activeCount = activeTopics.length + activeStatuses.length;

  return (
    <VStack gap="lg" align="start" width="full">
      <VStack gap="sm" align="start" width="full">
        <Text type="label" size="xs" color="muted">
          Outline palette tags (toggle to fill, or remove)
        </Text>
        {topics.length > 0 ? (
          <Tag.Group
            aria-label="Topic filters"
            selectionMode="multiple"
            variant="outline"
            value={activeTopics}
            onValueChange={setActiveTopics}
            onRemove={handleRemoveTopic}
          >
            {topics.map((topic) => (
              <Tag.Item key={topic.value} value={topic.value} color={topic.color} removable>
                {topic.label}
              </Tag.Item>
            ))}
          </Tag.Group>
        ) : (
          <Text size="sm" color="muted">
            All topic tags removed. Select Reset tags to restore them.
          </Text>
        )}
      </VStack>

      <VStack gap="sm" align="start" width="full">
        <Text type="label" size="xs" color="muted">
          Filled intent tags (toggle to activate, or remove)
        </Text>
        {statuses.length > 0 ? (
          <Tag.Group
            aria-label="Status filters"
            selectionMode="multiple"
            value={activeStatuses}
            onValueChange={setActiveStatuses}
            onRemove={handleRemoveStatus}
          >
            {statuses.map((status) => (
              <Tag.Item key={status.value} value={status.value} intent={status.intent} removable>
                {status.label}
              </Tag.Item>
            ))}
          </Tag.Group>
        ) : (
          <Text size="sm" color="muted">
            All status tags removed. Select Reset tags to restore them.
          </Text>
        )}
      </VStack>

      <HStack gap="md" align="center" wrap="wrap">
        <Text size="xs" color="muted">
          {activeCount === 1 ? '1 active filter' : `${activeCount} active filters`}
        </Text>
        <Button size="xs" variant="ghost" onClick={handleReset} disabled={!hasRemovedTags}>
          Reset tags
        </Button>
      </HStack>
    </VStack>
  );
}

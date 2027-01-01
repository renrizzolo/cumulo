'use client';

import { VStack } from '@cumulo/core/components/Stack';
import * as Tag from '@cumulo/core/components/Tag';
import { Text } from '@cumulo/core/components/Text';
import React, { useState } from 'react';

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
          <Tag.Item value="layout" color="blue">
            Layout
          </Tag.Item>
          <Tag.Item value="forms" color="purple">
            Forms
          </Tag.Item>
          <Tag.Item value="overlays" color="pink">
            Overlays
          </Tag.Item>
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
          <Tag.Item value="accessible" color="green">
            Accessible
          </Tag.Item>
          <Tag.Item value="rsc" color="sky">
            RSC-ready
          </Tag.Item>
          <Tag.Item value="responsive" color="yellow">
            Responsive
          </Tag.Item>
          <Tag.Item value="themed" color="purple">
            Themed
          </Tag.Item>
        </Tag.Group>
      </VStack>
    </VStack>
  );
}

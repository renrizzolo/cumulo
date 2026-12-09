import { Kbd } from '@cumulo/core/components/Kbd';
import { VStack } from '@cumulo/core/components/Stack';
import * as Table from '@cumulo/core/components/Table';
import { Text } from '@cumulo/core/components/Text';
import { vars } from '@cumulo/core/contract';
import { style } from '@cumulo/css';
import React from 'react';

export interface KeyboardRow {
  key: string;
  behavior: React.ReactNode;
}

export interface KeyboardTableProps {
  rows: KeyboardRow[];
  note?: React.ReactNode;
}

const keyCellStyle = style(
  {
    whiteSpace: 'nowrap',
    verticalAlign: 'top',
  },
  'keyboard-table-key-cell',
);

const behaviorCellStyle = style(
  {
    minWidth: '240px',
    lineHeight: vars.line.height.relaxed,
  },
  'keyboard-table-behavior-cell',
);

function renderKeyCombination(keyCombo: string): React.ReactNode {
  const parts = keyCombo.split(/(\s*\+\s*|\s*\/\s*)/);
  return parts.map((part, index) => {
    const trimmed = part.trim();
    if (trimmed === '+' || trimmed === '/') {
      return (
        // oxlint-disable-next-line react/no-array-index-key
        <Text key={index} as="span" size="xs" color="muted">
          {` ${trimmed} `}
        </Text>
      );
    }
    if (trimmed === '') return null;
    if (trimmed.includes(' ')) {
      return (
        // oxlint-disable-next-line react/no-array-index-key
        <Text key={index} as="span" size="xs">
          {trimmed}
        </Text>
      );
    }
    return (
      // oxlint-disable-next-line react/no-array-index-key
      <Kbd key={index} size="xs">
        {trimmed}
      </Kbd>
    );
  });
}

export function KeyboardTable({ rows, note }: KeyboardTableProps): React.JSX.Element {
  return (
    <VStack gap="sm">
      <Table.Root variant="bordered">
        <Table.Header>
          <Table.Row>
            <Table.Head>Key</Table.Head>
            <Table.Head>Behavior</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {rows.map((row, index) => (
            // oxlint-disable-next-line react/no-array-index-key
            <Table.Row key={index}>
              <Table.Cell className={keyCellStyle.className}>
                {renderKeyCombination(row.key)}
              </Table.Cell>
              <Table.Cell className={behaviorCellStyle.className}>
                <Text as="span" type="body" size="xs">
                  {row.behavior}
                </Text>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
      {note ? (
        <Text as="p" type="body" size="sm" color="muted">
          {note}
        </Text>
      ) : null}
    </VStack>
  );
}

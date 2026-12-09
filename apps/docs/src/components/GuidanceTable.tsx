import { Badge } from '@cumulo/core/components/Badge';
import * as Table from '@cumulo/core/components/Table';
import { Text } from '@cumulo/core/components/Text';
import { vars } from '@cumulo/core/contract';
import { style } from '@cumulo/css';
import React from 'react';

export interface GuidanceRule {
  type: 'do' | 'dont';
  text: React.ReactNode;
}

export interface GuidanceTableProps {
  rules: GuidanceRule[];
}

const badgeCellStyle = style(
  {
    width: '88px',
    verticalAlign: 'top',
  },
  'guidance-table-badge-cell',
);

const textCellStyle = style(
  {
    minWidth: '240px',
    lineHeight: vars.line.height.relaxed,
  },
  'guidance-table-text-cell',
);

export function GuidanceTable({ rules }: GuidanceTableProps): React.JSX.Element {
  return (
    <Table.Root variant="bordered">
      <Table.Header>
        <Table.Row>
          <Table.Head>Guidance</Table.Head>
          <Table.Head>When to use &amp; constraints</Table.Head>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {rules.map((rule, index) => (
          // oxlint-disable-next-line react/no-array-index-key
          <Table.Row key={index}>
            <Table.Cell className={badgeCellStyle.className}>
              <Badge
                variant="secondary"
                intent={rule.type === 'do' ? 'success' : 'error'}
                size="xs"
              >
                {rule.type === 'do' ? 'Do' : "Don't"}
              </Badge>
            </Table.Cell>
            <Table.Cell className={textCellStyle.className}>
              <Text as="span" type="body" size="xs">
                {rule.text}
              </Text>
            </Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table.Root>
  );
}

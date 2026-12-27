'use client';

import { Button } from '@cumulo/core/components/Button';
import * as Popover from '@cumulo/core/components/Popover';
import { VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import { Text } from '@cumulo/core/components/Text';
import { vars } from '@cumulo/core/contract';
import { style } from '@cumulo/css';
import React from 'react';

import type { HighlightedTypeToken } from '../highlighter';

const typeCodeInlineStyle = style(
  {
    fontFamily: vars.font.mono,
  },
  'type-detail-popover-code-inline',
);

const typePreStyle = style(
  {
    margin: 0,
    fontFamily: vars.font.mono,
    fontSize: vars.font.size.xs,
    lineHeight: vars.line.height.relaxed,
    overflowX: 'auto',
    whiteSpace: 'pre',
    userSelect: 'text',
  },
  'type-detail-popover-pre',
);

function renderHighlightedTokens(lines: HighlightedTypeToken[][]): React.ReactNode {
  return lines.map((line, lineIndex) => (
    // oxlint-disable-next-line react/no-array-index-key
    <React.Fragment key={lineIndex}>
      {lineIndex > 0 ? '\n' : null}
      {line.map((token, tokenIndex) => (
        // oxlint-disable-next-line react/no-array-index-key
        <span key={tokenIndex} style={token.color ? { color: token.color } : undefined}>
          {token.content}
        </span>
      ))}
    </React.Fragment>
  ));
}

export interface TypeDetailPopoverProps {
  labelTokens: HighlightedTypeToken[][];
  title: string;
  highlighted: HighlightedTypeToken[][];
  ariaLabel: string;
}

export function TypeDetailPopover({
  labelTokens,
  title,
  highlighted,
  ariaLabel,
}: TypeDetailPopoverProps): React.JSX.Element {
  return (
    <Popover.Root level={1}>
      <Popover.Trigger render={<Button variant="outline" size="2xs" aria-label={ariaLabel} />}>
        <code className={typeCodeInlineStyle.className}>
          {renderHighlightedTokens(labelTokens)}
        </code>
      </Popover.Trigger>
      <Popover.Content placement="top" size="auto">
        <VStack gap="sm">
          <Text as="span" type="label" size="xs">
            {title}
          </Text>
          <Surface level={0} padding="xs" radius="md">
            <pre className={typePreStyle.className}>
              <code>{renderHighlightedTokens(highlighted)}</code>
            </pre>
          </Surface>
        </VStack>
      </Popover.Content>
    </Popover.Root>
  );
}

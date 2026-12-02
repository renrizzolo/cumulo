'use client';

import { cx } from '@cumulo/css';
import React, { useMemo } from 'react';

export interface HighlightedCssProps {
  /** Raw CSS string to highlight. */
  code: string;
  /** Optional class name applied to the `<pre>` element. */
  className?: string;
}

interface CssToken {
  offset: number;
  text: string;
  color?: string;
}

const TOKEN_PATTERN =
  /(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(@[a-zA-Z_-][\w-]*)|(--[a-zA-Z0-9_-]+)|(#[0-9a-fA-F]{3,8}\b)|([a-zA-Z_-][\w-]*(?=\())|([a-zA-Z_-][\w-]*(?=\s*:))|(-?(?:\d+\.?\d*|\.\d+)(?:%|px|rem|em|ms|s|deg|rad|turn|vh|vw|vmin|vmax|ch|ex|fr)?)|(::?[a-zA-Z-]+)|([{}()[\]:;,/*+=])|(\s+|[^\s{}()[\]:;,/*+="'@#0-9-]+|.)/g;

function tokenizeCss(code: string): CssToken[] {
  const tokens: CssToken[] = [];
  TOKEN_PATTERN.lastIndex = 0;

  let match: RegExpExecArray | null = TOKEN_PATTERN.exec(code);
  while (match !== null) {
    const text = match[0];
    let color: string | undefined;

    if (match[1] !== undefined) {
      color = 'var(--shiki-token-comment)';
    } else if (match[2] !== undefined) {
      color = 'var(--shiki-token-string)';
    } else if (match[3] !== undefined || match[9] !== undefined) {
      color = 'var(--shiki-token-keyword)';
    } else if (match[4] !== undefined || match[7] !== undefined) {
      color = 'var(--shiki-token-parameter)';
    } else if (match[5] !== undefined || match[8] !== undefined) {
      color = 'var(--shiki-token-constant)';
    } else if (match[6] !== undefined) {
      color = 'var(--shiki-token-function)';
    } else if (match[10] !== undefined) {
      color = 'var(--shiki-token-punctuation)';
    }

    const prev = tokens[tokens.length - 1];
    if (prev && prev.color === color) {
      prev.text += text;
    } else {
      tokens.push(color ? { offset: match.index, text, color } : { offset: match.index, text });
    }

    match = TOKEN_PATTERN.exec(code);
  }

  return tokens;
}

/**
 * Client-side CSS syntax highlighter using the same `--shiki-*` CSS variables
 * as the server-side Shiki theme, avoiding bundling Shiki/oxfmt into client JS.
 * This is only necessary when the css is generated on the client (see ThemeBuilder.tsx).
 */
export function HighlightedCss({ code, className }: HighlightedCssProps): React.JSX.Element {
  const tokens = useMemo((): CssToken[] => tokenizeCss(code), [code]);

  return (
    <pre className={cx('shiki', className)}>
      <code>
        {tokens.map((token) =>
          token.color ? (
            <span key={token.offset} style={{ color: token.color }}>
              {token.text}
            </span>
          ) : (
            <React.Fragment key={token.offset}>{token.text}</React.Fragment>
          ),
        )}
      </code>
    </pre>
  );
}

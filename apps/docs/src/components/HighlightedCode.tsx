import { format } from 'oxfmt';
import React from 'react';

import { highlightCode } from '../highlighter';

// separate as it's not actually supported by oxfmt, will ignore formatting if used.
type Txt = 'txt';

export interface HighlightedCodeProps {
  code: string;
  lang?: 'js' | 'jsx' | 'ts' | 'tsx' | 'json' | 'css' | 'md' | 'mdx' | Txt;
}

// oxfmt can't format plain text, bash etc.
const unformattable = new Set(['sh', 'bash', 'txt']);

export type SupportedLanguages = HighlightedCodeProps['lang'];

declare global {
  var __cumuloHighlightCache: Map<string, Promise<string>> | undefined;
}

function getHighlightCache(): Map<string, Promise<string>> {
  if (!globalThis.__cumuloHighlightCache) {
    globalThis.__cumuloHighlightCache = new Map<string, Promise<string>>();
  }
  return globalThis.__cumuloHighlightCache;
}

const highlightCache = getHighlightCache();

async function formatAndHighlight(cleanCode: string, lang: string): Promise<string> {
  let finalCode = cleanCode;

  if (!unformattable.has(lang)) {
    // see https://oxc.rs/docs/guide/usage/formatter/language-support.html#native
    const formatted = await format(`code.${lang}`, cleanCode, { insertFinalNewline: false });

    // we can use 'semi: false' in the formatter options, but that would add a semi colo to the
    // _beginning_ of raw jsx code. So we just remove the final semi if there is one.
    if (formatted.code.endsWith(';')) {
      formatted.code = formatted.code.slice(0, -1);
    }

    if (formatted.errors.length) {
      console.error('failed to format code block', lang, formatted.errors);
    }

    finalCode = formatted.code;
  }

  return (await highlightCode(finalCode, lang)) ?? '';
}

export async function HighlightedCode({
  code,
  lang = 'tsx',
}: HighlightedCodeProps): Promise<React.JSX.Element> {
  const cleanCode = code.trim();
  const cacheKey = `${lang}\0${cleanCode}`;

  let pending = highlightCache.get(cacheKey);
  if (!pending) {
    pending = formatAndHighlight(cleanCode, lang).catch((err: unknown) => {
      highlightCache.delete(cacheKey);
      throw err;
    });
    highlightCache.set(cacheKey, pending);
  }

  const highlighted = await pending;

  return <div dangerouslySetInnerHTML={{ __html: highlighted }} />;
}

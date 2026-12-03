import type { Spec } from '@json-render/core';
import { createCssVariablesTheme, createHighlighterCore, type HighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import langJson from 'shiki/langs/json.mjs';
import langTsx from 'shiki/langs/tsx.mjs';

import { specToCumuloTsx } from './specToTsx';

const cumuloTheme = createCssVariablesTheme({
  name: 'cumulo-theme',
  variablePrefix: '--shiki-',
  fontStyle: true,
});

let highlighterPromise: Promise<HighlighterCore> | undefined;

function getServerHighlighter(): Promise<HighlighterCore> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighterCore({
      themes: [cumuloTheme],
      langs: [langTsx, langJson],
      engine: createJavaScriptRegexEngine(),
    }).catch((error: unknown) => {
      highlighterPromise = undefined;
      throw error;
    });
  }
  return highlighterPromise;
}

export interface HighlightedComposeOutput {
  code: string;
  codeHtml: string | null;
  specHtml: string | null;
}

/**
 * Generates idiomatic Cumulo TSX and highlights both TSX and JSON spec using
 * Shiki's zero-WASM JavaScript engine with Cumulo's `--shiki-*` CSS variable theme.
 */
export async function highlightComposeOutputs(spec: Spec): Promise<HighlightedComposeOutput> {
  const code = specToCumuloTsx(spec);
  const specJson = JSON.stringify(spec, null, 2);

  try {
    const highlighter = await getServerHighlighter();
    const codeHtml = code
      ? highlighter.codeToHtml(code, { lang: 'tsx', theme: 'cumulo-theme' })
      : null;
    const specHtml = highlighter.codeToHtml(specJson, { lang: 'json', theme: 'cumulo-theme' });
    return { code, codeHtml, specHtml };
  } catch (error) {
    console.error('[compose] Shiki highlight error:', error);
    return { code, codeHtml: null, specHtml: null };
  }
}

import { createHighlighter, type BundledLanguage, type Highlighter } from 'shiki';

import { cumuloTheme } from './shikiTheme';

const fileTypeToSupportedLang: Record<string, BundledLanguage> = {
  sh: 'shell',
  bash: 'bash',
  shell: 'shell',
  tsx: 'tsx',
  ts: 'typescript',
  typescript: 'typescript',
  css: 'css',
  html: 'html',
  md: 'markdown',
  markdown: 'markdown',
  mdx: 'mdx',
  js: 'javascript',
  javascript: 'javascript',
  jsx: 'jsx',
  json: 'json',
};

let highlighterPromise: Promise<Highlighter> | undefined;
const loadingLangs = new Map<BundledLanguage, Promise<void>>();

function getHighlighter(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      langs: [],
      themes: [cumuloTheme],
    });
  }
  return highlighterPromise;
}

async function ensureLanguageLoaded(
  highlighter: Highlighter,
  lang: BundledLanguage,
): Promise<void> {
  if (highlighter.getLoadedLanguages().includes(lang)) {
    return;
  }

  let pending = loadingLangs.get(lang);
  if (!pending) {
    pending = highlighter.loadLanguage(lang).finally(() => {
      loadingLangs.delete(lang);
    });
    loadingLangs.set(lang, pending);
  }
  await pending;
}

export interface HighlightedTypeToken {
  content: string;
  color?: string;
}

const typeTokenCache = new Map<string, HighlightedTypeToken[][]>();

/**
 * Highlights a TypeScript type expression (or `type ...;` declaration block)
 * using Shiki in type position so primitive types, generics, string literals,
 * and union operators receive accurate TypeScript syntax tokens.
 */
export async function highlightTypeTokens(code: string): Promise<HighlightedTypeToken[][]> {
  const trimmed = code.trim();
  if (!trimmed) {
    return [];
  }

  const cached = typeTokenCache.get(trimmed);
  if (cached) {
    return cached;
  }

  try {
    const highlighter = await getHighlighter();
    await ensureLanguageLoaded(highlighter, 'typescript');

    const tokenizeLines = (snippet: string, wrapAsType: boolean): HighlightedTypeToken[][] => {
      const input = wrapAsType ? `type _ =\n${snippet}` : snippet;
      const result = highlighter.codeToTokens(input, {
        lang: 'typescript',
        theme: cumuloTheme,
      });
      const lines = wrapAsType ? result.tokens.slice(1) : result.tokens;
      return lines.map((line) =>
        line.map((token): HighlightedTypeToken => ({
          content: token.content,
          ...(token.color ? { color: token.color } : {}),
        })),
      );
    };

    const sections = trimmed.split(/\n\n+/);
    let highlighted: HighlightedTypeToken[][];

    if (sections.length > 1 && sections[0]?.startsWith('type ')) {
      highlighted = [];
      for (let i = 0; i < sections.length; i++) {
        if (i > 0) {
          highlighted.push([]);
        }
        const section = sections[i] ?? '';
        highlighted.push(...tokenizeLines(section, !section.startsWith('type ')));
      }
    } else {
      highlighted = tokenizeLines(trimmed, !trimmed.startsWith('type '));
    }

    typeTokenCache.set(trimmed, highlighted);
    return highlighted;
  } catch (err: unknown) {
    console.error('Error highlighting type:', err);
    return trimmed.split('\n').map((line) => [{ content: line }]);
  }
}

export async function highlightCode(code: string, lang = 'tsx'): Promise<string | null> {
  try {
    const highlighter = await getHighlighter();
    const mappedLang = fileTypeToSupportedLang[lang];

    if (mappedLang) {
      await ensureLanguageLoaded(highlighter, mappedLang);
    }

    return highlighter.codeToHtml(code, {
      lang: mappedLang ?? 'text',
      theme: cumuloTheme,
    });
  } catch (err: unknown) {
    console.error('Error highlighting code:', err);
    return null;
  }
}

import readline from 'node:readline';

import {
  DEFAULT_BREAKPOINTS,
  normalizeBreakpointQuery,
  type BreakpointMap,
  type BreakpointQuery,
  type ResponsiveRuleEntry,
} from '@cumulo/css';

import {
  createResponsiveUsageTracker,
  extractCss,
  extractRecipeResponsiveMetaFromJs,
  pruneDeadResponsiveClasses,
  syncThemeContract,
  type CumuloResponsiveSafelist,
  type CumuloThemeOptions,
  type ExtractCssRequest,
  type ExtractCssResult,
} from './index.js';

const IPC_PREFIX = '__CUMULO_PARCEL_IPC__';

// Route any user-module console output away from stdout so the IPC protocol stays clean.
console.log = (...args: unknown[]): void => {
  console.error(...args);
};
console.info = (...args: unknown[]): void => {
  console.error(...args);
};
console.debug = (...args: unknown[]): void => {
  console.error(...args);
};

interface SyncThemeIpcRequest {
  type: 'syncTheme';
  theme: CumuloThemeOptions;
  projectRoot?: string;
}

interface ExtractIpcRequest {
  type: 'extract';
  request: ExtractCssRequest;
}

interface JsSourceEntry {
  filePath: string;
  code: string;
}

interface ComputeDeadResponsiveIpcRequest {
  type: 'computeDeadResponsive';
  recipeSources: JsSourceEntry[];
  userSources: JsSourceEntry[];
  breakpointKeys?: string[];
  safelist?: CumuloResponsiveSafelist;
}

interface PruneCssIpcRequest {
  type: 'pruneCss';
  css: string;
  deadClasses: string[];
}

type WorkerRequest =
  | SyncThemeIpcRequest
  | ExtractIpcRequest
  | ComputeDeadResponsiveIpcRequest
  | PruneCssIpcRequest;

interface WorkerResponse extends ExtractCssResult {
  deadClasses?: string[];
}

function parseProjectRootArg(argv: string[]): string | undefined {
  const idx = argv.indexOf('--project-root');
  if (idx !== -1 && idx + 1 < argv.length) {
    return argv[idx + 1];
  }
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseStringArray(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) {
    return undefined;
  }
  return raw.filter((item): item is string => typeof item === 'string');
}

function parseJsSourceEntries(raw: unknown): JsSourceEntry[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const out: JsSourceEntry[] = [];
  for (const item of raw) {
    if (isRecord(item) && typeof item.filePath === 'string' && typeof item.code === 'string') {
      out.push({ filePath: item.filePath, code: item.code });
    }
  }
  return out;
}

function parseSafelist(raw: unknown): CumuloResponsiveSafelist | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const breakpoints = parseStringArray(raw.breakpoints);
  const variants = parseStringArray(raw.variants);
  if (!breakpoints && !variants) {
    return undefined;
  }
  return {
    ...(breakpoints ? { breakpoints } : {}),
    ...(variants ? { variants } : {}),
  };
}

function parseBreakpointsPayload(raw: unknown): BreakpointMap | undefined {
  if (!raw) {
    return undefined;
  }

  const out: Record<string, BreakpointQuery> = {};
  let count = 0;

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (
        Array.isArray(item) &&
        item.length === 2 &&
        typeof item[0] === 'string' &&
        typeof item[1] === 'string'
      ) {
        out[item[0]] = normalizeBreakpointQuery(item[1]);
        count++;
      }
    }
  } else if (isRecord(raw)) {
    for (const [key, value] of Object.entries(raw)) {
      if (typeof value === 'string') {
        out[key] = normalizeBreakpointQuery(value);
        count++;
      }
    }
  }

  return count > 0 ? out : undefined;
}

function parseRequest(line: string, defaultProjectRoot?: string): WorkerRequest | null {
  const parsed: unknown = JSON.parse(line);
  if (!isRecord(parsed)) {
    return null;
  }

  if (parsed.type === 'syncTheme') {
    if (typeof parsed.css !== 'string' || typeof parsed.out !== 'string') {
      return null;
    }
    return {
      type: 'syncTheme',
      theme: {
        css: parsed.css,
        out: parsed.out,
        includeCustomVars: parsed.includeCustomVars === true,
        baseCss: typeof parsed.baseCss === 'string' ? parsed.baseCss : undefined,
      },
      projectRoot: typeof parsed.projectRoot === 'string' ? parsed.projectRoot : defaultProjectRoot,
    };
  }

  if (parsed.type === 'computeDeadResponsive') {
    return {
      type: 'computeDeadResponsive',
      recipeSources: parseJsSourceEntries(parsed.recipeSources),
      userSources: parseJsSourceEntries(parsed.userSources),
      breakpointKeys: parseStringArray(parsed.breakpointKeys),
      safelist: parseSafelist(parsed.safelist),
    };
  }

  if (parsed.type === 'pruneCss') {
    if (typeof parsed.css !== 'string') {
      return null;
    }
    return {
      type: 'pruneCss',
      css: parsed.css,
      deadClasses: parseStringArray(parsed.deadClasses) ?? [],
    };
  }

  if (typeof parsed.filePath !== 'string') {
    return null;
  }
  const breakpoints = parseBreakpointsPayload(parsed.breakpoints);
  return {
    type: 'extract',
    request: {
      filePath: parsed.filePath,
      code: typeof parsed.code === 'string' ? parsed.code : undefined,
      projectRoot: typeof parsed.projectRoot === 'string' ? parsed.projectRoot : defaultProjectRoot,
      ...(breakpoints ? { breakpoints } : {}),
    },
  };
}

function writeResponse(result: WorkerResponse): void {
  process.stdout.write(`\n${IPC_PREFIX}${JSON.stringify(result)}\n`);
}

function computeDeadResponsiveClasses(
  req: ComputeDeadResponsiveIpcRequest,
  fallbackBreakpoints?: BreakpointMap,
): string[] {
  const responsiveMetaByClass = new Map<string, ResponsiveRuleEntry>();
  const knownKeys = new Set<string>(
    req.breakpointKeys && req.breakpointKeys.length > 0
      ? req.breakpointKeys
      : Object.keys(fallbackBreakpoints ?? DEFAULT_BREAKPOINTS),
  );

  for (const source of req.recipeSources) {
    const entries = extractRecipeResponsiveMetaFromJs(source.code, source.filePath);
    for (const entry of entries) {
      knownKeys.add(entry.conditionKey);
      const existing = responsiveMetaByClass.get(entry.className);
      if (!existing) {
        responsiveMetaByClass.set(entry.className, {
          ...entry,
          usages: [...entry.usages],
        });
      } else {
        const merged = [...existing.usages];
        for (const u of entry.usages) {
          if (
            !merged.some(
              (prev) => prev.variantName === u.variantName && prev.optionName === u.optionName,
            )
          ) {
            merged.push(u);
          }
        }
        responsiveMetaByClass.set(entry.className, {
          ...existing,
          usages: merged,
        });
      }
    }
  }

  if (responsiveMetaByClass.size === 0) {
    return [];
  }

  const tracker = createResponsiveUsageTracker(knownKeys);
  for (const source of req.userSources) {
    tracker.scanSource(source.code, source.filePath);
  }

  const deadClasses: string[] = [];
  for (const [className, entry] of responsiveMetaByClass) {
    if (!tracker.isRuleUsed(entry, req.safelist)) {
      deadClasses.push(className);
    }
  }
  return deadClasses;
}

async function main(): Promise<void> {
  const defaultProjectRoot = parseProjectRootArg(process.argv.slice(2));
  let syncedThemeBreakpoints: BreakpointMap | undefined;
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  for await (const rawLine of rl) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }

    try {
      const parsed = parseRequest(line, defaultProjectRoot);
      if (!parsed) {
        writeResponse({
          css: '',
          dependencies: [],
          warning: 'Invalid extraction request payload',
        });
        continue;
      }

      if (parsed.type === 'syncTheme') {
        const synced = await syncThemeContract(parsed.theme, parsed.projectRoot);
        syncedThemeBreakpoints = synced.breakpoints;
        writeResponse({
          css: '',
          dependencies: [],
        });
        continue;
      }

      if (parsed.type === 'computeDeadResponsive') {
        const deadClasses = computeDeadResponsiveClasses(parsed, syncedThemeBreakpoints);
        writeResponse({
          css: '',
          dependencies: [],
          deadClasses,
        });
        continue;
      }

      if (parsed.type === 'pruneCss') {
        const pruned = pruneDeadResponsiveClasses(parsed.css, new Set(parsed.deadClasses));
        writeResponse({
          css: pruned,
          dependencies: [],
        });
        continue;
      }

      const effectiveRequest: ExtractCssRequest = {
        ...parsed.request,
        breakpoints: parsed.request.breakpoints ?? syncedThemeBreakpoints,
      };
      const result = await extractCss(effectiveRequest);
      writeResponse(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? (err.stack ?? err.message) : String(err);
      writeResponse({
        css: '',
        dependencies: [],
        warning: `Worker error: ${message}`,
      });
    }
  }
}

void main();

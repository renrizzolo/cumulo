import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];
const JS_EXT_PATTERN = /\.(?:[cm]?js|jsx)$/;

const DEFINE_META_CONTRACT_PATTERN =
  /Object\.defineProperty\(\s*([A-Za-z_$][\w$]*)\s*,\s*Symbol\.for\(\s*['"]__CUMULO_META__['"]\s*\)\s*,\s*\{[^}]*kind\s*:\s*['"]contract['"]/g;

const ATTACH_META_CONTRACT_PATTERN =
  /\battachMeta\(\s*([A-Za-z_$][\w$]*)\s*,\s*\{[^}]*kind\s*:\s*['"]contract['"]/g;

const EXPORT_CREATE_CONTRACT_PATTERN =
  /\bexport\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)(?:\s*:[^=]+)?\s*=\s*(?:[A-Za-z_$][\w$]*\.)?createThemeContract\b/g;

const LOCAL_CREATE_CONTRACT_PATTERN =
  /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)(?:\s*:[^=]+)?\s*=\s*(?:[A-Za-z_$][\w$]*\.)?createThemeContract\b/g;

const NAMED_EXPORT_BLOCK_PATTERN = /\bexport\s*\{([^}]+)\}(?!\s*from\b)/g;

const REEXPORT_BLOCK_PATTERN = /\bexport\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g;

interface CachedFileContracts {
  mtimeMs: number;
  contracts: ReadonlySet<string>;
}

const fileContractsCache = new Map<string, CachedFileContracts>();
const resolveCache = new Map<string, string | null>();
const requireCache = new Map<string, NodeRequire>();

function tryFile(candidate: string): string | null {
  try {
    if (fs.statSync(candidate).isFile()) {
      return candidate;
    }
  } catch {
    // Not a file
  }
  return null;
}

function resolveRelativeFile(specifier: string, baseDir: string): string | null {
  const base = path.resolve(baseDir, specifier);

  // TypeScript NodeNext ESM often imports `./contract.js` while source is `./contract.ts`.
  if (JS_EXT_PATTERN.test(base)) {
    const stem = base.replace(JS_EXT_PATTERN, '');
    for (const ext of ['.ts', '.tsx', '.mts', '.cts']) {
      const found = tryFile(`${stem}${ext}`);
      if (found) return found;
    }
  }

  const exact = tryFile(base);
  if (exact) return exact;

  for (const ext of SOURCE_EXTENSIONS) {
    const found = tryFile(`${base}${ext}`);
    if (found) return found;
  }

  for (const ext of SOURCE_EXTENSIONS) {
    const found = tryFile(path.join(base, `index${ext}`));
    if (found) return found;
  }

  return null;
}

function getCachedRequire(fromPath: string): NodeRequire | null {
  const cached = requireCache.get(fromPath);
  if (cached) return cached;
  try {
    const req = createRequire(fromPath);
    requireCache.set(fromPath, req);
    return req;
  } catch {
    return null;
  }
}

export function resolveImportFile(
  specifier: string,
  importerFilename: string,
  cwd: string,
): string | null {
  const hasRealImporter = path.isAbsolute(importerFilename) && !importerFilename.startsWith('<');
  const baseDir = hasRealImporter ? path.dirname(importerFilename) : cwd;
  const cacheKey = `${baseDir}\0${specifier}`;
  const cached = resolveCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  let resolved: string | null = null;
  if (specifier.startsWith('.')) {
    if (hasRealImporter) {
      resolved = resolveRelativeFile(specifier, baseDir);
    }
  } else {
    const reqFrom = hasRealImporter ? importerFilename : path.join(cwd, 'package.json');
    const req = getCachedRequire(reqFrom);
    if (req) {
      try {
        resolved = req.resolve(specifier);
      } catch {
        resolved = null;
      }
    }
  }

  resolveCache.set(cacheKey, resolved);
  return resolved;
}

function parseExportAliases(block: string): Array<{ local: string; exported: string }> {
  const pairs: Array<{ local: string; exported: string }> = [];
  for (const rawPart of block.split(',')) {
    const part = rawPart.trim();
    if (!part || part.startsWith('type ')) {
      continue;
    }
    const asMatch = /^([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)$/.exec(part);
    if (asMatch?.[1] && asMatch[2]) {
      pairs.push({ local: asMatch[1], exported: asMatch[2] });
    } else if (/^[A-Za-z_$][\w$]*$/.test(part)) {
      pairs.push({ local: part, exported: part });
    }
  }
  return pairs;
}

function collectExportedContractsFromFile(
  filePath: string,
  cwd: string,
  depth: number,
  visited: Set<string>,
): ReadonlySet<string> {
  if (depth > 4 || visited.has(filePath)) {
    return new Set();
  }
  visited.add(filePath);

  let mtimeMs: number;
  try {
    mtimeMs = fs.statSync(filePath).mtimeMs;
  } catch {
    return new Set();
  }

  const cached = fileContractsCache.get(filePath);
  if (cached && cached.mtimeMs === mtimeMs) {
    return cached.contracts;
  }

  let source: string;
  try {
    source = fs.readFileSync(filePath, 'utf8');
  } catch {
    return new Set();
  }

  const localContracts = new Set<string>();
  const exportedContracts = new Set<string>();

  for (const pattern of [DEFINE_META_CONTRACT_PATTERN, ATTACH_META_CONTRACT_PATTERN]) {
    pattern.lastIndex = 0;
    let match = pattern.exec(source);
    while (match !== null) {
      if (match[1]) {
        localContracts.add(match[1]);
        // `export const vars = ...; Object.defineProperty(vars, Symbol.for('__CUMULO_META__'), ...)`
        exportedContracts.add(match[1]);
      }
      match = pattern.exec(source);
    }
  }

  EXPORT_CREATE_CONTRACT_PATTERN.lastIndex = 0;
  let exportCreateMatch = EXPORT_CREATE_CONTRACT_PATTERN.exec(source);
  while (exportCreateMatch !== null) {
    if (exportCreateMatch[1]) {
      localContracts.add(exportCreateMatch[1]);
      exportedContracts.add(exportCreateMatch[1]);
    }
    exportCreateMatch = EXPORT_CREATE_CONTRACT_PATTERN.exec(source);
  }

  LOCAL_CREATE_CONTRACT_PATTERN.lastIndex = 0;
  let localCreateMatch = LOCAL_CREATE_CONTRACT_PATTERN.exec(source);
  while (localCreateMatch !== null) {
    if (localCreateMatch[1]) {
      localContracts.add(localCreateMatch[1]);
    }
    localCreateMatch = LOCAL_CREATE_CONTRACT_PATTERN.exec(source);
  }

  // Handle `export { localContract as publicContract }` (including compiled `.mjs` bundles).
  if (localContracts.size > 0) {
    NAMED_EXPORT_BLOCK_PATTERN.lastIndex = 0;
    let namedMatch = NAMED_EXPORT_BLOCK_PATTERN.exec(source);
    while (namedMatch !== null) {
      const block = namedMatch[1];
      if (block) {
        for (const { local, exported } of parseExportAliases(block)) {
          if (localContracts.has(local)) {
            exportedContracts.add(exported);
          }
        }
      }
      namedMatch = NAMED_EXPORT_BLOCK_PATTERN.exec(source);
    }
  }

  // Follow explicit re-exports (`export { vars } from './contract.js'`).
  REEXPORT_BLOCK_PATTERN.lastIndex = 0;
  let reexportMatch = REEXPORT_BLOCK_PATTERN.exec(source);
  while (reexportMatch !== null) {
    const block = reexportMatch[1];
    const targetSpecifier = reexportMatch[2];
    if (block && targetSpecifier) {
      const targetFile = resolveImportFile(targetSpecifier, filePath, cwd);
      if (targetFile) {
        const targetContracts = collectExportedContractsFromFile(
          targetFile,
          cwd,
          depth + 1,
          visited,
        );
        if (targetContracts.size > 0) {
          for (const { local, exported } of parseExportAliases(block)) {
            if (targetContracts.has(local)) {
              exportedContracts.add(exported);
            }
          }
        }
      }
    }
    reexportMatch = REEXPORT_BLOCK_PATTERN.exec(source);
  }

  fileContractsCache.set(filePath, { mtimeMs, contracts: exportedContracts });
  return exportedContracts;
}

export interface ContractResolutionResult {
  /** Whether the import specifier resolved to a real file on disk. */
  resolved: boolean;
  /** Exported identifiers verified to carry `Symbol.for('__CUMULO_META__')` (`kind: 'contract'`) or `createThemeContract`. */
  exportedContracts: ReadonlySet<string>;
}

/**
 * Resolves an import specifier and checks which of its exports are verified Cumulo theme contracts
 * (via `Symbol.for('__CUMULO_META__')` `{ kind: 'contract' }` or `createThemeContract(...)`).
 */
export function resolveImportedContracts(
  specifier: string,
  importerFilename: string,
  cwd: string,
): ContractResolutionResult {
  const filePath = resolveImportFile(specifier, importerFilename, cwd);
  if (!filePath) {
    return { resolved: false, exportedContracts: new Set() };
  }
  const exportedContracts = collectExportedContractsFromFile(filePath, cwd, 0, new Set());
  return { resolved: true, exportedContracts };
}

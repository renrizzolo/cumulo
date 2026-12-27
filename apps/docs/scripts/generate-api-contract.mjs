import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const docsRoot = path.resolve(__dirname, '..');
const docgenDir = path.join(docsRoot, 'docgen', 'components');
const distDir = path.join(docsRoot, 'dist');
const apiDir = path.join(distDir, 'api', 'components');

function toSlug(name) {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

function summarizeProps(propsObj) {
  if (!propsObj || typeof propsObj !== 'object') return {};
  const result = {};
  for (const [key, prop] of Object.entries(propsObj)) {
    if (key === 'ref' || key === 'className' || key === 'style') continue;
    result[key] = {
      name: prop.name,
      type: prop.type?.raw || prop.type?.name || 'unknown',
      required: Boolean(prop.required),
      default: prop.defaultValue?.value ?? null,
      description: prop.description || '',
      ...(prop.type?.expanded ? { expanded: prop.type.expanded } : {}),
    };
  }
  return result;
}

const corePkgPath = path.resolve(docsRoot, '../../packages/core/package.json');
const coreContractPath = path.resolve(docsRoot, '../../packages/core/src/contract.ts');
const llmsTxtPath = path.join(docsRoot, 'llms.txt');

function readCoreVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(corePkgPath, 'utf8'));
    if (pkg && typeof pkg.version === 'string') return pkg.version;
  } catch {
    // Fallback below
  }
  return '0.0.0';
}

function replaceMarkedSection(content, markerName, body) {
  const begin = `<!-- BEGIN:${markerName} -->`;
  const end = `<!-- END:${markerName} -->`;
  const startIdx = content.indexOf(begin);
  const endIdx = content.indexOf(end);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    return content;
  }
  return `${content.slice(0, startIdx + begin.length)}\n${body}\n${content.slice(endIdx)}`;
}

function extractTopLevelTokenGroups() {
  if (!fs.existsSync(coreContractPath)) return [];
  const source = fs.readFileSync(coreContractPath, 'utf8');
  const start = source.indexOf('export const vars = {');
  if (start === -1) return [];
  const body = source.slice(start);
  const groups = [];
  for (const line of body.split('\n')) {
    const match = line.match(/^  ([a-zA-Z_$][a-zA-Z0-9_$]*):\s*[{']/);
    if (match) {
      groups.push(match[1]);
    }
    if (line.startsWith('} as const;')) break;
  }
  return groups;
}

const COMPONENT_PAGE_OVERRIDES = {
  'button-anchor': 'button',
};

function getAvailableComponentSlugs() {
  const pagesDir = path.join(docsRoot, 'src', 'pages', 'components');
  if (!fs.existsSync(pagesDir)) return new Set();
  return new Set(
    fs
      .readdirSync(pagesDir)
      .filter((f) => f.endsWith('.mdx') || f.endsWith('.tsx'))
      .map((f) => f.replace(/\.(mdx|tsx)$/, '')),
  );
}

function summarizeFirstSentence(description) {
  if (!description) return '';
  const flattened = description.replace(/\s+/g, ' ').trim();
  const sentenceMatch = flattened.match(/^(.+?[.!?])(?:\s|$)/);
  return sentenceMatch ? sentenceMatch[1] : flattened;
}

function syncLlmsTxt(componentsIndex) {
  if (!fs.existsSync(llmsTxtPath)) return;
  let content = fs.readFileSync(llmsTxtPath, 'utf8');
  const componentLines = componentsIndex
    .filter((comp) => Boolean(comp.url))
    .map((comp) => {
      const summary = comp.description ? `: ${summarizeFirstSentence(comp.description)}` : '';
      return `- [\`${comp.name}\`](${comp.url})${summary}`;
    });
  const tokenGroups = extractTopLevelTokenGroups();
  const tokenSection = [
    '```ts',
    "import { vars } from '@cumulo/core';",
    '',
    '// Top-level token groups generated from packages/core/src/contract.ts:',
    ...tokenGroups.map((group) => `// vars.${group}.*`),
    '```',
  ].join('\n');

  content = replaceMarkedSection(content, 'AUTO-COMPONENTS', componentLines.join('\n'));
  content = replaceMarkedSection(content, 'AUTO-TOKENS', tokenSection);
  fs.writeFileSync(llmsTxtPath, content, 'utf8');
}

function main() {
  if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir, { recursive: true });
  }
  fs.mkdirSync(apiDir, { recursive: true });

  if (!fs.existsSync(docgenDir)) {
    console.warn(`[generate-api-contract] Skipping: docgen directory not found at ${docgenDir}`);
    return;
  }

  const docgenFiles = fs
    .readdirSync(docgenDir)
    .filter((f) => f.endsWith('.json'))
    .toSorted();

  const availableSlugs = getAvailableComponentSlugs();
  const componentsIndex = [];
  const dsdsEntries = [];

  for (const file of docgenFiles) {
    const raw = JSON.parse(fs.readFileSync(path.join(docgenDir, file), 'utf8'));
    const baseName = file.replace(/\.json$/, '');
    const slug = toSlug(baseName);
    const resolvedSlug = COMPONENT_PAGE_OVERRIDES[slug] ?? slug;
    const pageUrl = availableSlugs.has(resolvedSlug) ? `/components/${resolvedSlug}` : null;
    const apiUrl = `/api/components/${slug}.json`;

    const subcomponents = {};
    if (raw.subcomponents && typeof raw.subcomponents === 'object') {
      for (const [subKey, sub] of Object.entries(raw.subcomponents)) {
        subcomponents[subKey] = {
          name: sub.name,
          description: sub.description || '',
          props: summarizeProps(sub.props),
        };
      }
    }

    const contract = {
      name: raw.name || baseName,
      slug,
      url: pageUrl,
      apiUrl,
      sourceFile: raw.path || null,
      description: raw.description || '',
      props: summarizeProps(raw.props),
      subcomponents,
    };

    fs.writeFileSync(path.join(apiDir, `${slug}.json`), JSON.stringify(contract, null, 2));

    componentsIndex.push({
      name: contract.name,
      slug,
      url: pageUrl,
      apiUrl,
      description: contract.description,
      propCount: Object.keys(contract.props).length,
      subcomponentCount: Object.keys(subcomponents).length,
    });

    dsdsEntries.push({
      kind: 'component',
      id: slug,
      name: contract.name,
      url: pageUrl,
      specs: apiUrl,
      sourceFiles: raw.path ? [raw.path] : [],
    });
  }

  syncLlmsTxt(componentsIndex);

  // Copy llms.txt and llms-full.txt to dist/
  for (const file of ['llms.txt', 'llms-full.txt']) {
    const src = path.join(docsRoot, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(distDir, file));
    }
  }

  const version = readCoreVersion();
  const componentsPayload = {
    name: 'Cumulo UI',
    version,
    generatedAt: new Date().toISOString(),
    components: componentsIndex,
  };
  fs.writeFileSync(
    path.join(distDir, 'api', 'components.json'),
    JSON.stringify(componentsPayload, null, 2),
  );

  const dsdsManifest = {
    $schema: 'https://design-system-documentation-schema.org/schema.json',
    name: 'Cumulo UI',
    version,
    description:
      'React 19 UI component library and zero-runtime, type-safe CSS framework (@cumulo/core, @cumulo/css).',
    url: 'https://cumulo-ui.netlify.app',
    llmsTxt: '/llms.txt',
    llmsFullTxt: '/llms-full.txt',
    componentsApi: '/api/components.json',
    entries: dsdsEntries,
  };
  fs.writeFileSync(path.join(distDir, 'dsds.json'), JSON.stringify(dsdsManifest, null, 2));

  console.log(
    `Generated ${docgenFiles.length} component API contracts, /api/components.json, and /dsds.json in ${distDir}`,
  );
}

main();

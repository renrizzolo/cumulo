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

function main() {
  if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir, { recursive: true });
  }
  fs.mkdirSync(apiDir, { recursive: true });

  // Copy llms.txt and llms-full.txt to dist/
  for (const file of ['llms.txt', 'llms-full.txt']) {
    const src = path.join(docsRoot, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(distDir, file));
    }
  }

  const docgenFiles = fs
    .readdirSync(docgenDir)
    .filter((f) => f.endsWith('.json'))
    .toSorted();

  const componentsIndex = [];
  const dsdsEntries = [];

  for (const file of docgenFiles) {
    const raw = JSON.parse(fs.readFileSync(path.join(docgenDir, file), 'utf8'));
    const baseName = file.replace(/\.json$/, '');
    const slug = toSlug(baseName);
    const pageUrl = `/components/${slug}`;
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

  const componentsPayload = {
    name: 'Cumulo UI',
    version: '0.1.0',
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

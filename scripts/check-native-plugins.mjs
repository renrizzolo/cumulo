import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const waitMode = args[0] === '--wait';
const pluginDirs = waitMode ? args.slice(1) : args;
if (pluginDirs.length === 0) {
  console.error('Usage: node scripts/check-native-plugins.mjs [--wait] <plugin-dir>...');
  process.exit(1);
}

function hasPendingChangesets() {
  const changesetDir = path.resolve('.changeset');
  if (!fs.existsSync(changesetDir)) {
    return false;
  }

  let consumed = new Set();
  const preJsonPath = path.join(changesetDir, 'pre.json');
  if (fs.existsSync(preJsonPath)) {
    const pre = JSON.parse(fs.readFileSync(preJsonPath, 'utf-8'));
    if (Array.isArray(pre.changesets)) {
      consumed = new Set(pre.changesets);
    }
  }

  for (const entry of fs.readdirSync(changesetDir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.md') || entry.name === 'README.md') {
      continue;
    }
    const id = entry.name.slice(0, -3);
    if (!consumed.has(id)) {
      return true;
    }
  }

  return false;
}

function isPublished(name, version) {
  let output;
  try {
    output = execFileSync('npm', ['view', name, 'versions', '--json', '--prefer-online'], {
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    const combined = `${err.stdout ?? ''}${err.stderr ?? ''}`;
    if (/\bE404\b/.test(combined)) {
      return false;
    }
    throw err;
  }
  return [JSON.parse(output)].flat().includes(version);
}

function writeOutput(needsPublish, dirs) {
  const summary = needsPublish
    ? `Native plugins needing publish:\n${dirs.map((d) => `  - ${d}`).join('\n')}`
    : 'No native plugins need publishing.';
  console.log(summary);

  const outputPath = process.env.GITHUB_OUTPUT;
  if (!outputPath) {
    return;
  }
  fs.appendFileSync(outputPath, `needs_publish=${needsPublish}\n`);
  fs.appendFileSync(outputPath, `paths<<EOF\n${dirs.join('\n')}\nEOF\n`);
}

async function isVisibleInRegistry(name, version) {
  if (!isPublished(name, version)) {
    return false;
  }
  const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}`, {
    headers: { accept: 'application/vnd.npm.install-v1+json' },
    cache: 'no-store',
  });
  if (!res.ok) {
    return false;
  }
  const data = await res.json();
  return Boolean(data.versions && Object.hasOwn(data.versions, version));
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function loadWorkspaceVersions(rootDir) {
  const versions = new Map();
  for (const relPath of fs.globSync('packages/*/package.json', {
    cwd: rootDir,
    exclude: (p) => p.includes('node_modules') || p.includes('target'),
  })) {
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(rootDir, relPath), 'utf-8'));
      if (typeof parsed.name === 'string' && typeof parsed.version === 'string') {
        versions.set(parsed.name, parsed.version);
      }
    } catch {
      // Ignore unreadable package.json files
    }
  }
  return versions;
}

function collectWorkspaceDependencies(dirs) {
  const workspaceVersions = loadWorkspaceVersions(process.cwd());
  const deps = new Map();
  const sections = ['dependencies', 'peerDependencies', 'optionalDependencies'];

  for (const dir of dirs) {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(dir, 'package.json'), 'utf-8'));
    for (const section of sections) {
      const entries = pkg[section];
      if (!entries || typeof entries !== 'object') continue;
      for (const [name, spec] of Object.entries(entries)) {
        if (typeof spec !== 'string' || !spec.startsWith('workspace:')) continue;
        const version = workspaceVersions.get(name);
        if (!version) {
          throw new Error(`Could not resolve workspace version for "${name}" (${spec})`);
        }
        deps.set(`${name}@${version}`, { name, version });
      }
    }
  }

  return [...deps.values()];
}

async function waitForPackages(targets, description) {
  if (targets.length === 0) {
    return;
  }

  const maxAttempts = 60;
  const intervalMs = 10_000;

  async function poll(attempt) {
    const results = await Promise.all(
      targets.map(async (target) => ({
        label: `${target.name}@${target.version}`,
        visible: await isVisibleInRegistry(target.name, target.version),
      })),
    );
    const pending = results.filter((r) => !r.visible).map((r) => r.label);
    if (pending.length === 0) {
      console.log(`All ${description} are visible on npm.`);
      return;
    }
    if (attempt >= maxAttempts) {
      console.error(`Timed out waiting for ${description} on npm: ${pending.join(', ')}`);
      process.exit(1);
    }
    console.log(
      `Attempt ${attempt}/${maxAttempts}: waiting for npm propagation of ${pending.join(', ')}...`,
    );
    await delay(intervalMs);
    await poll(attempt + 1);
  }

  await poll(1);
}

if (waitMode) {
  const targets = pluginDirs.map((dir) => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(dir, 'package.json'), 'utf-8'));
    return { name: pkg.name, version: pkg.version };
  });
  await waitForPackages(targets, 'native plugins');
  process.exit(0);
}

if (hasPendingChangesets()) {
  console.log(
    'Pending changesets detected; skipping native plugin publish until version PR is merged.',
  );
  writeOutput(false, []);
  process.exit(0);
}

const toPublish = [];
for (const dir of pluginDirs) {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(dir, 'package.json'), 'utf-8'));
  const packagesToCheck = [pkg.name, ...Object.values(pkg.parcel?.artifacts ?? {})];
  const missing = packagesToCheck.filter((name) => !isPublished(name, pkg.version));
  if (missing.length > 0) {
    console.log(`${dir} (${pkg.name}@${pkg.version}) missing on npm: ${missing.join(', ')}`);
    toPublish.push(dir);
  } else {
    console.log(
      `${dir} (${pkg.name}@${pkg.version}) and all platform artifacts are already published.`,
    );
  }
}

if (toPublish.length > 0) {
  const workspaceDeps = collectWorkspaceDependencies(toPublish);
  await waitForPackages(workspaceDeps, 'workspace dependencies');
}

writeOutput(toPublish.length > 0, toPublish);

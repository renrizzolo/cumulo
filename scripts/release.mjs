import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

function run(cmd, args) {
  const res = spawnSync(cmd, args, {
    cwd: repoRoot,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

function findNativePluginManifests(rootDir) {
  const manifests = [];
  for (const relPath of fs.globSync('packages/*/package.json', {
    cwd: rootDir,
    exclude: (p) => p.includes('node_modules') || p.includes('target'),
  })) {
    const fullPath = path.join(rootDir, relPath);
    const text = fs.readFileSync(fullPath, 'utf-8');
    const pkg = JSON.parse(text);
    if (pkg.parcel?.artifacts && !pkg.private) {
      manifests.push({ path: fullPath, text, pkg });
    }
  }
  return manifests;
}

run('pnpm', ['build']);

// Temporarily mark native Parcel plugin packages private during `changeset publish`
// so Changesets publishes JS workspace dependencies first and skips native plugins
// (which are published afterwards with their platform optionalDependencies by
// parcel-bundler/parcel's native-plugin.yml workflow).
const nativeManifests = findNativePluginManifests(repoRoot);
try {
  for (const manifest of nativeManifests) {
    const masked = { ...manifest.pkg, private: true };
    fs.writeFileSync(manifest.path, `${JSON.stringify(masked, null, 2)}\n`);
  }
  run('pnpm', ['exec', 'changeset', 'publish']);
} finally {
  for (const manifest of nativeManifests) {
    fs.writeFileSync(manifest.path, manifest.text);
  }
}

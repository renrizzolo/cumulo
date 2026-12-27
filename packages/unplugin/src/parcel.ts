import { normalizeBreakpointQuery, type BreakpointQuery } from '@cumulo/css';
import { Transformer } from '@parcel/plugin';

import { shouldProcessFile, extractAndRewrite } from './core/extractor.js';
import type { CumuloPluginOptions } from './types.js';

function readPackageConfig(raw: unknown): CumuloPluginOptions | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const candidate =
    '@cumulo/unplugin' in raw
      ? raw['@cumulo/unplugin']
      : '@cumulo/parcel-plugin' in raw
        ? raw['@cumulo/parcel-plugin']
        : undefined;
  if (typeof candidate !== 'object' || candidate === null || Array.isArray(candidate)) {
    return undefined;
  }
  const breakpoints =
    'breakpoints' in candidate &&
    typeof candidate.breakpoints === 'object' &&
    candidate.breakpoints !== null &&
    !Array.isArray(candidate.breakpoints)
      ? candidate.breakpoints
      : undefined;
  const onExtractionError =
    'onExtractionError' in candidate &&
    (candidate.onExtractionError === 'error' || candidate.onExtractionError === 'warn')
      ? candidate.onExtractionError
      : undefined;

  const config: CumuloPluginOptions = {};
  if (breakpoints) {
    const map: Record<string, BreakpointQuery> = {};
    for (const [k, v] of Object.entries(breakpoints)) {
      if (typeof v === 'string') {
        map[k] = normalizeBreakpointQuery(v);
      }
    }
    config.breakpoints = map;
  }
  if (onExtractionError) {
    config.onExtractionError = onExtractionError;
  }
  return config;
}

export const cumulo = new Transformer({
  async loadConfig({ config }) {
    const pkg = await config.getConfig(['package.json']);
    if (!pkg?.contents) return undefined;
    return readPackageConfig(pkg.contents);
  },

  async transform({ asset, config, options }) {
    const code = await asset.getCode();
    const id = asset.filePath;
    const pluginOptions = readPackageConfig(
      typeof config === 'object' && config !== null ? { '@cumulo/unplugin': config } : undefined,
    );

    if (!shouldProcessFile(code, id, pluginOptions)) {
      return [asset];
    }

    const errorMode =
      pluginOptions?.onExtractionError ?? (options.mode === 'production' ? 'error' : 'warn');
    const result = await extractAndRewrite(code, id, pluginOptions?.breakpoints, errorMode);

    if (result.code) {
      asset.setCode(result.code);
    }

    if (!result.css) {
      return [asset];
    }

    asset.invalidateOnFileChange(asset.filePath);
    for (const dep of result.dependencies ?? []) {
      asset.invalidateOnFileChange(dep);
    }

    const uniqueKey = `${asset.filePath}-cumulo-css`;
    asset.addDependency({
      specifier: uniqueKey,
      specifierType: 'esm',
    });

    return [
      asset,
      {
        type: 'css',
        content: result.css,
        uniqueKey,
        sideEffects: true,
      },
    ];
  },
});

export default cumulo;

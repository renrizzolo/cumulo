export {
  cleanSourceCode,
  extractAndRewrite,
  extractCss,
  extractCssFromCode,
  extractCssFromFile,
  shouldProcessFile,
  type ExtractAndRewriteResult,
  type ExtractCssRequest,
  type ExtractCssResult,
} from './core/extractor.js';
export {
  createResponsiveUsageTracker,
  extractRecipeResponsiveMetaFromJs,
  pruneDeadResponsiveClasses,
  type ResponsiveUsageTracker,
} from './core/responsivePruner.js';
export { syncThemeContract, type SyncThemeResult } from './core/themeSync.js';
export type { CumuloResponsiveSafelist, CumuloThemeOptions } from './types.js';

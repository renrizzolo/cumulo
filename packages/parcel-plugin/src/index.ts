import {
  cleanSourceCode,
  createResponsiveUsageTracker,
  extractCss as extractCssBase,
  extractRecipeResponsiveMetaFromJs,
  pruneDeadResponsiveClasses,
  syncThemeContract,
  type CumuloResponsiveSafelist,
  type CumuloThemeOptions,
  type ExtractCssRequest,
  type ExtractCssResult,
  type SyncThemeResult,
} from '@cumulo/unplugin/extractor';

export {
  cleanSourceCode,
  createResponsiveUsageTracker,
  extractRecipeResponsiveMetaFromJs,
  pruneDeadResponsiveClasses,
  syncThemeContract,
  type CumuloResponsiveSafelist,
  type CumuloThemeOptions,
  type ExtractCssRequest,
  type ExtractCssResult,
  type SyncThemeResult,
};

export function extractCss(request: ExtractCssRequest): Promise<ExtractCssResult> {
  return extractCssBase({
    ...request,
    isolateDependencies: request.isolateDependencies ?? true,
  });
}

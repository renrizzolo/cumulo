import { assignVars, createThemeContract, flattenValues, resolvePrefix } from './contract.js';
import { serializeProperties } from './create.js';
import { hash } from './hash.js';
import { attachMeta } from './meta.js';
import { runtimeTheme } from './runtime.js';
import { sheet } from './sheet.js';
import type {
  NullableTokens,
  MapTokensToVars,
  MapTokensToValues,
  ThemeContract,
  CreatedTheme,
  StyleProperties,
  CssLayer,
} from './types.js';

export { createThemeContract, assignVars };

/**
 * Creates a scoped theme class that sets CSS variables matching a theme contract.
 * The prefix is read from the contract unless passed explicitly.
 *
 * @example
 * ```tsx
 * const dark = createTheme(colorContract, { surface: '#0f172a' });
 *
 * <div className={cx(dark.className, styles)} />
 * ```
 */
export function createTheme<T extends NullableTokens>(
  _contract: ThemeContract<T> | MapTokensToVars<T> | T,
  values: MapTokensToValues<T>,
  prefixOrOptions?: string | { prefix?: string; layer?: CssLayer },
): CreatedTheme {
  const prefix = typeof prefixOrOptions === 'string' ? prefixOrOptions : prefixOrOptions?.prefix;
  const layer = typeof prefixOrOptions === 'string' ? undefined : prefixOrOptions?.layer;
  const actualPrefix = resolvePrefix(_contract, prefix);
  const flattened = flattenValues(values, [], actualPrefix);
  const cssBody = Object.entries(flattened)
    .map(([varName, val]) => `${varName}:${val};`)
    .join('');

  const hashInput = layer ? `${layer}\0${cssBody}` : cssBody;
  const className = `theme-${hash(hashInput)}`;
  const rawCss = `.${className}{${cssBody}}`;
  const css = layer ? `@layer ${layer}{${rawCss}}` : rawCss;

  sheet.insertRule(css);

  return attachMeta(Object.assign(runtimeTheme(className, flattened), { css }), {
    kind: 'theme',
    className,
    vars: flattened,
  });
}

/**
 * Injects global CSS properties or custom variables at a selector (e.g. ':root' or '[data-theme="dark"]').
 */
export function createGlobalStyles(
  selector: string,
  styles: StyleProperties,
  options?: { layer?: CssLayer },
): { css?: string; vars: Record<string, string> } {
  const cssBody = serializeProperties(styles);
  const rawCss = `${selector}{${cssBody}}`;
  const css = options?.layer ? `@layer ${options.layer}{${rawCss}}` : rawCss;
  sheet.insertRule(css);

  const vars: Record<string, string> = {};
  for (const [key, val] of Object.entries(styles)) {
    if (key.startsWith('--') && val !== undefined && val !== null && typeof val !== 'object') {
      vars[key] = String(val);
    }
  }

  return attachMeta({ css, vars }, { kind: 'global', vars });
}

/**
 * Creates a global theme attached to a specific CSS selector (e.g. ':root' or '[data-theme="dark"]').
 */
export function createGlobalTheme<T extends NullableTokens>(
  selector: string,
  _contract: ThemeContract<T> | MapTokensToVars<T> | T,
  values: MapTokensToValues<T>,
  prefixOrOptions?: string | { prefix?: string; layer?: CssLayer },
): { css?: string; vars: Record<string, string> } {
  const prefix = typeof prefixOrOptions === 'string' ? prefixOrOptions : prefixOrOptions?.prefix;
  const layer = typeof prefixOrOptions === 'string' ? undefined : prefixOrOptions?.layer;
  const actualPrefix = resolvePrefix(_contract, prefix);
  const flattened = flattenValues(values, [], actualPrefix);
  return createGlobalStyles(selector, flattened, layer ? { layer } : undefined);
}

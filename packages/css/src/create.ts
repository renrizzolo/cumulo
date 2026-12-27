import { hash } from './hash.js';
import { sanitizeConditionKey, toResponsiveLayerName } from './layers.js';
import { attachMeta } from './meta.js';
import { runtimeStyle } from './runtime.js';
import { sheet } from './sheet.js';
import type {
  StyleProperties,
  StyleRule,
  StyleDefinitions,
  StyleOptions,
  CssLayer,
  CompiledStyle,
  CompiledStyles,
} from './types.js';

const UNITLESS_PROPERTIES = new Set([
  'animationIterationCount',
  'borderImageOutset',
  'borderImageSlice',
  'borderImageWidth',
  'boxFlex',
  'boxFlexGroup',
  'boxOrdinalGroup',
  'columnCount',
  'columns',
  'flex',
  'flexGrow',
  'flexPositive',
  'flexShrink',
  'flexNegative',
  'flexOrder',
  'gridRow',
  'gridRowEnd',
  'gridRowSpan',
  'gridRowStart',
  'gridColumn',
  'gridColumnEnd',
  'gridColumnSpan',
  'gridColumnStart',
  'fontWeight',
  'lineClamp',
  'lineHeight',
  'opacity',
  'order',
  'orphans',
  'scale',
  'aspectRatio',
  'tabSize',
  'widows',
  'zIndex',
  'zoom',
  'fillOpacity',
  'floodOpacity',
  'stopOpacity',
  'strokeDasharray',
  'strokeDashoffset',
  'strokeMiterlimit',
  'strokeOpacity',
  'strokeWidth',
]);

export function camelToKebab(str: string): string {
  if (str.startsWith('--')) return str;
  return str.replace(/([a-z0-9]|(?=[A-Z]))([A-Z])/g, '$1-$2').toLowerCase();
}

export function formatValue(prop: string, value: unknown): string {
  if (
    typeof value === 'number' &&
    value !== 0 &&
    !prop.startsWith('--') &&
    !UNITLESS_PROPERTIES.has(prop)
  ) {
    return `${value}px`;
  }
  return String(value);
}

/**
 * Serializes style property declarations to CSS, expanding array values into ordered fallback
 * declarations (e.g. `height: ['100vh', '100dvh']` -> `height:100vh;height:100dvh;`).
 */
export function serializeProperties(properties: StyleProperties | object): string {
  const declarations: string[] = [];
  const entries = Object.entries(properties);
  for (const [key, val] of entries) {
    if (val === undefined || val === null) continue;
    if (Array.isArray(val)) {
      const kebabKey = camelToKebab(key);
      for (const item of val) {
        if (item !== undefined && item !== null && typeof item !== 'object') {
          declarations.push(`${kebabKey}:${formatValue(key, item)};`);
        }
      }
      continue;
    }
    if (typeof val !== 'object') {
      declarations.push(`${camelToKebab(key)}:${formatValue(key, val)};`);
    }
  }
  return declarations.join('');
}

/**
 * Splits a CSS selector list on top-level commas (outside `(...)` and `[...]`).
 */
function splitSelectorList(selector: string): string[] {
  const parts: string[] = [];
  let parenDepth = 0;
  let bracketDepth = 0;
  let start = 0;

  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i];
    if (ch === '(') parenDepth++;
    else if (ch === ')' && parenDepth > 0) parenDepth--;
    else if (ch === '[') bracketDepth++;
    else if (ch === ']' && bracketDepth > 0) bracketDepth--;
    else if (ch === ',' && parenDepth === 0 && bracketDepth === 0) {
      parts.push(selector.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(selector.slice(start).trim());
  return parts.filter((part) => part.length > 0);
}

function resolveNestedSelector(parentSelector: string, childPattern: string): string {
  const parents = splitSelectorList(parentSelector);
  const children = splitSelectorList(childPattern);
  const combined: string[] = [];
  for (const parent of parents) {
    for (const child of children) {
      combined.push(child.includes('&') ? child.replace(/&/g, parent) : `${parent}${child}`);
    }
  }
  return combined.join(', ');
}

const warnedInlineAtRules = new Set<string>();

function warnInlineAtRuleKey(key: string): void {
  if (typeof process !== 'undefined' && process.env?.NODE_ENV === 'production') {
    return;
  }
  if (warnedInlineAtRules.has(key)) return;
  warnedInlineAtRules.add(key);
  const match = /^(@(?:media|container|supports))(.*)$/.exec(key);
  const atName = match?.[1] ?? '@media';
  const query = (match?.[2] ?? '').trim();
  console.warn(
    `[cumulo/css] Unrecognized nested key "${key}". Use nested object syntax instead: { '${atName}': { '${query}': { ... } } }.`,
  );
}

function compileRuleForSelector(rule: object, selector: string, out: string[]): void {
  const baseDecls = serializeProperties(rule);
  if (baseDecls) {
    out.push(`${selector}{${baseDecls}}`);
  }

  for (const [key, subRule] of Object.entries(rule)) {
    if (typeof subRule !== 'object' || subRule === null || Array.isArray(subRule)) continue;

    if (key.startsWith(':') || key.startsWith('&')) {
      const subSelector = resolveNestedSelector(selector, key);
      compileRuleForSelector(subRule, subSelector, out);
      continue;
    }

    if (key === '@starting-style') {
      const nested: string[] = [];
      compileRuleForSelector(subRule, selector, nested);
      for (const nestedRule of nested) {
        out.push(`@starting-style{${nestedRule}}`);
      }
      continue;
    }

    if (key === 'selectors') {
      for (const [selectorPattern, subProps] of Object.entries(subRule)) {
        if (typeof subProps !== 'object' || subProps === null || Array.isArray(subProps)) continue;
        const subSelector = resolveNestedSelector(selector, selectorPattern);
        compileRuleForSelector(subProps, subSelector, out);
      }
      continue;
    }

    if (key === '@media' || key === '@container' || key === '@supports') {
      for (const [query, nestedProps] of Object.entries(subRule)) {
        if (typeof nestedProps !== 'object' || nestedProps === null || Array.isArray(nestedProps)) {
          continue;
        }
        const cleanQuery = query.startsWith(key) ? query : `${key} ${query}`;
        const nested: string[] = [];
        compileRuleForSelector(nestedProps, selector, nested);
        for (const nestedRule of nested) {
          out.push(`${cleanQuery}{${nestedRule}}`);
        }
      }
      continue;
    }

    if (/^@(?:media|container|supports)[\s(]/.test(key)) {
      warnInlineAtRuleKey(key);
    }
  }
}

/** Wraps each rule in `@layer <layer>{...}` when a layer is specified. */
function wrapLayer(rules: string[], layer?: CssLayer): string[] {
  if (!layer) return rules;
  return rules.map((rule) => `@layer ${layer}{${rule}}`);
}

function normalizeStyleOptions(prefixOrOptions?: string | StyleOptions): {
  prefix: string;
  layer?: CssLayer;
} {
  if (typeof prefixOrOptions === 'string') {
    return { prefix: prefixOrOptions };
  }
  return {
    prefix: prefixOrOptions?.prefix ?? 'c',
    layer: prefixOrOptions?.layer,
  };
}

/**
 * Hash input for a style. Layered rules are salted so they never collide with
 * their unlayered twin, while empty rules (`{}`) and unlayered rules keep their legacy hash.
 */
function hashStyle(serialized: string, layer?: CssLayer): string {
  if (serialized === '{}' || !layer) {
    return hash(serialized);
  }
  return hash(`${layer}\0${serialized}`);
}

export function compileStyleRule(
  rule: StyleRule,
  className: string,
  options?: { layer?: CssLayer },
): { cssRules: string[]; className: string } {
  const cssRules: string[] = [];
  compileRuleForSelector(rule, `.${className}`, cssRules);

  return {
    cssRules: wrapLayer(cssRules, options?.layer),
    className,
  };
}

/**
 * Creates a single compiled style rule.
 *
 * @example
 * const styles = style({
 *   fontSize: '2rem',
 * });
 *
 * export function Component() {
 *   return (
 *     <div>
 *       <header className={styles.className}>Header</header>
 *     </div>
 *   );
 * }
 */
export function style(
  rule: StyleRule,
  prefixOrOptions: string | StyleOptions = 'c',
): CompiledStyle {
  const { prefix, layer } = normalizeStyleOptions(prefixOrOptions);
  const serialized = JSON.stringify(rule);
  const className = `${prefix}-${hashStyle(serialized, layer)}`;
  const { cssRules } = compileStyleRule(rule, className, { layer });
  const css = cssRules.join('\n');

  sheet.insertRules(cssRules);
  if (cssRules.length > 0) {
    sheet.scheduleDevStyleCheck(className);
  }

  return attachMeta(Object.assign(runtimeStyle(className), { css }), { kind: 'style', className });
}

/**
 * StyleX-like style creation map.
 * @example
 * const styles = create({
 *   header: {
 *     fontSize: '2rem',
 *   },
 *   footer: {
 *     padding: '10px',
 *   },
 * });
 *
 * export function Component() {
 *   return (
 *     <div>
 *       <header className={styles.header.className}>Header</header>
 *       <footer className={styles.footer.className}>Footer</footer>
 *     </div>
 *   );
 * }
 */
export function create<T extends StyleDefinitions>(
  definitions: T,
  prefixOrOptions: string | StyleOptions = 'c',
): CompiledStyles<T> {
  const { prefix, layer } = normalizeStyleOptions(prefixOrOptions);
  const result = {} as Record<keyof T, CompiledStyle>;
  const entries: Record<string, string> = {};
  for (const key of Object.keys(definitions) as (keyof T)[]) {
    const def = definitions[key];
    if (def) {
      const compiled = style(def, { prefix: `${prefix}-${String(key)}`, layer });
      result[key] = compiled;
      entries[String(key)] = compiled.className;
    }
  }
  return attachMeta(result, { kind: 'create', entries });
}

export interface CompileResponsiveRuleOptions {
  readonly conditionKey: string;
  readonly atRule: string;
  readonly layer?: CssLayer;
  readonly variantName: string;
  readonly optionName: string;
}

/**
 * Compiles a variant `StyleRule` for a specific responsive condition (`@media` / `@container`),
 * hashing by `(layer, atRule, rule)` in declaration order so identical responsive rules across
 * different recipes share a single class name and CSS rule globally without colliding on
 * order-sensitive declarations.
 */
export function compileResponsiveStyleRule(
  rule: StyleRule,
  options: CompileResponsiveRuleOptions,
): string {
  const serialized = JSON.stringify(rule);
  if (serialized === '{}') {
    return '';
  }

  const responsiveLayer =
    options.layer === 'components' || options.layer === 'base'
      ? toResponsiveLayerName(options.conditionKey)
      : options.layer;
  const safeKey = sanitizeConditionKey(options.conditionKey);
  const className = `rv-${safeKey}-${hash(`${responsiveLayer ?? ''}\0${options.atRule}\0${serialized}`)}`;
  const { cssRules } = compileStyleRule(rule, className);

  if (cssRules.length === 0) {
    return '';
  }

  sheet.insertResponsiveRule({
    className,
    conditionKey: options.conditionKey,
    atRule: options.atRule,
    layer: responsiveLayer,
    innerRules: cssRules,
    variantName: options.variantName,
    optionName: options.optionName,
  });

  return className;
}

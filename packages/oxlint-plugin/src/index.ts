import { noDynamicVarsRule } from './rules/no-dynamic-vars.js';
import { noNonTopLevelStylesRule } from './rules/no-non-top-level-styles.js';
import { noRawCssVarRule } from './rules/no-raw-css-var.js';
import { noRuntimeCssImportRule } from './rules/no-runtime-css-import.js';
import type { CumuloLintRule, CumuloOxlintPlugin } from './types.js';

export { noDynamicVarsRule } from './rules/no-dynamic-vars.js';
export { noNonTopLevelStylesRule } from './rules/no-non-top-level-styles.js';
export { noRawCssVarRule } from './rules/no-raw-css-var.js';
export { noRuntimeCssImportRule } from './rules/no-runtime-css-import.js';
export type {
  AstNode,
  CumuloLintRule,
  CumuloOxlintPlugin,
  DiagnosticReport,
  RuleContext,
  RuleMeta,
  RuleVisitor,
} from './types.js';

const rules: Record<string, CumuloLintRule> = {
  'no-raw-css-var': noRawCssVarRule,
  'no-dynamic-vars': noDynamicVarsRule,
  'no-non-top-level-styles': noNonTopLevelStylesRule,
  'no-runtime-css-import': noRuntimeCssImportRule,
};

const cumuloPlugin: CumuloOxlintPlugin = {
  meta: {
    name: 'cumulo',
    version: '0.1.0-alpha.1',
  },
  rules,
};

export { cumuloPlugin };
export default cumuloPlugin;

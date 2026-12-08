import { definePlugin } from '@oxlint/plugins';

import { noDynamicVarsRule } from './rules/no-dynamic-vars.js';
import { noNonTopLevelStylesRule } from './rules/no-non-top-level-styles.js';
import { noRawCssVarRule } from './rules/no-raw-css-var.js';
import { noRuntimeCssImportRule } from './rules/no-runtime-css-import.js';

export { noDynamicVarsRule } from './rules/no-dynamic-vars.js';
export { noNonTopLevelStylesRule } from './rules/no-non-top-level-styles.js';
export { noRawCssVarRule } from './rules/no-raw-css-var.js';
export { noRuntimeCssImportRule } from './rules/no-runtime-css-import.js';

const cumuloPlugin = definePlugin({
  meta: {
    name: 'cumulo',
  },
  rules: {
    'no-raw-css-var': noRawCssVarRule,
    'no-dynamic-vars': noDynamicVarsRule,
    'no-non-top-level-styles': noNonTopLevelStylesRule,
    'no-runtime-css-import': noRuntimeCssImportRule,
  },
});

export { cumuloPlugin };
export default cumuloPlugin;

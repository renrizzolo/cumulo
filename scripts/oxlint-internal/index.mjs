import { maxStyleRulesRule } from './rules/max-style-rules.mjs';
import { noClassNameAssertionRule } from './rules/no-class-name-assertion.mjs';
import { noHookTypeArgRule } from './rules/no-hook-type-arg.mjs';
import { noIsTypeGuardRule } from './rules/no-is-type-guard.mjs';
import { noRawCssColorRule } from './rules/no-raw-css-color.mjs';
import { noTightTextStackGapRule } from './rules/no-tight-text-stack-gap.mjs';
import { noZeroVariantRecipeRule } from './rules/no-zero-variant-recipe.mjs';
import { requireDisplayNameRule } from './rules/require-display-name.mjs';

const cumuloInternalPlugin = {
  meta: {
    name: 'cumulo-internal',
  },
  rules: {
    'no-raw-css-color': noRawCssColorRule,
    'no-zero-variant-recipe': noZeroVariantRecipeRule,
    'no-hook-type-arg': noHookTypeArgRule,
    'require-display-name': requireDisplayNameRule,
    'no-tight-text-stack-gap': noTightTextStackGapRule,
    'no-class-name-assertion': noClassNameAssertionRule,
    'no-is-type-guard': noIsTypeGuardRule,
    'max-style-rules': maxStyleRulesRule,
  },
};

export { cumuloInternalPlugin };
export default cumuloInternalPlugin;

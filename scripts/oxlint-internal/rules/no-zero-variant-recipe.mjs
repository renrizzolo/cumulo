import {
  createCumuloCssImports,
  getMatchedCumuloCssApi,
  recordCumuloCssImport,
  unwrapExpressionDown,
} from '../ast.mjs';

const RECIPE_API = new Set(['recipe']);
const VARIANT_KEYS = new Set(['variants', 'extend']);

function getPropertyKeyName(prop) {
  if (!prop.computed && prop.key.type === 'Identifier') {
    return prop.key.name;
  }
  if (prop.key.type === 'Literal' && typeof prop.key.value === 'string') {
    return prop.key.value;
  }
  return undefined;
}

function isEmptyOrUndefinedValue(valueNode, key) {
  const unwrapped = unwrapExpressionDown(valueNode);
  if (unwrapped.type === 'Identifier' && unwrapped.name === 'undefined') {
    return true;
  }
  if (key === 'variants' && unwrapped.type === 'ObjectExpression') {
    return unwrapped.properties.length === 0;
  }
  if (key === 'extend' && unwrapped.type === 'ArrayExpression') {
    return unwrapped.elements.length === 0;
  }
  return false;
}

function hasVariantsOrExtend(configObj) {
  let hasSpread = false;
  for (const prop of configObj.properties) {
    if (prop.type === 'SpreadElement') {
      hasSpread = true;
      continue;
    }
    const key = getPropertyKeyName(prop);
    if (key !== undefined && VARIANT_KEYS.has(key) && !isEmptyOrUndefinedValue(prop.value, key)) {
      return true;
    }
  }
  return hasSpread;
}

export const noZeroVariantRecipeRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow `recipe()` calls that define neither `variants` nor `extend`; use `style()` for static single-class styles.',
      recommended: true,
    },
    schema: [],
    messages: {
      zeroVariantRecipe:
        'Replace `recipe()` with `style()` when it defines neither `variants` nor `extend`. `recipe()` adds unnecessary runtime and metadata overhead for static styles.',
    },
  },
  createOnce(context) {
    let cssImports;

    return {
      before() {
        cssImports = createCumuloCssImports();
      },
      ImportDeclaration(node) {
        recordCumuloCssImport(node, cssImports);
      },
      CallExpression(node) {
        if (getMatchedCumuloCssApi(node, cssImports, RECIPE_API) === undefined) {
          return;
        }
        const firstArg = node.arguments[0];
        if (!firstArg || firstArg.type === 'SpreadElement') {
          return;
        }
        const config = unwrapExpressionDown(firstArg);
        if (config.type !== 'ObjectExpression') {
          return;
        }
        if (!hasVariantsOrExtend(config)) {
          context.report({ node, messageId: 'zeroVariantRecipe' });
        }
      },
    };
  },
};

import { createCumuloCssImports, getMatchedCumuloCssApi, recordCumuloCssImport } from '../ast.mjs';

const STYLE_RULE_APIS = new Set(['style', 'recipe', 'create']);
const DEFAULT_MAX_RULES = 8;

function parseMax(options) {
  const first = options[0];
  if (
    typeof first === 'object' &&
    first !== null &&
    !Array.isArray(first) &&
    typeof first.max === 'number' &&
    Number.isInteger(first.max) &&
    first.max >= 0
  ) {
    return first.max;
  }
  return DEFAULT_MAX_RULES;
}

export const maxStyleRulesRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Limit the number of `@cumulo/css` `style()`/`recipe()`/`create()` definitions per file so core primitives (Stack, Grid, Surface, Panel) are used instead of custom styles.',
      recommended: true,
    },
    schema: [
      {
        type: 'object',
        properties: {
          max: {
            type: 'integer',
            minimum: 0,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      tooManyStyleRules:
        'This file defines {{count}} `@cumulo/css` style/recipe rules (max {{max}}). Use core primitives (`Stack`, `HStack`, `VStack`, `Grid`, `Surface`, `Panel`, `Header`, `Flow`, `Container`) instead of custom layout/padding styles.',
    },
  },
  createOnce(context) {
    let cssImports;
    let max;
    let calls;

    return {
      before() {
        cssImports = createCumuloCssImports();
        max = parseMax(context.options);
        calls = [];
      },
      ImportDeclaration(node) {
        recordCumuloCssImport(node, cssImports);
      },
      CallExpression(node) {
        if (getMatchedCumuloCssApi(node, cssImports, STYLE_RULE_APIS) !== undefined) {
          calls.push(node);
        }
      },
      'Program:exit'() {
        if (calls.length > max) {
          context.report({
            node: calls[max],
            messageId: 'tooManyStyleRules',
            data: {
              count: String(calls.length),
              max: String(max),
            },
          });
        }
      },
    };
  },
};

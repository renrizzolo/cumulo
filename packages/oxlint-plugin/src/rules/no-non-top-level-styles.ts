import { defineRule } from '@oxlint/plugins';

import {
  createCumuloCssImports,
  type CumuloCssImports,
  getMatchedCumuloCssApi,
  isTopLevelRewritableCall,
  recordCumuloCssImport,
  REWRITABLE_STYLE_APIS,
} from '../utils/ast.js';

export const noNonTopLevelStylesRule = defineRule({
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require `@cumulo/css` style definitions (`style`, `create`, `recipe`, `keyframes`, `createTheme`, `createGlobalTheme`, `createGlobalStyles`) to be called at module top level so CSS can be extracted at build time.',
      recommended: true,
    },
    schema: [],
    messages: {
      nonTopLevelStyle:
        'Move `{{api}}()` to module top level. Calling it inside a function, component, or conditional prevents build-time CSS extraction and pulls the CSS compiler into the client bundle.',
    },
  },

  createOnce(context) {
    let cssImports: CumuloCssImports;

    return {
      before() {
        cssImports = createCumuloCssImports();
      },
      ImportDeclaration(node) {
        recordCumuloCssImport(node, cssImports);
      },
      CallExpression(node) {
        const api = getMatchedCumuloCssApi(node, cssImports, REWRITABLE_STYLE_APIS);
        if (!api) {
          return;
        }
        if (!isTopLevelRewritableCall(node)) {
          context.report({
            node,
            messageId: 'nonTopLevelStyle',
            data: { api },
          });
        }
      },
    };
  },
});

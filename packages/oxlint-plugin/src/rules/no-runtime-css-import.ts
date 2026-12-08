import { defineRule } from '@oxlint/plugins';

import { CUMULO_CSS_RUNTIME_SOURCE } from '../utils/ast.js';

export const noRuntimeCssImportRule = defineRule({
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow direct value imports from `@cumulo/css/runtime`; import from `@cumulo/css` and let the bundler plugin rewrite runtime imports at build time.',
      recommended: true,
    },
    schema: [],
    messages: {
      noRuntimeImport:
        'Import from `@cumulo/css` instead of `@cumulo/css/runtime`. Direct runtime imports skip build-time CSS extraction and token inlining; the bundler plugin redirects runtime helpers automatically.',
    },
  },
  createOnce(context) {
    return {
      ImportDeclaration(node) {
        if (node.importKind === 'type') {
          return;
        }
        if (node.source.value === CUMULO_CSS_RUNTIME_SOURCE) {
          context.report({
            node,
            messageId: 'noRuntimeImport',
          });
        }
      },
    };
  },
});

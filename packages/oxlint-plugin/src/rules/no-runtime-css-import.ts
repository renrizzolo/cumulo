import { defineRule } from '@oxlint/plugins';

import { CUMULO_CSS_RUNTIME_SOURCE, CUMULO_CSS_SOURCE } from '../utils/ast.js';

const PUBLIC_RUNTIME_EXPORTS = new Set(['cx', 'createThemeContract', 'assignVars']);

export const noRuntimeCssImportRule = defineRule({
  meta: {
    type: 'problem',
    fixable: 'code',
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
        if (node.source.value !== CUMULO_CSS_RUNTIME_SOURCE) {
          return;
        }

        const canAutofix =
          node.specifiers.length > 0 &&
          node.specifiers.every(
            (spec) =>
              spec.type === 'ImportSpecifier' &&
              spec.imported.type === 'Identifier' &&
              PUBLIC_RUNTIME_EXPORTS.has(spec.imported.name),
          );

        context.report({
          node,
          messageId: 'noRuntimeImport',
          ...(canAutofix
            ? {
                fix(fixer) {
                  const raw = context.sourceCode.getText(node.source);
                  const quote = raw.startsWith('"') ? '"' : "'";
                  return fixer.replaceText(node.source, `${quote}${CUMULO_CSS_SOURCE}${quote}`);
                },
              }
            : {}),
        });
      },
    };
  },
});

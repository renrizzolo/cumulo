import type { AstNode, CumuloLintRule, RuleContext, RuleVisitor } from '../types.js';
import { CUMULO_CSS_RUNTIME_SOURCE, getProp, getStringLiteralValue } from '../utils/ast.js';

export const noRuntimeCssImportRule: CumuloLintRule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow importing directly from `@cumulo/css/runtime` in source files; import from `@cumulo/css` so Cumulo extractors can evaluate the module and rewrite runtime imports automatically.',
      recommended: true,
    },
    schema: [],
    messages: {
      noRuntimeImport:
        'Import from `@cumulo/css` instead of `@cumulo/css/runtime`. Direct `@cumulo/css/runtime` imports break build-time extraction and opt the module out of `vars` inlining and JS rewriting.',
    },
  },
  create(context: RuleContext): RuleVisitor {
    return {
      ImportDeclaration(node: AstNode): void {
        if (getProp(node, 'importKind') === 'type') {
          return;
        }
        const source = getStringLiteralValue(getProp(node, 'source'));
        if (source === CUMULO_CSS_RUNTIME_SOURCE) {
          context.report({
            node,
            messageId: 'noRuntimeImport',
          });
        }
      },
    };
  },
};

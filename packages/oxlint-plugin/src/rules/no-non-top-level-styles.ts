import type { AstNode, CumuloLintRule, RuleContext, RuleVisitor } from '../types.js';
import {
  createCumuloCssImports,
  getMatchedCumuloCssApi,
  isTopLevelRewritableCall,
  recordCumuloCssImport,
  REWRITABLE_STYLE_APIS,
} from '../utils/ast.js';

export const noNonTopLevelStylesRule: CumuloLintRule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require Cumulo compile-time CSS APIs (`style`, `create`, `recipe`, `keyframes`, `createTheme`, `createGlobalTheme`, `createGlobalStyles`) to be declared at module top level so static CSS extraction and JS rewriting can strip the compiler.',
      recommended: true,
    },
    schema: [],
    messages: {
      nonTopLevelStyle:
        '`{{api}}()` must be called at module top level so Cumulo can extract static CSS and rewrite it at build time. Nested calls opt out of optimization and pull the CSS compiler into the client bundle.',
    },
  },
  create(context: RuleContext): RuleVisitor {
    const cssImports = createCumuloCssImports();

    return {
      ImportDeclaration(node: AstNode): void {
        recordCumuloCssImport(node, cssImports);
      },
      CallExpression(node: AstNode): void {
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
};

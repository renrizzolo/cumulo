import type { AstNode, CumuloLintRule, RuleContext, RuleVisitor } from '../types.js';
import {
  createCumuloCssImports,
  getProp,
  getStringLiteralValue,
  isAstNode,
  isInsideRewritableStyleCall,
  isRecord,
  recordCumuloCssImport,
} from '../utils/ast.js';

const RAW_CSS_VAR_PATTERN = /\bvar\(\s*(--[a-zA-Z0-9_-]+)/g;

function parseAllowedVars(options: ReadonlyArray<unknown>): string[] {
  const first = options[0];
  if (!isRecord(first) || !Array.isArray(first.allow)) {
    return [];
  }
  const allowed: string[] = [];
  for (const item of first.allow) {
    if (typeof item === 'string' && item.length > 0) {
      allowed.push(item);
    }
  }
  return allowed;
}

function isAllowedVar(varName: string, allowed: ReadonlyArray<string>): boolean {
  for (const entry of allowed) {
    if (varName === entry) {
      return true;
    }
    if (entry.endsWith('-') && varName.startsWith(entry)) {
      return true;
    }
  }
  return false;
}

function findDisallowedCssVar(text: string, allowed: ReadonlyArray<string>): string | undefined {
  RAW_CSS_VAR_PATTERN.lastIndex = 0;
  let match = RAW_CSS_VAR_PATTERN.exec(text);
  while (match !== null) {
    const varName = match[1];
    if (varName && !isAllowedVar(varName, allowed)) {
      return varName;
    }
    match = RAW_CSS_VAR_PATTERN.exec(text);
  }
  return undefined;
}

export const noRawCssVarRule: CumuloLintRule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow raw CSS var(--...) strings inside Cumulo style/recipe/theme definitions; use typed theme contracts (vars.* or createThemeContract) instead.',
      recommended: true,
    },
    schema: [
      {
        type: 'object',
        properties: {
          allow: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      rawCssVar:
        'Avoid raw CSS variable "{{varName}}" inside Cumulo styles/recipes. Reference a typed theme contract token (e.g. `vars.*` or `createThemeContract(...)`) instead.',
    },
  },
  create(context: RuleContext): RuleVisitor {
    const cssImports = createCumuloCssImports();
    const allowed = parseAllowedVars(context.options);

    const checkText = (node: AstNode, text: string): void => {
      const disallowed = findDisallowedCssVar(text, allowed);
      if (!disallowed) {
        return;
      }
      if (!isInsideRewritableStyleCall(node, cssImports)) {
        return;
      }
      context.report({
        node,
        messageId: 'rawCssVar',
        data: { varName: disallowed },
      });
    };

    return {
      ImportDeclaration(node: AstNode): void {
        recordCumuloCssImport(node, cssImports);
      },
      Literal(node: AstNode): void {
        const value = getStringLiteralValue(node);
        if (value === undefined || !value.includes('var(')) {
          return;
        }
        checkText(node, value);
      },
      TemplateElement(node: AstNode): void {
        const value = getProp(node, 'value');
        if (!isRecord(value)) {
          return;
        }
        const text =
          typeof value.cooked === 'string'
            ? value.cooked
            : typeof value.raw === 'string'
              ? value.raw
              : undefined;
        if (text === undefined || !text.includes('var(')) {
          return;
        }
        const reportNode = isAstNode(node.parent) ? node.parent : node;
        checkText(reportNode, text);
      },
    };
  },
};

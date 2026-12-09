import { defineRule } from '@oxlint/plugins';
import type { ESTree, Options } from '@oxlint/plugins';

import {
  createCumuloCssImports,
  type CumuloCssImports,
  isInsideRewritableStyleCall,
  recordCumuloCssImport,
} from '../utils/ast.js';

const RAW_CSS_VAR_PATTERN = /\bvar\(\s*(--[a-zA-Z0-9_-]+)/g;

function parseAllowedVars(options: Readonly<Options>): string[] {
  const first = options[0];
  if (typeof first !== 'object' || first === null || Array.isArray(first)) {
    return [];
  }
  const allow = first.allow;
  if (!Array.isArray(allow)) {
    return [];
  }
  const allowed: string[] = [];
  for (const item of allow) {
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

export const noRawCssVarRule = defineRule({
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow raw `var(--...)` strings inside Cumulo style definitions; use typed theme contract tokens (`vars.*` or `createThemeContract()`) instead.',
      recommended: true,
    },
    schema: [
      {
        type: 'object',
        description: 'Configuration options for `cumulo/no-raw-css-var`.',
        properties: {
          allow: {
            type: 'array',
            description:
              'CSS custom property names or prefixes exempt from this rule. An entry ending with `-` matches any variable with that prefix. Example: `["--external-offset", "--third-party-"]`.',
            items: { type: 'string' },
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      rawCssVar:
        'Replace raw CSS variable "{{varName}}" with a typed theme contract token (for example, `vars.*` or `createThemeContract(...)`), or add it to the rule `allow` option if it comes from external CSS.',
    },
  },
  createOnce(context) {
    let cssImports: CumuloCssImports;
    let allowed: string[];

    const checkText = (node: ESTree.Node, text: string): void => {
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
      before() {
        cssImports = createCumuloCssImports();
        allowed = parseAllowedVars(context.options);
      },
      ImportDeclaration(node) {
        recordCumuloCssImport(node, cssImports);
      },
      Literal(node) {
        if (typeof node.value !== 'string' || !node.value.includes('var(')) {
          return;
        }
        checkText(node, node.value);
      },
      TemplateElement(node) {
        const text = node.value.cooked ?? node.value.raw;
        if (!text.includes('var(')) {
          return;
        }
        checkText(node.parent, text);
      },
    };
  },
});

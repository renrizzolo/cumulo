import type { AstNode, CumuloLintRule, RuleContext, RuleVisitor } from '../types.js';
import {
  createCumuloCssImports,
  getIdentifierName,
  getMatchedCumuloCssApi,
  getProp,
  getStringLiteralValue,
  isAstNode,
  isInsideRewritableStyleCall,
  isRecord,
  isStaticLiteralKey,
  recordCumuloCssImport,
} from '../utils/ast.js';
import { resolveImportedContracts } from '../utils/resolveContract.js';

const KNOWN_CUMULO_CONTRACT_MODULES: ReadonlySet<string> = new Set([
  '@cumulo/core/contract',
  '@cumulo/core',
]);

const CREATE_THEME_CONTRACT_API: ReadonlySet<string> = new Set(['createThemeContract']);

function parseExtraContractNames(options: ReadonlyArray<unknown>): Set<string> {
  const names = new Set<string>();
  const first = options[0];
  if (!isRecord(first) || !Array.isArray(first.contractNames)) {
    return names;
  }
  for (const item of first.contractNames) {
    if (typeof item === 'string' && item.length > 0) {
      names.add(item);
    }
  }
  return names;
}

function isInsideTypeAnnotation(node: AstNode): boolean {
  let parent = isAstNode(node.parent) ? node.parent : undefined;
  while (parent) {
    if (parent.type.startsWith('TS')) {
      if (
        parent.type !== 'TSAsExpression' &&
        parent.type !== 'TSSatisfiesExpression' &&
        parent.type !== 'TSNonNullExpression' &&
        parent.type !== 'TSTypeAssertion'
      ) {
        return true;
      }
    }
    parent = isAstNode(parent.parent) ? parent.parent : undefined;
  }
  return false;
}

function isBindingIdentifier(node: AstNode): boolean {
  const parent = isAstNode(node.parent) ? node.parent : undefined;
  if (!parent) {
    return false;
  }
  switch (parent.type) {
    case 'ImportSpecifier':
    case 'ImportDefaultSpecifier':
    case 'ImportNamespaceSpecifier':
    case 'ExportSpecifier':
      return true;
    case 'VariableDeclarator':
      return getProp(parent, 'id') === node;
    case 'FunctionDeclaration':
    case 'FunctionExpression':
    case 'ArrowFunctionExpression': {
      const params = getProp(parent, 'params');
      return getProp(parent, 'id') === node || (Array.isArray(params) && params.includes(node));
    }
    case 'ClassDeclaration':
    case 'ClassExpression':
      return getProp(parent, 'id') === node;
    case 'CatchClause':
      return getProp(parent, 'param') === node;
    case 'Property':
    case 'ObjectProperty':
      if (getProp(parent, 'key') === node && getProp(parent, 'computed') !== true) {
        return true;
      }
      if (getProp(parent, 'value') === node) {
        const obj = isAstNode(parent.parent) ? parent.parent : undefined;
        return obj?.type === 'ObjectPattern';
      }
      return false;
    case 'MethodDefinition':
    case 'PropertyDefinition':
      return getProp(parent, 'key') === node && getProp(parent, 'computed') !== true;
    case 'RestElement':
    case 'ArrayPattern':
      return true;
    case 'AssignmentPattern':
      return getProp(parent, 'left') === node;
    case 'LabeledStatement':
    case 'BreakStatement':
    case 'ContinueStatement':
      return getProp(parent, 'label') === node;
    case 'MemberExpression':
      return getProp(parent, 'property') === node && getProp(parent, 'computed') !== true;
    default:
      return false;
  }
}

function isNonImportDeclarationBinding(node: AstNode): boolean {
  const parent = isAstNode(node.parent) ? node.parent : undefined;
  if (!parent) {
    return false;
  }
  switch (parent.type) {
    case 'VariableDeclarator':
      return getProp(parent, 'id') === node;
    case 'FunctionDeclaration':
    case 'FunctionExpression':
    case 'ArrowFunctionExpression': {
      const params = getProp(parent, 'params');
      return getProp(parent, 'id') === node || (Array.isArray(params) && params.includes(node));
    }
    case 'ClassDeclaration':
    case 'ClassExpression':
      return getProp(parent, 'id') === node;
    case 'CatchClause':
      return getProp(parent, 'param') === node;
    case 'RestElement':
      return getProp(parent, 'argument') === node;
    case 'AssignmentPattern':
      return getProp(parent, 'left') === node;
    case 'ArrayPattern': {
      const elements = getProp(parent, 'elements');
      return Array.isArray(elements) && elements.includes(node);
    }
    case 'Property':
    case 'ObjectProperty':
      if (getProp(parent, 'value') === node) {
        const obj = isAstNode(parent.parent) ? parent.parent : undefined;
        return obj?.type === 'ObjectPattern';
      }
      return false;
    default:
      return false;
  }
}

function isAssignVarsCallArgument(node: AstNode, assignVarsLocals: ReadonlySet<string>): boolean {
  const parent = isAstNode(node.parent) ? node.parent : undefined;
  if (!parent || parent.type !== 'CallExpression') {
    return false;
  }
  const calleeName = getIdentifierName(getProp(parent, 'callee'));
  return calleeName !== undefined && assignVarsLocals.has(calleeName);
}

/**
 * Walks up from a root contract identifier (`vars`) across nested `MemberExpression` nodes.
 * Returns the outermost `MemberExpression` plus whether any segment used dynamic indexing
 * or called `$set(...)`.
 */
function inspectMemberChain(rootId: AstNode): {
  outermost: AstNode;
  dynamicNode: AstNode | null;
  isDollarSetCall: boolean;
} {
  let current: AstNode = rootId;
  let dynamicNode: AstNode | null = null;
  let isDollarSetCall = false;

  while (true) {
    const parent = isAstNode(current.parent) ? current.parent : undefined;
    if (!parent || parent.type !== 'MemberExpression' || getProp(parent, 'object') !== current) {
      break;
    }
    const computed = getProp(parent, 'computed') === true;
    const property = getProp(parent, 'property');
    if (computed && !isStaticLiteralKey(property)) {
      if (dynamicNode === null) {
        dynamicNode = parent;
      }
    } else if (!computed && getIdentifierName(property) === '$set') {
      isDollarSetCall = true;
    }
    current = parent;
  }

  return { outermost: current, dynamicNode, isDollarSetCall };
}

export const noDynamicVarsRule: CumuloLintRule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow dynamic indexing, non-member runtime references, and local shadowing of verified Cumulo theme contracts (marked with `Symbol.for("__CUMULO_META__")` `{ kind: "contract" }` or created via `createThemeContract`), which opt out of compile-time inlining and retain `contract.mjs` in client bundles.',
      recommended: true,
    },
    schema: [
      {
        type: 'object',
        properties: {
          contractNames: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      dynamicVarsAccess:
        'Dynamic access on theme contract "{{name}}" prevents compile-time leaf inlining and keeps the full contract in the client bundle. Use static member paths (e.g. a static lookup object of `vars.breakpoint.sm`, etc.) instead.',
      nonMemberVarsRef:
        'Referencing theme contract "{{name}}" as a value at runtime prevents compile-time leaf inlining and keeps the full contract in the client bundle. Access static leaf paths directly (e.g. `{{name}}.spacing.md`).',
      shadowedVars:
        'Local binding "{{name}}" shadows the imported theme contract, disabling compile-time `vars` inlining across this entire file. Rename the local binding.',
    },
  },
  create(context: RuleContext): RuleVisitor {
    const cssImports = createCumuloCssImports();
    const extraNames = parseExtraContractNames(context.options);
    const importedContracts = new Set<string>();
    const localContracts = new Set<string>();
    const assignVarsLocals = new Set<string>();

    return {
      ImportDeclaration(node: AstNode): void {
        recordCumuloCssImport(node, cssImports);

        if (getProp(node, 'importKind') === 'type') {
          return;
        }
        const source = getStringLiteralValue(getProp(node, 'source'));
        if (!source) {
          return;
        }
        const rawSpecifiers = getProp(node, 'specifiers');
        const specifiers = Array.isArray(rawSpecifiers) ? rawSpecifiers : [];
        if (specifiers.length === 0) {
          return;
        }

        const resolution = resolveImportedContracts(source, context.filename, context.cwd);

        for (const spec of specifiers) {
          if (!isAstNode(spec) || getProp(spec, 'importKind') === 'type') {
            continue;
          }
          const localName = getIdentifierName(getProp(spec, 'local'));
          if (!localName) {
            continue;
          }
          const imported = getProp(spec, 'imported');
          const importedName =
            spec.type === 'ImportSpecifier'
              ? (getIdentifierName(imported) ?? getStringLiteralValue(imported))
              : undefined;

          if (source === '@cumulo/css' && importedName === 'assignVars') {
            assignVarsLocals.add(localName);
            continue;
          }

          if (
            extraNames.has(localName) ||
            (importedName !== undefined && extraNames.has(importedName))
          ) {
            importedContracts.add(localName);
            continue;
          }

          if (resolution.resolved) {
            if (importedName !== undefined && resolution.exportedContracts.has(importedName)) {
              importedContracts.add(localName);
            }
          } else if (KNOWN_CUMULO_CONTRACT_MODULES.has(source) && importedName === 'vars') {
            importedContracts.add(localName);
          }
        }
      },

      VariableDeclarator(node: AstNode): void {
        const idName = getIdentifierName(getProp(node, 'id'));
        const init = getProp(node, 'init');
        if (
          idName &&
          isAstNode(init) &&
          getMatchedCumuloCssApi(init, cssImports, CREATE_THEME_CONTRACT_API) !== undefined
        ) {
          localContracts.add(idName);
        }
      },

      Identifier(node: AstNode): void {
        const name = getIdentifierName(node);
        if (!name) {
          return;
        }
        const isImportedContract = importedContracts.has(name);
        const isLocalContract = localContracts.has(name);
        if (!isImportedContract && !isLocalContract) {
          return;
        }
        if (isInsideTypeAnnotation(node)) {
          return;
        }
        if (isImportedContract && isNonImportDeclarationBinding(node)) {
          context.report({
            node,
            messageId: 'shadowedVars',
            data: { name },
          });
          return;
        }
        if (isBindingIdentifier(node)) {
          return;
        }
        if (isInsideRewritableStyleCall(node, cssImports)) {
          return;
        }

        const { outermost, dynamicNode, isDollarSetCall } = inspectMemberChain(node);
        if (isDollarSetCall) {
          return;
        }
        if (dynamicNode) {
          context.report({
            node: dynamicNode,
            messageId: 'dynamicVarsAccess',
            data: { name },
          });
          return;
        }

        // If `node` was not part of any MemberExpression (bare `vars` reference at runtime),
        // it cannot be inlined by `rewriter.ts` (except when passed to `assignVars(contract, ...)`).
        if (outermost === node && !isAssignVarsCallArgument(node, assignVarsLocals)) {
          context.report({
            node,
            messageId: 'nonMemberVarsRef',
            data: { name },
          });
        }
      },
    };
  },
};

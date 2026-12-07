import type { AstNode } from '../types.js';

export const CUMULO_CSS_SOURCE = '@cumulo/css';
export const CUMULO_CSS_RUNTIME_SOURCE = '@cumulo/css/runtime';

export const REWRITABLE_STYLE_APIS: ReadonlySet<string> = new Set([
  'style',
  'create',
  'keyframes',
  'recipe',
  'createTheme',
  'createGlobalTheme',
  'createGlobalStyles',
]);

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function getProp(node: object, key: string): unknown {
  return Reflect.get(node, key);
}

export function isAstNode(value: unknown): value is AstNode {
  if (!isRecord(value) || typeof value.type !== 'string') {
    return false;
  }
  const range = value.range;
  return (
    Array.isArray(range) &&
    range.length === 2 &&
    typeof range[0] === 'number' &&
    typeof range[1] === 'number'
  );
}

export function getIdentifierName(node: unknown): string | undefined {
  if (!isAstNode(node)) {
    return undefined;
  }
  if (node.type === 'Identifier' || node.type === 'JSXIdentifier') {
    const name = getProp(node, 'name');
    return typeof name === 'string' ? name : undefined;
  }
  return undefined;
}

export function getStringLiteralValue(node: unknown): string | undefined {
  if (!isAstNode(node) || node.type !== 'Literal') {
    return undefined;
  }
  const value = getProp(node, 'value');
  return typeof value === 'string' ? value : undefined;
}

export function isStaticLiteralKey(node: unknown): boolean {
  if (!isAstNode(node) || node.type !== 'Literal') {
    return false;
  }
  const value = getProp(node, 'value');
  return typeof value === 'string' || typeof value === 'number';
}

export interface CumuloCssImports {
  /** Local identifier -> imported `@cumulo/css` API name (e.g. `s` -> `style`). */
  apiLocals: Map<string, string>;
  /** Local namespace imports of `@cumulo/css` (e.g. `import * as css from '@cumulo/css'`). */
  namespaceLocals: Set<string>;
}

export function createCumuloCssImports(): CumuloCssImports {
  return {
    apiLocals: new Map<string, string>(),
    namespaceLocals: new Set<string>(),
  };
}

/**
 * Records value imports from `@cumulo/css` into `tracker`.
 */
export function recordCumuloCssImport(node: AstNode, tracker: CumuloCssImports): void {
  if (node.type !== 'ImportDeclaration' || getProp(node, 'importKind') === 'type') {
    return;
  }
  const source = getStringLiteralValue(getProp(node, 'source'));
  if (source !== CUMULO_CSS_SOURCE) {
    return;
  }
  const rawSpecifiers = getProp(node, 'specifiers');
  const specifiers = Array.isArray(rawSpecifiers) ? rawSpecifiers : [];
  for (const spec of specifiers) {
    if (!isAstNode(spec) || getProp(spec, 'importKind') === 'type') {
      continue;
    }
    const localName = getIdentifierName(getProp(spec, 'local'));
    if (!localName) {
      continue;
    }
    if (spec.type === 'ImportNamespaceSpecifier') {
      tracker.namespaceLocals.add(localName);
    } else if (spec.type === 'ImportSpecifier') {
      const imported = getProp(spec, 'imported');
      const importedName = getIdentifierName(imported) ?? getStringLiteralValue(imported);
      if (importedName) {
        tracker.apiLocals.set(localName, importedName);
      }
    }
  }
}

/**
 * Returns the canonical `@cumulo/css` API name if `callNode` invokes a tracked `@cumulo/css`
 * API (e.g. `style(...)`, `css.recipe(...)`), or `undefined` otherwise.
 */
export function getMatchedCumuloCssApi(
  callNode: AstNode,
  tracker: CumuloCssImports,
  allowedApis: ReadonlySet<string> = REWRITABLE_STYLE_APIS,
): string | undefined {
  if (callNode.type !== 'CallExpression') {
    return undefined;
  }
  const callee = getProp(callNode, 'callee');
  const directName = getIdentifierName(callee);
  if (directName) {
    const api = tracker.apiLocals.get(directName);
    return api && allowedApis.has(api) ? api : undefined;
  }

  if (
    isAstNode(callee) &&
    callee.type === 'MemberExpression' &&
    getProp(callee, 'computed') !== true
  ) {
    const objName = getIdentifierName(getProp(callee, 'object'));
    const propName = getIdentifierName(getProp(callee, 'property'));
    if (objName && propName && tracker.namespaceLocals.has(objName) && allowedApis.has(propName)) {
      return propName;
    }
  }

  return undefined;
}

const WRAPPER_EXPR_TYPES: ReadonlySet<string> = new Set([
  'ParenthesizedExpression',
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSNonNullExpression',
  'TSTypeAssertion',
]);

/**
 * Checks whether a `CallExpression` node is in a module top-level position supported by
 * Cumulo's compile-time rewriter (`rewriter.ts`), i.e.:
 * - top-level `ExpressionStatement`
 * - top-level `VariableDeclaration` (plain or exported)
 * - top-level `ExportDefaultDeclaration`
 * - nested inside top-level `ObjectExpression` / `ArrayExpression` literals
 */
export function isTopLevelRewritableCall(callNode: AstNode): boolean {
  let current: AstNode = callNode;
  let parent = isAstNode(current.parent) ? current.parent : undefined;

  while (parent) {
    if (WRAPPER_EXPR_TYPES.has(parent.type)) {
      current = parent;
      parent = isAstNode(current.parent) ? current.parent : undefined;
      continue;
    }

    if (parent.type === 'Property' || parent.type === 'ObjectProperty') {
      if (getProp(parent, 'value') !== current) {
        return false;
      }
      const objParent = isAstNode(parent.parent) ? parent.parent : undefined;
      if (!objParent || objParent.type !== 'ObjectExpression') {
        return false;
      }
      current = objParent;
      parent = isAstNode(current.parent) ? current.parent : undefined;
      continue;
    }

    if (parent.type === 'ArrayExpression') {
      current = parent;
      parent = isAstNode(current.parent) ? current.parent : undefined;
      continue;
    }

    if (parent.type === 'VariableDeclarator') {
      if (getProp(parent, 'init') !== current) {
        return false;
      }
      const decl = isAstNode(parent.parent) ? parent.parent : undefined;
      if (!decl || decl.type !== 'VariableDeclaration') {
        return false;
      }
      const declParent = isAstNode(decl.parent) ? decl.parent : undefined;
      if (!declParent) {
        return false;
      }
      if (declParent.type === 'Program') {
        return true;
      }
      if (declParent.type === 'ExportNamedDeclaration') {
        const exportParent = isAstNode(declParent.parent) ? declParent.parent : undefined;
        return exportParent?.type === 'Program';
      }
      return false;
    }

    if (parent.type === 'ExpressionStatement' || parent.type === 'ExportDefaultDeclaration') {
      const stmtParent = isAstNode(parent.parent) ? parent.parent : undefined;
      return stmtParent?.type === 'Program';
    }

    return false;
  }

  return false;
}

/**
 * Checks whether `node` sits inside any tracked `@cumulo/css` rewritable style/recipe/theme call.
 */
export function isInsideRewritableStyleCall(node: AstNode, tracker: CumuloCssImports): boolean {
  let parent = isAstNode(node.parent) ? node.parent : undefined;
  while (parent) {
    if (
      parent.type === 'CallExpression' &&
      getMatchedCumuloCssApi(parent, tracker, REWRITABLE_STYLE_APIS) !== undefined
    ) {
      return true;
    }
    parent = isAstNode(parent.parent) ? parent.parent : undefined;
  }
  return false;
}

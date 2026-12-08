import type { ESTree } from '@oxlint/plugins';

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

export type WrapperExpression =
  | ESTree.ParenthesizedExpression
  | ESTree.TSAsExpression
  | ESTree.TSSatisfiesExpression
  | ESTree.TSNonNullExpression
  | ESTree.TSTypeAssertion;

export function isWrapperExpression(node: ESTree.Node): node is WrapperExpression {
  return (
    node.type === 'ParenthesizedExpression' ||
    node.type === 'TSAsExpression' ||
    node.type === 'TSSatisfiesExpression' ||
    node.type === 'TSNonNullExpression' ||
    node.type === 'TSTypeAssertion'
  );
}

/**
 * Walks upward through transparent expression wrappers (parentheses and TS assertions)
 * as long as `current` is the wrapped `expression`.
 */
export function unwrapExpressionUp(node: ESTree.Node): ESTree.Node {
  let current = node;
  while (
    current.parent !== null &&
    isWrapperExpression(current.parent) &&
    current.parent.expression === current
  ) {
    current = current.parent;
  }
  return current;
}

export function unwrapExpressionDown(node: ESTree.Expression): ESTree.Expression {
  let current = node;
  while (isWrapperExpression(current)) {
    current = current.expression;
  }
  return current;
}

const TYPE_POSITION_NODES: ReadonlySet<string> = new Set([
  'TSTypeAnnotation',
  'TSTypeQuery',
  'TSTypeReference',
  'TSQualifiedName',
  'TSTypeParameter',
  'TSTypeParameterDeclaration',
  'TSTypeParameterInstantiation',
  'TSTypeAliasDeclaration',
  'TSInterfaceDeclaration',
  'TSInterfaceHeritage',
  'TSClassImplements',
  'TSTypeLiteral',
  'TSImportType',
  'TSIndexedAccessType',
  'TSTypeOperator',
  'TSFunctionType',
  'TSConstructorType',
  'TSMethodSignature',
  'TSCallSignatureDeclaration',
  'TSConstructSignatureDeclaration',
  'TSDeclareFunction',
  'TSEmptyBodyFunctionExpression',
]);

export function isInsideTypePosition(node: ESTree.Node): boolean {
  let parent = node.parent;
  while (parent !== null) {
    if (TYPE_POSITION_NODES.has(parent.type)) {
      return true;
    }
    parent = parent.parent;
  }
  return false;
}

/**
 * Returns the statically known property key of a `MemberExpression`
 * (`.foo`, `['foo']`, `[0]`, or `` [`foo`] ``), or `undefined` if dynamic.
 */
export function getStaticMemberPropertyName(
  node: ESTree.MemberExpression,
): string | number | undefined {
  if (!node.computed) {
    return node.property.type === 'Identifier' ? node.property.name : undefined;
  }
  const { property } = node;
  if (property.type === 'Literal') {
    if (typeof property.value === 'string' || typeof property.value === 'number') {
      return property.value;
    }
    return undefined;
  }
  if (
    property.type === 'TemplateLiteral' &&
    property.expressions.length === 0 &&
    property.quasis.length === 1
  ) {
    const quasi = property.quasis[0];
    return quasi.value.cooked ?? quasi.value.raw;
  }
  return undefined;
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
export function recordCumuloCssImport(
  node: ESTree.ImportDeclaration,
  tracker: CumuloCssImports,
): void {
  if (node.importKind === 'type' || node.source.value !== CUMULO_CSS_SOURCE) {
    return;
  }
  for (const spec of node.specifiers) {
    if (spec.type === 'ImportNamespaceSpecifier') {
      tracker.namespaceLocals.add(spec.local.name);
    } else if (spec.type === 'ImportSpecifier' && spec.importKind !== 'type') {
      const importedName =
        spec.imported.type === 'Identifier' ? spec.imported.name : spec.imported.value;
      tracker.apiLocals.set(spec.local.name, importedName);
    }
  }
}

/**
 * Returns the canonical `@cumulo/css` API name if `callNode` invokes a tracked `@cumulo/css`
 * API (e.g. `style(...)`, `css.recipe(...)`), or `undefined` otherwise.
 */
export function getMatchedCumuloCssApi(
  callNode: ESTree.CallExpression,
  tracker: CumuloCssImports,
  allowedApis: ReadonlySet<string> = REWRITABLE_STYLE_APIS,
): string | undefined {
  const { callee } = callNode;
  if (callee.type === 'Identifier') {
    const api = tracker.apiLocals.get(callee.name);
    return api && allowedApis.has(api) ? api : undefined;
  }

  if (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.object.type === 'Identifier' &&
    callee.property.type === 'Identifier' &&
    tracker.namespaceLocals.has(callee.object.name) &&
    allowedApis.has(callee.property.name)
  ) {
    return callee.property.name;
  }

  return undefined;
}

/**
 * Checks whether a `CallExpression` node is in a module top-level position supported by
 * Cumulo's compile-time rewriter (`rewriter.ts`), i.e.:
 * - top-level `ExpressionStatement`
 * - top-level `VariableDeclaration` (plain or exported)
 * - top-level `ExportDefaultDeclaration`
 * - nested inside top-level `ObjectExpression` / `ArrayExpression` literals
 */
export function isTopLevelRewritableCall(callNode: ESTree.CallExpression): boolean {
  let current: ESTree.Node = unwrapExpressionUp(callNode);
  let parent = current.parent;

  while (parent !== null) {
    if (parent.type === 'Property') {
      if (parent.value !== current || parent.parent?.type !== 'ObjectExpression') {
        return false;
      }
      current = unwrapExpressionUp(parent.parent);
      parent = current.parent;
      continue;
    }

    if (parent.type === 'ArrayExpression') {
      current = unwrapExpressionUp(parent);
      parent = current.parent;
      continue;
    }

    if (parent.type === 'VariableDeclarator') {
      if (parent.init !== current || parent.parent?.type !== 'VariableDeclaration') {
        return false;
      }
      const declParent = parent.parent.parent;
      if (declParent?.type === 'Program') {
        return true;
      }
      return declParent?.type === 'ExportNamedDeclaration' && declParent.parent?.type === 'Program';
    }

    if (parent.type === 'ExpressionStatement' || parent.type === 'ExportDefaultDeclaration') {
      return parent.parent?.type === 'Program';
    }

    return false;
  }

  return false;
}

/**
 * Checks whether `node` sits inside any tracked `@cumulo/css` rewritable style/recipe/theme call.
 */
export function isInsideRewritableStyleCall(node: ESTree.Node, tracker: CumuloCssImports): boolean {
  let parent = node.parent;
  while (parent !== null) {
    if (
      parent.type === 'CallExpression' &&
      getMatchedCumuloCssApi(parent, tracker, REWRITABLE_STYLE_APIS) !== undefined
    ) {
      return true;
    }
    parent = parent.parent;
  }
  return false;
}

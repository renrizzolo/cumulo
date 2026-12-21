export const CUMULO_CSS_SOURCE = '@cumulo/css';

export const REWRITABLE_STYLE_APIS = new Set([
  'style',
  'create',
  'keyframes',
  'recipe',
  'createTheme',
  'createGlobalTheme',
  'createGlobalStyles',
]);

export function unwrapExpressionDown(node) {
  let current = node;
  while (
    current.type === 'ParenthesizedExpression' ||
    current.type === 'TSAsExpression' ||
    current.type === 'TSSatisfiesExpression' ||
    current.type === 'TSNonNullExpression' ||
    current.type === 'TSTypeAssertion'
  ) {
    current = current.expression;
  }
  return current;
}

export function createCumuloCssImports() {
  return {
    apiLocals: new Map(),
    namespaceLocals: new Set(),
  };
}

export function recordCumuloCssImport(node, tracker) {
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

export function getMatchedCumuloCssApi(callNode, tracker, allowedApis = REWRITABLE_STYLE_APIS) {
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

export function insideRewritableStyleCall(node, tracker) {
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

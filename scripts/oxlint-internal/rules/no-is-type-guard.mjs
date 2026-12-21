const IS_HELPER_NAME = /^is[A-Z]/;

function getFunctionName(node) {
  if (node.id?.type === 'Identifier') {
    return node.id.name;
  }
  const parent = node.parent;
  if (parent?.type === 'VariableDeclarator' && parent.id.type === 'Identifier') {
    return parent.id.name;
  }
  if (
    (parent?.type === 'Property' || parent?.type === 'MethodDefinition') &&
    !parent.computed &&
    parent.key.type === 'Identifier'
  ) {
    return parent.key.name;
  }
  return undefined;
}

function hasUnknownGuardedParam(node, returnAnnotation) {
  const target = returnAnnotation.parameterName;
  if (!target || target.type !== 'Identifier') {
    return false;
  }
  for (const param of node.params) {
    const ident = param.type === 'AssignmentPattern' ? param.left : param;
    if (ident.type === 'Identifier' && ident.name === target.name) {
      return ident.typeAnnotation?.typeAnnotation?.type === 'TSUnknownKeyword';
    }
  }
  return false;
}

function checkTypePredicate(context, node) {
  const returnAnnotation = node.returnType?.typeAnnotation;
  if (
    !returnAnnotation ||
    returnAnnotation.type !== 'TSTypePredicate' ||
    returnAnnotation.asserts
  ) {
    return;
  }
  const name = getFunctionName(node);
  if (!name || !IS_HELPER_NAME.test(name)) {
    return;
  }
  if (!hasUnknownGuardedParam(node, returnAnnotation)) {
    return;
  }
  context.report({
    node: returnAnnotation,
    messageId: 'noIsTypeGuard',
    data: { name },
  });
}

export const noIsTypeGuardRule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow `is*` helper type guards (like `isRecord`) that take an `unknown` parameter (`value: unknown): value is T`). Tighten types (discriminated unions, typed shapes) or narrow inline instead.',
      recommended: true,
    },
    schema: [],
    messages: {
      noIsTypeGuard:
        'Avoid `is*` type-guard helper `{{name}}` taking `unknown`. Make types strict enough (discriminated unions, typed shapes) or narrow inline instead.',
    },
  },
  createOnce(context) {
    return {
      FunctionDeclaration(node) {
        checkTypePredicate(context, node);
      },
      FunctionExpression(node) {
        checkTypePredicate(context, node);
      },
      ArrowFunctionExpression(node) {
        checkTypePredicate(context, node);
      },
    };
  },
};

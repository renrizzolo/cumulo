function getFunctionName(node) {
  if (node.id?.type === 'Identifier') {
    return node.id.name;
  }
  const parent = node.parent;
  if (parent?.type === 'VariableDeclarator' && parent.id.type === 'Identifier') {
    return parent.id.name;
  }
  if (parent?.type === 'Property' && !parent.computed && parent.key.type === 'Identifier') {
    return parent.key.name;
  }
  return '(anonymous)';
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
  if (!returnAnnotation || returnAnnotation.type !== 'TSTypePredicate') {
    return;
  }
  if (!hasUnknownGuardedParam(node, returnAnnotation)) {
    return;
  }
  const parent = node.parent;
  if (
    !node.id &&
    parent?.type === 'CallExpression' &&
    parent.callee.type === 'MemberExpression' &&
    !parent.callee.computed &&
    parent.callee.property.type === 'Identifier' &&
    parent.callee.property.name === 'filter'
  ) {
    return;
  }
  const name = getFunctionName(node);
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
        'Disallow custom type-guard helpers (like `isRecord`) that take an `unknown` parameter (`value: unknown): value is T`. Tighten types (discriminated unions, typed shapes) or narrow inline instead.',
      recommended: true,
    },
    schema: [],
    messages: {
      noIsTypeGuard:
        'Avoid type-guard helper `{{name}}` taking `unknown`. Make types strict enough (discriminated unions, typed shapes) so guards over `unknown` are unnecessary, or pick a better pattern.',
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

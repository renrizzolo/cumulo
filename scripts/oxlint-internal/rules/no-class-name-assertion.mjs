const CLASS_PROPS = new Set(['className', 'classList']);

function expectCall(node) {
  return (
    node.type === 'CallExpression' &&
    node.callee.type === 'Identifier' &&
    node.callee.name === 'expect'
  );
}

function getDirectClassPropAccess(expr) {
  if (
    expr.type === 'MemberExpression' &&
    !expr.computed &&
    expr.property.type === 'Identifier' &&
    CLASS_PROPS.has(expr.property.name)
  ) {
    return expr.property.name;
  }
  if (
    expr.type === 'CallExpression' &&
    expr.callee.type === 'MemberExpression' &&
    !expr.callee.computed &&
    expr.callee.property.type === 'Identifier' &&
    expr.callee.property.name === 'getAttribute' &&
    expr.arguments[0]?.type === 'Literal' &&
    expr.arguments[0].value === 'class'
  ) {
    return 'getAttribute("class")';
  }
  return undefined;
}

export const noClassNameAssertionRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow asserting on `className`, `classList`, `getAttribute("class")`, or `.toHaveClass()` in component unit tests.',
      recommended: true,
    },
    schema: [],
    messages: {
      noClassNameAssertion:
        'Avoid asserting on `{{target}}` in component unit tests. Assert behavior, state, or ARIA attributes instead (computed styles belong in `@cumulo/fixtures`).',
    },
  },
  createOnce(context) {
    return {
      CallExpression(node) {
        if (expectCall(node)) {
          const arg = node.arguments[0];
          if (!arg) {
            return;
          }
          const target = getDirectClassPropAccess(arg);
          if (target) {
            context.report({ node: arg, messageId: 'noClassNameAssertion', data: { target } });
          }
          return;
        }

        if (
          node.callee.type === 'MemberExpression' &&
          !node.callee.computed &&
          node.callee.property.type === 'Identifier' &&
          node.callee.property.name === 'toHaveClass'
        ) {
          let current = node.callee.object;
          while (current.type === 'MemberExpression') {
            current = current.object;
          }
          if (expectCall(current)) {
            context.report({
              node: node.callee.property,
              messageId: 'noClassNameAssertion',
              data: { target: 'toHaveClass' },
            });
          }
        }
      },
    };
  },
};

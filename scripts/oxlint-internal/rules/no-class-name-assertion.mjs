import { unwrapExpressionDown } from '../ast.mjs';

const CLASS_PROPS = new Set(['className', 'classList']);

function expectCall(node) {
  return (
    node.type === 'CallExpression' &&
    node.callee.type === 'Identifier' &&
    node.callee.name === 'expect'
  );
}

function findClassPropAccess(expr) {
  let current = expr;
  while (current) {
    if (current.type === 'ChainExpression') {
      current = current.expression;
      continue;
    }
    current = unwrapExpressionDown(current);
    if (
      current.type === 'MemberExpression' &&
      !current.computed &&
      current.property.type === 'Identifier' &&
      CLASS_PROPS.has(current.property.name)
    ) {
      return current.property.name;
    }
    if (
      current.type === 'CallExpression' &&
      current.callee.type === 'MemberExpression' &&
      !current.callee.computed &&
      current.callee.property.type === 'Identifier' &&
      current.callee.property.name === 'getAttribute' &&
      current.arguments[0]?.type === 'Literal' &&
      current.arguments[0].value === 'class'
    ) {
      return 'getAttribute("class")';
    }
    if (current.type === 'CallExpression') {
      current = current.callee;
      continue;
    }
    if (current.type === 'MemberExpression') {
      current = current.object;
      continue;
    }
    break;
  }
  return undefined;
}

export const noClassNameAssertionRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow asserting on `className`, `classList`, `getAttribute("class")`, `.toHaveAttribute("class", ...)`, or `.toHaveClass()` in component unit tests.',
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
          const target = findClassPropAccess(arg);
          if (target) {
            context.report({ node: arg, messageId: 'noClassNameAssertion', data: { target } });
          }
          return;
        }

        if (
          node.callee.type === 'MemberExpression' &&
          !node.callee.computed &&
          node.callee.property.type === 'Identifier'
        ) {
          const matcher = node.callee.property.name;
          let target;
          if (matcher === 'toHaveClass') {
            target = 'toHaveClass';
          } else if (
            matcher === 'toHaveAttribute' &&
            node.arguments[0]?.type === 'Literal' &&
            node.arguments[0].value === 'class'
          ) {
            target = 'toHaveAttribute("class")';
          }
          if (!target) {
            return;
          }
          let current = node.callee.object;
          while (current.type === 'MemberExpression') {
            current = current.object;
          }
          if (expectCall(current)) {
            context.report({
              node: node.callee.property,
              messageId: 'noClassNameAssertion',
              data: { target },
            });
          }
        }
      },
    };
  },
};

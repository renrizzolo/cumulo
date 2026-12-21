const STRICT_RETURN_HOOKS = new Set(['useMemo', 'useCallback']);

function getMatchedHookName(callee) {
  if (callee.type === 'Identifier' && STRICT_RETURN_HOOKS.has(callee.name)) {
    return callee.name;
  }
  if (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.object.type === 'Identifier' &&
    callee.object.name === 'React' &&
    callee.property.type === 'Identifier' &&
    STRICT_RETURN_HOOKS.has(callee.property.name)
  ) {
    return callee.property.name;
  }
  return undefined;
}

export const noHookTypeArgRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow passing explicit generic type arguments to `useMemo<T>()` / `useCallback<T>()`; annotate the callback return type (`(): T => ...`) to preserve excess property checking.',
      recommended: true,
    },
    schema: [],
    messages: {
      noHookTypeArg:
        'Remove the generic type parameter on `{{hook}}<...>(...)` and annotate the callback return type directly (`(): ReturnType => ...`) so TypeScript preserves excess property checking.',
    },
  },
  createOnce(context) {
    return {
      CallExpression(node) {
        if (!node.typeArguments || node.typeArguments.params.length === 0) {
          return;
        }
        const hookName = getMatchedHookName(node.callee);
        if (!hookName) {
          return;
        }
        const callback = node.arguments[0];
        if (
          !callback ||
          (callback.type !== 'ArrowFunctionExpression' && callback.type !== 'FunctionExpression')
        ) {
          return;
        }
        context.report({
          node: node.typeArguments,
          messageId: 'noHookTypeArg',
          data: { hook: hookName },
        });
      },
    };
  },
};

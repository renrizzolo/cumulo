import { unwrapExpressionDown } from '../ast.mjs';

const PASCAL_CASE = /^[A-Z]/;
const RENDER_HELPER_CALLEES = new Set(['useRender', 'createElement', 'cloneElement']);

function renderHelperCall(node) {
  const { callee } = node;
  if (callee.type === 'Identifier') {
    return RENDER_HELPER_CALLEES.has(callee.name);
  }
  if (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.object.type === 'Identifier' &&
    callee.object.name === 'React' &&
    callee.property.type === 'Identifier'
  ) {
    return RENDER_HELPER_CALLEES.has(callee.property.name);
  }
  return false;
}

function subtreeProducesReactElement(root) {
  if (!root) {
    return false;
  }
  const stack = [root];
  const visited = new Set();

  while (stack.length > 0) {
    const node = stack.pop();
    if (!node || visited.has(node)) {
      continue;
    }
    visited.add(node);

    if (node.type === 'JSXElement' || node.type === 'JSXFragment') {
      return true;
    }
    if (node.type === 'CallExpression' && renderHelperCall(node)) {
      return true;
    }
    if (
      node !== root &&
      (node.type === 'FunctionDeclaration' ||
        node.type === 'FunctionExpression' ||
        node.type === 'ArrowFunctionExpression')
    ) {
      continue;
    }

    for (const key of Object.keys(node)) {
      if (key === 'parent' || key === 'loc' || key === 'range') {
        continue;
      }
      const value = node[key];
      if (Array.isArray(value)) {
        for (const item of value) {
          if (typeof item === 'object' && item !== null && 'type' in item) {
            stack.push(item);
          }
        }
      } else if (typeof value === 'object' && value !== null && 'type' in value) {
        stack.push(value);
      }
    }
  }

  return false;
}

function looksLikeComponentFunction(fn) {
  if (fn.params.length > 2) {
    return false;
  }
  return subtreeProducesReactElement(fn.body);
}

function isTopLevelFunction(node) {
  const parentType = node.parent?.type;
  return (
    parentType === 'Program' ||
    parentType === 'ExportNamedDeclaration' ||
    parentType === 'ExportDefaultDeclaration'
  );
}

function isTopLevelVariable(node) {
  if (node.parent?.type !== 'VariableDeclaration') {
    return false;
  }
  const grandParentType = node.parent.parent?.type;
  return grandParentType === 'Program' || grandParentType === 'ExportNamedDeclaration';
}

function isTopLevelAssignment(node) {
  return node.parent?.type === 'ExpressionStatement' && node.parent.parent?.type === 'Program';
}

function isValidDisplayNameValue(node) {
  const value = unwrapExpressionDown(node);
  if (value.type === 'Literal') {
    return typeof value.value === 'string' && value.value.trim().length > 0;
  }
  if (value.type === 'Identifier' && value.name === 'undefined') {
    return false;
  }
  return true;
}

function isMemoCall(node) {
  if (node.type !== 'CallExpression' || node.arguments.length === 0) {
    return false;
  }
  const { callee } = node;
  if (callee.type === 'Identifier') {
    return callee.name === 'memo';
  }
  return (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.object.type === 'Identifier' &&
    callee.object.name === 'React' &&
    callee.property.type === 'Identifier' &&
    callee.property.name === 'memo'
  );
}

function extractComponentFunction(initNode) {
  const unwrapped = unwrapExpressionDown(initNode);
  if (unwrapped.type === 'ArrowFunctionExpression' || unwrapped.type === 'FunctionExpression') {
    return unwrapped;
  }
  if (isMemoCall(unwrapped)) {
    const firstArg = unwrapped.arguments[0];
    if (firstArg && firstArg.type !== 'SpreadElement') {
      const inner = unwrapExpressionDown(firstArg);
      if (inner.type === 'ArrowFunctionExpression' || inner.type === 'FunctionExpression') {
        return inner;
      }
    }
  }
  return undefined;
}

function formatSuggestedDisplayName(localName, exportedName) {
  if (
    localName !== exportedName &&
    localName.endsWith(exportedName) &&
    localName.length > exportedName.length
  ) {
    return `${localName.slice(0, -exportedName.length)}.${exportedName}`;
  }
  return exportedName;
}

export const requireDisplayNameRule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require explicit `.displayName` on exported PascalCase React components so minified RSC builds preserve component names in previews and DevTools.',
      recommended: true,
    },
    schema: [],
    messages: {
      missingDisplayName:
        "Set `{{name}}.displayName = '{{displayName}}';` on exported component `{{name}}` so minified production/RSC builds keep its readable tag name.",
    },
  },
  createOnce(context) {
    const localComponentDecls = new Map();
    const exportedCandidates = new Map();
    const assignedDisplayNames = new Set();

    function recordLocalFunction(name, fn, reportNode) {
      if (PASCAL_CASE.test(name) && looksLikeComponentFunction(fn)) {
        localComponentDecls.set(name, reportNode);
      }
    }

    function recordExport(localName, exportedName, node) {
      if (!PASCAL_CASE.test(exportedName)) {
        return;
      }
      exportedCandidates.set(localName, {
        node,
        displayName: formatSuggestedDisplayName(localName, exportedName),
      });
    }

    return {
      before() {
        localComponentDecls.clear();
        exportedCandidates.clear();
        assignedDisplayNames.clear();
      },
      FunctionDeclaration(node) {
        if (node.id && isTopLevelFunction(node)) {
          recordLocalFunction(node.id.name, node, node.id);
        }
      },
      VariableDeclarator(node) {
        if (node.id.type !== 'Identifier' || !node.init || !isTopLevelVariable(node)) {
          return;
        }
        const fn = extractComponentFunction(node.init);
        if (fn) {
          recordLocalFunction(node.id.name, fn, node.id);
        }
      },
      AssignmentExpression(node) {
        if (
          isTopLevelAssignment(node) &&
          node.left.type === 'MemberExpression' &&
          !node.left.computed &&
          node.left.object.type === 'Identifier' &&
          node.left.property.type === 'Identifier' &&
          node.left.property.name === 'displayName' &&
          isValidDisplayNameValue(node.right)
        ) {
          assignedDisplayNames.add(node.left.object.name);
        }
      },
      ExportNamedDeclaration(node) {
        if (node.exportKind === 'type' || node.source !== null) {
          return;
        }
        if (node.declaration) {
          if (node.declaration.type === 'FunctionDeclaration' && node.declaration.id) {
            const name = node.declaration.id.name;
            recordExport(name, name, node.declaration.id);
          } else if (node.declaration.type === 'VariableDeclaration') {
            for (const decl of node.declaration.declarations) {
              if (decl.id.type === 'Identifier') {
                recordExport(decl.id.name, decl.id.name, decl.id);
              }
            }
          }
          return;
        }
        for (const spec of node.specifiers) {
          if (spec.exportKind === 'type' || spec.local.type !== 'Identifier') {
            continue;
          }
          const exportedName =
            spec.exported.type === 'Identifier' ? spec.exported.name : spec.exported.value;
          recordExport(spec.local.name, exportedName, spec.local);
        }
      },
      ExportDefaultDeclaration(node) {
        if (node.declaration.type === 'FunctionDeclaration' && node.declaration.id) {
          const name = node.declaration.id.name;
          recordExport(name, name, node.declaration.id);
        } else if (node.declaration.type === 'Identifier') {
          recordExport(node.declaration.name, node.declaration.name, node.declaration);
        }
      },
      'Program:exit'() {
        for (const [localName, candidate] of exportedCandidates) {
          if (!localComponentDecls.has(localName) || assignedDisplayNames.has(localName)) {
            continue;
          }
          context.report({
            node: candidate.node,
            messageId: 'missingDisplayName',
            data: { name: localName, displayName: candidate.displayName },
          });
        }
      },
    };
  },
};

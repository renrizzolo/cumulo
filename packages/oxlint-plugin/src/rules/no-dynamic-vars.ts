import { defineRule } from '@oxlint/plugins';
import type { Context, ESTree, Options, Variable } from '@oxlint/plugins';

import {
  CUMULO_CSS_RUNTIME_SOURCE,
  CUMULO_CSS_SOURCE,
  createCumuloCssImports,
  getMatchedCumuloCssApi,
  getStaticMemberPropertyName,
  isInsideRewritableStyleCall,
  isInsideTypePosition,
  recordCumuloCssImport,
  unwrapExpressionDown,
  unwrapExpressionUp,
} from '../utils/ast.js';
import type { CumuloCssImports } from '../utils/ast.js';

const CREATE_THEME_CONTRACT_API: ReadonlySet<string> = new Set(['createThemeContract']);

const KNOWN_CONTRACT_EXPORTS: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ['@cumulo/core', new Set(['vars'])],
  ['@cumulo/core/contract', new Set(['vars'])],
]);

const VALUE_DEF_TYPES: ReadonlySet<string> = new Set([
  'Variable',
  'Parameter',
  'FunctionName',
  'ClassName',
  'CatchClause',
]);

interface ContractSource {
  source: RegExp;
  names: ReadonlySet<string>;
}

function parseContractSources(options: Readonly<Options>): readonly ContractSource[] {
  const first = options[0];
  if (typeof first !== 'object' || first === null || Array.isArray(first)) {
    return [];
  }
  const rawSources = first.contractSources;
  if (!Array.isArray(rawSources)) {
    return [];
  }
  const sources: ContractSource[] = [];
  for (const item of rawSources) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      continue;
    }
    if (typeof item.source !== 'string' || item.source.length === 0) {
      continue;
    }
    let pattern: RegExp;
    try {
      pattern = new RegExp(item.source);
    } catch {
      continue;
    }
    const names = new Set<string>();
    if (Array.isArray(item.names)) {
      for (const name of item.names) {
        if (typeof name === 'string' && name.length > 0) {
          names.add(name);
        }
      }
    }
    if (names.size === 0) {
      names.add('vars');
    }
    sources.push({ source: pattern, names });
  }
  return sources;
}

function isMatchedContractImport(
  source: string,
  importedName: string,
  contractSources: readonly ContractSource[],
): boolean {
  if (KNOWN_CONTRACT_EXPORTS.get(source)?.has(importedName)) {
    return true;
  }
  return contractSources.some(
    (entry) => entry.names.has(importedName) && entry.source.test(source),
  );
}

function isAssignVarsCallArgument(
  node: ESTree.Node,
  assignVarsLocals: ReadonlySet<string>,
  cssImports: CumuloCssImports,
): boolean {
  const parent = unwrapExpressionUp(node).parent;
  if (parent === null || parent.type !== 'CallExpression') {
    return false;
  }
  const { callee } = parent;
  if (callee.type === 'Identifier') {
    return assignVarsLocals.has(callee.name);
  }
  if (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.object.type === 'Identifier' &&
    callee.property.type === 'Identifier'
  ) {
    return (
      cssImports.namespaceLocals.has(callee.object.name) && callee.property.name === 'assignVars'
    );
  }
  return false;
}

interface MemberChainResult {
  outermost: ESTree.Node;
  dynamicNode: ESTree.MemberExpression | null;
  invalidDollarSetNode: ESTree.MemberExpression | null;
  isValidDollarSetCall: boolean;
}

function inspectMemberChain(root: ESTree.Node): MemberChainResult {
  let current = unwrapExpressionUp(root);
  let dynamicNode: ESTree.MemberExpression | null = null;
  let dollarSetNode: ESTree.MemberExpression | null = null;
  let hasSegmentAfterDollarSet = false;

  for (;;) {
    const parent = current.parent;
    if (parent === null || parent.type !== 'MemberExpression' || parent.object !== current) {
      break;
    }

    const key = getStaticMemberPropertyName(parent);

    if (dollarSetNode !== null) {
      hasSegmentAfterDollarSet = true;
    }

    if (key === undefined) {
      dynamicNode ??= parent;
    } else if (key === '$set' && dollarSetNode === null) {
      dollarSetNode = parent;
    }

    current = unwrapExpressionUp(parent);
  }

  if (dynamicNode !== null) {
    return {
      outermost: current,
      dynamicNode,
      invalidDollarSetNode: null,
      isValidDollarSetCall: false,
    };
  }

  if (dollarSetNode !== null) {
    const wrapped = unwrapExpressionUp(dollarSetNode);
    const callParent = wrapped.parent;
    const isCalled =
      !hasSegmentAfterDollarSet &&
      callParent !== null &&
      callParent.type === 'CallExpression' &&
      callParent.callee === wrapped;

    return {
      outermost: current,
      dynamicNode: null,
      invalidDollarSetNode: isCalled ? null : dollarSetNode,
      isValidDollarSetCall: isCalled,
    };
  }

  return {
    outermost: current,
    dynamicNode: null,
    invalidDollarSetNode: null,
    isValidDollarSetCall: false,
  };
}

export const noDynamicVarsRule = defineRule({
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require static property access on Cumulo theme contracts so values can be inlined at build time instead of bundling the full contract.',
      recommended: true,
    },
    schema: [
      {
        type: 'object',
        description: 'Configuration options for `cumulo/no-dynamic-vars`.',
        properties: {
          contractSources: {
            type: 'array',
            description:
              'Additional module specifiers whose exports should be checked as Cumulo theme contracts, in addition to `@cumulo/core`, `@cumulo/core/contract`, and local `createThemeContract()` calls. Example: `[{ "source": "^\\\\./theme/vars(\\\\.js)?$", "names": ["vars"] }]`.',
            items: {
              type: 'object',
              description:
                'A module specifier pattern and optional list of exported contract names.',
              properties: {
                source: {
                  type: 'string',
                  description:
                    'Regular expression matched against the import module specifier (for example, `"^@myorg/theme$"` or `"^\\\\./theme/vars(\\\\.js)?$"`).',
                },
                names: {
                  type: 'array',
                  description:
                    'Exported binding names from `source` to treat as theme contracts. Use `"default"` for default exports. Defaults to `["vars"]` when omitted.',
                  items: { type: 'string' },
                },
              },
              required: ['source'],
              additionalProperties: false,
            },
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      dynamicVarsAccess:
        'Dynamic access on "{{name}}" prevents build-time inlining and keeps the full theme contract in the client bundle. Access static paths directly or map keys to static tokens (for example, `{ sm: {{name}}.breakpoint.sm }`).',
      nonMemberVarsRef:
        'Passing or reading "{{name}}" as a runtime value prevents build-time inlining and keeps the full theme contract in the client bundle. Read static token paths directly (for example, `{{name}}.spacing.md`) or use `{{name}}.$set(...)` / `assignVars({{name}}, ...)`.',
      shadowedVars:
        'Local binding "{{name}}" shadows the imported theme contract and disables build-time inlining for "{{name}}" across this file. Rename this local binding.',
    },
  },
  createOnce(context) {
    let sourceCode: Context['sourceCode'];
    let cssImports: CumuloCssImports;
    let contractSources: readonly ContractSource[];

    const assignVarsLocals = new Set<string>();
    const importedContracts = new Set<Variable>();
    const localContracts = new Set<Variable>();
    const namespaceImports = new Map<Variable, string>();

    function checkReference(root: ESTree.Node, name: string): void {
      if (root.parent?.type === 'ExportSpecifier') {
        return;
      }
      if (isInsideRewritableStyleCall(root, cssImports)) {
        return;
      }

      const { outermost, dynamicNode, invalidDollarSetNode, isValidDollarSetCall } =
        inspectMemberChain(root);
      if (isValidDollarSetCall) {
        return;
      }
      if (dynamicNode !== null) {
        context.report({ node: dynamicNode, messageId: 'dynamicVarsAccess', data: { name } });
        return;
      }
      if (invalidDollarSetNode !== null) {
        context.report({
          node: invalidDollarSetNode,
          messageId: 'nonMemberVarsRef',
          data: { name },
        });
        return;
      }
      if (
        outermost === unwrapExpressionUp(root) &&
        !isAssignVarsCallArgument(root, assignVarsLocals, cssImports)
      ) {
        context.report({ node: root, messageId: 'nonMemberVarsRef', data: { name } });
      }
    }

    return {
      before() {
        sourceCode = context.sourceCode;
        cssImports = createCumuloCssImports();
        contractSources = parseContractSources(context.options);
        assignVarsLocals.clear();
        importedContracts.clear();
        localContracts.clear();
        namespaceImports.clear();
      },

      ImportDeclaration(node) {
        recordCumuloCssImport(node, cssImports);

        if (node.importKind === 'type') {
          return;
        }
        const source = node.source.value;
        const isCssSource = source === CUMULO_CSS_SOURCE || source === CUMULO_CSS_RUNTIME_SOURCE;

        for (const spec of node.specifiers) {
          if (spec.type === 'ImportSpecifier' && spec.importKind === 'type') {
            continue;
          }

          if (spec.type === 'ImportNamespaceSpecifier') {
            if (isCssSource) {
              cssImports.namespaceLocals.add(spec.local.name);
            }
            const variable = sourceCode.getDeclaredVariables(spec)[0];
            if (variable) {
              namespaceImports.set(variable, source);
            }
            continue;
          }

          const importedName =
            spec.type === 'ImportDefaultSpecifier'
              ? 'default'
              : spec.imported.type === 'Identifier'
                ? spec.imported.name
                : spec.imported.value;

          if (isCssSource && importedName === 'assignVars') {
            assignVarsLocals.add(spec.local.name);
            continue;
          }

          if (isMatchedContractImport(source, importedName, contractSources)) {
            const variable = sourceCode.getDeclaredVariables(spec)[0];
            if (variable) {
              importedContracts.add(variable);
            }
          }
        }
      },

      VariableDeclarator(node) {
        if (node.init === null) {
          return;
        }
        const init = unwrapExpressionDown(node.init);
        if (
          init.type === 'CallExpression' &&
          getMatchedCumuloCssApi(init, cssImports, CREATE_THEME_CONTRACT_API) !== undefined
        ) {
          for (const variable of sourceCode.getDeclaredVariables(node)) {
            localContracts.add(variable);
          }
        }
      },

      'Program:exit'() {
        for (const variable of [...importedContracts, ...localContracts]) {
          for (const ref of variable.references) {
            if (!ref.init && !isInsideTypePosition(ref.identifier)) {
              checkReference(ref.identifier, variable.name);
            }
          }
        }

        for (const [variable, source] of namespaceImports) {
          for (const ref of variable.references) {
            if (ref.init || isInsideTypePosition(ref.identifier)) {
              continue;
            }
            const unwrapped = unwrapExpressionUp(ref.identifier);
            const member = unwrapped.parent;
            if (
              member === null ||
              member.type !== 'MemberExpression' ||
              member.object !== unwrapped
            ) {
              continue;
            }
            const exportName = getStaticMemberPropertyName(member);
            if (
              typeof exportName === 'string' &&
              isMatchedContractImport(source, exportName, contractSources)
            ) {
              checkReference(member, `${variable.name}.${exportName}`);
            }
          }
        }

        if (importedContracts.size === 0) {
          return;
        }

        const importedNames = new Set<string>();
        for (const variable of importedContracts) {
          importedNames.add(variable.name);
        }

        for (const scope of sourceCode.scopeManager.scopes) {
          for (const variable of scope.variables) {
            if (!importedNames.has(variable.name) || importedContracts.has(variable)) {
              continue;
            }
            for (const def of variable.defs) {
              if (!VALUE_DEF_TYPES.has(def.type) || isInsideTypePosition(def.name)) {
                continue;
              }
              context.report({
                node: def.name,
                messageId: 'shadowedVars',
                data: { name: variable.name },
              });
            }
          }
        }
      },
    };
  },
});

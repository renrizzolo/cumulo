import { parseSync } from 'oxc-parser';

interface AstNode {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isAstNode(value: unknown): value is AstNode {
  return (
    isRecord(value) &&
    typeof value.type === 'string' &&
    typeof value.start === 'number' &&
    typeof value.end === 'number'
  );
}

/**
 * Checks whether an AST expression is statically side-effect-free (cannot invoke
 * `@cumulo/css` APIs or mutate external state during module evaluation).
 */
function isPureExpression(node: unknown): boolean {
  if (!isAstNode(node)) {
    return true;
  }

  switch (node.type) {
    case 'Literal':
    case 'Identifier':
    case 'ThisExpression':
    case 'FunctionExpression':
    case 'ArrowFunctionExpression':
    case 'ClassExpression':
      return true;

    case 'ParenthesizedExpression':
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
    case 'TSTypeAssertion':
      return isPureExpression(node.expression);

    case 'UnaryExpression':
      return node.operator !== 'delete' && isPureExpression(node.argument);

    case 'BinaryExpression':
    case 'LogicalExpression':
      return isPureExpression(node.left) && isPureExpression(node.right);

    case 'ConditionalExpression':
      return (
        isPureExpression(node.test) &&
        isPureExpression(node.consequent) &&
        isPureExpression(node.alternate)
      );

    case 'TemplateLiteral':
      return Array.isArray(node.expressions) && node.expressions.every(isPureExpression);

    case 'ArrayExpression':
      return (
        Array.isArray(node.elements) &&
        node.elements.every((el) => {
          if (!el) return true;
          if (isAstNode(el) && el.type === 'SpreadElement') {
            return isPureExpression(el.argument);
          }
          return isPureExpression(el);
        })
      );

    case 'ObjectExpression':
      return (
        Array.isArray(node.properties) &&
        node.properties.every((prop) => {
          if (!isAstNode(prop)) return true;
          if (prop.type === 'SpreadElement') {
            return isPureExpression(prop.argument);
          }
          if (prop.type === 'Property') {
            const keyPure = prop.computed === true ? isPureExpression(prop.key) : true;
            return keyPure && isPureExpression(prop.value);
          }
          return false;
        })
      );

    case 'MemberExpression':
      return (
        isPureExpression(node.object) &&
        (node.computed === true ? isPureExpression(node.property) : true)
      );

    default:
      return false;
  }
}

function collectPatternBindings(node: unknown, out: Set<string>): void {
  if (!isAstNode(node)) {
    return;
  }

  switch (node.type) {
    case 'Identifier':
      if (typeof node.name === 'string') {
        out.add(node.name);
      }
      return;
    case 'ObjectPattern':
      if (Array.isArray(node.properties)) {
        for (const prop of node.properties) {
          if (isAstNode(prop)) {
            if (prop.type === 'RestElement') {
              collectPatternBindings(prop.argument, out);
            } else if (prop.type === 'Property') {
              collectPatternBindings(prop.value, out);
            }
          }
        }
      }
      return;
    case 'ArrayPattern':
      if (Array.isArray(node.elements)) {
        for (const el of node.elements) {
          collectPatternBindings(el, out);
        }
      }
      return;
    case 'AssignmentPattern':
      collectPatternBindings(node.left, out);
      return;
    case 'RestElement':
      collectPatternBindings(node.argument, out);
      return;
    default:
      return;
  }
}

function collectReferencedIdentifiers(node: unknown, out: Set<string>): void {
  if (!node || typeof node !== 'object') {
    return;
  }

  if (Array.isArray(node)) {
    for (const item of node) {
      collectReferencedIdentifiers(item, out);
    }
    return;
  }

  if (!isAstNode(node)) {
    return;
  }

  // Skip TypeScript type-only AST subtrees so type references do not retain value imports.
  if (
    node.type.startsWith('TS') &&
    !node.type.endsWith('Expression') &&
    node.type !== 'TSTypeAssertion'
  ) {
    return;
  }

  if (node.type === 'Identifier' || node.type === 'JSXIdentifier') {
    if (typeof node.name === 'string') {
      out.add(node.name);
    }
    return;
  }

  if (node.type === 'MemberExpression') {
    collectReferencedIdentifiers(node.object, out);
    if (node.computed === true) {
      collectReferencedIdentifiers(node.property, out);
    }
    return;
  }

  if (node.type === 'Property') {
    if (node.computed === true) {
      collectReferencedIdentifiers(node.key, out);
    }
    collectReferencedIdentifiers(node.value, out);
    return;
  }

  for (const [key, value] of Object.entries(node)) {
    if (
      key === 'type' ||
      key === 'start' ||
      key === 'end' ||
      key === 'typeAnnotation' ||
      key === 'returnType' ||
      key === 'typeParameters' ||
      key === 'typeArguments'
    ) {
      continue;
    }
    collectReferencedIdentifiers(value, out);
  }
}

interface StatementInfo {
  index: number;
  start: number;
  end: number;
  kind: 'import' | 'lazy' | 'seed' | 'drop';
  declared: Set<string>;
  referenced: Set<string>;
}

function unwrapExportDeclaration(stmt: AstNode): {
  inner: AstNode | null;
  isExport: boolean;
} {
  if (stmt.type === 'ExportNamedDeclaration') {
    if (stmt.exportKind === 'type') {
      return { inner: null, isExport: true };
    }
    if (isAstNode(stmt.declaration)) {
      return { inner: stmt.declaration, isExport: true };
    }
    return { inner: null, isExport: true };
  }

  if (stmt.type === 'ExportDefaultDeclaration') {
    if (isAstNode(stmt.declaration)) {
      return { inner: stmt.declaration, isExport: true };
    }
    return { inner: null, isExport: true };
  }

  if (stmt.type === 'ExportAllDeclaration') {
    return { inner: null, isExport: true };
  }

  return { inner: stmt, isExport: false };
}

function classifyStatement(stmt: AstNode, index: number): StatementInfo {
  const declared = new Set<string>();
  const referenced = new Set<string>();

  if (stmt.type === 'ImportDeclaration') {
    if (stmt.importKind === 'type') {
      return { index, start: stmt.start, end: stmt.end, kind: 'drop', declared, referenced };
    }

    const specifiers = Array.isArray(stmt.specifiers) ? stmt.specifiers : [];
    // Keep bare side-effect imports (e.g. `import './setup'`); CSS imports are already stripped.
    if (specifiers.length === 0) {
      return { index, start: stmt.start, end: stmt.end, kind: 'seed', declared, referenced };
    }

    for (const spec of specifiers) {
      if (isAstNode(spec) && spec.importKind !== 'type' && isAstNode(spec.local)) {
        if (typeof spec.local.name === 'string') {
          declared.add(spec.local.name);
        }
      }
    }

    return {
      index,
      start: stmt.start,
      end: stmt.end,
      kind: declared.size > 0 ? 'import' : 'drop',
      declared,
      referenced,
    };
  }

  if (
    stmt.type === 'TSInterfaceDeclaration' ||
    stmt.type === 'TSTypeAliasDeclaration' ||
    (stmt.type === 'TSModuleDeclaration' && stmt.declare === true) ||
    stmt.type === 'EmptyStatement'
  ) {
    return { index, start: stmt.start, end: stmt.end, kind: 'drop', declared, referenced };
  }

  // Bare `export { ... }` / `export * from '...'` cannot execute style calls on their own
  // unless they are re-exporting from another module with side effects; drop local re-exports
  // so unreferenced components aren't retained.
  if (stmt.type === 'ExportNamedDeclaration' && !stmt.declaration) {
    return { index, start: stmt.start, end: stmt.end, kind: 'drop', declared, referenced };
  }
  if (stmt.type === 'ExportAllDeclaration') {
    return { index, start: stmt.start, end: stmt.end, kind: 'drop', declared, referenced };
  }

  const { inner } = unwrapExportDeclaration(stmt);
  if (!inner) {
    return { index, start: stmt.start, end: stmt.end, kind: 'drop', declared, referenced };
  }

  if (inner.type === 'FunctionDeclaration' || inner.type === 'ClassDeclaration') {
    if (isAstNode(inner.id) && typeof inner.id.name === 'string') {
      declared.add(inner.id.name);
    }
    collectReferencedIdentifiers(inner, referenced);
    return { index, start: stmt.start, end: stmt.end, kind: 'lazy', declared, referenced };
  }

  if (inner.type === 'VariableDeclaration' && Array.isArray(inner.declarations)) {
    let allPure = true;
    for (const decl of inner.declarations) {
      if (!isAstNode(decl)) continue;
      collectPatternBindings(decl.id, declared);
      if (decl.init && !isPureExpression(decl.init)) {
        allPure = false;
      }
      collectReferencedIdentifiers(decl.init, referenced);
    }

    return {
      index,
      start: stmt.start,
      end: stmt.end,
      kind: allPure ? 'lazy' : 'seed',
      declared,
      referenced,
    };
  }

  // `export default <expr>` where `<expr>` is a pure identifier/function/class can be dropped.
  if (stmt.type === 'ExportDefaultDeclaration' && isPureExpression(inner)) {
    return { index, start: stmt.start, end: stmt.end, kind: 'drop', declared, referenced };
  }

  collectReferencedIdentifiers(inner, referenced);
  return { index, start: stmt.start, end: stmt.end, kind: 'seed', declared, referenced };
}

/**
 * Prunes unreferenced top-level functions, pure declarations, and imports that are not
 * transitively needed by any executable top-level statement (e.g. `style()`, `recipe()`,
 * `createTheme()`, or `globalThis.__cumuloRecord(...)` calls).
 *
 * This prevents Jiti from loading heavy runtime-only dependencies (such as `shiki`,
 * `oxfmt`, or dozens of child React components) when extracting static CSS from a
 * component module.
 *
 * Returns `null` if nothing can be pruned or if parsing fails.
 */
export function pruneSourceForEval(source: string, filePath: string): string | null {
  let parsed: ReturnType<typeof parseSync>;
  try {
    parsed = parseSync(filePath, source);
  } catch {
    return null;
  }

  if (parsed.errors.length > 0 || !isAstNode(parsed.program)) {
    return null;
  }

  const body = Array.isArray(parsed.program.body) ? parsed.program.body : [];
  if (body.length === 0) {
    return null;
  }

  const statements: StatementInfo[] = [];
  for (let i = 0; i < body.length; i++) {
    const stmt = body[i];
    if (isAstNode(stmt)) {
      statements.push(classifyStatement(stmt, i));
    }
  }

  const declToStmts = new Map<string, number[]>();
  for (const info of statements) {
    if (info.kind === 'import' || info.kind === 'lazy') {
      for (const name of info.declared) {
        const list = declToStmts.get(name);
        if (list) {
          list.push(info.index);
        } else {
          declToStmts.set(name, [info.index]);
        }
      }
    }
  }

  const kept = new Set<number>();
  const queue: number[] = [];

  for (const info of statements) {
    if (info.kind === 'seed') {
      kept.add(info.index);
      queue.push(info.index);
    }
  }

  while (queue.length > 0) {
    const idx = queue.pop();
    if (idx === undefined) continue;
    const info = statements[idx];
    if (!info) continue;

    for (const refName of info.referenced) {
      const providers = declToStmts.get(refName);
      if (!providers) continue;
      for (const providerIdx of providers) {
        if (!kept.has(providerIdx)) {
          kept.add(providerIdx);
          queue.push(providerIdx);
        }
      }
    }
  }

  // Nothing pruned — skip string slicing.
  if (kept.size === statements.length) {
    return null;
  }

  const chunks: string[] = [];
  for (const info of statements) {
    if (kept.has(info.index)) {
      chunks.push(source.slice(info.start, info.end));
    }
  }

  return chunks.join('\n');
}

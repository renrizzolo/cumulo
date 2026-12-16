import { serializeProps } from '@json-render/codegen';

/** A raw JS expression printed as `{expr}` (e.g. `style={{ position: 'relative' }}`). */
export interface JsxRaw {
  raw: string;
}

/** A JSX element used as an attribute value, printed inline `{<X />}` or as an indented block. */
export interface JsxAttr {
  jsx: JsxChild;
  block: boolean;
}

export interface JsxComment {
  comment: string;
}

export interface JsxText {
  text: string;
}

export interface JsxNode {
  tag: string;
  attrs?: Record<string, unknown>;
  /**
   * `undefined` self-closes, a string prints inline text, an array prints indented child nodes.
   */
  children?: string | readonly JsxChild[];
  /** Print each attribute on its own line (only valid for self-closing tags). */
  multiline?: boolean;
}

export type JsxChild = JsxNode | JsxComment | JsxText;

export const raw = (expr: string): JsxRaw => ({ raw: expr });
export const jsxAttr = (node: JsxChild, block = false): JsxAttr => ({ jsx: node, block });
export const text = (value: string): JsxText => ({ text: value });

export function h(
  tag: string,
  attrs?: Record<string, unknown>,
  children?: string | readonly JsxChild[],
): JsxNode {
  return { tag, ...(attrs ? { attrs } : {}), ...(children !== undefined ? { children } : {}) };
}

function isRaw(value: unknown): value is JsxRaw {
  return typeof value === 'object' && value !== null && 'raw' in value;
}

function isJsxAttr(value: unknown): value is JsxAttr {
  return typeof value === 'object' && value !== null && 'jsx' in value && 'block' in value;
}

function isComment(node: JsxChild): node is JsxComment {
  return 'comment' in node;
}

function isText(node: JsxChild): node is JsxText {
  return 'text' in node;
}

const pad = (depth: number): string => '  '.repeat(depth);

function escapeText(value: string): string {
  return value.replace(/[{}<>]/g, (ch) => `{'${ch}'}`);
}

/** Serializes one attribute; `undefined`/`null` values are skipped. Returns `[]` when skipped. */
function attrLines(key: string, value: unknown, depth: number): string[] {
  if (value === undefined || value === null) return [];
  if (isRaw(value)) return [`${key}={${value.raw}}`];
  if (isJsxAttr(value)) {
    if (!value.block) return [`${key}={${printNode(value.jsx, 0)}}`];
    return [`${key}={`, printNode(value.jsx, depth + 1), `${pad(depth)}}`];
  }
  const serialized = serializeProps({ [key]: value }).replace(/=\{"([^"\\]*)"\}/g, '="$1"');
  return serialized ? [serialized] : [];
}

function printNode(node: JsxChild, depth: number): string {
  const indent = pad(depth);
  if (isComment(node)) return `${indent}{/* ${node.comment} */}`;
  if (isText(node)) return `${indent}${escapeText(node.text)}`;

  const entries = Object.entries(node.attrs ?? {});
  const { children } = node;

  if (node.multiline) {
    const lines = entries.flatMap(([key, value]) =>
      attrLines(key, value, depth + 1).map((line, idx) =>
        idx === 0 ? pad(depth + 1) + line : line,
      ),
    );
    if (lines.length > 0 && children === undefined) {
      return [`${indent}<${node.tag}`, ...lines, `${indent}/>`].join('\n');
    }
  }

  const attrs = entries.flatMap(([key, value]) => attrLines(key, value, depth)).join(' ');
  const open = `${indent}<${node.tag}${attrs ? ` ${attrs}` : ''}`;

  if (children === undefined) return `${open} />`;
  if (typeof children === 'string') {
    return `${open}>${escapeText(children)}</${node.tag}>`;
  }
  return [
    `${open}>`,
    ...children.map((child) => printNode(child, depth + 1)),
    `${indent}</${node.tag}>`,
  ].join('\n');
}

export function printJsx(node: JsxChild, depth = 0): string {
  return printNode(node, depth);
}

/** Collects the root identifier of every tag in the tree (`Field.Root` → `Field`). */
export function collectTagRoots(node: JsxChild, into: Set<string> = new Set()): Set<string> {
  if (isComment(node) || isText(node)) return into;
  into.add(node.tag.split('.')[0]);
  for (const value of Object.values(node.attrs ?? {})) {
    if (isJsxAttr(value)) collectTagRoots(value.jsx, into);
  }
  if (typeof node.children !== 'string') {
    for (const child of node.children ?? []) collectTagRoots(child, into);
  }
  return into;
}

import { cx } from '@cumulo/css';
import React from 'react';

import { mergeRefs, type PossibleRef } from './useMergeRefs.js';

export type RenderProp<Props extends object = Record<string, unknown>> =
  | keyof React.JSX.IntrinsicElements
  | React.ReactElement<Record<string, unknown>>
  | ((props: Props) => React.ReactElement);

export interface UseRenderOptions<Props extends object> {
  /**
   * Custom render prop: an intrinsic HTML tag name (e.g. `'span'`), a React element
   * whose props are merged with the trigger/primitive props, or a render function `(props) => ReactElement`.
   */
  render?: RenderProp<Props>;
  /**
   * Default render function used when `render` is not provided.
   */
  defaultRender: (props: Props) => React.ReactElement;
  /**
   * Props computed by the component to pass to the rendered element.
   */
  props: Props;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isEventHandlerKey(key: string): boolean {
  return key.length > 2 && key.startsWith('on') && key[2] === key[2].toUpperCase();
}

function isCallable(value: unknown): value is (...args: unknown[]) => unknown {
  return typeof value === 'function';
}

function isPossibleRef(value: unknown): value is PossibleRef<unknown> {
  if (value == null) return false;
  if (typeof value === 'function') return true;
  return typeof value === 'object' && 'current' in value;
}

function isStyleRecord(value: unknown): value is React.CSSProperties {
  return isRecord(value);
}

function hasRenderableChildren(value: unknown): boolean {
  if (value === null || value === undefined || typeof value === 'boolean') {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some(hasRenderableChildren);
  }
  return true;
}

/**
 * Combines two CSS `anchor-name` values into a deduplicated comma-separated list,
 * allowing multiple anchored overlays (e.g. a `Menu` and a `Tooltip`) to share one trigger.
 */
export function mergeAnchorNames(first?: string, second?: string): string | undefined {
  const names = [first, second]
    .flatMap((value) => (value && value !== 'none' ? value.split(',') : []))
    .map((name) => name.trim())
    .filter(Boolean);
  if (names.length === 0) return undefined;
  return Array.from(new Set(names)).join(', ');
}

function mergeEventHandlers(
  elementHandler: (...args: unknown[]) => unknown,
  baseHandler: (...args: unknown[]) => unknown,
): (...args: unknown[]) => void {
  return (...args: unknown[]): void => {
    elementHandler(...args);
    baseHandler(...args);
  };
}

/**
 * Merges component-supplied `baseProps` with explicit `elementProps` from a React element
 * passed to `render={<CustomElement />}`.
 *
 * - `className` strings are combined with `cx`.
 * - `style` objects are shallow-merged (element styles take precedence).
 * - Event handlers (`on*`) are chained (element handler runs first, then base handler).
 * - `ref` values are merged via `mergeRefs`.
 * - `children` from the element take precedence when defined.
 */
export function mergeRenderProps(
  baseProps: Record<string, unknown>,
  elementProps: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...baseProps };

  for (const [key, elementValue] of Object.entries(elementProps)) {
    if (elementValue === undefined) {
      continue;
    }

    if (key === 'children' && !hasRenderableChildren(elementValue)) {
      continue;
    }

    const baseValue = merged[key];

    if (key === 'className') {
      const baseClass = typeof baseValue === 'string' ? baseValue : undefined;
      const elementClass = typeof elementValue === 'string' ? elementValue : undefined;
      merged[key] = cx(baseClass, elementClass);
      continue;
    }

    if (key === 'style') {
      if (isStyleRecord(baseValue) && isStyleRecord(elementValue)) {
        const mergedAnchorName = mergeAnchorNames(baseValue.anchorName, elementValue.anchorName);
        merged[key] =
          mergedAnchorName !== undefined
            ? { ...baseValue, ...elementValue, anchorName: mergedAnchorName }
            : { ...baseValue, ...elementValue };
      } else {
        merged[key] = elementValue;
      }
      continue;
    }

    if (key === 'ref') {
      if (isPossibleRef(baseValue) && isPossibleRef(elementValue)) {
        merged[key] = mergeRefs(baseValue, elementValue);
      } else {
        merged[key] = elementValue;
      }
      continue;
    }

    if (isEventHandlerKey(key) && isCallable(baseValue) && isCallable(elementValue)) {
      merged[key] = mergeEventHandlers(elementValue, baseValue);
      continue;
    }

    merged[key] = elementValue;
  }

  return merged;
}

/**
 * Base UI-style polymorphic render hook.
 *
 * Supports four modes:
 * 1. No `render` prop: calls `defaultRender(props)`.
 * 2. String `render`: creates the intrinsic element (e.g. `'span'`, `'div'`) with `props`.
 * 3. Function `render`: calls `render(props)`.
 * 4. Element `render`: clones the element with merged `props` (className, style, refs, event handlers).
 */
export function useRender<Props extends object>({
  render,
  defaultRender,
  props,
}: UseRenderOptions<Props>): React.ReactElement {
  if (render === undefined) {
    return defaultRender(props);
  }

  if (typeof render === 'string') {
    return React.createElement(render, Object.fromEntries(Object.entries(props)));
  }

  if (typeof render === 'function') {
    return render(props);
  }

  if (React.isValidElement<Record<string, unknown>>(render)) {
    const baseRecord: Record<string, unknown> = Object.fromEntries(Object.entries(props));
    const elementRecord = isRecord(render.props) ? render.props : {};
    const merged = mergeRenderProps(baseRecord, elementRecord);
    return React.cloneElement(render, merged);
  }

  return defaultRender(props);
}

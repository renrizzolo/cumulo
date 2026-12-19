import { cx } from '@cumulo/css';
import React from 'react';

import { useMergeRefs, type PossibleRef } from './useMergeRefs.js';

export type RenderProp<Props extends object = Record<string, unknown>> =
  | keyof React.JSX.IntrinsicElements
  | React.ReactElement<Record<string, unknown>>
  | ((props: Props) => React.ReactElement);

export interface MergeRenderPropsOptions {
  /**
   * Controls invocation order when both the rendered element and component define an `on*` handler.
   * - `'element-first'` (default): element handler runs first, then base handler (allows triggers to inspect `event.defaultPrevented`).
   * - `'base-first'`: base handler runs first; if it calls `event.preventDefault()`, the element handler is skipped (used for disabled guards).
   */
  eventHandlerOrder?: 'element-first' | 'base-first';
  /**
   * Prop names for which the component-supplied value is authoritative: when a base prop with one
   * of these keys exists (even with an `undefined` value), the render element's value is ignored.
   * Used to protect accessibility semantics (e.g. `aria-expanded`, or `href` while disabled).
   */
  baseWins?: readonly string[];
}

export interface UseRenderOptions<Props extends object> extends MergeRenderPropsOptions {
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

function isPreventableEvent(value: unknown): value is { defaultPrevented: boolean } {
  return isRecord(value) && typeof value.defaultPrevented === 'boolean';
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
  if (value === null || value === undefined || typeof value === 'boolean' || value === '') {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some(hasRenderableChildren);
  }
  return true;
}

/**
 * Combines space-separated ARIA ID reference lists (`aria-describedby`, `aria-labelledby`)
 * into a deduplicated string.
 */
export function mergeIdRefs(...values: unknown[]): string | undefined {
  const ids = values
    .flatMap((value) => (typeof value === 'string' ? value.trim().split(/\s+/) : []))
    .filter(Boolean);
  if (ids.length === 0) return undefined;
  return Array.from(new Set(ids)).join(' ');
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
  order: 'element-first' | 'base-first',
): (...args: unknown[]) => void {
  if (order === 'base-first') {
    return (...args: unknown[]): void => {
      baseHandler(...args);
      if (isPreventableEvent(args[0]) && args[0].defaultPrevented) {
        return;
      }
      elementHandler(...args);
    };
  }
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
 * - `style` objects are shallow-merged (element styles take precedence, `anchorName` is combined).
 * - `aria-describedby` and `aria-labelledby` ID lists are concatenated and deduplicated.
 * - Event handlers (`on*`) are chained (element first by default; base first with `defaultPrevented` guard when `eventHandlerOrder: 'base-first'`).
 * - `ref` values are replaced by the element's ref; `useRender` merges both refs with a stable callback.
 * - Keys listed in `options.baseWins` keep the component-supplied value.
 * - `children` from the element take precedence when renderable.
 */
export function mergeRenderProps(
  baseProps: Record<string, unknown>,
  elementProps: Record<string, unknown>,
  options?: MergeRenderPropsOptions,
): Record<string, unknown> {
  const eventHandlerOrder = options?.eventHandlerOrder ?? 'element-first';
  const baseWins = options?.baseWins ?? [];
  const merged: Record<string, unknown> = { ...baseProps };

  for (const [key, elementValue] of Object.entries(elementProps)) {
    if (elementValue === undefined) {
      continue;
    }

    if (key === 'children' && !hasRenderableChildren(elementValue)) {
      continue;
    }

    if (baseWins.includes(key) && key in baseProps) {
      continue;
    }

    const baseValue = merged[key];

    if (key === 'className') {
      const baseClass = typeof baseValue === 'string' ? baseValue : undefined;
      const elementClass = typeof elementValue === 'string' ? elementValue : undefined;
      merged[key] = cx(baseClass, elementClass);
      continue;
    }

    if (key === 'aria-describedby' || key === 'aria-labelledby') {
      merged[key] = mergeIdRefs(baseValue, elementValue);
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

    if (isEventHandlerKey(key) && isCallable(baseValue) && isCallable(elementValue)) {
      merged[key] = mergeEventHandlers(elementValue, baseValue, eventHandlerOrder);
      continue;
    }

    merged[key] = elementValue;
  }

  return merged;
}

/**
 * Internal polymorphic render hook (Base UI style). Not part of the public API.
 *
 * Supports four modes:
 * 1. No `render` prop: calls `defaultRender(props)`.
 * 2. String `render`: creates the intrinsic element (e.g. `'span'`, `'div'`) with `props`.
 * 3. Function `render`: calls `render(props)`.
 * 4. Element `render`: clones the element with merged `props` (className, style, ARIA ID refs,
 *    refs, event handlers). The component's and the element's refs are combined with a stable
 *    callback so refs are not detached/reattached on every render.
 */
export function useRender<Props extends object>({
  render,
  defaultRender,
  props,
  eventHandlerOrder,
  baseWins,
}: UseRenderOptions<Props>): React.ReactElement {
  const baseRecord: Record<string, unknown> = Object.fromEntries(Object.entries(props));
  const elementRecord =
    React.isValidElement<Record<string, unknown>>(render) && isRecord(render.props)
      ? render.props
      : {};
  const baseRef = isPossibleRef(baseRecord.ref) ? baseRecord.ref : undefined;
  const elementRef = isPossibleRef(elementRecord.ref) ? elementRecord.ref : undefined;
  const mergedRef = useMergeRefs<unknown>(baseRef, elementRef);

  if (render === undefined) {
    return defaultRender(props);
  }

  if (typeof render === 'string') {
    return React.createElement(render, baseRecord);
  }

  if (typeof render === 'function') {
    return render(props);
  }

  if (React.isValidElement<Record<string, unknown>>(render)) {
    const merged = mergeRenderProps(baseRecord, elementRecord, { eventHandlerOrder, baseWins });
    if (baseRef || elementRef) {
      merged.ref = mergedRef;
    }
    return React.cloneElement(render, merged);
  }

  return defaultRender(props);
}

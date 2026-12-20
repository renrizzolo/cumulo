import { cx } from '@cumulo/css';
import React from 'react';

import { useMergeRefs, type PossibleRef } from './useMergeRefs.js';

/**
 * Props shape shared by base props and render-element props. Known keys are typed so they can be
 * merged without runtime guards; everything else is passed through untouched.
 */
interface MergeableProps {
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  ref?: PossibleRef<HTMLElement>;
  'aria-describedby'?: string;
  'aria-labelledby'?: string;
  [key: string]: unknown;
}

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

export interface UseRenderOptions<
  Props extends { ref?: PossibleRef<HTMLElement> },
> extends MergeRenderPropsOptions {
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

const EVENT_HANDLER_KEY = /^on[A-Z]/;

/**
 * Combines space-separated ARIA ID reference lists (`aria-describedby`, `aria-labelledby`)
 * into a deduplicated string.
 */
export function mergeIdRefs(...values: Array<string | undefined>): string | undefined {
  const ids = values.flatMap((value) => value?.trim().split(/\s+/) ?? []).filter(Boolean);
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
function mergeRenderProps(
  baseProps: MergeableProps,
  elementProps: MergeableProps,
  options?: MergeRenderPropsOptions,
): MergeableProps {
  const eventHandlerOrder = options?.eventHandlerOrder ?? 'element-first';
  const baseWins = options?.baseWins ?? [];
  const merged: MergeableProps = { ...baseProps };

  for (const [key, elementValue] of Object.entries(elementProps)) {
    if (elementValue === undefined) continue;
    if (baseWins.includes(key) && key in baseProps) continue;

    const baseValue = baseProps[key];

    switch (key) {
      case 'children': {
        const hasContent = React.Children.toArray(elementProps.children).some(
          (child) => child !== '',
        );
        if (hasContent) merged.children = elementProps.children;
        continue;
      }
      case 'className':
        merged.className = cx(baseProps.className, elementProps.className);
        continue;
      case 'aria-describedby':
      case 'aria-labelledby':
        merged[key] = mergeIdRefs(baseProps[key], elementProps[key]);
        continue;
      case 'style': {
        const anchorName = mergeAnchorNames(
          baseProps.style?.anchorName,
          elementProps.style?.anchorName,
        );
        merged.style = {
          ...baseProps.style,
          ...elementProps.style,
          ...(anchorName !== undefined ? { anchorName } : undefined),
        };
        continue;
      }
      default:
        break;
    }

    if (
      EVENT_HANDLER_KEY.test(key) &&
      typeof baseValue === 'function' &&
      typeof elementValue === 'function'
    ) {
      merged[key] = (...args: unknown[]): void => {
        const event: unknown = args[0];
        if (eventHandlerOrder === 'base-first') {
          baseValue(...args);
          const prevented =
            typeof event === 'object' &&
            event !== null &&
            'defaultPrevented' in event &&
            event.defaultPrevented === true;
          if (!prevented) elementValue(...args);
          return;
        }
        elementValue(...args);
        baseValue(...args);
      };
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
export function useRender<Props extends { ref?: PossibleRef<HTMLElement> }>({
  render,
  defaultRender,
  props,
  eventHandlerOrder,
  baseWins,
}: UseRenderOptions<Props>): React.ReactElement {
  const baseProps: MergeableProps = Object.fromEntries(Object.entries(props));
  const elementProps: MergeableProps = React.isValidElement<MergeableProps>(render)
    ? render.props
    : {};
  const mergedRef = useMergeRefs<HTMLElement>(baseProps.ref, elementProps.ref);

  if (render === undefined) {
    return defaultRender(props);
  }

  if (typeof render === 'string') {
    return React.createElement(render, baseProps);
  }

  if (typeof render === 'function') {
    return render(props);
  }

  const merged = mergeRenderProps(baseProps, elementProps, { eventHandlerOrder, baseWins });
  if (baseProps.ref || elementProps.ref) {
    merged.ref = mergedRef;
  }
  return React.cloneElement(render, merged);
}

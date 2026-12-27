import { useCallback, type Ref } from 'react';

export type PossibleRef<T> = Ref<T> | null | undefined;

type RefCleanup = () => void;

/**
 * Safely assigns a DOM element or component instance to a React 19 ref.
 * Supports callback refs (including cleanup return values), object refs, and null/undefined.
 */
export function assignRef<T>(ref: PossibleRef<T>, value: T | null): RefCleanup | void {
  if (ref == null) return;

  if (typeof ref === 'function') {
    const cleanup = ref(value);
    return typeof cleanup === 'function' ? cleanup : undefined;
  }

  if (typeof ref === 'object' && 'current' in ref) {
    ref.current = value;
  }
}

/**
 * Merges multiple React 19 refs into a single ref callback function.
 * If any callback ref returns a cleanup function, the merged ref returns a combined cleanup.
 */
export function mergeRefs<T>(...refs: PossibleRef<T>[]): (node: T | null) => RefCleanup | void {
  return (node: T | null): RefCleanup | void => {
    const cleanups: Array<RefCleanup | undefined> = [];
    let hasCleanup = false;
    for (const ref of refs) {
      const cleanup = assignRef(ref, node);
      if (typeof cleanup === 'function') {
        hasCleanup = true;
        cleanups.push(cleanup);
      } else {
        cleanups.push(undefined);
      }
    }
    if (hasCleanup && node !== null) {
      return (): void => {
        for (let i = 0; i < refs.length; i++) {
          const cleanup = cleanups[i];
          if (cleanup) {
            cleanup();
          } else {
            assignRef(refs[i], null);
          }
        }
      };
    }
  };
}

/**
 * React hook that merges multiple refs into a single memoized callback ref.
 *
 * @example
 * ```tsx
 * const internalRef = useRef<HTMLDivElement>(null);
 * const mergedRef = useMergeRefs(internalRef, forwardedRef);
 * return <div ref={mergedRef} />;
 * ```
 */
export function useMergeRefs<T>(...refs: PossibleRef<T>[]): (node: T | null) => RefCleanup | void {
  // oxlint-disable-next-line react-hooks/exhaustive-deps, react/use-memo
  return useCallback(mergeRefs(...refs), refs);
}

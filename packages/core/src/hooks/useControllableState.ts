'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export interface UseControllableStateOptions<T> {
  /** Controlled value. When defined, the hook delegates state storage to the caller. */
  value?: T;
  /** Initial value used when running in uncontrolled mode. */
  defaultValue: T;
  /** Called whenever the value changes. */
  onChange?: (value: T) => void;
}

/**
 * Manages a controlled or uncontrolled React state value with a single setter API.
 */
export function useControllableState<T>({
  value,
  defaultValue,
  onChange,
}: UseControllableStateOptions<T>): readonly [T, (next: T) => void] {
  const [internalValue, setInternalValue] = useState<T>(defaultValue);
  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;

  const currentValueRef = useRef(currentValue);
  const isControlledRef = useRef(isControlled);
  const onChangeRef = useRef(onChange);

  useIsomorphicLayoutEffect(() => {
    currentValueRef.current = currentValue;
    isControlledRef.current = isControlled;
    onChangeRef.current = onChange;
  }, [currentValue, isControlled, onChange]);

  const setValue = useCallback((next: T): void => {
    if (!Object.is(next, currentValueRef.current)) {
      if (!isControlledRef.current) {
        currentValueRef.current = next;
        setInternalValue(next);
      }
      onChangeRef.current?.(next);
    }
  }, []);

  return [currentValue, setValue] as const;
}

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useControllableState } from '../src/hooks/useControllableState.js';

describe('useControllableState', () => {
  it('manages internal state when uncontrolled and notifies onChange', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useControllableState({ defaultValue: false, onChange }));

    expect(result.current[0]).toBe(false);

    act(() => {
      result.current[1](true);
    });
    expect(result.current[0]).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(true);

    // Calling with the same value does not re-notify
    act(() => {
      result.current[1](true);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('delegates state updates to caller when controlled', () => {
    const onChange = vi.fn();
    const { result, rerender } = renderHook(
      ({ value }) => useControllableState({ value, defaultValue: 'a', onChange }),
      { initialProps: { value: 'a' } },
    );

    expect(result.current[0]).toBe('a');

    act(() => {
      result.current[1]('b');
    });
    expect(result.current[0]).toBe('a');
    expect(onChange).toHaveBeenCalledWith('b');

    rerender({ value: 'b' });
    expect(result.current[0]).toBe('b');
  });
});

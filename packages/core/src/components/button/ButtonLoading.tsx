'use client';

import React, { useCallback } from 'react';

import type { ElementProps } from '../../ElementProps.js';

export interface ButtonLoadingProps extends ElementProps<HTMLButtonElement> {
  loading: boolean;
}

/**
 * Internal client-only wrapper rendered by `Button` whenever the `loading` prop is passed so
 * toggling `loading` between `false` and `true` keeps the same `<button>` DOM node mounted
 * (preserving keyboard focus, refs, and transitions), while non-loading `Button` without a
 * `loading` prop remains a pure Server Component.
 */
export function ButtonLoading({
  loading,
  disabled,
  onClick,
  onKeyDown,
  onAuxClick,
  children,
  ref,
  ...props
}: ButtonLoadingProps): React.JSX.Element {
  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>): void => {
      if (loading) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onClick?.(event);
    },
    [loading, onClick],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>): void => {
      if (loading && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onKeyDown?.(event);
    },
    [loading, onKeyDown],
  );

  const handleAuxClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>): void => {
      if (loading) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      onAuxClick?.(event);
    },
    [loading, onAuxClick],
  );

  return (
    <button
      ref={ref}
      {...props}
      disabled={disabled}
      aria-disabled={loading && !disabled ? true : props['aria-disabled']}
      aria-busy={loading ? true : props['aria-busy']}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onAuxClick={handleAuxClick}
    >
      {children}
    </button>
  );
}

ButtonLoading.displayName = 'ButtonLoading';

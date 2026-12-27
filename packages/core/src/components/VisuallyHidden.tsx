import { cx, style } from '@cumulo/css';
import React from 'react';

import type { ElementProps } from '../ElementProps.js';

const visuallyHiddenBase = style(
  {
    position: 'absolute',
    width: '1px',
    height: '1px',
    padding: 0,
    margin: '-1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
    border: 0,
  },
  { prefix: 'sr-only', layer: 'utilities' },
);

const visuallyHiddenFocusable = style(
  {
    selectors: {
      '&:where(:not(:focus-within, :active))': {
        position: 'absolute',
        width: '1px',
        height: '1px',
        padding: 0,
        margin: '-1px',
        overflow: 'hidden',
        clipPath: 'inset(50%)',
        whiteSpace: 'nowrap',
        border: 0,
      },
    },
  },
  { prefix: 'sr-only-focusable', layer: 'utilities' },
);

export interface VisuallyHiddenProps extends ElementProps<HTMLSpanElement> {
  /**
   * When true, reveals the content visually while focused or active (useful for skip links).
   * @default false
   */
  focusable?: boolean;
}

/**
 * Visually hides content while keeping it accessible to screen readers and assistive technologies.
 */
export function VisuallyHidden({
  focusable = false,
  className,
  children,
  ref,
  ...props
}: VisuallyHiddenProps): React.ReactElement {
  return (
    <span
      {...props}
      ref={ref}
      className={cx(focusable ? visuallyHiddenFocusable : visuallyHiddenBase, className)}
    >
      {children}
    </span>
  );
}

VisuallyHidden.displayName = 'VisuallyHidden';

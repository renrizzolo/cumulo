'use client';

import { cx, recipe, style, type RecipeVariants } from '@cumulo/css';
import React, { useCallback, useState, type ReactNode, type ToggleEvent } from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';

const detailsRecipe = recipe(
  {
    layer: 'components',
    base: {
      width: '100%',
      boxSizing: 'border-box',
      fontFamily: vars.font.sans,
      color: vars.surface.fg,
      interpolateSize: 'allow-keywords',
      selectors: {
        '&::details-content': {
          blockSize: 0,
          opacity: 0,
          overflow: 'clip',
          transition: `block-size ${vars.duration.normal} ${vars.ease.default}, opacity ${vars.duration.fast} ${vars.ease.default}, content-visibility ${vars.duration.normal} ${vars.ease.default} allow-discrete`,
          '@media': {
            '(prefers-reduced-motion: reduce)': {
              transition: 'none',
            },
          },
        },
        '&[open]::details-content': {
          blockSize: 'auto',
          opacity: 1,
        },
      },
    },
    variants: {
      variant: {
        bordered: {
          border: `1px solid ${vars.surface.border}`,
          borderRadius: vars.radius.md,
          backgroundColor: vars.surface.bg.DEFAULT,
          overflow: 'hidden',
        },
        subtle: {
          backgroundColor: vars.surface.bg.x1,
          borderRadius: vars.radius.md,
          overflow: 'hidden',
        },
        ghost: {
          backgroundColor: 'transparent',
          borderBottom: `1px solid ${vars.surface.border}`,
          borderRadius: 0,
        },
      },
    },
    defaultVariants: {
      variant: 'bordered',
    },
  },
  'details',
);

const summaryRecipe = recipe(
  {
    layer: 'components',
    base: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: vars.spacing.sm,
      width: '100%',
      boxSizing: 'border-box',
      textAlign: 'left',
      cursor: 'pointer',
      listStyle: 'none',
      fontWeight: vars.font.weight.medium,
      lineHeight: vars.line.height.tight,
      color: vars.surface.fg,
      userSelect: 'none',
      transition: `background-color ${vars.duration.fast} ${vars.ease.default}, color ${vars.duration.fast} ${vars.ease.default}`,
      selectors: {
        '&::-webkit-details-marker': {
          display: 'none',
        },
        '&::marker': {
          content: '""',
          display: 'none',
        },
      },
      ':hover': {
        backgroundColor: vars.surface.secondary.DEFAULT,
      },
      ':focus-visible': {
        outline: `2px solid ${vars.primary.focus}`,
        outlineOffset: '-2px',
      },
    },
    variants: {
      variant: {
        bordered: {},
        subtle: {},
        ghost: {
          paddingInline: 0,
          borderRadius: vars.radius.control,
          ':hover': {
            backgroundColor: 'transparent',
            color: vars.primary.DEFAULT,
          },
        },
      },
      size: {
        sm: {
          padding: `${vars.spacing.xs} ${vars.spacing.sm}`,
          fontSize: vars.font.size.sm,
        },
        md: {
          padding: `${vars.spacing.sm} ${vars.spacing.md}`,
          fontSize: vars.font.size.base,
        },
        lg: {
          padding: `${vars.spacing.md} ${vars.spacing.lg}`,
          fontSize: vars.font.size.md,
        },
      },
    },
    defaultVariants: {
      variant: 'bordered',
      size: 'md',
    },
  },
  'details-summary',
);

const summaryLabelStyle = style(
  {
    flex: 1,
    minWidth: 0,
  },
  { layer: 'components' },
);

const summaryTrailingStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    gap: vars.spacing.xs,
    flexShrink: 0,
  },
  { layer: 'components' },
);

const caretStyle = style(
  {
    width: '16px',
    height: '16px',
    flexShrink: 0,
    color: vars.surface.muted,
    transition: `transform ${vars.duration.fast} ${vars.ease.default}, color ${vars.duration.fast} ${vars.ease.default}`,
    selectors: {
      'details[open] > summary &': {
        transform: 'rotate(90deg)',
        color: vars.surface.fg,
      },
    },
    '@media': {
      '(prefers-reduced-motion: reduce)': {
        transition: 'none',
      },
    },
  },
  { layer: 'components' },
);

const contentRecipe = recipe(
  {
    layer: 'components',
    base: {
      width: '100%',
      boxSizing: 'border-box',
    },
    variants: {
      variant: {
        bordered: {
          borderTop: `1px solid ${vars.surface.border}`,
        },
        subtle: {},
        ghost: {
          paddingInline: 0,
        },
      },
      size: {
        sm: {
          padding: vars.spacing.sm,
        },
        md: {
          padding: vars.spacing.md,
        },
        lg: {
          padding: vars.spacing.lg,
        },
      },
    },
    defaultVariants: {
      variant: 'bordered',
      size: 'md',
    },
  },
  'details-content',
);

export type DetailsVariants = RecipeVariants<typeof detailsRecipe>;
export type DetailsSummaryVariants = RecipeVariants<typeof summaryRecipe>;

export interface DetailsProps extends Omit<ElementProps<HTMLDetailsElement>, 'children'> {
  /**
   * Clickable header label rendered inside `<summary>`.
   */
  summary: ReactNode;
  /**
   * Optional trailing content (such as a badge or count) rendered before the disclosure caret.
   */
  trailing?: ReactNode;
  /**
   * Visual container style.
   * @default 'bordered'
   */
  variant?: DetailsVariants['variant'];
  /**
   * Padding and summary typography scale.
   * @default 'md'
   */
  size?: DetailsSummaryVariants['size'];
  /**
   * Initial open state when uncontrolled.
   * @default false
   */
  defaultOpen?: boolean;
  /**
   * Callback fired when the disclosure opens or closes.
   */
  onOpenChange?: (open: boolean) => void;
  /**
   * Collapsible body content.
   */
  children?: ReactNode;
}

/**
 * Native `<details>` / `<summary>` disclosure component with a left-aligned header,
 * rotating caret, smooth height transition, and native `name` exclusive-accordion support.
 */
export function Details({
  summary,
  trailing,
  variant = 'bordered',
  size = 'md',
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  onToggle,
  className,
  children,
  ref,
  ...props
}: DetailsProps): React.JSX.Element {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;

  const handleToggle = useCallback(
    (event: ToggleEvent<HTMLDetailsElement>) => {
      const nextOpen = event.currentTarget.open;
      if (!isControlled) {
        setUncontrolledOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
      onToggle?.(event);
    },
    [isControlled, onOpenChange, onToggle],
  );

  return (
    <details
      ref={ref}
      open={isOpen}
      onToggle={handleToggle}
      className={cx(detailsRecipe({ variant }), className)}
      {...props}
    >
      <summary className={summaryRecipe({ variant, size })}>
        <span className={summaryLabelStyle.className}>{summary}</span>
        {trailing ? <span className={summaryTrailingStyle.className}>{trailing}</span> : null}
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={caretStyle.className}
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </summary>
      <div className={contentRecipe({ variant, size })}>{children}</div>
    </details>
  );
}

Details.displayName = 'Details';

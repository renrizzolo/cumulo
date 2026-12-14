'use client';

import { cx, recipe, style, type RecipeVariants } from '@cumulo/css';
import React, { useCallback, useState, type ReactNode, type ToggleEvent } from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { renderIcon } from '../icons.js';
import { focusRing } from '../intents.js';
import { flexStyles, paddingStyles, radiusStyles } from '../layout.js';
import { HStack } from './Stack.js';
import { Text, type TextVariants } from './Text.js';

const detailsRecipe = recipe(
  {
    layer: 'components',
    extend: [radiusStyles, flexStyles],
    base: {
      width: '100%',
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
          borderWidth: vars.surface.stroke.width,
          borderStyle: 'solid',
          borderColor: vars.surface.border,
          backgroundColor: vars.surface.bg.DEFAULT,
          overflow: 'hidden',
        },
        subtle: {
          backgroundColor: vars.surface.bg.x1,
          overflow: 'hidden',
        },
        ghost: {
          backgroundColor: 'transparent',
          borderBottomWidth: vars.surface.stroke.width,
          borderBottomStyle: 'solid',
          borderBottomColor: vars.surface.border,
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
    extend: [focusRing],
    base: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: vars.spacing.sm,
      width: '100%',
      textAlign: 'left',
      cursor: 'pointer',
      listStyle: 'none',
      userSelect: 'none',
      outlineOffset: '-2px',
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
    },
    variants: {
      size: {
        sm: {
          paddingBlock: vars.spacing.xs,
        },
        md: {
          paddingBlock: vars.spacing.sm,
        },
        lg: {
          paddingBlock: vars.spacing.md,
        },
      },
      inlinePadding: {
        sm: {
          paddingInline: vars.spacing.sm,
        },
        md: {
          paddingInline: vars.spacing.md,
        },
        lg: {
          paddingInline: vars.spacing.lg,
        },
      },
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

const caretStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '1em',
    height: '1em',
    flexShrink: 0,
    color: vars.surface.muted,
    transition: `transform ${vars.duration.fast} ${vars.ease.default}, color ${vars.duration.fast} ${vars.ease.default}`,
    selectors: {
      'details[open] > summary &': {
        transform: 'rotate(90deg)',
        color: vars.surface.fg,
      },
      '& > svg': {
        width: '100%',
        height: '100%',
        display: 'block',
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

function DefaultChevronRightIcon(): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

const contentRecipe = recipe(
  {
    layer: 'components',
    extend: [paddingStyles],
    base: {
      width: '100%',
    },
    variants: {
      paddingBlock: {
        sm: { paddingBlock: vars.spacing.sm },
        md: { paddingBlock: vars.spacing.md },
        lg: { paddingBlock: vars.spacing.lg },
      },
      variant: {
        bordered: {
          borderTopWidth: vars.surface.stroke.width,
          borderTopStyle: 'solid',
          borderTopColor: vars.surface.border,
        },
        subtle: {},
        ghost: {
          paddingInline: 0,
        },
      },
    },
    defaultVariants: {
      variant: 'bordered',
    },
  },
  'details-content',
);

const SUMMARY_TEXT_SIZE: Record<
  NonNullable<DetailsSummaryVariants['size']>,
  TextVariants['size']
> = {
  sm: 'sm',
  md: 'base',
  lg: 'md',
};

export type DetailsVariants = RecipeVariants<typeof detailsRecipe>;
export type DetailsSummaryVariants = RecipeVariants<typeof summaryRecipe>;

export interface DetailsProps extends Omit<ElementProps<HTMLDetailsElement>, 'children'> {
  /**
   * Clickable header label rendered inside `<summary>`.
   * Plain strings render inside `<Text as="span" type="label" weight="medium">`;
   * pass a `<Text>` element directly for custom typography.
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
   * Border radius override (defaults to `'none'` for `'ghost'`, `'md'` otherwise).
   */
  radius?: DetailsVariants['radius'];
  /**
   * Flex distribution variant.
   */
  flex?: DetailsVariants['flex'];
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
  radius,
  flex,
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

  const resolvedRadius = radius ?? (variant === 'ghost' ? 'none' : 'md');

  return (
    <details
      ref={ref}
      open={isOpen}
      onToggle={handleToggle}
      className={cx(detailsRecipe({ variant, radius: resolvedRadius, flex }), className)}
      {...props}
    >
      <summary
        className={summaryRecipe({
          variant,
          size,
          inlinePadding: variant === 'ghost' ? undefined : size,
        })}
      >
        {typeof summary === 'string' ? (
          <Text
            as="span"
            type="label"
            weight="medium"
            size={SUMMARY_TEXT_SIZE[size]}
            className={summaryLabelStyle.className}
          >
            {summary}
          </Text>
        ) : (
          <span className={summaryLabelStyle.className}>{summary}</span>
        )}
        {trailing ? (
          <HStack as="span" align="center" gap="xs" flex="none">
            {trailing}
          </HStack>
        ) : null}
        <span aria-hidden="true" className={caretStyle.className}>
          {renderIcon('chevronRight', DefaultChevronRightIcon)}
        </span>
      </summary>
      <div
        className={contentRecipe({
          variant,
          padding: variant === 'ghost' ? undefined : size,
          paddingBlock: variant === 'ghost' ? size : undefined,
        })}
      >
        {children}
      </div>
    </details>
  );
}

Details.displayName = 'Details';

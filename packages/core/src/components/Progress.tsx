import { keyframes, recipe, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { FORCED_COLORS_MEDIA, forcedColors, forcedColorsPresets } from '../forcedColors.js';

const indeterminateKeyframes = keyframes({
  '0%': {
    transform: 'translateX(-100%)',
  },
  '100%': {
    transform: 'translateX(250%)',
  },
});

const progressTrackRecipe = recipe(
  {
    layer: 'components',
    base: {
      position: 'relative',
      width: '100%',
      overflow: 'hidden',
      borderRadius: vars.radius.full,
      backgroundColor: vars.surface.secondary.DEFAULT,
      ...forcedColors(forcedColorsPresets.trackBorder),
    },
    variants: {
      size: {
        xs: {
          height: vars.spacing['2xs'],
        },
        sm: {
          height: `calc(${vars.spacing['2xs']} + ${vars.spacing['3xs']})`,
        },
        md: {
          height: vars.spacing.xs,
        },
        lg: {
          height: vars.spacing.sm,
        },
      },
    },
    defaultVariants: {
      size: 'md',
    },
  },
  'progress',
);

const progressIndicatorRecipe = recipe(
  {
    layer: 'components',
    base: {
      display: 'block',
      height: '100%',
      borderRadius: vars.radius.full,
      transition: `width ${vars.duration.normal} ${vars.ease.default}`,
      '@media': {
        '(prefers-reduced-motion: reduce)': {
          transition: 'none',
        },
        [FORCED_COLORS_MEDIA]: forcedColorsPresets.highlightFill,
      },
    },
    variants: {
      intent: {
        primary: {
          backgroundColor: vars.primary.DEFAULT,
        },
        success: {
          backgroundColor: vars.success.bg,
        },
        warning: {
          backgroundColor: vars.warning.bg,
        },
        error: {
          backgroundColor: vars.error.bg,
        },
        info: {
          backgroundColor: vars.info.bg,
        },
      },
      indeterminate: {
        true: {
          width: '40%',
          animation: `${indeterminateKeyframes.name} 1.4s ${vars.ease.default} infinite`,
          willChange: 'transform',
          '@media': {
            '(prefers-reduced-motion: reduce)': {
              animation: 'none',
              width: '100%',
              opacity: 0.45,
              transform: 'none',
            },
          },
        },
        false: {},
      },
    },
    defaultVariants: {
      intent: 'primary',
      indeterminate: false,
    },
  },
  'progress-indicator',
);

export type ProgressVariants = RecipeVariants<typeof progressTrackRecipe>;
export type ProgressIndicatorVariants = RecipeVariants<typeof progressIndicatorRecipe>;

export interface ProgressProps extends Omit<ElementProps<HTMLDivElement>, 'role'> {
  /** Current progress value. Omit or pass `null` for an indeterminate loading state. */
  value?: number | null;
  /** Maximum value representing 100% completion. @default 100 */
  max?: number;
  /** Track height scale. @default 'md' */
  size?: ProgressVariants['size'];
  /** Semantic fill color intent. @default 'primary' */
  intent?: ProgressIndicatorVariants['intent'];
  /** Accessible label when no external `aria-labelledby` is attached. */
  label?: string;
  /** Human-readable value text for screen readers (`aria-valuetext`). */
  valueText?: string;
}

export function Progress({
  value,
  max = 100,
  size = 'md',
  intent = 'primary',
  label,
  valueText,
  'aria-label': ariaLabel,
  className,
  ref,
  ...props
}: ProgressProps): React.JSX.Element {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  const isIndeterminate = value === undefined || value === null || Number.isNaN(value);
  const clamped = isIndeterminate ? 0 : Math.min(Math.max(value, 0), safeMax);
  const percentage = (clamped / safeMax) * 100;
  const state = isIndeterminate ? 'indeterminate' : clamped >= safeMax ? 'complete' : 'loading';

  const trackClasses = progressTrackRecipe({ size });
  const indicatorClasses = progressIndicatorRecipe({
    intent,
    indeterminate: isIndeterminate,
  });

  return (
    <div
      ref={ref}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={isIndeterminate ? undefined : clamped}
      aria-valuetext={valueText}
      aria-label={ariaLabel ?? label}
      data-state={state}
      className={cx(trackClasses, className)}
      {...props}
    >
      <span
        aria-hidden="true"
        data-progress-indicator=""
        className={indicatorClasses}
        style={isIndeterminate ? undefined : { width: `${percentage}%` }}
      />
    </div>
  );
}

Progress.displayName = 'Progress';

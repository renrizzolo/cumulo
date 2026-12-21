import { recipe, cx, type RecipeVariants } from '@cumulo/css';
import React from 'react';

import { vars } from '../contract.js';
import { type ElementProps } from '../ElementProps.js';
import { useRender, type RenderProp } from '../hooks/useRender.js';
import { interactiveIntentStyles, sizes, focusRing } from '../intents.js';
import { ButtonLoading } from './button/ButtonLoading.js';
import { Spinner } from './Spinner.js';

const buttonTiming = `${vars.duration.fast} ${vars.ease.default}`;

export const buttonRecipe = recipe(
  {
    layer: 'components',
    extend: [interactiveIntentStyles, sizes, focusRing],
    base: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: vars.spacing.xs,
      fontFamily: vars.font.sans,
      fontWeight: vars.font.weight.medium,
      borderRadius: vars.radius.control,
      whiteSpace: 'nowrap',
      borderWidth: vars.control.border.width,
      borderStyle: 'solid',
      borderColor: 'transparent',
      userSelect: 'none',
      transition: [
        `background-color ${buttonTiming}`,
        `color ${buttonTiming}`,
        `border-color ${buttonTiming}`,
        `box-shadow ${buttonTiming}`,
        `opacity ${buttonTiming}`,
        `transform ${buttonTiming}`,
      ].join(', '),
      willChange: 'transform',
      '@media': {
        '(prefers-reduced-motion: reduce)': {
          transition: 'none',
        },
      },
      ':disabled': {
        opacity: vars.disabled.opacity,
        cursor: 'not-allowed',
        transform: 'none',
      },
      ':active': {
        transform: vars.control.active.transform,
      },
      selectors: {
        '&:active': {
          '@media': {
            '(prefers-reduced-motion: reduce)': {
              transform: 'none',
            },
          },
        },
        '&[aria-disabled="true"]': {
          opacity: vars.disabled.opacity,
          cursor: 'not-allowed',
          transform: 'none',
        },
      },
    },
    variants: {
      width: {
        auto: { width: 'auto' },
        full: { width: '100%' },
        square: {
          aspectRatio: '1 / 1',
        },
      },
      shape: {
        default: {},
        round: { borderRadius: vars.radius.full },
      },
    },
    compoundVariants: [
      {
        variants: { width: 'square', size: '2xs' },
        style: {
          width: vars.size['2xs'],
          paddingLeft: 0,
          paddingRight: 0,
        },
      },
      {
        variants: { width: 'square', size: 'xs' },
        style: {
          width: vars.size.xs,
          paddingLeft: 0,
          paddingRight: 0,
        },
      },
      {
        variants: { width: 'square', size: 'sm' },
        style: {
          width: vars.size.sm,
          paddingLeft: 0,
          paddingRight: 0,
        },
      },
      {
        variants: { width: 'square', size: 'md' },
        style: {
          width: vars.size.md,
          paddingLeft: 0,
          paddingRight: 0,
        },
      },
      {
        variants: { width: 'square', size: 'lg' },
        style: {
          width: vars.size.lg,
          paddingLeft: 0,
          paddingRight: 0,
        },
      },
      {
        variants: { width: 'square', size: 'xl' },
        style: {
          width: vars.size.xl,
          paddingLeft: 0,
          paddingRight: 0,
        },
      },
    ],
    defaultVariants: {
      variant: 'primary',
      intent: 'primary',
      size: 'md',
      width: 'auto',
      shape: 'default',
    },
  },
  'btn',
);

export const buttonAnchorRecipe = recipe(
  {
    layer: 'components',
    extend: [buttonRecipe],
    base: {
      textDecoration: 'none',
      selectors: {
        '&[aria-disabled="true"]': {
          opacity: vars.disabled.opacity,
          cursor: 'not-allowed',
          transform: 'none',
        },
      },
    },
  },
  'btn-anchor',
);

export type ButtonVariants = RecipeVariants<typeof buttonRecipe>;

export interface ButtonBaseProps {
  /**
   * Visual style variant.
   * @default 'primary'
   */
  variant?: ButtonVariants['variant'];
  /**
   * Semantic color intent.
   * @default 'primary'
   */
  intent?: ButtonVariants['intent'];
  /**
   * Control size scale.
   * @default 'md'
   */
  size?: ButtonVariants['size'];
  /**
   * Button width behavior.
   * @default 'auto'
   */
  width?: ButtonVariants['width'];
  /**
   * Corner shape.
   * @default 'default'
   */
  shape?: ButtonVariants['shape'];
  /**
   * Disables user interaction and applies disabled styling.
   * @default false
   */
  disabled?: boolean;
  /**
   * Displays an inline loading spinner and disables user interaction while setting `aria-busy="true"`.
   * @default false
   */
  loading?: boolean;
  /** Optional icon element rendered alongside the button label. */
  icon?: React.ReactNode;
  /**
   * Placement of the `icon` relative to `children`.
   * @default 'start'
   */
  iconPosition?: 'start' | 'end';
  /** Button label or contents. */
  children?: React.ReactNode;
}

export interface ButtonProps extends ElementProps<HTMLButtonElement>, ButtonBaseProps {}

export interface ButtonAnchorRenderProps extends ElementProps<HTMLAnchorElement> {
  /** Anchor `rel` attribute (e.g. `'noopener noreferrer'`). */
  rel?: string;
}

export interface ButtonAnchorProps extends ElementProps<HTMLAnchorElement>, ButtonBaseProps {
  /**
   * Custom render prop for polymorphic anchor buttons (e.g. router links):
   * an intrinsic HTML tag name, a React element to clone with merged props,
   * or a function `(props) => ReactElement`.
   */
  render?: RenderProp<ButtonAnchorRenderProps>;
  /**
   * Opens the link in a new tab with `target="_blank"` and `rel="noopener noreferrer"`.
   * @default false
   */
  external?: boolean;
  rel?: ButtonAnchorRenderProps['rel'];
}

export function Button({
  variant,
  intent,
  size,
  width,
  shape,
  disabled,
  loading,
  icon,
  iconPosition = 'start',
  className,
  children,
  ref,
  ...props
}: ButtonProps): React.JSX.Element {
  const classes = buttonRecipe({ variant, intent, size, width, shape });
  const resolvedIcon = loading ? <Spinner size="inherit" aria-hidden="true" /> : icon;

  const content = (
    <>
      {resolvedIcon && iconPosition === 'start' ? resolvedIcon : null}
      {children}
      {resolvedIcon && iconPosition === 'end' ? resolvedIcon : null}
    </>
  );

  if (loading !== undefined) {
    return (
      <ButtonLoading
        ref={ref}
        loading={loading}
        disabled={disabled}
        className={cx(classes, className)}
        {...props}
      >
        {content}
      </ButtonLoading>
    );
  }

  return (
    <button ref={ref} className={cx(classes, className)} disabled={disabled} {...props}>
      {content}
    </button>
  );
}

Button.displayName = 'Button';

const DISABLED_ANCHOR_BASE_WINS: readonly string[] = [
  'role',
  'href',
  'download',
  'aria-disabled',
  'tabIndex',
  'onAuxClick',
];

/**
 * Returns `{ type: 'button' }` when a trigger's `render` is a `<button>` element or `<Button />`,
 * so custom button renders never default to `type="submit"` inside forms. An explicit `type` on
 * the render element still wins because element props override base props.
 */
export function buttonTypeProps(render: unknown): { type?: 'button' } {
  if (render === 'button') return { type: 'button' };
  if (React.isValidElement(render) && (render.type === 'button' || render.type === Button)) {
    return { type: 'button' };
  }
  return {};
}

function blockAuxClick(event: React.MouseEvent<HTMLAnchorElement>): void {
  event.preventDefault();
  event.stopPropagation();
}

// Disabled state is authoritative: it overrides user props and render-element props.
const DISABLED_ANCHOR_OVERRIDES: ButtonAnchorRenderProps = {
  role: 'link',
  href: undefined,
  download: undefined,
  onAuxClick: blockAuxClick,
};

function defaultAnchorRender(props: ButtonAnchorRenderProps): React.JSX.Element {
  return <a {...props}>{props.children}</a>;
}

export function ButtonAnchor({
  render,
  variant,
  intent,
  size,
  width,
  shape,
  disabled,
  loading = false,
  icon,
  iconPosition = 'start',
  external = false,
  href,
  target,
  rel,
  download,
  className,
  children,
  ref,
  onClick,
  tabIndex,
  ...props
}: ButtonAnchorProps): React.JSX.Element {
  const classes = buttonAnchorRecipe({ variant, intent, size, width, shape });
  const isDisabled = disabled || loading;
  const resolvedIcon = loading ? <Spinner size="inherit" aria-hidden="true" /> : icon;
  const resolvedTarget = target ?? (external ? '_blank' : undefined);
  const resolvedRel = rel ?? (external ? 'noopener noreferrer' : undefined);

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>): void => {
    if (isDisabled) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onClick?.(event);
  };

  const content = resolvedIcon ? (
    <>
      {iconPosition === 'start' ? resolvedIcon : null}
      {children}
      {iconPosition === 'end' ? resolvedIcon : null}
    </>
  ) : (
    children
  );

  const resolvedHref = isDisabled ? undefined : href;
  const renderProps: ButtonAnchorRenderProps = {
    ...props,
    ref,
    ...(resolvedHref !== undefined ? { href: resolvedHref } : undefined),
    ...(resolvedTarget !== undefined ? { target: resolvedTarget } : undefined),
    ...(resolvedRel !== undefined ? { rel: resolvedRel } : undefined),
    ...(!isDisabled && download !== undefined ? { download } : undefined),
    'aria-disabled': isDisabled || undefined,
    'aria-busy': loading ? true : undefined,
    tabIndex: isDisabled ? -1 : tabIndex,
    className: cx(classes, className),
    onClick: isDisabled || onClick ? handleClick : undefined,
    children: content,
    ...(isDisabled ? DISABLED_ANCHOR_OVERRIDES : undefined),
  };

  return useRender({
    render,
    props: renderProps,
    defaultRender: defaultAnchorRender,
    eventHandlerOrder: isDisabled ? 'base-first' : 'element-first',
    baseWins: isDisabled ? DISABLED_ANCHOR_BASE_WINS : undefined,
  });
}

ButtonAnchor.displayName = 'ButtonAnchor';

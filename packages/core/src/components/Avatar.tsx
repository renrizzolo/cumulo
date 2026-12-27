'use client';

import { recipe, style, cx, type RecipeVariants } from '@cumulo/css';
import React, {
  createContext,
  useContext,
  useMemo,
  useState,
  useEffect,
  type ReactNode,
  type SyntheticEvent,
} from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { iconSlotStyle, renderIcon } from '../icons.js';

const avatarRecipe = recipe(
  {
    layer: 'components',
    base: {
      position: 'relative',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      userSelect: 'none',
      verticalAlign: 'middle',
      fontFamily: vars.font.sans,
      fontWeight: vars.font.weight.semibold,
      lineHeight: vars.line.height.none,
      backgroundColor: vars.surface.secondary.DEFAULT,
      color: vars.fg,
      boxSizing: 'border-box',
    },
    variants: {
      size: {
        '2xs': {
          width: vars.size['2xs'],
          height: vars.size['2xs'],
          fontSize: vars.font.size['2xs'],
        },
        xs: {
          width: vars.size.xs,
          height: vars.size.xs,
          fontSize: vars.font.size['2xs'],
        },
        sm: {
          width: vars.size.sm,
          height: vars.size.sm,
          fontSize: vars.font.size.xs,
        },
        md: {
          width: vars.size.md,
          height: vars.size.md,
          fontSize: vars.font.size.sm,
        },
        lg: {
          width: vars.size.lg,
          height: vars.size.lg,
          fontSize: vars.font.size.md,
        },
        xl: {
          width: vars.size.xl,
          height: vars.size.xl,
          fontSize: vars.font.size.lg,
        },
      },
      shape: {
        circle: {
          borderRadius: vars.radius.full,
        },
        square: {
          borderRadius: vars.radius.none,
        },
        squircle: {
          borderRadius: vars.radius['2xl'],
          cornerShape: 'squircle',
        },
        rounded: {
          borderRadius: vars.radius['2xl'],
          cornerShape: 'squircle',
        },
      },
      color: {
        yellow: {
          backgroundColor: vars.yellow.bg,
          color: vars.yellow.fg,
        },
        blue: {
          backgroundColor: vars.blue.bg,
          color: vars.blue.fg,
        },
        green: {
          backgroundColor: vars.green.bg,
          color: vars.green.fg,
        },
        beige: {
          backgroundColor: vars.beige.bg,
          color: vars.beige.fg,
        },
        pink: {
          backgroundColor: vars.pink.bg,
          color: vars.pink.fg,
        },
        purple: {
          backgroundColor: vars.purple.bg,
          color: vars.purple.fg,
        },
        sky: {
          backgroundColor: vars.sky.bg,
          color: vars.sky.fg,
        },
        neutral: {
          backgroundColor: vars.surface.secondary.DEFAULT,
          color: vars.fg,
        },
      },
    },
    defaultVariants: {
      size: 'md',
      shape: 'circle',
    },
  },
  'avatar',
);

const avatarBadgeRecipe = recipe(
  {
    layer: 'components',
    base: {
      position: 'absolute',
      display: 'block',
      borderRadius: vars.radius.full,
      boxSizing: 'border-box',
      borderStyle: 'solid',
      borderColor: vars.bg['0'],
      pointerEvents: 'none',
      zIndex: vars.z.base,
    },
    variants: {
      status: {
        online: {
          backgroundColor: vars.success.bg,
        },
        offline: {
          backgroundColor: vars.muted,
        },
        away: {
          backgroundColor: vars.warning.bg,
        },
        busy: {
          backgroundColor: vars.error.bg,
        },
      },
      size: {
        '2xs': {
          width: '6px',
          height: '6px',
          borderWidth: 1,
        },
        xs: {
          width: '7px',
          height: '7px',
          borderWidth: 1,
        },
        sm: {
          width: '8px',
          height: '8px',
          borderWidth: 1.5,
        },
        md: {
          width: '10px',
          height: '10px',
          borderWidth: 2,
        },
        lg: {
          width: '12px',
          height: '12px',
          borderWidth: 2,
        },
        xl: {
          width: '14px',
          height: '14px',
          borderWidth: 2.5,
        },
      },
      placement: {
        'bottom-right': {
          bottom: 0,
          right: 0,
          transform: 'translate(10%, 10%)',
        },
        'top-right': {
          top: 0,
          right: 0,
          transform: 'translate(10%, -10%)',
        },
        'bottom-left': {
          bottom: 0,
          left: 0,
          transform: 'translate(-10%, 10%)',
        },
        'top-left': {
          top: 0,
          left: 0,
          transform: 'translate(-10%, -10%)',
        },
      },
    },
    defaultVariants: {
      status: 'online',
      size: 'md',
      placement: 'bottom-right',
    },
  },
  'avatar-badge',
);

const avatarImageStyle = style(
  {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    borderRadius: 'inherit',
  },
  { layer: 'components' },
);

const avatarFallbackStyle = style(
  {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
    lineHeight: vars.line.height.none,
    textTransform: 'uppercase',
    borderRadius: 'inherit',
  },
  { layer: 'components' },
);

const avatarMediaStyle = style(
  {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
    borderRadius: 'inherit',
  },
  { layer: 'components' },
);

const defaultAvatarIconStyle = style(
  {
    width: '60%',
    height: '60%',
  },
  { layer: 'components' },
);

const avatarGroupStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    flexDirection: 'row',
  },
  { layer: 'components' },
);

const avatarGroupItemStyle = style(
  {
    boxShadow: `0 0 0 2px ${vars.bg['0']}`,
    selectors: {
      '&:not(:first-child)': {
        marginInlineStart: 'calc(-1 * var(--avatar-overlap, 8px))',
      },
    },
  },
  { layer: 'components' },
);

export type AvatarVariants = RecipeVariants<typeof avatarRecipe>;
export type AvatarSize = NonNullable<AvatarVariants['size']>;
export type AvatarShape = NonNullable<AvatarVariants['shape']>;
export type AvatarColor = NonNullable<AvatarVariants['color']>;

export type AvatarBadgeVariants = RecipeVariants<typeof avatarBadgeRecipe>;
export type AvatarBadgeStatus = NonNullable<AvatarBadgeVariants['status']>;
export type AvatarBadgePlacement = NonNullable<AvatarBadgeVariants['placement']>;

export type ImageLoadingStatus = 'idle' | 'loading' | 'loaded' | 'error';

export interface AvatarContextValue {
  size: AvatarSize;
  shape: AvatarShape;
  status: ImageLoadingStatus;
  setStatus: (status: ImageLoadingStatus) => void;
  name?: string;
  src?: string;
}

const AvatarContext = createContext<AvatarContextValue | null>(null);

export const useAvatar = (): AvatarContextValue => {
  const context = useContext(AvatarContext);
  if (!context) {
    return {
      size: 'md',
      shape: 'circle',
      status: 'idle',
      setStatus: () => {},
      name: undefined,
      src: undefined,
    };
  }
  return context;
};

export interface AvatarGroupContextValue {
  size?: AvatarSize;
  shape?: AvatarShape;
}

const AvatarGroupContext = createContext<AvatarGroupContextValue | null>(null);

export const useAvatarGroup = (): AvatarGroupContextValue | null => {
  return useContext(AvatarGroupContext);
};

/**
 * Extracts uppercase 1-2 character initials from a full name.
 *
 * @example
 * getInitials('Jane Doe') // 'JD'
 * getInitials('Ada') // 'AD'
 */
export function getInitials(name?: string): string {
  if (!name) return '';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  const first = parts[0];
  if (!first) return '';
  if (parts.length === 1) {
    return first.slice(0, 2).toUpperCase();
  }
  const last = parts[parts.length - 1];
  if (!last) return first.slice(0, 2).toUpperCase();
  const firstChar = first[0] ?? '';
  const lastChar = last[0] ?? '';
  return `${firstChar}${lastChar}`.toUpperCase();
}

function DefaultAvatarIcon(): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
    </svg>
  );
}

export interface AvatarRootProps extends ElementProps<HTMLDivElement> {
  /**
   * Sizing scale of the avatar.
   * @default 'md'
   */
  size?: AvatarSize;
  /**
   * Corner shape geometry.
   * @default 'circle'
   */
  shape?: AvatarShape;
  /**
   * Accent background tint for fallback display.
   */
  color?: AvatarColor;
  /**
   * User full name, used for accessibility labels and fallback initials generation.
   */
  name?: string;
  /**
   * Image source URL when using the concise single-element API.
   */
  src?: string;
  /**
   * Image alternative description for screen readers.
   */
  alt?: string;
  /**
   * Custom fallback node when image fails or is unavailable.
   */
  fallback?: ReactNode;
  children?: ReactNode;
}

export type AvatarProps = AvatarRootProps;

function isAvatarPart(child: React.ReactNode, target: unknown, partDisplayName: string): boolean {
  if (!React.isValidElement(child)) return false;
  return (
    child.type === target ||
    (typeof child.type === 'function' &&
      'displayName' in child.type &&
      child.type.displayName === partDisplayName)
  );
}

function AvatarRoot({
  size: sizeProp,
  shape: shapeProp,
  color,
  name,
  src,
  alt,
  fallback,
  'aria-label': ariaLabel,
  className,
  children,
  ref,
  ...props
}: AvatarRootProps): React.JSX.Element {
  const group = useAvatarGroup();
  const size = sizeProp ?? group?.size ?? 'md';
  const shape = shapeProp ?? group?.shape ?? 'circle';

  const [prevSrc, setPrevSrc] = useState(src);
  const [status, setStatus] = useState<ImageLoadingStatus>(src ? 'loading' : 'idle');

  if (src !== prevSrc) {
    setPrevSrc(src);
    setStatus(src ? 'loading' : 'idle');
  }

  const contextValue = useMemo(
    (): AvatarContextValue => ({
      size,
      shape,
      status,
      setStatus,
      name,
      src,
    }),
    [size, shape, status, name, src],
  );

  const ariaLabelledby = props['aria-labelledby'];
  const { 'aria-labelledby': _ariaLabelledby, ...rootProps } = props;
  const classes = avatarRecipe({ size, shape, color });
  const accessibleLabel = ariaLabel ?? alt ?? name ?? (ariaLabelledby ? undefined : 'Avatar');

  const childNodes = React.Children.toArray(children);

  const hasChildFallback = childNodes.some((child): boolean =>
    isAvatarPart(child, AvatarFallback, 'Avatar.Fallback'),
  );
  const hasChildImage = childNodes.some((child): boolean =>
    isAvatarPart(child, AvatarImage, 'Avatar.Image'),
  );

  const badgeChildren = childNodes.filter((child): boolean =>
    isAvatarPart(child, AvatarBadge, 'Avatar.Badge'),
  );
  const mediaChildren = childNodes.filter(
    (child): boolean => !isAvatarPart(child, AvatarBadge, 'Avatar.Badge'),
  );

  const shouldRenderDirectImage = Boolean(src && !hasChildImage);
  const shouldRenderDirectFallback = Boolean(
    (fallback !== undefined || name || (!children && !src)) && !hasChildFallback,
  );

  return (
    <AvatarContext.Provider value={contextValue}>
      <div
        ref={ref}
        className={cx(classes, group ? avatarGroupItemStyle : undefined, className)}
        {...rootProps}
      >
        <span
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="img"
          aria-label={accessibleLabel}
          aria-labelledby={ariaLabelledby}
          className={avatarMediaStyle.className}
        >
          {shouldRenderDirectImage && <AvatarImage src={src} alt={accessibleLabel ?? ''} />}
          {shouldRenderDirectFallback && (
            <AvatarFallback name={name}>
              {fallback ?? (name ? getInitials(name) : undefined)}
            </AvatarFallback>
          )}
          {mediaChildren}
        </span>
        {badgeChildren}
      </div>
    </AvatarContext.Provider>
  );
}

export interface AvatarImageProps extends ElementProps<HTMLImageElement> {
  /** Image URL for the avatar. Triggers fallback rendering while loading or on error. */
  src?: string;
  /**
   * Accessible alternative text for the avatar image.
   * @default ''
   */
  alt?: string;
  /** Callback fired as the image transitions between loading states. */
  onLoadingStatusChange?: (status: ImageLoadingStatus) => void;
}

function AvatarImage({
  src,
  alt = '',
  className,
  onLoad,
  onError,
  onLoadingStatusChange,
  ref,
  ...props
}: AvatarImageProps): React.JSX.Element | null {
  const { status, setStatus } = useAvatar();

  useEffect(() => {
    if (!src) {
      setStatus('error');
      onLoadingStatusChange?.('error');
      return;
    }

    if (typeof window === 'undefined') {
      return;
    }

    const image = new window.Image();
    image.src = src;

    if (image.complete) {
      if (image.naturalWidth === 0) {
        setStatus('error');
        onLoadingStatusChange?.('error');
      } else {
        setStatus('loaded');
        onLoadingStatusChange?.('loaded');
      }
      return;
    }

    const handleLoad = (): void => {
      setStatus('loaded');
      onLoadingStatusChange?.('loaded');
    };

    const handleError = (): void => {
      setStatus('error');
      onLoadingStatusChange?.('error');
    };

    image.addEventListener('load', handleLoad);
    image.addEventListener('error', handleError);

    return () => {
      image.removeEventListener('load', handleLoad);
      image.removeEventListener('error', handleError);
    };
  }, [src, setStatus, onLoadingStatusChange]);

  const handleNativeLoad = (event: SyntheticEvent<HTMLImageElement>): void => {
    setStatus('loaded');
    onLoadingStatusChange?.('loaded');
    onLoad?.(event);
  };

  const handleNativeError = (event: SyntheticEvent<HTMLImageElement>): void => {
    setStatus('error');
    onLoadingStatusChange?.('error');
    onError?.(event);
  };

  if (status !== 'loaded') {
    return null;
  }

  return (
    <img
      ref={ref}
      src={src}
      alt={alt}
      onLoad={handleNativeLoad}
      onError={handleNativeError}
      className={cx(avatarImageStyle, className)}
      {...props}
    />
  );
}

export interface AvatarFallbackProps extends ElementProps<HTMLSpanElement> {
  /**
   * User full name used to generate 2-letter uppercase initials when no children are provided.
   */
  name?: string;
  children?: ReactNode;
}

function AvatarFallback({
  name: nameProp,
  className,
  children,
  ref,
  ...props
}: AvatarFallbackProps): React.JSX.Element | null {
  const { status, name: contextName } = useAvatar();

  if (status === 'loaded') {
    return null;
  }

  const resolvedName = nameProp ?? contextName;
  const content =
    children ??
    (resolvedName ? (
      getInitials(resolvedName)
    ) : (
      <span aria-hidden="true" className={cx(iconSlotStyle, defaultAvatarIconStyle)}>
        {renderIcon('user', DefaultAvatarIcon)}
      </span>
    ));

  return (
    <span ref={ref} aria-hidden="true" className={cx(avatarFallbackStyle, className)} {...props}>
      {content}
    </span>
  );
}

export interface AvatarBadgeProps extends ElementProps<HTMLSpanElement> {
  /**
   * Activity or status intent.
   * @default 'online'
   */
  status?: AvatarBadgeStatus;
  /**
   * Position placement of the indicator dot relative to the avatar bounds.
   * @default 'bottom-right'
   */
  placement?: AvatarBadgePlacement;
  /**
   * Size scale of the indicator dot. Defaults to the enclosing avatar's size.
   */
  size?: AvatarSize;
}

function AvatarBadge({
  status = 'online',
  placement = 'bottom-right',
  size: sizeProp,
  className,
  ref,
  ...props
}: AvatarBadgeProps): React.JSX.Element {
  const { size: avatarSize } = useAvatar();
  const size = sizeProp ?? avatarSize;
  const classes = avatarBadgeRecipe({ status, placement, size });

  return (
    <span
      ref={ref}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="status"
      aria-label={`Status: ${status}`}
      className={cx(classes, className)}
      {...props}
    />
  );
}

export interface AvatarGroupProps extends ElementProps<HTMLDivElement> {
  /**
   * Maximum number of visible avatars before rendering a +N overflow indicator.
   */
  max?: number;
  /**
   * Shared size scale propagated to all child avatars.
   * @default 'md'
   */
  size?: AvatarSize;
  /**
   * Shared shape geometry propagated to all child avatars.
   * @default 'circle'
   */
  shape?: AvatarShape;
  /**
   * Pixel or token overlap between adjacent avatars.
   * @default '8px'
   */
  overlap?: string;
  children?: ReactNode;
}

function AvatarGroup({
  max,
  size = 'md',
  shape = 'circle',
  overlap = '8px',
  className,
  children,
  style: styleProp,
  ref,
  ...props
}: AvatarGroupProps): React.JSX.Element {
  const groupContextValue = useMemo(
    (): AvatarGroupContextValue => ({
      size,
      shape,
    }),
    [size, shape],
  );

  const childArray = React.Children.toArray(children);
  const totalCount = childArray.length;
  const hasOverflow = typeof max === 'number' && max > 0 && totalCount > max;
  const visibleChildren = hasOverflow ? childArray.slice(0, max) : childArray;
  const overflowCount = totalCount - (max ?? totalCount);

  const groupStyle = useMemo((): React.CSSProperties => {
    const inlineStyle: React.CSSProperties = {
      ...styleProp,
    };
    Reflect.set(inlineStyle, '--avatar-overlap', overlap);
    return inlineStyle;
  }, [styleProp, overlap]);

  return (
    <AvatarGroupContext.Provider value={groupContextValue}>
      <div
        ref={ref}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="group"
        className={cx(avatarGroupStyle, className)}
        style={groupStyle}
        {...props}
      >
        {visibleChildren}
        {hasOverflow && (
          <AvatarRoot
            size={size}
            shape={shape}
            aria-label={`${overflowCount} more`}
            fallback={`+${overflowCount}`}
          />
        )}
      </div>
    </AvatarGroupContext.Provider>
  );
}

AvatarRoot.displayName = 'Avatar.Root';
AvatarImage.displayName = 'Avatar.Image';
AvatarFallback.displayName = 'Avatar.Fallback';
AvatarBadge.displayName = 'Avatar.Badge';
AvatarGroup.displayName = 'Avatar.Group';

export {
  AvatarRoot as Root,
  AvatarImage as Image,
  AvatarFallback as Fallback,
  AvatarBadge as Badge,
  AvatarGroup as Group,
  AvatarGroup,
};

export type {
  AvatarRootProps as RootProps,
  AvatarImageProps as ImageProps,
  AvatarFallbackProps as FallbackProps,
  AvatarBadgeProps as BadgeProps,
  AvatarGroupProps as GroupProps,
};

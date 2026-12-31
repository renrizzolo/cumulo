'use client';

import { cx, recipe, style, type RecipeVariants } from '@cumulo/css';
import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { forcedColors, forcedColorsPresets } from '../forcedColors.js';
import { useControllableState } from '../hooks/useControllableState.js';
import { iconSlotStyle, renderIcon } from '../icons.js';
import { focusRing, interactiveIntentStyles, staticIntentStyles } from '../intents.js';
import { textBaseStyles } from '../typography.js';

const EMPTY_VALUES: string[] = [];

const tagGroupRecipe = recipe(
  {
    layer: 'components',
    base: {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
    },
    variants: {
      gap: {
        '2xs': { gap: vars.spacing['2xs'] },
        xs: { gap: vars.spacing.xs },
        sm: { gap: vars.spacing.sm },
      },
    },
    defaultVariants: {
      gap: 'xs',
    },
  },
  'tag-group',
);

const tagTiming = `${vars.duration.fast} ${vars.ease.default}`;

const tagBaseStyles = {
  display: 'inline-flex',
  alignItems: 'center',
  fontFamily: vars.font.sans,
  fontWeight: vars.font.weight.medium,
  borderRadius: vars.radius.full,
  lineHeight: vars.line.height.none,
  userSelect: 'none',
  borderWidth: vars.control.border.width,
  borderStyle: 'solid',
  borderColor: 'transparent',
  boxSizing: 'border-box',
  whiteSpace: 'nowrap',
  flexShrink: 0,
  transition: `background-color ${tagTiming}, border-color ${tagTiming}, color ${tagTiming}`,
  '@media': {
    '(prefers-reduced-motion: reduce)': {
      transition: 'none',
    },
  },
  selectors: {
    '&[data-disabled="true"]': {
      opacity: vars.disabled.opacity,
      cursor: 'not-allowed',
    },
    '&[data-selected="true"]': forcedColors(forcedColorsPresets.highlightOutline),
  },
} as const;

const tagSizeVariants = {
  xs: {
    height: vars.size.xs,
    fontSize: vars.font.size.xs,
  },
  sm: {
    height: vars.size.sm,
    fontSize: vars.font.size.sm,
  },
  md: {
    height: vars.size.md,
    fontSize: vars.font.size.sm,
  },
} as const;

function makeStaticColorVariant(bg: string, fg: string) {
  return {
    backgroundColor: bg,
    color: fg,
    borderColor: 'transparent',
    selectors: {
      '&[data-selected="true"]': {
        backgroundColor: fg,
        color: bg,
        borderColor: 'transparent',
      },
    },
  };
}

function makeInteractiveColorVariant(bg: string, fg: string) {
  return {
    ...makeStaticColorVariant(bg, fg),
    ':hover': {
      backgroundColor: `color-mix(in srgb, ${bg} 88%, ${fg})`,
      backgroundImage: vars.control.bg.image.hover,
      boxShadow: vars.control.shadow.hover,
    },
    ':active': {
      boxShadow: vars.control.shadow.active,
    },
    selectors: {
      '&[data-selected="true"]': {
        backgroundColor: fg,
        color: bg,
        borderColor: 'transparent',
      },
      '&[data-selected="true"]:hover': {
        backgroundColor: `color-mix(in srgb, ${fg} 88%, ${bg})`,
        backgroundImage: vars.control.bg.image.hover,
        boxShadow: vars.control.shadow.hover,
      },
    },
  };
}

const tagColorVariants = {
  yellow: makeStaticColorVariant(vars.yellow.bg, vars.yellow.fg),
  blue: makeStaticColorVariant(vars.blue.bg, vars.blue.fg),
  green: makeStaticColorVariant(vars.green.bg, vars.green.fg),
  beige: makeStaticColorVariant(vars.beige.bg, vars.beige.fg),
  pink: makeStaticColorVariant(vars.pink.bg, vars.pink.fg),
  purple: makeStaticColorVariant(vars.purple.bg, vars.purple.fg),
  sky: makeStaticColorVariant(vars.sky.bg, vars.sky.fg),
};

const interactiveTagColorVariants = {
  yellow: makeInteractiveColorVariant(vars.yellow.bg, vars.yellow.fg),
  blue: makeInteractiveColorVariant(vars.blue.bg, vars.blue.fg),
  green: makeInteractiveColorVariant(vars.green.bg, vars.green.fg),
  beige: makeInteractiveColorVariant(vars.beige.bg, vars.beige.fg),
  pink: makeInteractiveColorVariant(vars.pink.bg, vars.pink.fg),
  purple: makeInteractiveColorVariant(vars.purple.bg, vars.purple.fg),
  sky: makeInteractiveColorVariant(vars.sky.bg, vars.sky.fg),
};

function makeStaticOutlineColorCompound<C extends keyof typeof tagColorVariants>(
  color: C,
  bg: string,
  fg: string,
) {
  return {
    variants: { variant: 'outline' as const, color },
    style: {
      backgroundColor: 'transparent',
      color: fg,
      borderColor: `color-mix(in srgb, ${fg} 40%, transparent)`,
      selectors: {
        '&[data-selected="true"]': {
          backgroundColor: fg,
          color: bg,
          borderColor: 'transparent',
        },
      },
    },
  };
}

function makeInteractiveOutlineColorCompound<C extends keyof typeof tagColorVariants>(
  color: C,
  bg: string,
  fg: string,
) {
  return {
    variants: { variant: 'outline' as const, color },
    style: {
      backgroundColor: 'transparent',
      color: fg,
      borderColor: `color-mix(in srgb, ${fg} 40%, transparent)`,
      ':hover': {
        backgroundColor: bg,
        backgroundImage: 'none',
        boxShadow: vars.control.shadow.hover,
      },
      ':active': {
        boxShadow: vars.control.shadow.active,
      },
      selectors: {
        '&[data-selected="true"]': {
          backgroundColor: fg,
          color: bg,
          borderColor: 'transparent',
        },
        '&[data-selected="true"]:hover': {
          backgroundColor: `color-mix(in srgb, ${fg} 88%, ${bg})`,
          backgroundImage: vars.control.bg.image.hover,
          boxShadow: vars.control.shadow.hover,
        },
      },
    },
  };
}

const tagStaticOutlineColorCompoundVariants = [
  makeStaticOutlineColorCompound('yellow', vars.yellow.bg, vars.yellow.fg),
  makeStaticOutlineColorCompound('blue', vars.blue.bg, vars.blue.fg),
  makeStaticOutlineColorCompound('green', vars.green.bg, vars.green.fg),
  makeStaticOutlineColorCompound('beige', vars.beige.bg, vars.beige.fg),
  makeStaticOutlineColorCompound('pink', vars.pink.bg, vars.pink.fg),
  makeStaticOutlineColorCompound('purple', vars.purple.bg, vars.purple.fg),
  makeStaticOutlineColorCompound('sky', vars.sky.bg, vars.sky.fg),
];

const tagInteractiveOutlineColorCompoundVariants = [
  makeInteractiveOutlineColorCompound('yellow', vars.yellow.bg, vars.yellow.fg),
  makeInteractiveOutlineColorCompound('blue', vars.blue.bg, vars.blue.fg),
  makeInteractiveOutlineColorCompound('green', vars.green.bg, vars.green.fg),
  makeInteractiveOutlineColorCompound('beige', vars.beige.bg, vars.beige.fg),
  makeInteractiveOutlineColorCompound('pink', vars.pink.bg, vars.pink.fg),
  makeInteractiveOutlineColorCompound('purple', vars.purple.bg, vars.purple.fg),
  makeInteractiveOutlineColorCompound('sky', vars.sky.bg, vars.sky.fg),
];

function makeSelectedPrimaryCompound<
  I extends 'primary' | 'success' | 'warning' | 'error' | 'info',
>(intent: I, ringColor: string) {
  const ring = `0 0 0 2px ${vars.surface.bg.DEFAULT}, 0 0 0 4px ${ringColor}`;
  return {
    variants: { selectedPrimary: true as const, intent },
    style: {
      boxShadow: ring,
      ':hover': {
        boxShadow: ring,
      },
      ':active': {
        boxShadow: ring,
      },
    },
  };
}

const tagSelectedPrimaryCompoundVariants = [
  makeSelectedPrimaryCompound('primary', vars.primary.DEFAULT),
  makeSelectedPrimaryCompound('success', vars.success.bg),
  makeSelectedPrimaryCompound('warning', vars.warning.bg),
  makeSelectedPrimaryCompound('error', vars.error.bg),
  makeSelectedPrimaryCompound('info', vars.info.bg),
];

const tagRecipe = recipe(
  {
    layer: 'components',
    extend: [staticIntentStyles],
    base: tagBaseStyles,
    variants: {
      size: tagSizeVariants,
      color: tagColorVariants,
      selectedPrimary: {
        true: {},
        false: {},
      },
    },
    compoundVariants: [
      ...tagStaticOutlineColorCompoundVariants,
      ...tagSelectedPrimaryCompoundVariants,
    ],
    defaultVariants: {
      variant: 'secondary',
      intent: 'primary',
      size: 'sm',
      selectedPrimary: false,
    },
  },
  'tag',
);

const interactiveTagRecipe = recipe(
  {
    layer: 'components',
    extend: [interactiveIntentStyles],
    base: {
      ...tagBaseStyles,
      transition: [
        `background-color ${tagTiming}`,
        `color ${tagTiming}`,
        `border-color ${tagTiming}`,
        `box-shadow ${tagTiming}`,
        `opacity ${tagTiming}`,
        `transform ${tagTiming}`,
      ].join(', '),
      willChange: 'transform',
      ':active': {
        transform: vars.control.active.transform,
      },
      selectors: {
        ...tagBaseStyles.selectors,
        '&:active': {
          '@media': {
            '(prefers-reduced-motion: reduce)': {
              transform: 'none',
            },
          },
        },
      },
    },
    variants: {
      size: tagSizeVariants,
      color: interactiveTagColorVariants,
      selectedPrimary: {
        true: {},
        false: {},
      },
    },
    compoundVariants: [
      ...tagInteractiveOutlineColorCompoundVariants,
      ...tagSelectedPrimaryCompoundVariants,
    ],
    defaultVariants: {
      variant: 'secondary',
      intent: 'primary',
      size: 'sm',
      selectedPrimary: false,
    },
  },
  'tag-interactive',
);

const tagContentBaseStyles = {
  position: 'relative',
  zIndex: vars.z.base,
  display: 'inline-flex',
  alignItems: 'center',
  height: '100%',
  border: 'none',
  backgroundColor: 'transparent',
  color: 'inherit',
  font: 'inherit',
  lineHeight: 'inherit',
  paddingBlock: 0,
  margin: 0,
  borderRadius: vars.radius.full,
  boxSizing: 'border-box',
} as const;

const tagContentVariants = {
  removable: {
    true: {},
    false: {},
  },
  size: {
    xs: {
      gap: vars.spacing['3xs'],
      paddingInlineStart: vars.spacing.xs,
      paddingInlineEnd: vars.spacing.xs,
    },
    sm: {
      gap: vars.spacing['2xs'],
      paddingInlineStart: vars.spacing.sm,
      paddingInlineEnd: vars.spacing.sm,
    },
    md: {
      gap: vars.spacing['2xs'],
      paddingInlineStart: vars.spacing.md,
      paddingInlineEnd: vars.spacing.md,
    },
  },
} as const;

const tagContentCompoundVariants = [
  {
    variants: { removable: true as const, size: 'xs' as const },
    style: {
      paddingInlineEnd: vars.spacing['2xs'],
    },
  },
  {
    variants: { removable: true as const, size: 'sm' as const },
    style: {
      paddingInlineEnd: vars.spacing['2xs'],
    },
  },
  {
    variants: { removable: true as const, size: 'md' as const },
    style: {
      paddingInlineEnd: vars.spacing.xs,
    },
  },
];

const tagLabelRecipe = recipe(
  {
    layer: 'components',
    base: tagContentBaseStyles,
    variants: tagContentVariants,
    compoundVariants: tagContentCompoundVariants,
    defaultVariants: {
      removable: false,
      size: 'sm',
    },
  },
  'tag-label',
);

const tagActionRecipe = recipe(
  {
    layer: 'components',
    extend: [focusRing],
    base: {
      ...tagContentBaseStyles,
      cursor: 'pointer',
      ':disabled': {
        cursor: 'not-allowed',
      },
    },
    variants: tagContentVariants,
    compoundVariants: tagContentCompoundVariants,
    defaultVariants: {
      removable: false,
      size: 'sm',
    },
  },
  'tag-action',
);

const tagRemoveButtonRecipe = recipe(
  {
    layer: 'components',
    extend: [focusRing],
    base: {
      position: 'relative',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      border: 'none',
      backgroundColor: 'transparent',
      color: 'inherit',
      padding: 0,
      margin: 0,
      borderRadius: vars.radius.full,
      cursor: 'pointer',
      flexShrink: 0,
      opacity: 0.75,
      outlineColor: 'currentColor',
      outlineOffset: '1px',
      transition: `opacity ${tagTiming}, background-color ${tagTiming}`,
      ':hover': {
        opacity: 1,
        backgroundColor: 'color-mix(in srgb, currentColor 14%, transparent)',
      },
      ':focus-visible': {
        opacity: 1,
        backgroundColor: 'color-mix(in srgb, currentColor 14%, transparent)',
      },
      ':disabled': {
        cursor: 'not-allowed',
        opacity: 0.5,
      },
      selectors: {
        '&:disabled:hover': {
          backgroundColor: 'transparent',
          opacity: 0.5,
        },
        '&::after': {
          content: '""',
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          minWidth: '24px',
          minHeight: '24px',
          width: '100%',
          height: '100%',
          '@media': {
            '(pointer: coarse)': {
              minWidth: '44px',
              minHeight: '44px',
            },
          },
        },
      },
    },
    variants: {
      size: {
        xs: {
          width: vars.size['3xs'],
          height: vars.size['3xs'],
          marginInlineEnd: vars.spacing['3xs'],
        },
        sm: {
          width: vars.size['2xs'],
          height: vars.size['2xs'],
          marginInlineEnd: vars.spacing['2xs'],
        },
        md: {
          width: vars.size.xs,
          height: vars.size.xs,
          marginInlineEnd: vars.spacing['2xs'],
        },
      },
    },
    defaultVariants: {
      size: 'sm',
    },
  },
  'tag-remove',
);

const tagIconStyle = style(
  {
    width: vars.size['4xs'],
    height: vars.size['4xs'],
  },
  { prefix: 'tag-icon', layer: 'components' },
);

const tagRemoveIconStyle = style(
  {
    width: vars.size['4xs'],
    height: vars.size['4xs'],
  },
  { prefix: 'tag-remove-icon', layer: 'components' },
);

function DefaultCloseIcon(): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="18" x2="6" y1="6" y2="18" />
      <line x1="6" x2="18" y1="6" y2="18" />
    </svg>
  );
}

export type TagGroupVariants = RecipeVariants<typeof tagGroupRecipe>;
export type TagVariants = RecipeVariants<typeof tagRecipe>;

export type TagSelectionMode = 'none' | 'single' | 'multiple';
export type TagSize = NonNullable<TagVariants['size']>;
export type TagVariant = Exclude<NonNullable<TagVariants['variant']>, 'ghost'>;
export type TagIntent = NonNullable<TagVariants['intent']>;
export type TagColor = NonNullable<TagVariants['color']>;
export type TagGroupGap = NonNullable<TagGroupVariants['gap']>;

export interface TagGroupContextValue {
  selectionMode: TagSelectionMode;
  isSelected: (value: string) => boolean;
  toggleValue: (value: string) => void;
  notifyRemove: (value: string) => void;
  size: TagSize;
  variant?: TagVariant;
  intent?: TagIntent;
  disabled: boolean;
}

interface RovingControlEntry {
  id: string;
  tagId: string;
  element: HTMLButtonElement;
}

interface TagRovingContextValue {
  activeId: string | null;
  setActiveId: (id: string) => void;
  registerControl: (entry: RovingControlEntry) => () => void;
  prepareRemoveFocus: (tagId: string) => void;
  handleKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

function sortByDomOrder(entries: readonly RovingControlEntry[]): RovingControlEntry[] {
  return entries.toSorted((a, b) => {
    if (a.element === b.element) return 0;
    const position = a.element.compareDocumentPosition(b.element);
    if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
    if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
    return 0;
  });
}

const TagGroupContext = createContext<TagGroupContextValue | null>(null);
const TagRovingContext = createContext<TagRovingContextValue | null>(null);

export const useTagGroup = (): TagGroupContextValue => {
  const context = use(TagGroupContext);
  if (!context) {
    throw new Error('useTagGroup must be used within a Tag.Group');
  }
  return context;
};

interface TagGroupBaseProps extends Omit<ElementProps<HTMLDivElement>, 'role' | 'defaultValue'> {
  /** Callback fired when a removable tag within the group is dismissed. */
  onRemove?: (value: string) => void;
  /**
   * Shared size scale inherited by child tags.
   * @default 'sm'
   */
  size?: TagSize;
  /** Shared visual style variant inherited by child tags. */
  variant?: TagVariant;
  /** Shared semantic color intent inherited by child tags. */
  intent?: TagIntent;
  /**
   * Spacing between tags.
   * @default 'xs'
   */
  gap?: TagGroupGap;
  /**
   * Disables selection and removal for all tags in the group.
   * @default false
   */
  disabled?: boolean;
  /** `Tag.Item` elements. */
  children?: ReactNode;
}

export interface TagGroupNoneProps extends TagGroupBaseProps {
  /**
   * Selection behavior for tags in the group.
   * @default 'none'
   */
  selectionMode?: 'none';
  value?: never;
  defaultValue?: never;
  onValueChange?: never;
}

export interface TagGroupSingleProps extends TagGroupBaseProps {
  /** Enables single-select filter chip mode. */
  selectionMode: 'single';
  /** Controlled selected tag value. */
  value?: string;
  /** Initial selected tag value when uncontrolled. */
  defaultValue?: string;
  /** Callback fired when the selected tag value changes. */
  onValueChange?: (value: string) => void;
}

export interface TagGroupMultipleProps extends TagGroupBaseProps {
  /** Enables multi-select filter chip mode. */
  selectionMode: 'multiple';
  /** Controlled array of selected tag values. */
  value?: string[];
  /** Initial array of selected tag values when uncontrolled. */
  defaultValue?: string[];
  /** Callback fired when the selected tag values change. */
  onValueChange?: (value: string[]) => void;
}

export type TagGroupProps = TagGroupNoneProps | TagGroupSingleProps | TagGroupMultipleProps;

function TagGroup(props: TagGroupProps): React.JSX.Element {
  const {
    selectionMode = 'none',
    value: _value,
    defaultValue: _defaultValue,
    onValueChange: _onValueChange,
    onRemove,
    size = 'sm',
    variant,
    intent,
    gap = 'xs',
    disabled = false,
    className,
    children,
    ref,
    ...restProps
  } = props;

  const isSingle = props.selectionMode === 'single';
  const isMultiple = props.selectionMode === 'multiple';

  const [singleValue, setSingleValue] = useControllableState<string>({
    value: props.selectionMode === 'single' ? props.value : undefined,
    defaultValue: props.selectionMode === 'single' ? (props.defaultValue ?? '') : '',
    onChange: props.selectionMode === 'single' ? props.onValueChange : undefined,
  });

  const [multipleValue, setMultipleValue] = useControllableState<string[]>({
    value: props.selectionMode === 'multiple' ? props.value : undefined,
    defaultValue:
      props.selectionMode === 'multiple' ? (props.defaultValue ?? EMPTY_VALUES) : EMPTY_VALUES,
    onChange: props.selectionMode === 'multiple' ? props.onValueChange : undefined,
  });

  const [controls, setControls] = useState<RovingControlEntry[]>([]);
  const [preferredActiveId, setPreferredActiveId] = useState<string | null>(null);
  const pendingFocusRef = useRef<{ removedTagId: string; targetId: string } | null>(null);

  const activeId = controls.some((entry) => entry.id === preferredActiveId)
    ? preferredActiveId
    : (controls[0]?.id ?? null);

  const registerControl = useCallback((entry: RovingControlEntry): (() => void) => {
    setControls((prev) => sortByDomOrder([...prev.filter((item) => item.id !== entry.id), entry]));
    return () => {
      setControls((prev) => prev.filter((item) => item.id !== entry.id));
    };
  }, []);

  const setActiveId = useCallback((id: string): void => {
    pendingFocusRef.current = null;
    setPreferredActiveId(id);
  }, []);

  const prepareRemoveFocus = useCallback(
    (tagId: string): void => {
      const isFocusedInTag = controls.some(
        (entry) => entry.tagId === tagId && entry.element === document.activeElement,
      );
      if (!isFocusedInTag) return;

      const firstIdx = controls.findIndex((entry) => entry.tagId === tagId);
      if (firstIdx === -1) return;

      const nextEntry = controls.find((entry, idx) => idx > firstIdx && entry.tagId !== tagId);
      const prevEntry = controls
        .slice(0, firstIdx)
        .toReversed()
        .find((entry) => entry.tagId !== tagId);
      const target = nextEntry ?? prevEntry ?? null;
      pendingFocusRef.current = target ? { removedTagId: tagId, targetId: target.id } : null;
    },
    [controls],
  );

  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending) return;
    if (controls.some((entry) => entry.tagId === pending.removedTagId)) return;

    pendingFocusRef.current = null;
    const target = controls.find((entry) => entry.id === pending.targetId);
    if (target) {
      setPreferredActiveId(target.id);
      target.element.focus();
    }
  }, [controls]);

  const isSelected = useCallback(
    (itemValue: string): boolean => {
      if (isSingle) {
        return itemValue !== '' && singleValue === itemValue;
      }
      if (isMultiple) {
        return multipleValue.includes(itemValue);
      }
      return false;
    },
    [isSingle, isMultiple, singleValue, multipleValue],
  );

  const toggleValue = useCallback(
    (itemValue: string): void => {
      if (disabled) return;
      if (isSingle) {
        setSingleValue(singleValue === itemValue ? '' : itemValue);
        return;
      }
      if (isMultiple) {
        const next = multipleValue.includes(itemValue)
          ? multipleValue.filter((entry) => entry !== itemValue)
          : [...multipleValue, itemValue];
        setMultipleValue(next);
      }
    },
    [disabled, isSingle, isMultiple, singleValue, setSingleValue, multipleValue, setMultipleValue],
  );

  const notifyRemove = useCallback(
    (itemValue: string): void => {
      if (disabled) return;
      if (isSingle && singleValue === itemValue) {
        setSingleValue('');
      } else if (isMultiple && multipleValue.includes(itemValue)) {
        setMultipleValue(multipleValue.filter((entry) => entry !== itemValue));
      }
      onRemove?.(itemValue);
    },
    [
      disabled,
      isSingle,
      singleValue,
      setSingleValue,
      isMultiple,
      multipleValue,
      setMultipleValue,
      onRemove,
    ],
  );

  const handleRovingKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>): void => {
      if (event.defaultPrevented || controls.length === 0) return;

      const isRtl = window.getComputedStyle(event.currentTarget).direction === 'rtl';
      const nextKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
      const prevKey = isRtl ? 'ArrowRight' : 'ArrowLeft';

      const currentIndex = controls.findIndex((entry) => entry.element === event.currentTarget);
      if (currentIndex === -1) return;

      let nextIndex = currentIndex;
      if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = controls.length - 1;
      } else if (event.key === nextKey) {
        nextIndex = (currentIndex + 1) % controls.length;
      } else if (event.key === prevKey) {
        nextIndex = (currentIndex - 1 + controls.length) % controls.length;
      } else {
        return;
      }

      const target = controls[nextIndex];
      if (target && nextIndex !== currentIndex) {
        event.preventDefault();
        event.stopPropagation();
        setPreferredActiveId(target.id);
        target.element.focus();
      }
    },
    [controls],
  );

  const contextValue = useMemo(
    (): TagGroupContextValue => ({
      selectionMode,
      isSelected,
      toggleValue,
      notifyRemove,
      size,
      variant,
      intent,
      disabled,
    }),
    [selectionMode, isSelected, toggleValue, notifyRemove, size, variant, intent, disabled],
  );

  const rovingValue = useMemo(
    (): TagRovingContextValue => ({
      activeId,
      setActiveId,
      registerControl,
      prepareRemoveFocus,
      handleKeyDown: handleRovingKeyDown,
    }),
    [activeId, setActiveId, registerControl, prepareRemoveFocus, handleRovingKeyDown],
  );

  const groupClasses = tagGroupRecipe({ gap });

  return (
    <TagGroupContext value={contextValue}>
      <TagRovingContext value={rovingValue}>
        <div
          ref={ref}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="group"
          data-disabled={disabled ? 'true' : undefined}
          className={cx(groupClasses, className)}
          {...restProps}
        >
          {children}
        </div>
      </TagRovingContext>
    </TagGroupContext>
  );
}

export interface TagItemProps extends Omit<ElementProps<HTMLSpanElement>, 'onSelect'> {
  /**
   * Unique non-empty value identifying this tag within a `Tag.Group`.
   * In `selectionMode="single"`, an empty string (`""`) represents no selection.
   */
  value?: string;
  /** Controlled selected state (works standalone or overrides group selection). */
  selected?: boolean;
  /** Initial selected state when used standalone in uncontrolled mode. */
  defaultSelected?: boolean;
  /** Callback fired when standalone/item selection state changes. */
  onSelectedChange?: (selected: boolean) => void;
  /**
   * Renders a dismiss button and enables `Backspace` / `Delete` removal.
   * @default false
   */
  removable?: boolean;
  /** Callback fired when this tag is removed via click or keyboard. */
  onRemove?: () => void;
  /** Accessible label override for the remove button. */
  removeLabel?: string;
  /** Optional leading icon element. */
  icon?: ReactNode;
  /**
   * Visual style variant.
   * @default 'secondary'
   */
  variant?: TagVariant;
  /**
   * Semantic color intent.
   * @default 'primary'
   */
  intent?: TagIntent;
  /** Decorative palette color override (matches `Badge`). */
  color?: TagColor;
  /**
   * Tag size scale.
   * @default 'sm'
   */
  size?: TagSize;
  /**
   * Disables selection and removal for this tag.
   * @default false
   */
  disabled?: boolean;
  /** Tag label content. */
  children?: ReactNode;
}

function TagItem({
  value,
  selected: controlledSelected,
  defaultSelected,
  onSelectedChange,
  removable = false,
  onRemove,
  removeLabel,
  icon,
  variant: itemVariant,
  intent: itemIntent,
  color,
  size: itemSize,
  disabled: itemDisabled = false,
  className,
  children,
  ref,
  ...props
}: TagItemProps): React.JSX.Element {
  const group = use(TagGroupContext);
  const roving = use(TagRovingContext);
  const registerControl = roving?.registerControl;

  const tagId = useId();
  const actionId = `${tagId}-action`;
  const removeId = `${tagId}-remove`;

  const hasStandaloneSelection =
    controlledSelected !== undefined ||
    defaultSelected !== undefined ||
    onSelectedChange !== undefined;
  const isGroupSelectable = group !== null && group.selectionMode !== 'none' && value !== undefined;
  const isSelectable = isGroupSelectable || hasStandaloneSelection;

  const [standaloneSelected, setStandaloneSelected] = useControllableState<boolean>({
    value: controlledSelected,
    defaultValue: defaultSelected ?? false,
    onChange: onSelectedChange,
  });

  const isSelected =
    controlledSelected !== undefined
      ? controlledSelected
      : isGroupSelectable
        ? group.isSelected(value)
        : standaloneSelected;

  const isDisabled = itemDisabled || Boolean(group?.disabled);
  const resolvedSize = itemSize ?? group?.size ?? 'sm';
  const resolvedVariant = itemVariant ?? group?.variant ?? 'secondary';
  const resolvedIntent = itemIntent ?? group?.intent ?? 'primary';

  const actionButtonRef = useCallback(
    (element: HTMLButtonElement | null): (() => void) | void => {
      if (!registerControl || !element || isDisabled) return;
      return registerControl({ id: actionId, tagId, element });
    },
    [registerControl, actionId, tagId, isDisabled],
  );

  const removeButtonRef = useCallback(
    (element: HTMLButtonElement | null): (() => void) | void => {
      if (!registerControl || !element || isDisabled) return;
      return registerControl({ id: removeId, tagId, element });
    },
    [registerControl, removeId, tagId, isDisabled],
  );

  const handleToggle = (): void => {
    if (isDisabled) return;
    if (isGroupSelectable && controlledSelected === undefined) {
      group.toggleValue(value);
      onSelectedChange?.(!isSelected);
      return;
    }
    if (isGroupSelectable) {
      group.toggleValue(value);
    }
    if (hasStandaloneSelection) {
      setStandaloneSelected(!isSelected);
    }
  };

  const handleRemove = (event?: MouseEvent<HTMLButtonElement>): void => {
    event?.stopPropagation();
    if (isDisabled) return;
    roving?.prepareRemoveFocus(tagId);
    onRemove?.();
    if (value !== undefined && group) {
      group.notifyRemove(value);
    }
  };

  const handleButtonKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.defaultPrevented || isDisabled) return;
    if (removable && (event.key === 'Backspace' || event.key === 'Delete')) {
      event.preventDefault();
      event.stopPropagation();
      handleRemove();
      return;
    }
    roving?.handleKeyDown(event);
  };

  const resolvedRemoveLabel =
    removeLabel ?? (typeof children === 'string' ? `Remove ${children}` : 'Remove tag');

  const effectiveVariant = isSelected && !color ? 'primary' : resolvedVariant;
  const tagVariantProps = {
    variant: effectiveVariant,
    intent: resolvedIntent,
    size: resolvedSize,
    color,
    selectedPrimary: !color && resolvedVariant === 'primary' && isSelected,
  };
  const tagClasses =
    isSelectable && !isDisabled
      ? interactiveTagRecipe(tagVariantProps)
      : tagRecipe(tagVariantProps);

  const contentClasses = isSelectable
    ? tagActionRecipe({ removable, size: resolvedSize })
    : tagLabelRecipe({ removable, size: resolvedSize });

  const contentInner = (
    <>
      {icon !== undefined && icon !== null ? (
        <span aria-hidden="true" className={cx(iconSlotStyle, tagIconStyle)}>
          {icon}
        </span>
      ) : null}
      <span className={textBaseStyles.className}>{children}</span>
    </>
  );

  return (
    <span
      ref={ref}
      data-tag-item=""
      data-selected={isSelected ? 'true' : undefined}
      data-disabled={isDisabled ? 'true' : undefined}
      className={cx(tagClasses, className)}
      {...props}
    >
      {isSelectable ? (
        <button
          ref={actionButtonRef}
          type="button"
          data-tag-action=""
          aria-pressed={isSelected}
          disabled={isDisabled}
          tabIndex={roving && !isDisabled ? (roving.activeId === actionId ? 0 : -1) : undefined}
          onFocus={() => roving?.setActiveId(actionId)}
          onClick={handleToggle}
          onKeyDown={handleButtonKeyDown}
          className={contentClasses}
        >
          {contentInner}
        </button>
      ) : (
        <span data-tag-label="" className={contentClasses}>
          {contentInner}
        </span>
      )}
      {removable ? (
        <button
          ref={removeButtonRef}
          type="button"
          data-tag-remove=""
          aria-label={resolvedRemoveLabel}
          disabled={isDisabled}
          tabIndex={roving && !isDisabled ? (roving.activeId === removeId ? 0 : -1) : undefined}
          onFocus={() => roving?.setActiveId(removeId)}
          onClick={handleRemove}
          onKeyDown={handleButtonKeyDown}
          className={tagRemoveButtonRecipe({ size: resolvedSize })}
        >
          <span aria-hidden="true" className={cx(iconSlotStyle, tagRemoveIconStyle)}>
            {renderIcon('close', DefaultCloseIcon)}
          </span>
        </button>
      ) : null}
    </span>
  );
}

TagGroup.displayName = 'Tag.Group';
TagItem.displayName = 'Tag.Item';

export { TagGroup as Group, TagItem as Item };

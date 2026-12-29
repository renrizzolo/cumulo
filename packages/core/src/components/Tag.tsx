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
import { staticIntentStyles } from '../intents.js';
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

const tagRecipe = recipe(
  {
    layer: 'components',
    extend: [staticIntentStyles],
    base: {
      display: 'inline-flex',
      alignItems: 'center',
      fontFamily: vars.font.sans,
      fontWeight: vars.font.weight.medium,
      borderRadius: vars.radius.full,
      lineHeight: vars.line.height.none,
      userSelect: 'none',
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: 'transparent',
      boxSizing: 'border-box',
      whiteSpace: 'nowrap',
      flexShrink: 0,
      transition: `background-color ${vars.duration.fast} ${vars.ease.default}, border-color ${vars.duration.fast} ${vars.ease.default}, color ${vars.duration.fast} ${vars.ease.default}`,
      selectors: {
        '&[data-disabled="true"]': {
          opacity: vars.disabled.opacity,
          cursor: 'not-allowed',
        },
        '&[data-selected="true"]': forcedColors(forcedColorsPresets.highlightOutline),
      },
    },
    variants: {
      size: {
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
      },
      selected: {
        true: {},
        false: {},
      },
      color: {
        yellow: {
          backgroundColor: vars.yellow.bg,
          color: vars.yellow.fg,
          borderColor: 'transparent',
          selectors: {
            '&[data-selected="true"]': {
              borderColor: 'currentColor',
            },
          },
        },
        blue: {
          backgroundColor: vars.blue.bg,
          color: vars.blue.fg,
          borderColor: 'transparent',
          selectors: {
            '&[data-selected="true"]': {
              borderColor: 'currentColor',
            },
          },
        },
        green: {
          backgroundColor: vars.green.bg,
          color: vars.green.fg,
          borderColor: 'transparent',
          selectors: {
            '&[data-selected="true"]': {
              borderColor: 'currentColor',
            },
          },
        },
        beige: {
          backgroundColor: vars.beige.bg,
          color: vars.beige.fg,
          borderColor: 'transparent',
          selectors: {
            '&[data-selected="true"]': {
              borderColor: 'currentColor',
            },
          },
        },
        pink: {
          backgroundColor: vars.pink.bg,
          color: vars.pink.fg,
          borderColor: 'transparent',
          selectors: {
            '&[data-selected="true"]': {
              borderColor: 'currentColor',
            },
          },
        },
        purple: {
          backgroundColor: vars.purple.bg,
          color: vars.purple.fg,
          borderColor: 'transparent',
          selectors: {
            '&[data-selected="true"]': {
              borderColor: 'currentColor',
            },
          },
        },
        sky: {
          backgroundColor: vars.sky.bg,
          color: vars.sky.fg,
          borderColor: 'transparent',
          selectors: {
            '&[data-selected="true"]': {
              borderColor: 'currentColor',
            },
          },
        },
      },
    },
    compoundVariants: [
      {
        variants: { selected: true, intent: 'primary', variant: 'primary' },
        style: {
          boxShadow: `0 0 0 2px ${vars.surface.bg.DEFAULT}, 0 0 0 4px ${vars.primary.DEFAULT}`,
        },
      },
      {
        variants: { selected: true, intent: 'primary', variant: 'secondary' },
        style: {
          backgroundColor: vars.primary.DEFAULT,
          color: vars.primary.fg,
          borderColor: 'transparent',
        },
      },
      {
        variants: { selected: true, intent: 'primary', variant: 'outline' },
        style: {
          backgroundColor: vars.primary.DEFAULT,
          color: vars.primary.fg,
          borderColor: vars.primary.DEFAULT,
        },
      },
      {
        variants: { selected: true, intent: 'success', variant: 'primary' },
        style: {
          boxShadow: `0 0 0 2px ${vars.surface.bg.DEFAULT}, 0 0 0 4px ${vars.success.bg}`,
        },
      },
      {
        variants: { selected: true, intent: 'success', variant: 'secondary' },
        style: {
          backgroundColor: vars.success.bg,
          color: vars.success.fg,
          borderColor: 'transparent',
        },
      },
      {
        variants: { selected: true, intent: 'success', variant: 'outline' },
        style: {
          backgroundColor: vars.success.bg,
          color: vars.success.fg,
          borderColor: vars.success.bg,
        },
      },
      {
        variants: { selected: true, intent: 'warning', variant: 'primary' },
        style: {
          boxShadow: `0 0 0 2px ${vars.surface.bg.DEFAULT}, 0 0 0 4px ${vars.warning.bg}`,
        },
      },
      {
        variants: { selected: true, intent: 'warning', variant: 'secondary' },
        style: {
          backgroundColor: vars.warning.bg,
          color: vars.warning.fg,
          borderColor: 'transparent',
        },
      },
      {
        variants: { selected: true, intent: 'warning', variant: 'outline' },
        style: {
          backgroundColor: vars.warning.bg,
          color: vars.warning.fg,
          borderColor: vars.warning.bg,
        },
      },
      {
        variants: { selected: true, intent: 'error', variant: 'primary' },
        style: {
          boxShadow: `0 0 0 2px ${vars.surface.bg.DEFAULT}, 0 0 0 4px ${vars.error.bg}`,
        },
      },
      {
        variants: { selected: true, intent: 'error', variant: 'secondary' },
        style: {
          backgroundColor: vars.error.bg,
          color: vars.error.fg,
          borderColor: 'transparent',
        },
      },
      {
        variants: { selected: true, intent: 'error', variant: 'outline' },
        style: {
          backgroundColor: vars.error.bg,
          color: vars.error.fg,
          borderColor: vars.error.bg,
        },
      },
      {
        variants: { selected: true, intent: 'info', variant: 'primary' },
        style: {
          boxShadow: `0 0 0 2px ${vars.surface.bg.DEFAULT}, 0 0 0 4px ${vars.info.bg}`,
        },
      },
      {
        variants: { selected: true, intent: 'info', variant: 'secondary' },
        style: {
          backgroundColor: vars.info.bg,
          color: vars.info.fg,
          borderColor: 'transparent',
        },
      },
      {
        variants: { selected: true, intent: 'info', variant: 'outline' },
        style: {
          backgroundColor: vars.info.bg,
          color: vars.info.fg,
          borderColor: vars.info.bg,
        },
      },
    ],
    defaultVariants: {
      variant: 'secondary',
      intent: 'primary',
      size: 'sm',
      selected: false,
    },
  },
  'tag',
);

const tagContentRecipe = recipe(
  {
    layer: 'components',
    base: {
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
    },
    variants: {
      interactive: {
        true: {
          cursor: 'pointer',
          outline: `2px none ${vars.primary.focus}`,
          outlineOffset: '1px',
          transition: `background-color ${vars.duration.fast} ${vars.ease.default}`,
          ':focus-visible': {
            outlineStyle: 'solid',
          },
          ':disabled': {
            cursor: 'not-allowed',
          },
          selectors: {
            '&:hover:not(:disabled)': {
              backgroundColor: 'color-mix(in srgb, currentColor 8%, transparent)',
            },
            '&:focus-visible': forcedColors(forcedColorsPresets.focusOutlineColor),
          },
        },
        false: {},
      },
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
    },
    compoundVariants: [
      {
        variants: { removable: true, size: 'xs' },
        style: {
          paddingInlineEnd: vars.spacing['2xs'],
        },
      },
      {
        variants: { removable: true, size: 'sm' },
        style: {
          paddingInlineEnd: vars.spacing['2xs'],
        },
      },
      {
        variants: { removable: true, size: 'md' },
        style: {
          paddingInlineEnd: vars.spacing.xs,
        },
      },
    ],
    defaultVariants: {
      interactive: false,
      removable: false,
      size: 'sm',
    },
  },
  'tag-content',
);

const tagRemoveButtonRecipe = recipe(
  {
    layer: 'components',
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
      outline: `2px none ${vars.primary.focus}`,
      outlineOffset: '1px',
      transition: `opacity ${vars.duration.fast} ${vars.ease.default}, background-color ${vars.duration.fast} ${vars.ease.default}`,
      ':hover': {
        opacity: 1,
        backgroundColor: 'color-mix(in srgb, currentColor 14%, transparent)',
      },
      ':focus-visible': {
        opacity: 1,
        outlineStyle: 'solid',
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
        '&:focus-visible': forcedColors(forcedColorsPresets.focusOutlineColor),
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
  /** Unique value identifying this tag within a `Tag.Group`. */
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

  const tagClasses = tagRecipe({
    variant: resolvedVariant,
    intent: resolvedIntent,
    size: resolvedSize,
    color,
    selected: color ? false : isSelected,
  });

  const contentClasses = tagContentRecipe({
    interactive: isSelectable,
    removable,
    size: resolvedSize,
  });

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

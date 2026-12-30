'use client';

import { recipe, cx } from '@cumulo/css';
import React, {
  createContext,
  use,
  useCallback,
  useId,
  useMemo,
  type ReactNode,
  type MouseEvent,
} from 'react';

import { vars } from '../contract.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { useRovingList, type RovingListItem } from '../hooks/useRovingList.js';
import {
  useValueGroup,
  createTypedGroup,
  type ValueGroupProps,
  type ValueItemProps,
  type ValueGroupContextBase,
  type TypedGroup,
} from '../hooks/useValueGroup.js';
import { Button, type ButtonProps, type ButtonVariants } from './Button.js';
import { Stack, type StackProps } from './Stack.js';

type ButtonGroupOrientation = 'horizontal' | 'vertical';
type ButtonGroupSize = NonNullable<ButtonVariants['size']>;
type ButtonGroupVariant = NonNullable<ButtonVariants['variant']>;
type ButtonGroupIntent = NonNullable<ButtonVariants['intent']>;

const buttonGroupRecipe = recipe(
  {
    layer: 'components',
    variants: {
      attached: {
        true: {},
        false: {},
      },
      orientation: {
        horizontal: {},
        vertical: {},
      },
    },
    compoundVariants: [
      {
        variants: { attached: true, orientation: 'horizontal' },
        style: {
          selectors: {
            '& > button:not(:first-child)': {
              borderTopLeftRadius: 0,
              borderBottomLeftRadius: 0,
            },
            '& > button:not(:last-child)': {
              borderTopRightRadius: 0,
              borderBottomRightRadius: 0,
              marginInlineEnd: '-1px',
            },
            '& > button[data-state="active"]': {
              zIndex: vars.z.base,
            },
          },
        },
      },
      {
        variants: { attached: true, orientation: 'vertical' },
        style: {
          selectors: {
            '& > button:not(:first-child)': {
              borderTopLeftRadius: 0,
              borderTopRightRadius: 0,
            },
            '& > button:not(:last-child)': {
              borderBottomLeftRadius: 0,
              borderBottomRightRadius: 0,
            },
          },
        },
      },
    ],
    defaultVariants: {
      attached: false,
      orientation: 'horizontal',
    },
  },
  'button-group',
);

export interface ButtonGroupContextValue<
  T extends string = string,
> extends ValueGroupContextBase<T> {
  size?: ButtonGroupSize;
  activeVariant?: ButtonGroupVariant;
  inactiveVariant?: ButtonGroupVariant;
  intent?: ButtonGroupIntent;
  disabled?: boolean;
  orientation?: ButtonGroupOrientation;
  isSelectable?: boolean;
}

interface ButtonGroupRovingContextValue {
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  registerItem: (entry: RovingListItem) => () => void;
}

const ButtonGroupContext = createContext<ButtonGroupContextValue | null>(null);
const ButtonGroupRovingContext = createContext<ButtonGroupRovingContextValue | null>(null);

export const useButtonGroup = (): ButtonGroupContextValue => {
  const context = use(ButtonGroupContext);
  if (!context) {
    throw new Error('useButtonGroup must be used within a ButtonGroup.Root');
  }
  return context;
};

interface ButtonGroupRootProps<T extends string = string>
  extends Omit<StackProps, 'defaultValue' | 'onChange' | 'value'>, ValueGroupProps<T> {
  /**
   * Layout orientation.
   * @default 'horizontal'
   */
  orientation?: ButtonGroupOrientation;
  /**
   * Control size scale propagated to child buttons.
   * @default 'md'
   */
  size?: ButtonGroupSize;
  /** Button variant applied to the currently selected item (default: 'secondary') */
  activeVariant?: ButtonGroupVariant;
  /** Button variant applied to unselected items (default: 'ghost') */
  inactiveVariant?: ButtonGroupVariant;
  /** Default button intent inherited by items in the group */
  intent?: ButtonGroupIntent;
  /**
   * Disables all buttons in the group.
   * @default false
   */
  disabled?: boolean;
  /**
   * Visually joins adjacent buttons with shared borders and collapsed inner radii.
   * @default false
   */
  attached?: boolean;
  /** `ButtonGroup.Item` elements. */
  children?: ReactNode;
}

function ButtonGroupRoot<T extends string = string>({
  value: controlledValue,
  defaultValue,
  onValueChange,
  orientation = 'horizontal',
  size = 'sm',
  activeVariant = 'secondary',
  inactiveVariant = 'ghost',
  intent,
  disabled = false,
  attached = false,
  direction,
  gap = '2xs',
  align,
  justify,
  wrap,
  inline = true,
  flex,
  onKeyDown,
  className,
  children,
  ref,
  ...props
}: ButtonGroupRootProps<T>): React.JSX.Element {
  const { value, setValue } = useValueGroup<T>({
    value: controlledValue,
    defaultValue,
    onValueChange,
  });

  const isSelectable =
    controlledValue !== undefined || defaultValue !== undefined || onValueChange !== undefined;

  const {
    activeId,
    setActiveId,
    registerItem,
    handleKeyDown: handleListKeyDown,
  } = useRovingList({
    orientation: orientation === 'vertical' ? 'vertical' : wrap === 'wrap' ? 'both' : 'horizontal',
    loop: true,
    fallbackActiveId: value,
  });

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented) return;
      handleListKeyDown(event);
    },
    [handleListKeyDown, onKeyDown],
  );

  const contextValue = useMemo(
    (): ButtonGroupContextValue<T> => ({
      value,
      setValue,
      size,
      activeVariant,
      inactiveVariant,
      intent,
      disabled,
      orientation,
      isSelectable,
    }),
    [
      value,
      setValue,
      size,
      activeVariant,
      inactiveVariant,
      intent,
      disabled,
      orientation,
      isSelectable,
    ],
  );

  const rovingValue = useMemo(
    (): ButtonGroupRovingContextValue => ({
      activeId,
      setActiveId,
      registerItem,
    }),
    [activeId, setActiveId, registerItem],
  );

  const resolvedDirection = direction ?? (orientation === 'vertical' ? 'column' : 'row');
  const resolvedGap = attached ? 'none' : (gap ?? '3xs');
  const resolvedAlign = align ?? (orientation === 'vertical' ? 'stretch' : 'center');
  const groupClasses = buttonGroupRecipe({ attached, orientation });

  return (
    <ButtonGroupContext value={contextValue}>
      <ButtonGroupRovingContext value={rovingValue}>
        <Stack
          ref={ref}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="group"
          data-orientation={orientation}
          data-attached={attached ? 'true' : undefined}
          direction={resolvedDirection}
          gap={resolvedGap}
          align={resolvedAlign}
          justify={justify}
          wrap={wrap}
          inline={inline}
          flex={flex}
          onKeyDown={handleKeyDown}
          className={cx(groupClasses, className)}
          {...props}
        >
          {children}
        </Stack>
      </ButtonGroupRovingContext>
    </ButtonGroupContext>
  );
}

interface ButtonGroupItemProps<T extends string = string>
  extends Omit<ButtonProps, 'value' | 'variant'>, ValueItemProps<T> {
  /** Explicitly marks the item as active when used outside a managed selection group. */
  active?: boolean;
  /** Override the group's activeVariant for this specific item */
  activeVariant?: ButtonGroupVariant;
  /** Override the group's inactiveVariant for this specific item */
  inactiveVariant?: ButtonGroupVariant;
}

function ButtonGroupItem<T extends string = string>({
  value,
  active: propActive,
  activeVariant,
  inactiveVariant,
  intent: itemIntent,
  disabled: itemDisabled,
  size: itemSize,
  width = 'auto',
  tabIndex: tabIndexProp,
  className,
  children,
  onClick,
  onFocus,
  ref,
  ...props
}: ButtonGroupItemProps<T>): React.JSX.Element {
  const context = use(ButtonGroupContext);
  const roving = use(ButtonGroupRovingContext);
  const generatedId = useId();
  const itemId = value ?? generatedId;

  const isToggle = propActive !== undefined || Boolean(context?.isSelectable);
  const isSelected = propActive ?? (context ? context.value === value : false);
  const isDisabled = itemDisabled ?? context?.disabled ?? false;
  const resolvedSize = itemSize ?? context?.size ?? 'sm';
  const resolvedActiveVariant = activeVariant ?? context?.activeVariant ?? 'secondary';
  const resolvedInactiveVariant = inactiveVariant ?? context?.inactiveVariant ?? 'ghost';
  const resolvedIntent = itemIntent ?? context?.intent;

  const registerItem = roving?.registerItem;
  const setActiveId = roving?.setActiveId;
  const registerRef = useCallback(
    (element: HTMLButtonElement | null): (() => void) | void => {
      if (!element || !registerItem) return;
      return registerItem({ id: itemId, element, disabled: isDisabled });
    },
    [isDisabled, itemId, registerItem],
  );
  const mergedRef = useMergeRefs<HTMLButtonElement>(registerRef, ref);

  const handleClick = (e: MouseEvent<HTMLButtonElement>): void => {
    onClick?.(e);
    if (!isDisabled && context) {
      setActiveId?.(itemId);
      context.setValue(value);
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLButtonElement>): void => {
    if (!isDisabled) {
      setActiveId?.(itemId);
    }
    onFocus?.(e);
  };

  const resolvedTabIndex =
    tabIndexProp ??
    (isDisabled
      ? -1
      : roving && roving.activeId !== null
        ? roving.activeId === itemId
          ? 0
          : -1
        : isSelected
          ? 0
          : context?.value === undefined
            ? undefined
            : -1);

  return (
    <Button
      ref={mergedRef}
      type="button"
      tabIndex={resolvedTabIndex}
      data-state={isSelected ? 'active' : 'inactive'}
      aria-pressed={isToggle ? isSelected : undefined}
      variant={isSelected ? resolvedActiveVariant : resolvedInactiveVariant}
      intent={resolvedIntent}
      size={resolvedSize}
      width={width}
      disabled={isDisabled}
      onClick={handleClick}
      onFocus={handleFocus}
      className={className}
      {...props}
    >
      {children}
    </Button>
  );
}

ButtonGroupRoot.displayName = 'ButtonGroup.Root';
ButtonGroupItem.displayName = 'ButtonGroup.Item';

export type TypedButtonGroup<T extends string> = TypedGroup<
  ButtonGroupRootProps<T>,
  ButtonGroupItemProps<T>
>;

/**
 * Creates a strictly typed `ButtonGroup` (`{ Root, Item }`) constrained to value union `T`.
 */
export function createButtonGroup<T extends string>(): TypedButtonGroup<T> {
  return createTypedGroup<ButtonGroupRootProps<T>, ButtonGroupItemProps<T>>(
    ButtonGroupRoot,
    ButtonGroupItem,
  );
}

export { ButtonGroupRoot as Root, ButtonGroupItem as Item, createButtonGroup as create };

export type {
  ButtonGroupRootProps,
  ButtonGroupItemProps,
  ButtonGroupRootProps as RootProps,
  ButtonGroupItemProps as ItemProps,
  ButtonGroupOrientation,
  ButtonGroupSize,
  ButtonGroupVariant,
  ButtonGroupIntent,
};

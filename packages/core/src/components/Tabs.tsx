'use client';

import { recipe, cx, type RecipeVariants } from '@cumulo/css';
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
import type { ElementProps } from '../ElementProps.js';
import { forcedColors, forcedColorsPresets } from '../forcedColors.js';
import { useMergeRefs } from '../hooks/useMergeRefs.js';
import { useRovingList, type RovingListItem } from '../hooks/useRovingList.js';
import {
  useValueGroup,
  createTypedCompound,
  type ValueGroupProps,
  type ValueItemProps,
  type ValueGroupContextBase,
} from '../hooks/useValueGroup.js';
import { focusRing, focusRingStyles } from '../intents.js';
import { Panel } from './Panel.js';
import { Stack } from './Stack.js';

type TabsOrientation = 'horizontal' | 'vertical';
type TabsVariant = 'line' | 'pill' | 'bordered';
type TabsActivationMode = 'automatic' | 'manual';

export interface TabsContextValue<T extends string = string> extends ValueGroupContextBase<T> {
  id: string;
  orientation: TabsOrientation;
  variant: TabsVariant;
  activationMode: TabsActivationMode;
}

interface TabsRovingContextValue {
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  registerItem: (entry: RovingListItem) => () => void;
}

const TabsContext = createContext<TabsContextValue | null>(null);
const TabsRovingContext = createContext<TabsRovingContextValue | null>(null);

export const useTabs = (): TabsContextValue => {
  const context = use(TabsContext);
  if (!context) {
    throw new Error('useTabs must be used within a Tabs.Root');
  }
  return context;
};

/* -------------------------------------------------------------------------------------------------
 * TabsRoot
 * -----------------------------------------------------------------------------------------------*/

interface TabsProps<T extends string = string>
  extends Omit<ElementProps<HTMLDivElement>, 'defaultValue' | 'onChange'>, ValueGroupProps<T> {
  /**
   * Layout and arrow-key navigation orientation.
   * @default 'horizontal'
   */
  orientation?: TabsOrientation;
  /**
   * Visual tab list and trigger style.
   * @default 'line'
   */
  variant?: TabsVariant;
  /**
   * Whether arrow keys automatically activate tabs or only move focus until Enter/Space is pressed.
   * @default 'automatic'
   */
  activationMode?: TabsActivationMode;
  /** `Tabs.List` and `Tabs.Content` subcomponents. */
  children?: ReactNode;
}

function TabsRoot<T extends string = string>({
  value: controlledValue,
  defaultValue,
  onValueChange,
  orientation = 'horizontal',
  variant = 'line',
  activationMode = 'automatic',
  id: providedId,
  className,
  children,
  ref,
  ...props
}: TabsProps<T>): React.JSX.Element {
  const { value, setValue } = useValueGroup<T>({
    value: controlledValue,
    defaultValue,
    onValueChange,
  });

  const generatedId = useId();
  const id = providedId || generatedId;

  const contextValue = useMemo(
    (): TabsContextValue<T> => ({
      id,
      value,
      setValue,
      orientation,
      variant,
      activationMode,
    }),
    [id, value, setValue, orientation, variant, activationMode],
  );

  const isVertical = orientation === 'vertical';

  return (
    <TabsContext value={contextValue}>
      <Stack
        ref={ref}
        id={id}
        data-orientation={orientation}
        direction={isVertical ? 'row' : 'column'}
        gap={isVertical ? 'md' : 'none'}
        align={isVertical ? 'start' : 'stretch'}
        className={className}
        {...props}
      >
        {children}
      </Stack>
    </TabsContext>
  );
}

/* -------------------------------------------------------------------------------------------------
 * TabsList
 * -----------------------------------------------------------------------------------------------*/

const tabsListRecipe = recipe(
  {
    layer: 'components',
    base: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: vars.spacing['3xs'],
      boxSizing: 'border-box',
    },
    variants: {
      variant: {
        line: {},
        pill: {
          padding: vars.spacing['xs'],
          backgroundColor: vars.surface.secondary.DEFAULT,
          borderRadius: vars.radius.lg,
        },
        bordered: {
          padding: vars.spacing['xs'],
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: vars.surface.border,
          borderRadius: vars.radius.lg,
          backgroundColor: vars.surface.bg.DEFAULT,
        },
      },
      orientation: {
        horizontal: {
          flexDirection: 'row',
        },
        vertical: {
          flexDirection: 'column',
          alignItems: 'start',
        },
      },
    },
    compoundVariants: [
      {
        variants: { variant: 'line', orientation: 'horizontal' },
        style: {
          borderBottomWidth: 1,
          borderBottomStyle: 'solid',
          borderBottomColor: vars.surface.border,
        },
      },
      {
        variants: { variant: 'line', orientation: 'vertical' },
        style: {
          borderInlineStartWidth: 1,
          borderInlineStartStyle: 'solid',
          borderInlineStartColor: vars.surface.border,
        },
      },
    ],
    defaultVariants: {
      variant: 'line',
      orientation: 'horizontal',
    },
  },
  'tabs-list',
);

function TabsList({
  className,
  onKeyDown,
  children,
  ref,
  ...props
}: ElementProps<HTMLDivElement>): React.JSX.Element {
  const { orientation, variant, activationMode, value, setValue } = useTabs();
  const classes = tabsListRecipe({ orientation, variant });

  const handleNavigate = useCallback(
    (id: string) => {
      if (activationMode === 'automatic' && id !== value) {
        setValue(id);
      }
    },
    [activationMode, setValue, value],
  );

  const {
    activeId,
    setActiveId,
    registerItem,
    handleKeyDown: handleListKeyDown,
  } = useRovingList({
    orientation,
    loop: true,
    fallbackActiveId: value,
    onNavigate: handleNavigate,
  });

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented) return;
      handleListKeyDown(event);
    },
    [handleListKeyDown, onKeyDown],
  );

  const rovingValue = useMemo(
    (): TabsRovingContextValue => ({
      activeId,
      setActiveId,
      registerItem,
    }),
    [activeId, setActiveId, registerItem],
  );

  return (
    <TabsRovingContext value={rovingValue}>
      <Panel
        scrollbar="thin"
        scroll={orientation === 'vertical' ? 'y' : 'x'}
        direction={orientation === 'vertical' ? 'column' : 'row'}
        ref={ref}
        role="tablist"
        divider={false}
        aria-orientation={orientation}
        onKeyDown={handleKeyDown}
        className={cx(classes, className)}
        {...props}
      >
        {children}
      </Panel>
    </TabsRovingContext>
  );
}

/* -------------------------------------------------------------------------------------------------
 * TabsTrigger (TabsTab)
 * -----------------------------------------------------------------------------------------------*/

const tabsTriggerRecipe = recipe(
  {
    layer: 'components',
    extend: [focusRing],
    base: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: vars.font.sans,
      fontSize: vars.font.size.sm,
      fontWeight: vars.font.weight.medium,
      padding: `${vars.spacing.xs} ${vars.spacing.md}`,
      color: vars.surface.muted,
      backgroundColor: 'transparent',
      border: 'none',
      cursor: 'pointer',
      userSelect: 'none',
      transition: `all ${vars.duration.fast} ${vars.ease.default}`,
      textDecoration: 'none',
      position: 'relative',
      ':hover': {
        color: vars.surface.fg,
      },
      ':disabled': {
        opacity: vars.disabled.opacity,
        cursor: 'not-allowed',
      },
    },
    variants: {
      variant: {
        line: {
          borderRadius: 0,
        },
        pill: {
          borderRadius: vars.radius.md,
        },
        bordered: {
          borderRadius: vars.radius.md,
        },
      },
      orientation: {
        horizontal: {},
        vertical: {
          width: '100%',
        },
      },
      selected: {
        true: {
          fontWeight: vars.font.weight.semibold,
        },
        false: {},
      },
    },
    compoundVariants: [
      {
        variants: { variant: 'line', orientation: 'horizontal' },
        style: {
          borderBottomWidth: 2,
          borderBottomStyle: 'solid',
          borderBottomColor: 'transparent',
        },
      },
      {
        variants: { variant: 'line', orientation: 'horizontal', selected: true },
        style: {
          // Use a fixed shade rather than DEFAULT so intent-style overrides (e.g. pastel) stay legible
          borderBottomColor: vars.primary['600'],
          color: vars.primary['600'],
        },
      },
      {
        variants: { variant: 'line', orientation: 'vertical' },
        style: {
          width: '100%',
          justifyContent: 'flex-start',
          borderInlineStartWidth: 2,
          borderInlineStartStyle: 'solid',
          borderInlineStartColor: 'transparent',
        },
      },
      {
        variants: { variant: 'line', orientation: 'vertical', selected: true },
        style: {
          borderInlineStartColor: vars.primary['600'],
          color: vars.primary['600'],
        },
      },

      {
        variants: { variant: 'pill', selected: true },
        style: {
          color: vars.surface.fg,
          backgroundColor: vars.surface.bg.DEFAULT,
          boxShadow: vars.shadow['0'],
          ...forcedColors(forcedColorsPresets.highlightOutline),
        },
      },
      {
        variants: { variant: 'bordered', selected: true },
        style: {
          color: vars.surface.fg,
          backgroundColor: vars.surface.secondary.DEFAULT,
          boxShadow: vars.shadow['0'],
          ...forcedColors(forcedColorsPresets.highlightOutline),
        },
      },
      {
        variants: { variant: 'pill', orientation: 'vertical' },
        style: {
          width: '100%',
        },
      },
    ],
    defaultVariants: {
      variant: 'line',
      orientation: 'horizontal',
      selected: false,
    },
  },
  'tabs-trigger',
);

type TabsTriggerVariants = RecipeVariants<typeof tabsTriggerRecipe>;

interface TabsTriggerProps<T extends string = string>
  extends Omit<ElementProps<HTMLButtonElement>, 'value' | 'defaultValue'>, ValueItemProps<T> {
  /**
   * Disables this tab trigger and skips it during keyboard arrow navigation.
   * @default false
   */
  disabled?: boolean;
  /** Tab trigger label. */
  children?: ReactNode;
}

function TabsTrigger<T extends string = string>({
  value: tabValue,
  disabled = false,
  tabIndex: tabIndexProp,
  className,
  children,
  onClick,
  onFocus,
  onKeyDown,
  ref,
  ...props
}: TabsTriggerProps<T>): React.JSX.Element {
  const { id: rootId, value, setValue, variant, orientation } = useTabs();
  const roving = use(TabsRovingContext);
  const isSelected = value === tabValue;

  const tabId = `${rootId}-tab-${tabValue}`;
  const panelId = `${rootId}-panel-${tabValue}`;

  const registerItem = roving?.registerItem;
  const setActiveId = roving?.setActiveId;
  const registerRef = useCallback(
    (element: HTMLButtonElement | null): (() => void) | void => {
      if (!element || !registerItem) return;
      return registerItem({ id: tabValue, element, disabled });
    },
    [disabled, registerItem, tabValue],
  );
  const mergedRef = useMergeRefs<HTMLButtonElement>(registerRef, ref);

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (!event.defaultPrevented && !disabled) {
        setActiveId?.(tabValue);
        setValue(tabValue);
      }
    },
    [disabled, onClick, setActiveId, setValue, tabValue],
  );

  const handleFocus = useCallback(
    (event: React.FocusEvent<HTMLButtonElement>) => {
      if (!disabled) {
        setActiveId?.(tabValue);
      }
      onFocus?.(event);
    },
    [disabled, onFocus, setActiveId, tabValue],
  );

  const classes = tabsTriggerRecipe({
    variant,
    orientation,
    selected: isSelected,
  });

  const resolvedTabIndex =
    tabIndexProp ??
    (disabled
      ? -1
      : roving && roving.activeId !== null
        ? roving.activeId === tabValue
          ? 0
          : -1
        : isSelected
          ? 0
          : value === undefined
            ? undefined
            : -1);

  return (
    <button
      ref={mergedRef}
      id={tabId}
      role="tab"
      type="button"
      aria-selected={isSelected}
      aria-controls={panelId}
      tabIndex={resolvedTabIndex}
      disabled={disabled}
      onClick={handleClick}
      onFocus={handleFocus}
      onKeyDown={onKeyDown}
      className={cx(classes, className)}
      {...props}
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------------------------------
 * TabsContent (TabsPanel)
 * -----------------------------------------------------------------------------------------------*/

const tabsContentRecipe = recipe(
  {
    layer: 'components',
    base: focusRingStyles,
    variants: {
      orientation: {
        horizontal: {
          paddingTop: vars.spacing.md,
        },
        vertical: {
          paddingTop: 0,
          flex: 1,
        },
      },
    },
    defaultVariants: {
      orientation: 'horizontal',
    },
  },
  'tabs-content',
);

type TabsContentVariants = RecipeVariants<typeof tabsContentRecipe>;

interface TabsContentProps<T extends string = string>
  extends Omit<ElementProps<HTMLDivElement>, 'defaultValue'>, ValueItemProps<T> {
  /**
   * Whether to keep the tab panel mounted in the DOM when inactive (using `hidden`).
   * @default false
   */
  keepMounted?: boolean;
  children?: ReactNode;
}

function TabsContent<T extends string = string>({
  value: panelValue,
  keepMounted = false,
  className,
  children,
  ref,
  ...props
}: TabsContentProps<T>): React.JSX.Element | null {
  const { id: rootId, value, orientation } = useTabs();
  const isSelected = value === panelValue;

  const tabId = `${rootId}-tab-${panelValue}`;
  const panelId = `${rootId}-panel-${panelValue}`;

  if (!isSelected && !keepMounted) {
    return null;
  }

  const classes = tabsContentRecipe({ orientation });

  return (
    <div
      ref={ref}
      id={panelId}
      role="tabpanel"
      aria-labelledby={tabId}
      tabIndex={isSelected ? 0 : -1}
      hidden={!isSelected ? true : undefined}
      className={cx(classes, className)}
      {...props}
    >
      {children}
    </div>
  );
}

TabsRoot.displayName = 'Tabs.Root';
TabsList.displayName = 'Tabs.List';
TabsTrigger.displayName = 'Tabs.Trigger';
TabsContent.displayName = 'Tabs.Content';

type TabsListProps = ElementProps<HTMLDivElement>;

export interface TypedTabs<T extends string> {
  Root: (props: TabsProps<T>) => React.JSX.Element;
  List: (props: TabsListProps) => React.JSX.Element;
  Trigger: (props: TabsTriggerProps<T>) => React.JSX.Element;
  Content: (props: TabsContentProps<T>) => React.JSX.Element | null;
}

/**
 * Creates a strictly typed `Tabs` (`{ Root, List, Trigger, Content }`) constrained to value union `T`.
 */
export function createTabs<T extends string>(): TypedTabs<T> {
  return createTypedCompound({
    Root: TabsRoot,
    List: TabsList,
    Trigger: TabsTrigger,
    Content: TabsContent,
  });
}

export {
  TabsRoot as Root,
  TabsList as List,
  TabsTrigger as Trigger,
  TabsContent as Content,
  createTabs as create,
};

export type {
  TabsProps,
  TabsListProps,
  TabsTriggerProps,
  TabsContentProps,
  TabsProps as RootProps,
  TabsListProps as ListProps,
  TabsTriggerProps as TriggerProps,
  TabsContentProps as ContentProps,
  TabsTriggerVariants as TriggerVariants,
  TabsContentVariants as ContentVariants,
  TabsOrientation,
  TabsVariant,
};

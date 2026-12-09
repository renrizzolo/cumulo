'use client';

import { recipe, style, cx } from '@cumulo/css';
import React, {
  createContext,
  use,
  useState,
  useCallback,
  useId,
  useMemo,
  useEffect,
  type ReactNode,
  type MouseEvent,
} from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { usePartsRegistry } from '../hooks/usePartsRegistry.js';
import { Button, type ButtonProps } from './Button.js';
import { StackProps, VStack } from './Stack.js';

export type CollapsiblePart = 'trigger' | 'content';

export interface CollapsibleContextValue {
  id: string;
  open: boolean;
  onOpenToggle: () => void;
  disabled: boolean;
  contentId: string;
  triggerId: string;
  registerPart: (part: CollapsiblePart, id: string) => () => void;
}

const CollapsibleContext = createContext<CollapsibleContextValue | null>(null);

export const useCollapsible = (): CollapsibleContextValue => {
  const context = use(CollapsibleContext);
  if (!context) {
    throw new Error('useCollapsible must be used within a Collapsible.Root');
  }
  return context;
};

/* -------------------------------------------------------------------------------------------------
 * CollapsibleRoot
 * -----------------------------------------------------------------------------------------------*/

interface CollapsibleProps extends StackProps {
  /** Controlled expanded state. */
  open?: boolean;
  /**
   * Initial expanded state for uncontrolled usage.
   * @default false
   */
  defaultOpen?: boolean;
  /** Callback fired when the expanded state changes. */
  onOpenChange?: (open: boolean) => void;
  /**
   * Disables toggling of the collapsible section.
   * @default false
   */
  disabled?: boolean;
  /** Collapsible trigger and content subcomponents. */
  children?: ReactNode;
}

function CollapsibleRoot({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  disabled = false,
  id: providedId,
  className,
  children,
  ref,
  ...props
}: CollapsibleProps): React.JSX.Element {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  const generatedId = useId();
  const id = providedId || generatedId;
  const { registerPart, parts } = usePartsRegistry<CollapsiblePart>();

  const triggerId = parts.trigger || `${id}-trigger`;
  const contentId = parts.content || `${id}-content`;

  const onOpenToggle = useCallback(() => {
    if (disabled) return;
    const nextOpen = !open;
    if (!isControlled) {
      setUncontrolledOpen(nextOpen);
    }
    onOpenChange?.(nextOpen);
  }, [disabled, isControlled, onOpenChange, open]);

  const contextValue = useMemo(
    (): CollapsibleContextValue => ({
      id,
      open,
      onOpenToggle,
      disabled,
      contentId,
      triggerId,
      registerPart,
    }),
    [id, open, onOpenToggle, disabled, contentId, triggerId, registerPart],
  );

  return (
    <CollapsibleContext.Provider value={contextValue}>
      <VStack
        ref={ref}
        id={id}
        data-state={open ? 'open' : 'closed'}
        data-disabled={disabled ? '' : undefined}
        className={className}
        {...props}
      >
        {children}
      </VStack>
    </CollapsibleContext.Provider>
  );
}

/* -------------------------------------------------------------------------------------------------
 * CollapsibleTrigger
 * -----------------------------------------------------------------------------------------------*/

type CollapsibleTriggerProps = ButtonProps;

function CollapsibleTrigger({
  id: providedId,
  children,
  onClick,
  className,
  ref,
  variant = 'ghost',
  'aria-controls': ariaControls,
  ...props
}: CollapsibleTriggerProps): React.JSX.Element {
  const { open, onOpenToggle, disabled, contentId, triggerId, registerPart } = useCollapsible();
  const id = providedId || triggerId;

  useEffect(() => {
    if (providedId) {
      return registerPart('trigger', providedId);
    }
  }, [providedId, registerPart]);

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (!event.defaultPrevented) {
        onOpenToggle();
      }
    },
    [onClick, onOpenToggle],
  );

  return (
    <Button
      ref={ref}
      id={id}
      type="button"
      variant={variant}
      aria-expanded={open}
      aria-controls={ariaControls || contentId}
      aria-disabled={disabled || undefined}
      data-state={open ? 'open' : 'closed'}
      data-disabled={disabled ? '' : undefined}
      disabled={disabled}
      onClick={handleClick}
      className={className}
      {...props}
    >
      {children}
    </Button>
  );
}

/* -------------------------------------------------------------------------------------------------
 * CollapsibleContent
 * -----------------------------------------------------------------------------------------------*/

interface CollapsibleContentProps extends ElementProps<HTMLElement> {
  /** Collapsible panel contents. */
  children?: ReactNode;
  /** Optional class name applied to the inner grid-row wrapper element. */
  innerClassName?: string;
  /** Sets the content width to `'full'` (`100%`) when specified. */
  width?: 'full';
}

const collapsibleContentRecipe = recipe(
  {
    layer: 'components',
    base: {
      display: 'grid',
      gridTemplateRows: '0fr',
      transition: `grid-template-rows ${vars.duration.normal} ${vars.ease.default}, opacity ${vars.duration.fast} ${vars.ease.default}`,
      opacity: 0,
      visibility: 'hidden',
      overflow: 'clip',
      overflowClipMargin: '6px',
    },
    variants: {
      open: {
        true: {
          gridTemplateRows: '1fr',
          opacity: 1,
          visibility: 'visible',
        },
        false: {
          gridTemplateRows: '0fr',
          opacity: 0,
          visibility: 'hidden',
        },
      },
      width: {
        full: { width: '100%' },
      },
    },
    defaultVariants: {
      open: false,
    },
  },
  'collapsible-content',
);

const collapsibleInnerStyle = style(
  {
    minHeight: 0,
    minWidth: 0,
  },
  { layer: 'components' },
);

function CollapsibleContent({
  id: providedId,
  children,
  className,
  innerClassName,
  width,
  ref,
  'aria-labelledby': ariaLabelledby,
  ...props
}: CollapsibleContentProps): React.JSX.Element {
  const { open, contentId, triggerId, registerPart } = useCollapsible();
  const id = providedId || contentId;

  useEffect(() => {
    if (providedId) {
      return registerPart('content', providedId);
    }
  }, [providedId, registerPart]);

  return (
    <section
      ref={ref}
      id={id}
      aria-labelledby={ariaLabelledby || triggerId}
      data-state={open ? 'open' : 'closed'}
      className={cx(collapsibleContentRecipe({ open, width }), className)}
      {...props}
    >
      <div className={cx(collapsibleInnerStyle.className, innerClassName)}>{children}</div>
    </section>
  );
}

CollapsibleRoot.displayName = 'Collapsible.Root';
CollapsibleTrigger.displayName = 'Collapsible.Trigger';
CollapsibleContent.displayName = 'Collapsible.Content';

export { CollapsibleRoot as Root, CollapsibleTrigger as Trigger, CollapsibleContent as Content };

export type {
  CollapsibleProps as RootProps,
  CollapsibleTriggerProps as TriggerProps,
  CollapsibleContentProps as ContentProps,
};

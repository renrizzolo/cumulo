'use client';

import { recipe, style, cx, type RecipeVariants } from '@cumulo/css';
import React, { useId, useEffect } from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import {
  FieldContext,
  useField,
  useOptionalField,
  type FieldContextValue,
  type UseFieldItemOptions,
} from '../hooks/useField.js';
import { usePartsRegistry } from '../hooks/usePartsRegistry.js';
import { gapStyles } from '../layout.js';
import { textBase } from '../typography.js';
import { Checkbox, type CheckboxProps } from './Checkbox.js';
import { Input, type InputProps } from './Input.js';
import { Label, type LabelProps } from './Label.js';
import { Radio, type RadioProps } from './Radio.js';
import { Root as RadioGroupRoot, type RadioGroupRootProps } from './RadioGroup.js';
import { Root as Select, type RootProps as SelectProps } from './Select.js';
import { Slider, type SliderProps } from './Slider.js';
import { Stack, type StackProps } from './Stack.js';
import { Switch, type SwitchProps } from './Switch.js';
import { Textarea, type TextareaProps } from './Textarea.js';

export {
  FieldContext,
  useField,
  useOptionalField,
  type FieldContextValue,
  type UseFieldItemOptions,
};

const fieldIds = {
  description: (id: string) => `${id}-description`,
  error: (id: string) => `${id}-error`,
};

const fieldGroupRecipe = recipe(
  {
    layer: 'components',
    extend: [gapStyles],
    base: {
      display: 'flex',
      width: '100%',
      border: 'none',
      padding: 0,
      margin: 0,
      minWidth: 0,
    },
    variants: {
      direction: {
        row: { flexDirection: 'row' },
        column: { flexDirection: 'column' },
        'row-reverse': { flexDirection: 'row-reverse' },
        'column-reverse': { flexDirection: 'column-reverse' },
      },
    },
    responsiveVariants: ['direction', 'gap'],
    defaultVariants: {
      direction: 'column',
      gap: 'md',
    },
  },
  'field-group',
);

type FieldGroupVariants = RecipeVariants<typeof fieldGroupRecipe>;

interface FieldGroupProps extends ElementProps<HTMLFieldSetElement> {
  /** Layout direction of grouped fields. @default 'column' */
  direction?: FieldGroupVariants['direction'];
  /** Gap scale between grouped fields. @default 'md' */
  gap?: FieldGroupVariants['gap'];
  /** Field group contents (typically `<Field.Label>` / `<legend>` and field controls). */
  children?: React.ReactNode;
}

const fieldDescriptionStyle = style(
  {
    ...textBase,
    fontSize: vars.font.size.xs,
    lineHeight: vars.line.height.normal,
    color: vars.surface.muted,
    margin: 0,
    fontFamily: vars.font.sans,
  },
  { layer: 'components' },
);

const fieldErrorStyle = style(
  {
    ...textBase,
    fontSize: vars.font.size.sm,
    fontWeight: vars.font.weight.normal,
    lineHeight: vars.line.height.normal,
    color: vars.error.secondary.fg,
    margin: 0,
    fontFamily: vars.font.sans,
  },
  { layer: 'components' },
);

interface FieldProps extends StackProps {
  /** Field subcomponents (`Field.Label`, `Field.Input`, `Field.Description`, `Field.Error`, etc.). */
  children?: React.ReactNode;
  /** Marks the field as invalid, propagating `aria-invalid` and error intent to child controls. Inferred automatically when `Field.Error` is mounted. */
  invalid?: boolean;
  /** Disables child controls inside this field. */
  disabled?: boolean;
  /** Marks child controls inside this field as required and renders a visual indicator on `Field.Label`. */
  required?: boolean;
}

function FieldRoot({
  id: providedId,
  className,
  children,
  invalid,
  disabled = false,
  required = false,
  direction = 'column',
  gap = 'sm',
  ref,
  ...props
}: FieldProps): React.JSX.Element {
  const generatedId = useId();
  const id = providedId || generatedId;
  const { registerPart, getPartId, hasPart, parts } = usePartsRegistry();

  const hasError = invalid ?? Boolean(parts['error']);

  const contextValue = React.useMemo(
    (): FieldContextValue => ({
      id,
      hasError,
      disabled,
      required,
      registerPart,
      getPartId,
      hasPart,
    }),
    [id, hasError, disabled, required, registerPart, getPartId, hasPart],
  );

  return (
    <FieldContext value={contextValue}>
      <Stack ref={ref} direction={direction} gap={gap} className={className} {...props}>
        {children}
      </Stack>
    </FieldContext>
  );
}

function FieldInput(props: InputProps): React.JSX.Element {
  useField();
  return <Input {...props} />;
}

function FieldSelect<T extends string = string>(props: SelectProps<T>): React.JSX.Element {
  useField();
  return <Select<T> {...props} />;
}

function FieldGroup({
  direction = 'column',
  gap = 'md',
  className,
  children,
  ref,
  ...props
}: FieldGroupProps): React.JSX.Element {
  return (
    <fieldset ref={ref} className={cx(fieldGroupRecipe({ direction, gap }), className)} {...props}>
      {children}
    </fieldset>
  );
}

function FieldDescription({
  children,
  id: providedId,
  className,
  ...props
}: ElementProps<HTMLParagraphElement>): React.JSX.Element {
  const { id: fieldId, registerPart } = useField();
  const id = providedId || fieldIds.description(fieldId);

  useEffect(() => {
    return registerPart('description', id);
  }, [registerPart, id]);

  return (
    <p id={id} className={cx(fieldDescriptionStyle, className)} {...props}>
      {children}
    </p>
  );
}

interface FieldErrorProps extends ElementProps<HTMLParagraphElement> {
  children?: React.ReactNode;
}

function FieldError({
  children,
  id: providedId,
  className,
  ...props
}: FieldErrorProps): React.JSX.Element {
  const { id: fieldId, registerPart } = useField();
  const id = providedId || fieldIds.error(fieldId);

  useEffect(() => {
    return registerPart('error', id);
  }, [registerPart, id]);

  return (
    <p id={id} aria-live="polite" className={cx(fieldErrorStyle, className)} {...props}>
      {children}
    </p>
  );
}

function FieldLabel(props: LabelProps): React.JSX.Element {
  useField();
  return <Label {...props} />;
}

function FieldTextarea(props: TextareaProps): React.JSX.Element {
  useField();
  return <Textarea {...props} />;
}

function FieldCheckbox(props: CheckboxProps): React.JSX.Element {
  useField();
  return <Checkbox {...props} />;
}

function FieldSwitch(props: SwitchProps): React.JSX.Element {
  useField();
  return <Switch {...props} />;
}

function FieldSlider(props: SliderProps): React.JSX.Element {
  useField();
  return <Slider {...props} />;
}

function FieldRadio<T extends string = string>(props: RadioProps<T>): React.JSX.Element {
  useField();
  return <Radio<T> {...props} />;
}

function FieldRadioGroup<T extends string = string>(
  props: RadioGroupRootProps<T>,
): React.JSX.Element {
  useField();
  return <RadioGroupRoot<T> {...props} />;
}

FieldRoot.displayName = 'Field.Root';
FieldInput.displayName = 'Field.Input';
FieldSelect.displayName = 'Field.Select';
FieldTextarea.displayName = 'Field.Textarea';
FieldCheckbox.displayName = 'Field.Checkbox';
FieldSwitch.displayName = 'Field.Switch';
FieldSlider.displayName = 'Field.Slider';
FieldRadio.displayName = 'Field.Radio';
FieldRadioGroup.displayName = 'Field.RadioGroup';
FieldLabel.displayName = 'Field.Label';
FieldError.displayName = 'Field.Error';
FieldDescription.displayName = 'Field.Description';
FieldGroup.displayName = 'Field.Group';

type FieldInputProps = InputProps;
type FieldSelectProps<T extends string = string> = SelectProps<T>;
type FieldTextareaProps = TextareaProps;
type FieldCheckboxProps = CheckboxProps;
type FieldSwitchProps = SwitchProps;
type FieldSliderProps = SliderProps;
type FieldRadioProps<T extends string = string> = RadioProps<T>;
type FieldRadioGroupProps<T extends string = string> = RadioGroupRootProps<T>;
type FieldLabelProps = LabelProps;
type FieldDescriptionProps = ElementProps<HTMLParagraphElement>;

export {
  FieldRoot as Root,
  FieldInput as Input,
  FieldSelect as Select,
  FieldTextarea as Textarea,
  FieldCheckbox as Checkbox,
  FieldSwitch as Switch,
  FieldSlider as Slider,
  FieldRadio as Radio,
  FieldRadioGroup as RadioGroup,
  FieldLabel as Label,
  FieldError as Error,
  FieldDescription as Description,
  FieldGroup as Group,
};

export type {
  FieldProps as RootProps,
  FieldInputProps as InputProps,
  FieldSelectProps as SelectProps,
  FieldTextareaProps as TextareaProps,
  FieldCheckboxProps as CheckboxProps,
  FieldSwitchProps as SwitchProps,
  FieldSliderProps as SliderProps,
  FieldRadioProps as RadioProps,
  FieldRadioGroupProps as RadioGroupProps,
  FieldLabelProps as LabelProps,
  FieldErrorProps as ErrorProps,
  FieldDescriptionProps as DescriptionProps,
  FieldGroupProps as GroupProps,
  FieldGroupVariants as GroupVariants,
};

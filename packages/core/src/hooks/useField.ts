'use client';

import { createContext, use, useEffect } from 'react';

import { mergeIdRefs } from './useRender.js';

export interface FieldContextValue {
  id: string;
  hasError: boolean;
  disabled: boolean;
  required: boolean;
  registerPart: (part: string, id: string) => () => void;
  getPartId: (part: string) => string | undefined;
  hasPart: (part: string) => boolean;
}

export const FieldContext = createContext<FieldContextValue | null>(null);

export const useField = (): FieldContextValue => {
  const field = use(FieldContext);
  if (!field) {
    throw new Error('useField must be used within a Field.Root');
  }
  return field;
};

export const useOptionalField = (): FieldContextValue | null => {
  return use(FieldContext);
};

export interface UseFieldItemOptions {
  part?: string;
  id?: string;
  disabled?: boolean;
  required?: boolean;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  intent?: 'default' | 'error';
  skipWhenGrouped?: boolean;
}

export interface UseFieldItemReturn {
  id: string | undefined;
  labelledBy: string | undefined;
  describedBy: string | undefined;
  hasError: boolean;
  disabled: boolean | undefined;
  required: boolean | undefined;
  resolvedIntent: 'default' | 'error';
  inField: boolean;
}

export function useOptionalFieldItem({
  part = 'input',
  id: providedId,
  disabled: providedDisabled,
  required: providedRequired,
  'aria-labelledby': ariaLabelledby,
  'aria-describedby': ariaDescribedby,
  intent,
  skipWhenGrouped = false,
}: UseFieldItemOptions = {}): UseFieldItemReturn {
  const field = useOptionalField();
  const skipForGroup = skipWhenGrouped && Boolean(field?.hasPart('radiogroup'));
  const activeField = skipForGroup ? null : field;
  const resolvedId = activeField ? providedId || activeField.id : providedId;
  const registerPart = activeField?.registerPart;

  useEffect(() => {
    if (!registerPart || !resolvedId) return;
    return registerPart(part, resolvedId);
  }, [registerPart, part, resolvedId]);

  if (!activeField) {
    const hasError = field ? field.hasError || intent === 'error' : intent === 'error';
    return {
      id: providedId,
      labelledBy: ariaLabelledby,
      describedBy: ariaDescribedby,
      hasError,
      disabled: providedDisabled ?? (field?.disabled ? true : undefined),
      required: providedRequired ?? (field?.required ? true : undefined),
      resolvedIntent: hasError ? 'error' : (intent ?? 'default'),
      inField: Boolean(field),
    };
  }

  const labelId = activeField.getPartId('label');
  const descriptionId = activeField.getPartId('description');
  const errorId = activeField.getPartId('error');

  const labelledBy = mergeIdRefs(ariaLabelledby, labelId);
  const describedBy = mergeIdRefs(ariaDescribedby, descriptionId, errorId);

  const hasError = activeField.hasError || intent === 'error';
  const resolvedIntent: 'default' | 'error' = hasError ? 'error' : (intent ?? 'default');

  return {
    id: resolvedId,
    labelledBy,
    describedBy,
    hasError,
    disabled: providedDisabled ?? (activeField.disabled ? true : undefined),
    required: providedRequired ?? (activeField.required ? true : undefined),
    resolvedIntent,
    inField: true,
  };
}

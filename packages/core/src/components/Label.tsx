'use client';

import { style, cx } from '@cumulo/css';
import React, { useEffect } from 'react';

import { vars } from '../contract.js';
import type { ElementProps } from '../ElementProps.js';
import { useOptionalField } from '../hooks/useField.js';
import { textBase } from '../typography.js';

const labelStyle = style(
  {
    fontSize: vars.font.size.sm,
    fontWeight: vars.font.weight.medium,
    lineHeight: vars.line.height.none,
    color: vars.surface.fg,
    fontFamily: vars.font.sans,
    userSelect: 'none',
    minWidth: 'max-content',
    ...textBase,
  },
  { layer: 'components' },
);

const requiredIndicatorStyle = style(
  {
    color: vars.error.secondary.fg,
    marginInlineStart: vars.spacing['3xs'],
  },
  { prefix: 'field-required', layer: 'components' },
);

export interface LabelProps extends ElementProps<HTMLLabelElement> {
  /** ID of the form control associated with this label. */
  htmlFor?: string;
  /** Label text or contents. */
  children?: React.ReactNode;
}

export function Label({
  className,
  children,
  htmlFor: providedHtmlFor,
  id: providedId,
  ref,
  ...props
}: LabelProps): React.JSX.Element {
  const field = useOptionalField();
  const inputId = field?.getPartId('input');
  const isFieldLabel =
    field !== null &&
    (providedHtmlFor === undefined || providedHtmlFor === field.id || providedHtmlFor === inputId);
  const id = providedId ?? (isFieldLabel ? `${field.id}-label` : undefined);
  const htmlFor =
    providedHtmlFor ??
    (isFieldLabel ? (inputId ?? (field.hasPart('radiogroup') ? undefined : field.id)) : undefined);
  const registerPart = isFieldLabel ? field.registerPart : undefined;

  useEffect(() => {
    if (!registerPart || !id) return;
    return registerPart('label', id);
  }, [registerPart, id]);

  return (
    <label ref={ref} id={id} htmlFor={htmlFor} className={cx(labelStyle, className)} {...props}>
      {children}
      {isFieldLabel && field.required ? (
        <span aria-hidden="true" className={requiredIndicatorStyle.className}>
          *
        </span>
      ) : null}
    </label>
  );
}

Label.displayName = 'Label';

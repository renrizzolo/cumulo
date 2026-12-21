import type React from 'react';

/** Narrow down the given react element types */
type HTMLAttributesFor<T> = T extends HTMLInputElement
  ? React.InputHTMLAttributes<T>
  : T extends HTMLButtonElement
    ? React.ButtonHTMLAttributes<T>
    : T extends HTMLAnchorElement
      ? React.AnchorHTMLAttributes<T>
      : T extends HTMLTextAreaElement
        ? React.TextareaHTMLAttributes<T>
        : T extends HTMLSelectElement
          ? React.SelectHTMLAttributes<T>
          : T extends HTMLOptionElement
            ? React.OptionHTMLAttributes<T>
            : T extends HTMLOptGroupElement
              ? React.OptgroupHTMLAttributes<T>
              : T extends HTMLDetailsElement
                ? React.DetailsHTMLAttributes<T>
                : T extends HTMLLabelElement
                  ? React.LabelHTMLAttributes<T>
                  : T extends HTMLTableCellElement
                    ? React.ThHTMLAttributes<T> & React.TdHTMLAttributes<T>
                    : T extends HTMLDialogElement
                      ? React.DialogHTMLAttributes<T>
                      : T extends HTMLImageElement
                        ? React.ImgHTMLAttributes<T>
                        : T extends HTMLProgressElement
                          ? React.ProgressHTMLAttributes<T>
                          : T extends HTMLFormElement
                            ? React.FormHTMLAttributes<T>
                            : T extends HTMLFieldSetElement
                              ? React.FieldsetHTMLAttributes<T>
                              : T extends HTMLOListElement
                                ? React.OlHTMLAttributes<T>
                                : T extends HTMLLIElement
                                  ? React.LiHTMLAttributes<T>
                                  : T extends SVGSVGElement
                                    ? React.SVGAttributes<T>
                                    : React.HTMLAttributes<T>;

/**
 * Components that extend HTML elements omit noisy/rarely-used global HTML attributes,
 * while automatically including element-specific attributes (e.g., input, button, anchor attributes).
 */
export type ElementProps<T> = Omit<
  HTMLAttributesFor<T>,
  | 'contentEditable'
  | 'dangerouslySetInnerHTML'
  | 'suppressContentEditableWarning'
  | 'accessKey'
  | 'contextMenu'
  | 'radioGroup'
  | 'is'
  | 'about'
  | 'content'
  | 'datatype'
  | 'inlist'
  | 'part'
  | 'prefix'
  | 'property'
  | 'resource'
  | 'rev'
  | 'typeof'
  | 'vocab'
  | 'autoSave'
  | 'color'
  | 'results'
  | 'security'
  | 'unselectable'
  | 'itemProp'
  | 'itemScope'
  | 'itemType'
  | 'itemID'
  | 'itemRef'
  | 'exportparts'
  | 'size'
> & {
  popover?: 'auto' | 'manual' | 'hint' | '' | boolean;
  popoverTarget?: string;
  popoverTargetAction?: 'toggle' | 'show' | 'hide';
  ref?: React.Ref<T>;
};

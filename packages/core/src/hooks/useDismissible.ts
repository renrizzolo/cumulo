'use client';

import { useEffect, useEffectEvent, useId, useRef } from 'react';

const dismissibleStack = new Map<string, () => void>();

function isTopLayer(id: string): boolean {
  return id === Array.from(dismissibleStack.keys()).at(-1);
}

function addLayer(id: string, onDismiss: () => void): void {
  if (dismissibleStack.has(id)) {
    throw new Error('unexpected dismissible layer id exists');
  }

  dismissibleStack.set(id, onDismiss);
}

function removeLayer(id: string): void {
  dismissibleStack.delete(id);
}

export function safeHidePopover(el: HTMLElement | null): boolean {
  if (el && 'hidePopover' in el && typeof el.hidePopover === 'function') {
    try {
      el.hidePopover();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

function safeTogglePopover(el: HTMLElement | null): boolean {
  if (el && 'togglePopover' in el && typeof el.togglePopover === 'function') {
    try {
      el.togglePopover();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function handlePopoverToggleEvent(
  e: React.ToggleEvent<HTMLDivElement>,
  setOpen: (open: boolean) => void,
  onToggle?: React.ToggleEventHandler<HTMLDivElement>,
): void {
  if (e.target !== e.currentTarget) return;
  onToggle?.(e);
  if (e.newState) {
    setOpen(e.newState === 'open');
  }
}

export function safeShowPopover(el: HTMLElement | null): void {
  if (!el || !('showPopover' in el) || typeof el.showPopover !== 'function') return;
  try {
    let isOpen = false;
    try {
      isOpen = el.matches?.(':popover-open') ?? false;
    } catch {
      isOpen = false;
    }
    if (!isOpen) {
      el.showPopover();
    }
  } catch {
    // Ignore if element is not in document yet or transitions
  }
}

export function togglePopoverFromTrigger(
  el: HTMLElement | null,
  button: HTMLElement,
  fallbackToggle: () => void,
): void {
  // In synthetic environments (like JSDOM / Vitest) where button popoverTarget is not dispatched by browser engine
  if (el && 'togglePopover' in el && typeof el.togglePopover === 'function') {
    if (!('popoverTargetElement' in button) && !('popoverTargetAction' in button)) {
      if (!safeTogglePopover(el)) {
        fallbackToggle();
      }
    }
  } else {
    fallbackToggle();
  }
}

export function useDismissible<T extends HTMLElement = HTMLDivElement>(props: {
  onDismiss: () => void;
  onDismissOutside?: () => void;
  dismissOnClickOutside: boolean;
  dismissOnEscape?: boolean;
  ignoreRefs?: ReadonlyArray<React.RefObject<HTMLElement | null>>;
  open?: boolean;
}): React.RefObject<T | null> {
  const ref = useRef<T | null>(null);
  const id = useId();

  const {
    onDismiss,
    onDismissOutside,
    ignoreRefs,
    open,
    dismissOnClickOutside,
    dismissOnEscape = true,
  } = props;

  // Sync native HTML popover API show/hide when open is controlled
  useEffect(() => {
    const el = ref.current;
    if (!el || open === undefined) return;
    if (open) {
      safeShowPopover(el);
    } else {
      safeHidePopover(el);
    }
  }, [open]);

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!dismissOnEscape || event.defaultPrevented) {
      return;
    }
    if (!isTopLayer(id)) {
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      onDismiss();
    }
  });

  const handleClickOutside = useEffectEvent((event: Event) => {
    if (!dismissOnClickOutside || event.defaultPrevented) {
      return;
    }

    if (!isTopLayer(id)) {
      return;
    }

    const target = event.target;
    if (ref.current && target instanceof Node && !ref.current.contains(target)) {
      const isIgnored = ignoreRefs?.some((ignoreRef) => ignoreRef.current?.contains(target));
      if (isIgnored) {
        return;
      }
      // Do not call event.preventDefault() so the browser can naturally focus/activate
      // the clicked outside element instead of trapping or losing focus.
      event.stopPropagation();
      event.stopImmediatePropagation();
      (onDismissOutside ?? onDismiss)();
    }
  });

  const handleLayerDismiss = useEffectEvent(() => {
    onDismiss();
  });

  useEffect(() => {
    if (open !== undefined && !open) {
      return;
    }

    addLayer(id, handleLayerDismiss);

    const outsideEvent = typeof PointerEvent !== 'undefined' ? 'pointerdown' : 'mousedown';
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener(outsideEvent, handleClickOutside);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener(outsideEvent, handleClickOutside);
      removeLayer(id);
    };
  }, [id, open]);

  return ref;
}

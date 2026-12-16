import { style } from '@cumulo/css';
import { createElement } from 'react';
import type React from 'react';

/**
 * Shared style for icon wrapper slots. Centers the icon and normalizes direct `<svg>`
 * children to fill the wrapper's width and height regardless of the icon library's
 * intrinsic `width`/`height` attributes.
 */
export const iconSlotStyle = style(
  {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    selectors: {
      '& > svg': {
        width: '100%',
        height: '100%',
        display: 'block',
        flexShrink: 0,
      },
    },
  },
  { prefix: 'icon-slot', layer: 'components' },
);

export interface IconComponentProps {
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}

export type IconComponent = React.ComponentType<IconComponentProps>;

export interface BuiltInIconMap {
  check: true;
  indeterminate: true;
  chevronDown: true;
  chevronRight: true;
  close: true;
  info: true;
  success: true;
  warning: true;
  error: true;
  sun: true;
  moon: true;
  system: true;
  user: true;
  sidebarExpandLeft: true;
  sidebarCollapseLeft: true;
  sidebarExpandRight: true;
  sidebarCollapseRight: true;
}

export type BuiltInIconName = keyof BuiltInIconMap;

/**
 * Declaration-merging interface for registering app-specific icon names
 * usable with `registerIcons()`, `getIcon()`, `renderIcon()`, and `<Icon name="..." />`.
 *
 * @example
 * declare module '@cumulo/core/icons' {
 *   interface CustomIcons {
 *     search: true;
 *     menu: true;
 *   }
 * }
 */
// oxlint-disable-next-line typescript/no-empty-object-type
export interface CustomIcons {}

export type IconName = Extract<keyof (BuiltInIconMap & CustomIcons), string>;

export type IconRegistry = Partial<Record<IconName, IconComponent>>;

const GLOBAL_ICONS_KEY = Symbol.for('__CUMULO_ICONS__');
const DEFAULT_ICON_PROPS: IconComponentProps = { 'aria-hidden': 'true' };

function isIconMap(value: unknown): value is Map<string, IconComponent> {
  return value instanceof Map;
}

function getIconStore(): Map<string, IconComponent> {
  const existing: unknown = Reflect.get(globalThis, GLOBAL_ICONS_KEY);
  if (isIconMap(existing)) {
    return existing;
  }
  const store = new Map<string, IconComponent>();
  Reflect.set(globalThis, GLOBAL_ICONS_KEY, store);
  return store;
}

/**
 * Registers one or more icon components globally for Cumulo built-in slots
 * and `<Icon name="..." />`. Merges with previously registered icons.
 *
 * Call once at app startup (module scope). In React Server Component apps,
 * import your icon registration module from both the root server layout and
 * the root client entry so server and client bundles stay in sync.
 */
export function registerIcons(icons: IconRegistry): void {
  const store = getIconStore();
  for (const [name, component] of Object.entries(icons)) {
    if (component !== undefined) {
      store.set(name, component);
    }
  }
}

/**
 * Looks up a registered icon by semantic name, returning `fallback` when unregistered.
 */
export function getIcon(name: IconName): IconComponent | undefined;
export function getIcon(name: IconName, fallback: IconComponent): IconComponent;
export function getIcon(name: IconName, fallback?: IconComponent): IconComponent | undefined {
  return getIconStore().get(name) ?? fallback;
}

/**
 * Resolves and renders a registered icon (or fallback) as a React element.
 */
export function renderIcon(name: IconName): React.ReactElement | null;
export function renderIcon(
  name: IconName,
  fallback: IconComponent,
  props?: IconComponentProps,
): React.ReactElement;
export function renderIcon(
  name: IconName,
  fallback?: IconComponent,
  props?: IconComponentProps,
): React.ReactElement | null;
export function renderIcon(
  name: IconName,
  fallback?: IconComponent,
  props: IconComponentProps = DEFAULT_ICON_PROPS,
): React.ReactElement | null {
  const Resolved = getIconStore().get(name) ?? fallback;
  if (!Resolved) {
    return null;
  }
  return createElement(Resolved, props);
}

/**
 * Clears all registered icons, restoring Cumulo's built-in SVG defaults.
 * Primarily intended for test isolation.
 */
export function resetIcons(): void {
  getIconStore().clear();
}

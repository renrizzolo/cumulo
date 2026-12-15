/**
 * Pure list of icon names registered in `apps/docs/src/icons.ts`.
 *
 * Kept separate from the Heroicons imports so server/codegen modules (such as
 * the Generative UI catalog and Netlify compose function) can reference the
 * exact registered icon enum without bundling SVG React components.
 */
export const DOCS_CUSTOM_ICON_NAMES = [
  // Navigation & arrows
  'chevronLeft',
  'chevronUp',
  'arrowRight',
  'arrowLeft',
  'arrowUpRight',
  'externalLink',
  'home',
  'menu',
  'undo',
  'redo',
  'refresh',
  'moreHorizontal',
  'moreVertical',
  // Actions & editing
  'search',
  'plus',
  'trash',
  'edit',
  'copy',
  'download',
  'upload',
  'filter',
  'sliders',
  'settings',
  'palette',
  'share',
  'link',
  // Layout & files
  'dashboard',
  'folder',
  'document',
  'archive',
  'bookmark',
  'tag',
  'cube',
  'photo',
  // Communication & people
  'users',
  'bell',
  'mail',
  'chat',
  'phone',
  'inbox',
  'send',
  // Time & location
  'calendar',
  'clock',
  'mapPin',
  'globe',
  // Commerce & business
  'creditCard',
  'banknotes',
  'cart',
  'shoppingBag',
  'receipt',
  'briefcase',
  'building',
  // Analytics & engineering
  'chartBar',
  'chartPie',
  'trendingUp',
  'trendingDown',
  'cpu',
  'server',
  'cloud',
  'terminal',
  'code',
  'wrench',
  // Security & visibility
  'lock',
  'key',
  'shield',
  'eye',
  'eyeOff',
  // Highlights & media
  'star',
  'heart',
  'fire',
  'sparkles',
  'bolt',
  'rocket',
  'lightbulb',
  'trophy',
  'flag',
  'play',
  'pause',
] as const;

export type DocsCustomIconName = (typeof DOCS_CUSTOM_ICON_NAMES)[number];

export const DOCS_ICON_NAMES = [
  // Built-in @cumulo/core slots registered in docs
  'check',
  'indeterminate',
  'chevronDown',
  'chevronRight',
  'close',
  'info',
  'success',
  'warning',
  'error',
  'sun',
  'moon',
  'system',
  'user',
  ...DOCS_CUSTOM_ICON_NAMES,
] as const;

export type DocsIconName = (typeof DOCS_ICON_NAMES)[number];

declare module '@cumulo/core/icons' {
  interface CustomIcons extends Record<DocsCustomIconName, true> {}
}

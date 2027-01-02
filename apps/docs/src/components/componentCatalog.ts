import type { RouteHtml, RoutePath } from '@renr/parcel-rsc-router';

export type ComponentRoutePath = Extract<RoutePath, `/components/${string}`>;
export type GuideRoutePath = Exclude<RoutePath, ComponentRoutePath>;

export interface NavItem<P extends RoutePath = RoutePath> {
  readonly label: string;
  readonly path: P;
  readonly htmlPath: RouteHtml;
  readonly badge?: string | React.ReactNode;
  readonly keywords?: readonly string[];
}

export interface NavSection<P extends RoutePath = RoutePath> {
  readonly title: string;
  readonly items: readonly NavItem<P>[];
}

/**
 * Compile-time exhaustiveness guard ensuring every route matching `ExpectedPath`
 * in `apps/docs/routes.ts` is represented in the navigation config.
 */
export function defineNavSections<ExpectedPath extends RoutePath>() {
  return function <const T extends readonly NavSection<ExpectedPath>[]>(
    sections: T,
    ..._missing: Exclude<ExpectedPath, T[number]['items'][number]['path']> extends never
      ? []
      : [missingRoute: Exclude<ExpectedPath, T[number]['items'][number]['path']>]
  ): readonly NavSection<ExpectedPath>[] {
    return sections;
  };
}

export const COMPONENT_SECTIONS = defineNavSections<ComponentRoutePath>()([
  {
    title: 'Layout',
    items: [
      {
        label: 'AppFrame',
        path: '/components/app-frame',
        htmlPath: '/components/app-frame.html',
        keywords: ['shell', 'application', 'layout', 'main', 'header'],
      },
      {
        label: 'Bleed',
        path: '/components/bleed',
        htmlPath: '/components/bleed.html',
        keywords: ['breakout', 'full-width', 'container', 'edge-to-edge', 'layout'],
      },
      {
        label: 'Card',
        path: '/components/card',
        htmlPath: '/components/card.html',
        keywords: ['box', 'panel', 'tile', 'container', 'surface'],
      },
      {
        label: 'Container',
        path: '/components/container',
        htmlPath: '/components/container.html',
        keywords: ['wrapper', 'max-width', 'responsive', 'center'],
      },
      {
        label: 'Divider',
        path: '/components/divider',
        htmlPath: '/components/divider.html',
        keywords: ['separator', 'hr', 'line', 'border'],
      },
      {
        label: 'Flow',
        path: '/components/flow',
        htmlPath: '/components/flow.html',
        keywords: ['prose', 'article', 'vertical rhythm', 'spacing'],
      },
      {
        label: 'Grid',
        path: '/components/grid',
        htmlPath: '/components/grid.html',
        keywords: ['css grid', 'columns', 'rows', 'colspan', 'auto-fit', 'layout'],
      },
      {
        label: 'Header',
        path: '/components/header',
        htmlPath: '/components/header.html',
        keywords: ['title', 'heading', 'description', 'section header', 'actions'],
      },
      {
        label: 'Panel',
        path: '/components/panel',
        htmlPath: '/components/panel.html',
        keywords: ['scroll', 'pane', 'section', 'divider'],
      },
      {
        label: 'PanelSplitter',
        path: '/components/panel-splitter',
        htmlPath: '/components/panel-splitter.html',
        keywords: ['resize', 'drag', 'splitter', 'handle', 'separator', 'sidebar', 'panel'],
      },
      {
        label: 'SidePanel',
        path: '/components/side-panel',
        htmlPath: '/components/side-panel.html',
        keywords: ['inspector', 'aside', 'drawer', 'chat', 'panel', 'resizable', 'layout'],
      },
      {
        label: 'Stack',
        path: '/components/stack',
        htmlPath: '/components/stack.html',
        keywords: ['hstack', 'vstack', 'flex', 'row', 'column', 'gap'],
      },
      {
        label: 'Surface',
        path: '/components/surface',
        htmlPath: '/components/surface.html',
        keywords: ['background', 'elevation', 'level', 'box', 'layer'],
      },
    ],
  },
  {
    title: 'Navigation',
    items: [
      {
        label: 'Link',
        path: '/components/link',
        htmlPath: '/components/link.html',
        keywords: ['anchor', 'href', 'url', 'external', 'navigation'],
      },
      {
        label: 'Sidebar',
        path: '/components/sidebar',
        htmlPath: '/components/sidebar.html',
        keywords: ['drawer', 'rail', 'navigation', 'aside', 'docked', 'floating'],
      },
      {
        label: 'SideNav',
        path: '/components/side-nav',
        htmlPath: '/components/side-nav.html',
        keywords: ['menu', 'navigation', 'links', 'sidebar', 'group'],
      },
      {
        label: 'Tabs',
        path: '/components/tabs',
        htmlPath: '/components/tabs.html',
        keywords: ['tablist', 'tabpanel', 'switch', 'navigation'],
      },
      {
        label: 'TopNav',
        path: '/components/top-nav',
        htmlPath: '/components/top-nav.html',
        keywords: ['header', 'navbar', 'topbar', 'navigation', 'appbar', 'brand'],
      },
    ],
  },
  {
    title: 'Forms & Inputs',
    items: [
      {
        label: 'Button',
        path: '/components/button',
        htmlPath: '/components/button.html',
        keywords: ['action', 'click', 'submit', 'cta', 'icon button'],
      },
      {
        label: 'ButtonGroup',
        path: '/components/button-group',
        htmlPath: '/components/button-group.html',
        keywords: ['toolbar', 'segmented', 'buttons', 'split'],
      },
      {
        label: 'Checkbox',
        path: '/components/checkbox',
        htmlPath: '/components/checkbox.html',
        keywords: ['check', 'tick', 'boolean', 'multi-select', 'form'],
      },
      {
        label: 'Field',
        path: '/components/field',
        htmlPath: '/components/field.html',
        keywords: ['form', 'label', 'error', 'description', 'validation', 'control'],
      },
      {
        label: 'Input',
        path: '/components/input',
        htmlPath: '/components/input.html',
        keywords: ['text', 'textfield', 'search', 'email', 'password', 'form'],
      },
      {
        label: 'Label',
        path: '/components/label',
        htmlPath: '/components/label.html',
        keywords: ['label', 'htmlFor', 'required', 'caption', 'form'],
      },
      {
        label: 'Radio',
        path: '/components/radio',
        htmlPath: '/components/radio.html',
        keywords: ['radiogroup', 'option', 'single-select', 'choice', 'form'],
      },
      {
        label: 'RadioGroup',
        path: '/components/radio-group',
        htmlPath: '/components/radio-group.html',
        keywords: ['radio', 'group', 'single-select', 'choice', 'form'],
      },
      {
        label: 'Select',
        path: '/components/select',
        htmlPath: '/components/select.html',
        keywords: ['dropdown', 'option', 'picker', 'choice', 'form'],
      },
      {
        label: 'Slider',
        path: '/components/slider',
        htmlPath: '/components/slider.html',
        keywords: ['range', 'volume', 'scrubber', 'track', 'thumb', 'form'],
      },
      {
        label: 'Switch',
        path: '/components/switch',
        htmlPath: '/components/switch.html',
        keywords: ['toggle', 'boolean', 'on off', 'settings', 'form'],
      },
      {
        label: 'Textarea',
        path: '/components/textarea',
        htmlPath: '/components/textarea.html',
        keywords: ['multiline', 'text', 'comment', 'form'],
      },
    ],
  },
  {
    title: 'Data Display',
    items: [
      {
        label: 'Avatar',
        path: '/components/avatar',
        htmlPath: '/components/avatar.html',
        keywords: ['user', 'profile', 'image', 'initials', 'avatar', 'badge', 'group'],
      },
      {
        label: 'Badge',
        path: '/components/badge',
        htmlPath: '/components/badge.html',
        keywords: ['tag', 'pill', 'status', 'chip', 'label', 'count'],
      },
      {
        label: 'Carousel',
        path: '/components/carousel',
        htmlPath: '/components/carousel.html',
        keywords: ['slider', 'gallery', 'scroll-snap', 'slides', 'swipe', 'loop', 'indicators'],
      },
      {
        label: 'DescriptionList',
        path: '/components/description-list',
        htmlPath: '/components/description-list.html',
        keywords: ['dl', 'dt', 'dd', 'description list', 'definition list', 'term', 'layout'],
      },
      {
        label: 'List',
        path: '/components/list',
        htmlPath: '/components/list.html',
        keywords: ['bullet', 'ordered', 'unordered', 'icon list', 'item', 'marker', 'layout'],
      },
      {
        label: 'Table',
        path: '/components/table',
        htmlPath: '/components/table.html',
        keywords: ['grid', 'data', 'rows', 'columns', 'thead', 'tbody'],
      },
      {
        label: 'Tag',
        path: '/components/tag',
        htmlPath: '/components/tag.html',
        keywords: ['tag', 'tag group', 'chip', 'pill', 'filter', 'removable', 'selectable'],
      },
      {
        label: 'Timeline',
        path: '/components/timeline',
        htmlPath: '/components/timeline.html',
        keywords: [
          'timeline',
          'ruler',
          'zoom',
          'pan',
          'gantt',
          'sprint',
          'schedule',
          'chart',
          'lanes',
          'minimap',
          'scrubber',
          'markers',
        ],
      },
    ],
  },
  {
    title: 'Feedback',
    items: [
      {
        label: 'Alert',
        path: '/components/alert',
        htmlPath: '/components/alert.html',
        keywords: ['banner', 'callout', 'notice', 'warning', 'error', 'status', 'feedback'],
      },
      {
        label: 'Progress',
        path: '/components/progress',
        htmlPath: '/components/progress.html',
        keywords: ['progressbar', 'loading', 'meter', 'percentage', 'status', 'indeterminate'],
      },
      {
        label: 'Shimmer',
        path: '/components/shimmer',
        htmlPath: '/components/shimmer.html',
        keywords: ['loading', 'overlay', 'streaming', 'sweep', 'placeholder', 'busy'],
      },
      {
        label: 'Skeleton',
        path: '/components/skeleton',
        htmlPath: '/components/skeleton.html',
        keywords: ['placeholder', 'loading', 'shimmer', 'pulse', 'streaming'],
      },
      {
        label: 'Spinner',
        path: '/components/spinner',
        htmlPath: '/components/spinner.html',
        keywords: ['loading', 'progress', 'indicator', 'busy', 'wait'],
      },
    ],
  },
  {
    title: 'Overlays',
    items: [
      {
        label: 'Dialog',
        path: '/components/dialog',
        htmlPath: '/components/dialog.html',
        keywords: ['modal', 'popup', 'alert', 'confirm', 'overlay'],
      },
      {
        label: 'Menu',
        path: '/components/menu',
        htmlPath: '/components/menu.html',
        keywords: ['dropdown', 'actions', 'context', 'menuitem', 'popover', 'overlay'],
      },
      {
        label: 'Popover',
        path: '/components/popover',
        htmlPath: '/components/popover.html',
        keywords: ['dropdown', 'menu', 'floating', 'anchor', 'overlay'],
      },
      {
        label: 'Tooltip',
        path: '/components/tooltip',
        htmlPath: '/components/tooltip.html',
        keywords: ['hint', 'hover', 'floating', 'info', 'overlay'],
      },
    ],
  },
  {
    title: 'Typography',
    items: [
      {
        label: 'Code',
        path: '/components/code',
        htmlPath: '/components/code.html',
        keywords: ['inline code', 'monospace', 'snippet', 'kbd', 'pre'],
      },
      {
        label: 'Heading',
        path: '/components/heading',
        htmlPath: '/components/heading.html',
        keywords: ['h1', 'h2', 'h3', 'h4', 'title', 'header', 'typography'],
      },
      {
        label: 'Kbd',
        path: '/components/kbd',
        htmlPath: '/components/kbd.html',
        keywords: ['keyboard', 'shortcut', 'hotkey', 'keycap', 'command'],
      },
      {
        label: 'Text',
        path: '/components/text',
        htmlPath: '/components/text.html',
        keywords: ['paragraph', 'span', 'body', 'copy', 'label', 'typography'],
      },
    ],
  },
  {
    title: 'Disclosure',
    items: [
      {
        label: 'Collapsible',
        path: '/components/collapsible',
        htmlPath: '/components/collapsible.html',
        keywords: ['accordion', 'disclosure', 'expand', 'collapse', 'details'],
      },
      {
        label: 'Details',
        path: '/components/details',
        htmlPath: '/components/details.html',
        keywords: ['accordion', 'disclosure', 'summary', 'faq', 'expand', 'collapse'],
      },
    ],
  },
  {
    title: 'Utilities',
    items: [
      {
        label: 'Icon',
        path: '/components/icon',
        htmlPath: '/components/icon.html',
        keywords: ['svg', 'glyph', 'symbol', 'heroicons', 'lucide', 'registerIcons'],
      },
      {
        label: 'ThemeToggle',
        path: '/components/theme-toggle',
        htmlPath: '/components/theme-toggle.html',
        keywords: ['dark mode', 'light mode', 'color scheme', 'appearance', 'sun', 'moon'],
      },
    ],
  },
]);

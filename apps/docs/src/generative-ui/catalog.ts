import type { PanelDividerProp } from '@cumulo/core/components/Panel';
import { defineCatalog } from '@json-render/core';
import { schema } from '@json-render/react/schema';
import { z } from 'zod';

import { DOCS_ICON_NAMES, type DocsIconName } from '../iconNames';

const trimLower = (value: unknown): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

function normalizeIconKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[-_\s]+/g, '');
}

const ICON_NAME_LOOKUP: ReadonlyMap<string, DocsIconName> = new Map(
  DOCS_ICON_NAMES.map((name) => [normalizeIconKey(name), name]),
);

const ICON_NAME_ALIASES: Readonly<Record<string, DocsIconName>> = {
  // Alerts & status
  alerttriangle: 'warning',
  exclamationtriangle: 'warning',
  trianglealert: 'warning',
  alert: 'error',
  alertcircle: 'error',
  alertoctagon: 'error',
  exclamationcircle: 'error',
  circlealert: 'error',
  xcircle: 'error',
  infocircle: 'info',
  informationcircle: 'info',
  helpcircle: 'info',
  circlehelp: 'info',
  checkcircle: 'success',
  checkcircle2: 'success',
  circlecheck: 'success',
  // Energy, analytics & finance
  zap: 'bolt',
  lightning: 'bolt',
  flash: 'bolt',
  power: 'bolt',
  battery: 'bolt',
  batterycharging: 'bolt',
  activity: 'trendingUp',
  pulse: 'trendingUp',
  heartbeat: 'trendingUp',
  linechart: 'trendingUp',
  chartline: 'trendingUp',
  barchart: 'chartBar',
  barchart2: 'chartBar',
  barchart3: 'chartBar',
  piechart: 'chartPie',
  dollar: 'banknotes',
  dollarsign: 'banknotes',
  currency: 'banknotes',
  wallet: 'banknotes',
  coins: 'banknotes',
  thermometer: 'fire',
  flame: 'fire',
  // Actions & UI
  x: 'close',
  xmark: 'close',
  cancel: 'close',
  magnifyingglass: 'search',
  pencil: 'edit',
  pencilsquare: 'edit',
  edit2: 'edit',
  edit3: 'edit',
  trash2: 'trash',
  delete: 'trash',
  remove: 'trash',
  clipboard: 'copy',
  clipboardcopy: 'copy',
  rotateccw: 'refresh',
  rotatecw: 'refresh',
  refreshcw: 'refresh',
  refreshccw: 'refresh',
  sync: 'refresh',
  arrowpath: 'refresh',
  cog: 'settings',
  gear: 'settings',
  slidershorizontal: 'sliders',
  slidersvertical: 'sliders',
  adjustments: 'sliders',
  funnel: 'filter',
  external: 'externalLink',
  ellipsis: 'moreHorizontal',
  ellipsishorizontal: 'moreHorizontal',
  ellipsisvertical: 'moreVertical',
  add: 'plus',
  pluscircle: 'plus',
  // Objects & domain
  shoppingcart: 'cart',
  file: 'document',
  filetext: 'document',
  documenttext: 'document',
  files: 'document',
  folderopen: 'folder',
  envelope: 'mail',
  email: 'mail',
  messagesquare: 'chat',
  messagecircle: 'chat',
  comment: 'chat',
  mappinned: 'mapPin',
  location: 'mapPin',
  pin: 'mapPin',
  calendardays: 'calendar',
  date: 'calendar',
  shieldalert: 'shield',
  shieldcheck: 'shield',
  security: 'shield',
  lockclosed: 'lock',
  padlock: 'lock',
  keyround: 'key',
  eyeslash: 'eyeOff',
  award: 'trophy',
  crown: 'trophy',
  medal: 'trophy',
  wand: 'sparkles',
  wand2: 'sparkles',
  magic: 'sparkles',
  layoutdashboard: 'dashboard',
  squares2x2: 'dashboard',
  database: 'server',
  harddrive: 'server',
  serverstack: 'server',
  package: 'cube',
  box: 'cube',
  image: 'photo',
  camera: 'photo',
  usercircle: 'user',
  person: 'user',
  profile: 'user',
  team: 'users',
  people: 'users',
  group: 'users',
  building2: 'building',
  office: 'building',
  paperairplane: 'send',
  paperplane: 'send',
  monitor: 'system',
  laptop: 'system',
  desktop: 'system',
  wrenchscrewdriver: 'wrench',
  tool: 'wrench',
  command: 'terminal',
  commandline: 'terminal',
  cli: 'terminal',
  shell: 'terminal',
  code2: 'code',
  codebracket: 'code',
  swatch: 'palette',
  paintbrush: 'palette',
};

export const iconNameSchema = z.enum(DOCS_ICON_NAMES);
export const iconSizeSchema = z.enum(['2xs', 'xs', 'sm', 'md', 'lg', 'xl', 'inherit']);
export const iconColorSchema = z.enum([
  'inherit',
  'default',
  'muted',
  'subtle',
  'primary',
  'success',
  'warning',
  'error',
  'info',
]);

export const intentSchema = z.enum(['primary', 'success', 'warning', 'error', 'info']);
export const alertIntentSchema = z.enum(['info', 'success', 'warning', 'error']);
export const badgeColorSchema = z.enum([
  'yellow',
  'blue',
  'green',
  'beige',
  'pink',
  'purple',
  'sky',
]);
export const avatarColorSchema = z.enum([
  'yellow',
  'blue',
  'green',
  'beige',
  'pink',
  'purple',
  'sky',
  'neutral',
]);
export const avatarShapeSchema = z.enum(['circle', 'square', 'squircle', 'rounded']);
export const flexDirectionSchema = z.enum(['row', 'column', 'row-reverse', 'column-reverse']);
export const panelDirectionSchema = z.enum(['row', 'column']);
export const flexAlignSchema = z.enum(['start', 'center', 'end', 'stretch', 'baseline']);
export const flexJustifySchema = z.enum(['start', 'center', 'end', 'between', 'around', 'evenly']);
export const orientationSchema = z.enum(['horizontal', 'vertical']);
export const flexSchema = z.union([z.literal(1), z.enum(['auto', 'initial', 'none'])]);
export const panelDividerSchema = z.enum([
  'none',
  'all',
  'top',
  'bottom',
  'left',
  'right',
  'x',
  'y',
]);
const triggerVariantSchema = z.enum(['primary', 'secondary', 'outline', 'ghost']);
const buttonSizeSchema = z.enum(['xs', 'sm', 'md', 'lg']);

const iconSizeCoercer = z.preprocess(trimLower, iconSizeSchema).optional().catch(undefined);
const iconColorCoercer = z.preprocess(trimLower, iconColorSchema).optional().catch(undefined);
const badgeColorCoercer = z.preprocess(trimLower, badgeColorSchema).optional().catch(undefined);
const avatarColorCoercer = z.preprocess(trimLower, avatarColorSchema).optional().catch(undefined);
const directionCoercer = z.preprocess(trimLower, flexDirectionSchema).optional().catch(undefined);
const panelDirectionCoercer = z
  .preprocess(trimLower, panelDirectionSchema)
  .optional()
  .catch(undefined);
const alignCoercer = z.preprocess(trimLower, flexAlignSchema).optional().catch(undefined);
const justifyCoercer = z.preprocess(trimLower, flexJustifySchema).optional().catch(undefined);
const orientationCoercer = z.preprocess(trimLower, orientationSchema).optional().catch(undefined);
const flexCoercer = z
  .preprocess((value) => (value === '1' ? 1 : trimLower(value)), flexSchema)
  .optional()
  .catch(undefined);

export const parseIconName = (value: unknown): DocsIconName | undefined => {
  if (typeof value !== 'string') return undefined;
  const key = normalizeIconKey(value);
  const direct = ICON_NAME_LOOKUP.get(key) ?? ICON_NAME_ALIASES[key];
  if (direct) return direct;
  if (key.endsWith('icon') && key.length > 4) {
    const stripped = key.slice(0, -4);
    return ICON_NAME_LOOKUP.get(stripped) ?? ICON_NAME_ALIASES[stripped];
  }
  return undefined;
};
export const parseIconSize = (value: unknown): z.infer<typeof iconSizeSchema> | undefined =>
  iconSizeCoercer.parse(value);
export const parseIconColor = (value: unknown): z.infer<typeof iconColorSchema> | undefined =>
  iconColorCoercer.parse(value);
export const parseBadgeColor = (value: unknown): z.infer<typeof badgeColorSchema> | undefined =>
  badgeColorCoercer.parse(value);
export const parseAvatarColor = (value: unknown): z.infer<typeof avatarColorSchema> | undefined =>
  avatarColorCoercer.parse(value);
export const parseDirection = (value: unknown): z.infer<typeof flexDirectionSchema> | undefined =>
  directionCoercer.parse(value);
export const parsePanelDirection = (
  value: unknown,
): z.infer<typeof panelDirectionSchema> | undefined => panelDirectionCoercer.parse(value);
export const parseAlign = (value: unknown): z.infer<typeof flexAlignSchema> | undefined =>
  alignCoercer.parse(value);
export const parseJustify = (value: unknown): z.infer<typeof flexJustifySchema> | undefined =>
  justifyCoercer.parse(value);
export const parseOrientation = (value: unknown): z.infer<typeof orientationSchema> | undefined =>
  orientationCoercer.parse(value);
export const parseFlex = (value: unknown): z.infer<typeof flexSchema> | undefined =>
  flexCoercer.parse(value);

const PANEL_DIVIDER_MAP: Readonly<Record<string, PanelDividerProp>> = {
  all: true,
  bottom: 'bottom',
  top: ['top'],
  left: ['left'],
  right: ['right'],
  x: ['left', 'right'],
  y: ['top', 'bottom'],
};

export function toPanelDivider(value: unknown): PanelDividerProp | undefined {
  return typeof value === 'string' ? PANEL_DIVIDER_MAP[value] : undefined;
}

const menuLeafItemSchema = z.object({
  label: z.string(),
  value: z.string(),
  icon: iconNameSchema.nullable().optional(),
  shortcut: z.string().nullable().optional(),
  intent: z.enum(['default', 'error']).nullable().optional(),
  disabled: z.boolean().nullable().optional(),
});

const menuSubItemSchema = menuLeafItemSchema.extend({
  children: z.array(menuLeafItemSchema).nullable().optional(),
});

const menuItemSchema = menuLeafItemSchema.extend({
  children: z.array(menuSubItemSchema).nullable().optional(),
});

export const catalog = defineCatalog(schema, {
  components: {
    // ── Layout ──────────────────────────────────────────────────────────
    Card: {
      props: z.object({
        title: z.string().nullable(),
        description: z.string().nullable(),
        padding: z.enum(['sm', 'md', 'lg']).nullable(),
        level: z.number().int().min(0).max(2).nullable(),
        flex: flexSchema.nullable(),
      }),
      slots: ['default', 'footer'],
      description:
        'Container card for compact forms, profile cards, pricing tiers, or grouped sections. Body content goes in children (default slot); form action buttons, footer links, and status go in slots.footer at the bottom. Optional level (0, 1, or 2) controls surface elevation and flex (1 | "auto" | "initial" | "none") controls flex distribution.',
    },

    Carousel: {
      props: z.object({
        label: z.string().nullable(),
        slidesPerView: z
          .union([z.literal(1), z.literal(2), z.literal(3), z.literal('auto')])
          .nullable(),
        loop: z.boolean().nullable(),
        gap: z.enum(['none', 'xs', 'sm', 'md', 'lg']).nullable(),
        showControls: z.boolean().nullable(),
        showIndicators: z.boolean().nullable(),
      }),
      slots: ['default'],
      description:
        'Accessible CSS scroll-snap carousel wrapping child slide elements (each child becomes a Carousel.Slide). Supports label (accessible region name), slidesPerView (1 | 2 | 3 | "auto"), loop (default true when >= 2 slides), gap ("none" | "xs" | "sm" | "md" | "lg"), showControls (default true), and showIndicators (default true).',
    },

    Header: {
      props: z.object({
        title: z.string(),
        description: z.string().nullable(),
        level: z.enum(['h1', 'h2', 'h3', 'h4']).nullable(),
      }),
      slots: ['actions'],
      description:
        'Page or section header with a properly spaced title + optional description pair, and an optional slots.actions slot for right-aligned buttons or badges. Prefer Header over wrapping Heading + Text in a Stack.',
    },

    Panel: {
      props: z.object({
        divider: panelDividerSchema.nullable(),
        direction: panelDirectionSchema.nullable(),
        padding: z.enum(['none', 'sm', 'md', 'lg']).nullable(),
        scrollbar: z.enum(['none', 'default', 'thin']).nullable(),
        flex: flexSchema.nullable(),
        width: z.enum(['auto', 'full']).nullable(),
      }),
      slots: ['default'],
      description:
        'Structural layout panel with optional 1px edge dividers ("bottom", "right", "left", "top", "x", "y", "all"), direction, padding, flex (1 | "auto" | "initial" | "none"), and optional thin/default scrollbar. Panel has NO gap between children — use it to hold child Panels with flush dividers, or wrap a single Stack/Grid child inside Panel for spacing.',
    },

    Surface: {
      props: z.object({
        level: z.number().int().min(0).max(2).nullable(),
        bordered: z.boolean().nullable(),
        variant: z.enum(['default', 'primary']).nullable(),
        padding: z.enum(['none', 'sm', 'md', 'lg']).nullable(),
        radius: z.enum(['none', 'md', 'lg', 'xl']).nullable(),
        direction: flexDirectionSchema.nullable(),
        gap: z.enum(['sm', 'md', 'lg']).nullable(),
        flex: flexSchema.nullable(),
      }),
      slots: ['default'],
      description:
        'Elevated background container (level 0, 1, or 2) with optional border (set bordered: false for borderless tinted insets), primary accent variant, padding, radius, direction ("row" | "column"), stack spacing, and flex (1 | "auto" | "initial" | "none").',
    },

    Stack: {
      props: z.object({
        direction: flexDirectionSchema.nullable(),
        gap: z.enum(['sm', 'md', 'lg']).nullable(),
        align: flexAlignSchema.nullable(),
        justify: flexJustifySchema.nullable(),
        wrap: z.enum(['nowrap', 'wrap', 'wrap-reverse']).nullable(),
        flex: flexSchema.nullable(),
        width: z.enum(['auto', 'full']).nullable(),
      }),
      slots: ['default'],
      description:
        'Flex container for vertical ("column") or horizontal ("row") layouts. Uses Cumulo direction ("row" | "column" | "row-reverse" | "column-reverse"), align, justify, wrap, flex (1 | "auto" | "initial" | "none"), and width. Always uses at least "sm" gap so typography never collides.',
    },

    Grid: {
      props: z.object({
        columns: z.number().int().min(1).max(4).nullable(),
        gap: z.enum(['sm', 'md', 'lg']).nullable(),
        align: z.enum(['start', 'center', 'end', 'stretch']).nullable(),
        justify: z.enum(['start', 'center', 'end', 'stretch']).nullable(),
        flex: flexSchema.nullable(),
      }),
      slots: ['default'],
      description:
        'Responsive CSS Grid layout (1-4 columns) with optional align, justify, and flex. Put child elements (Card, Stack, Panel, Metric, etc.) directly in children — there is no GridItem component.',
    },

    Flow: {
      props: z.object({
        gap: z.enum(['md', 'lg', 'xl']).nullable(),
      }),
      slots: ['default'],
      description:
        'Document/article vertical rhythm container for headings, paragraphs, and rich prose blocks.',
    },

    Divider: {
      props: z.object({
        orientation: orientationSchema.nullable(),
      }),
      description: 'Visual separator line between sections.',
    },

    Tabs: {
      props: z.object({
        tabs: z.array(
          z.object({
            label: z.string(),
            value: z.string(),
          }),
        ),
        value: z.string().nullable(),
        orientation: orientationSchema.nullable(),
        variant: z.enum(['line', 'pill', 'bordered']).nullable(),
      }),
      slots: ['default'],
      events: ['change'],
      description:
        'Tab navigation supporting orientation ("horizontal" | "vertical") and variant ("line" | "pill" | "bordered"). Bind value with { "$bindState": "/activeTab" }. Put tab panel Stack or Card elements (each with visible: { "$state": "/activeTab", "eq": "<tabValue>" }) as children of Tabs (for vertical tabs, children render beside the vertical tab list) or as siblings. There is no TabPanel component.',
    },

    Collapsible: {
      props: z.object({
        title: z.string(),
        defaultOpen: z.boolean().nullable(),
        variant: z.enum(['bordered', 'subtle', 'ghost']).nullable(),
        name: z.string().nullable(),
      }),
      slots: ['default'],
      description:
        'Native <details>/<summary> expandable disclosure with a left-aligned header and rotating caret. Ideal for FAQs, accordions (share the same `name` across siblings for exclusive accordion behavior), and collapsible sections. Children render inside.',
    },

    // ── Overlays ────────────────────────────────────────────────────────
    Tooltip: {
      props: z.object({
        content: z.string(),
        triggerLabel: z.string().nullable(),
        triggerVariant: triggerVariantSchema.nullable(),
        triggerSize: buttonSizeSchema.nullable(),
        placement: z.enum(['top', 'bottom', 'left', 'right']).nullable(),
        delay: z.number().int().min(0).max(1000).nullable(),
      }),
      slots: ['default'],
      description:
        'Top-layer hover/focus tooltip. Either pass triggerLabel to render a trigger button, OR wrap a child element (e.g. Badge, Button, Kbd, or Text) in children so hovering/focusing it reveals props.content.',
    },

    Popover: {
      props: z.object({
        triggerLabel: z.string(),
        triggerIcon: iconNameSchema.nullable(),
        triggerVariant: triggerVariantSchema.nullable(),
        triggerSize: buttonSizeSchema.nullable(),
        placement: z
          .enum(['bottom-start', 'bottom', 'bottom-end', 'top', 'left', 'right'])
          .nullable(),
        size: z.enum(['auto', 'sm', 'md', 'lg']).nullable(),
      }),
      slots: ['default'],
      description:
        'Click-triggered anchored overlay popover. Trigger button displays triggerLabel (with optional triggerIcon); children render inside Popover.Content.',
    },

    Dialog: {
      props: z.object({
        triggerLabel: z.string(),
        triggerIcon: iconNameSchema.nullable(),
        triggerVariant: triggerVariantSchema.nullable(),
        triggerIntent: intentSchema.nullable(),
        triggerSize: buttonSizeSchema.nullable(),
        title: z.string(),
        description: z.string().nullable(),
        placement: z.enum(['center', 'bottom', 'left', 'right']).nullable(),
        size: z.enum(['sm', 'md', 'lg']).nullable(),
      }),
      slots: ['default', 'footer'],
      description:
        'Native modal dialog or slide-over sheet (placement: "center" | "bottom" | "left" | "right"). Renders a trigger button (triggerLabel, optional triggerIcon) that opens the dialog with title, optional description, children inside Dialog.Body, and optional slots.footer buttons alongside a Close button.',
    },

    Menu: {
      props: z.object({
        triggerLabel: z.string(),
        triggerIcon: iconNameSchema.nullable(),
        triggerVariant: triggerVariantSchema.nullable(),
        triggerSize: buttonSizeSchema.nullable(),
        placement: z
          .enum(['bottom-start', 'bottom', 'bottom-end', 'top-start', 'top-end'])
          .nullable(),
        items: z.array(menuItemSchema),
      }),
      events: ['select'],
      description:
        'Dropdown action menu with keyboard navigation and nested submenus (up to 2 levels via optional children arrays on items). Pass items array (label, value, optional icon from registered icons, optional shortcut like "⌘D", optional intent "error" for destructive items, optional children array for submenu items).',
    },

    // ── Data Display & Feedback ─────────────────────────────────────────
    Heading: {
      props: z.object({
        text: z.string(),
        level: z.enum(['h1', 'h2', 'h3', 'h4']).nullable(),
      }),
      description: 'Heading text (h1-h4).',
    },

    Text: {
      props: z.object({
        text: z.string(),
        variant: z.enum(['body', 'caption', 'muted', 'label', 'code']).nullable(),
        size: z.enum(['xs', 'sm', 'base', 'md', 'lg', 'xl']).nullable(),
        weight: z.enum(['normal', 'medium', 'semibold', 'bold']).nullable(),
      }),
      description:
        'Text block, caption, muted subtitle, label, or inline code. Supports optional size and weight overrides.',
    },

    Code: {
      props: z.object({
        text: z.string(),
        variant: z.enum(['base', 'subtle', 'primary']).nullable(),
      }),
      description: 'Inline monospace code badge for commands, API keys, endpoints, or tokens.',
    },

    Badge: {
      props: z.object({
        text: z.string(),
        intent: intentSchema.nullable(),
        variant: z.enum(['primary', 'secondary', 'outline']).nullable(),
        size: z.enum(['2xs', 'xs', 'sm', 'md']).nullable(),
        color: badgeColorSchema.nullable(),
      }),
      description:
        'Status or category pill badge supporting semantic intents, size ("2xs" | "xs" | "sm" | "md"), and palette colors.',
    },

    Avatar: {
      props: z.object({
        src: z.string().nullable(),
        name: z.string(),
        size: z.enum(['sm', 'md', 'lg']).nullable(),
        color: avatarColorSchema.nullable(),
        shape: avatarShapeSchema.nullable(),
      }),
      description: 'User avatar with automatic initials fallback, size, shape, and color.',
    },

    Icon: {
      props: z.object({
        name: iconNameSchema,
        size: iconSizeSchema.nullable(),
        color: iconColorSchema.nullable(),
        label: z.string().nullable(),
      }),
      description:
        'Context-specific vector icon rendered from the registered icon library. Place anywhere inside Stack, Card, Surface, Header, or Tooltip with size ("2xs" | "xs" | "sm" | "md" | "lg" | "xl" | "inherit"), semantic color ("inherit" | "default" | "muted" | "subtle" | "primary" | "success" | "warning" | "error" | "info"), and optional accessible label.',
    },

    Alert: {
      props: z.object({
        title: z.string(),
        description: z.string().nullable(),
        intent: alertIntentSchema.nullable(),
        variant: z.enum(['primary', 'secondary', 'outline']).nullable(),
        icon: iconNameSchema.nullable(),
      }),
      description:
        'Status callout banner (info, success, warning, error) with variant ("primary" | "secondary" | "outline") and optional custom icon override.',
    },

    Metric: {
      props: z.object({
        label: z.string(),
        value: z.string(),
        prefix: z.string().nullable(),
        suffix: z.string().nullable(),
        change: z.string().nullable(),
        changeType: z.enum(['positive', 'negative', 'neutral']).nullable(),
        icon: iconNameSchema.nullable(),
      }),
      description:
        'KPI metric card with label, prominent value, optional context icon beside the label, and optional trend badge.',
    },

    Progress: {
      props: z.object({
        label: z.string().nullable(),
        value: z.number().min(0).max(100).nullable(),
        intent: intentSchema.nullable(),
        size: z.enum(['xs', 'sm', 'md', 'lg']).nullable(),
      }),
      description:
        'Determinate or indeterminate progress bar with size ("xs" | "sm" | "md" | "lg").',
    },

    Table: {
      props: z.object({
        columns: z.array(z.string()),
        rows: z.array(z.array(z.string())),
        caption: z.string().nullable(),
      }),
      description:
        'Leaf data table component (children: [], NEVER use repeat). Pass rows as string[][] directly in props.rows or bind props.rows to { "$state": "/path" } where state holds string[][].',
    },

    DescriptionList: {
      props: z.object({
        items: z.array(
          z.object({
            term: z.string(),
            description: z.string(),
            icon: iconNameSchema.nullable().optional(),
          }),
        ),
        orientation: orientationSchema.nullable(),
      }),
      description:
        'Leaf key-value metadata summary list (children: [], NEVER use repeat). Pass items directly in props.items (each with optional icon) or via { "$state": "/path" }.',
    },

    List: {
      props: z.object({
        items: z.array(z.string()),
        variant: z.enum(['bullet', 'ordered', 'plain']).nullable(),
        icon: iconNameSchema.nullable(),
      }),
      description:
        'Leaf bulleted, numbered, plain, or icon-marked list (children: [], NEVER use repeat). Pass items directly in props.items (or { "$state": "/..." }) and optional icon (e.g. "check") to render an icon checklist.',
    },

    Kbd: {
      props: z.object({
        keys: z.string(),
        size: z.enum(['xs', 'sm', 'md']).nullable(),
      }),
      description: 'Keyboard shortcut keycap (e.g. "⌘K", "Ctrl+S", "Esc").',
    },

    Spinner: {
      props: z.object({
        size: z.enum(['xs', 'sm', 'md', 'lg']).nullable(),
        intent: z.enum(['primary', 'muted', 'success', 'warning', 'error', 'info']).nullable(),
        label: z.string().nullable(),
      }),
      description: 'Loading spinner indicator with optional accessible label.',
    },

    Skeleton: {
      props: z.object({
        variant: z.enum(['rect', 'text', 'circle']).nullable(),
        size: z.enum(['xs', 'sm', 'md', 'lg', 'xl']).nullable(),
        lines: z.number().int().min(1).max(8).nullable(),
        width: z.string().nullable(),
        height: z.string().nullable(),
        radius: z.enum(['none', 'md', 'lg', 'xl', 'full']).nullable(),
      }),
      description:
        'Animated loading placeholder skeleton ("rect", "text" with lines, or "circle" for avatar placeholders).',
    },

    Shimmer: {
      props: z.object({
        active: z.boolean().nullable(),
        intensity: z.enum(['subtle', 'medium', 'strong']).nullable(),
      }),
      slots: ['default'],
      description:
        'Wraps children with a sweeping shimmer loading overlay (set active: true to display the shimmer over loading content or skeletons).',
    },

    // ── Form Inputs ─────────────────────────────────────────────────────
    Input: {
      props: z.object({
        label: z.string(),
        name: z.string(),
        type: z.enum(['text', 'email', 'password', 'number']).nullable(),
        placeholder: z.string().nullable(),
        value: z.string().nullable(),
        icon: iconNameSchema.nullable(),
      }),
      events: ['submit', 'focus', 'blur'],
      description:
        'Text input field with optional leading icon (e.g. "search", "mail", "lock"). Use { $bindState } on value for two-way binding.',
    },

    Textarea: {
      props: z.object({
        label: z.string(),
        name: z.string(),
        placeholder: z.string().nullable(),
        rows: z.number().nullable(),
        value: z.string().nullable(),
      }),
      description: 'Multi-line text input. Use { $bindState } on value for binding.',
    },

    Select: {
      props: z.object({
        label: z.string(),
        name: z.string(),
        options: z.array(z.string()),
        placeholder: z.string().nullable(),
        value: z.string().nullable(),
      }),
      events: ['change'],
      description: 'Dropdown select input. Use { $bindState } on value for binding.',
    },

    Checkbox: {
      props: z.object({
        label: z.string(),
        name: z.string(),
        checked: z.boolean().nullable(),
      }),
      events: ['change'],
      description: 'Checkbox input. Use { $bindState } or { $bindItem } on checked for binding.',
    },

    RadioGroup: {
      props: z.object({
        label: z.string(),
        name: z.string(),
        options: z.array(z.string()),
        orientation: orientationSchema.nullable(),
        value: z.string().nullable(),
      }),
      events: ['change'],
      description:
        'Radio button group supporting orientation ("vertical" | "horizontal"). Use { $bindState } on value for binding.',
    },

    Switch: {
      props: z.object({
        label: z.string(),
        name: z.string(),
        description: z.string().nullable(),
        checked: z.boolean().nullable(),
      }),
      events: ['change'],
      description: 'Toggle switch. Use { $bindState } on checked for binding.',
    },

    Slider: {
      props: z.object({
        label: z.string().nullable(),
        min: z.number().nullable(),
        max: z.number().nullable(),
        step: z.number().nullable(),
        value: z.number().nullable(),
      }),
      events: ['change'],
      description: 'Range slider input. Use { $bindState } on value for binding.',
    },

    // ── Actions ─────────────────────────────────────────────────────────
    Button: {
      props: z.object({
        label: z.string(),
        icon: iconNameSchema.nullable(),
        iconPosition: z.enum(['start', 'end']).nullable(),
        variant: triggerVariantSchema.nullable(),
        intent: intentSchema.nullable(),
        size: buttonSizeSchema.nullable(),
        shape: z.enum(['default', 'round']).nullable(),
        width: z.enum(['auto', 'full']).nullable(),
        disabled: z.boolean().nullable(),
      }),
      events: ['press'],
      description:
        'Clickable button with optional icon (and iconPosition: "start" | "end"), variant, intent, size, shape ("default" | "round"), and width. Bind on.press for handler.',
    },

    ButtonGroup: {
      props: z.object({
        buttons: z.array(
          z.object({
            label: z.string(),
            value: z.string(),
            icon: iconNameSchema.nullable().optional(),
          }),
        ),
        orientation: orientationSchema.nullable(),
        size: buttonSizeSchema.nullable(),
        attached: z.boolean().nullable(),
        value: z.string().nullable(),
      }),
      events: ['change'],
      description:
        'Segmented button group supporting orientation ("horizontal" | "vertical"), size, attached borders, and optional per-button icon. Use { $bindState } on value for selection.',
    },

    TagGroup: {
      props: z.object({
        items: z.array(
          z.object({
            label: z.string(),
            value: z.string(),
            color: badgeColorSchema.nullable().optional(),
            icon: iconNameSchema.nullable().optional(),
            removable: z.boolean().nullable().optional(),
          }),
        ),
        selectionMode: z.enum(['none', 'single', 'multiple']).nullable(),
        size: z.enum(['xs', 'sm', 'md']).nullable(),
        variant: z.enum(['primary', 'secondary', 'outline']).nullable(),
        value: z.union([z.string(), z.array(z.string())]).nullable(),
        label: z.string().nullable(),
      }),
      events: ['change', 'remove'],
      description:
        'Interactive group of removable or selectable tag chips supporting selectionMode ("none" | "single" | "multiple"), size ("xs" | "sm" | "md"), variant ("primary" | "secondary" | "outline"), optional per-item color/icon/removable, and accessible label. Use { $bindState } on value for selection.',
    },

    Link: {
      props: z.object({
        label: z.string(),
        href: z.string(),
      }),
      events: ['press'],
      description: 'Anchor link. Bind on.press for click handler.',
    },
  },

  actions: {
    formSubmit: {
      params: z.object({
        formName: z.string().nullable(),
      }),
      description: 'Confirms form submission with a status banner.',
    },

    buttonClick: {
      params: z.object({
        message: z.string().nullable(),
      }),
      description: 'Displays a status banner message for button actions.',
    },

    linkClick: {
      params: z.object({
        href: z.string(),
      }),
      description: 'Displays a status banner for link navigation.',
    },
  },
});

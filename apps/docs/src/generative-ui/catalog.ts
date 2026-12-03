import { defineCatalog } from '@json-render/core';
import { schema } from '@json-render/react/schema';
import { z } from 'zod';

const intentSchema = z.enum(['primary', 'success', 'warning', 'error', 'info']);
const alertIntentSchema = z.enum(['info', 'success', 'warning', 'error']);

export const catalog = defineCatalog(schema, {
  components: {
    // ── Layout ──────────────────────────────────────────────────────────
    Card: {
      props: z.object({
        title: z.string().nullable(),
        description: z.string().nullable(),
        padding: z.enum(['sm', 'md', 'lg']).nullable(),
        level: z.number().int().min(0).max(2).nullable(),
      }),
      slots: ['default', 'footer'],
      description:
        'Container card for compact forms, profile cards, pricing tiers, or grouped sections. Body content goes in children (default slot); form action buttons, footer links, and status go in slots.footer at the bottom. Optional level (0, 1, or 2) controls surface elevation.',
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

    Stack: {
      props: z.object({
        direction: z.enum(['horizontal', 'vertical']).nullable(),
        gap: z.enum(['sm', 'md', 'lg']).nullable(),
        align: z.enum(['start', 'center', 'end', 'stretch']).nullable(),
        justify: z.enum(['start', 'center', 'end', 'between']).nullable(),
      }),
      slots: ['default'],
      description:
        'Flex container for vertical page/section layouts or horizontal rows. Always uses at least "sm" gap so typography never collides.',
    },

    Grid: {
      props: z.object({
        columns: z.number().int().min(1).max(4).nullable(),
        gap: z.enum(['sm', 'md', 'lg']).nullable(),
      }),
      slots: ['default'],
      description: 'Responsive CSS Grid layout (1-4 columns).',
    },

    Divider: {
      props: z.object({
        orientation: z.enum(['horizontal', 'vertical']).nullable(),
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
      }),
      slots: ['default'],
      events: ['change'],
      description:
        'Tab bar navigation. Bind value with { "$bindState": "/activeTab" }. Put tab panel Stack or Card elements (each with visible: { "$state": "/activeTab", "eq": "<tabValue>" }) as children of Tabs or as siblings. There is no TabPanel component.',
    },

    Collapsible: {
      props: z.object({
        title: z.string(),
        defaultOpen: z.boolean().nullable(),
      }),
      slots: ['default'],
      description: 'Expandable disclosure section with a trigger button. Children render inside.',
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

    Badge: {
      props: z.object({
        text: z.string(),
        intent: intentSchema.nullable(),
        variant: z.enum(['primary', 'secondary', 'outline']).nullable(),
        color: z.enum(['yellow', 'blue', 'green', 'beige', 'pink', 'purple', 'sky']).nullable(),
      }),
      description: 'Status or category pill badge supporting semantic intents and palette colors.',
    },

    Avatar: {
      props: z.object({
        src: z.string().nullable(),
        name: z.string(),
        size: z.enum(['sm', 'md', 'lg']).nullable(),
        color: z
          .enum(['yellow', 'blue', 'green', 'beige', 'pink', 'purple', 'sky', 'neutral'])
          .nullable(),
        shape: z.enum(['circle', 'square', 'squircle', 'rounded']).nullable(),
      }),
      description: 'User avatar with automatic initials fallback, size, shape, and color.',
    },

    Alert: {
      props: z.object({
        title: z.string(),
        description: z.string().nullable(),
        intent: alertIntentSchema.nullable(),
      }),
      description: 'Status callout banner (info, success, warning, error).',
    },

    Metric: {
      props: z.object({
        label: z.string(),
        value: z.string(),
        prefix: z.string().nullable(),
        suffix: z.string().nullable(),
        change: z.string().nullable(),
        changeType: z.enum(['positive', 'negative', 'neutral']).nullable(),
      }),
      description: 'KPI metric card with label, prominent value, and optional trend badge.',
    },

    Progress: {
      props: z.object({
        label: z.string().nullable(),
        value: z.number().min(0).max(100).nullable(),
        intent: intentSchema.nullable(),
      }),
      description: 'Determinate or indeterminate progress bar.',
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
          }),
        ),
        orientation: z.enum(['horizontal', 'vertical']).nullable(),
      }),
      description:
        'Leaf key-value metadata summary list (children: [], NEVER use repeat). Pass items directly in props.items or via { "$state": "/path" }.',
    },

    List: {
      props: z.object({
        items: z.array(z.string()),
        variant: z.enum(['bullet', 'ordered', 'plain']).nullable(),
      }),
      description:
        'Leaf bulleted, numbered, or plain list (children: [], NEVER use repeat). Pass items directly in props.items or via { "$state": "/path" }.',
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

    // ── Form Inputs ─────────────────────────────────────────────────────
    Input: {
      props: z.object({
        label: z.string(),
        name: z.string(),
        type: z.enum(['text', 'email', 'password', 'number']).nullable(),
        placeholder: z.string().nullable(),
        value: z.string().nullable(),
      }),
      events: ['submit', 'focus', 'blur'],
      description: 'Text input field. Use { $bindState } on value for two-way binding.',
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
        value: z.string().nullable(),
      }),
      events: ['change'],
      description: 'Radio button group. Use { $bindState } on value for binding.',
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
        variant: z.enum(['primary', 'secondary', 'outline', 'ghost']).nullable(),
        intent: intentSchema.nullable(),
        size: z.enum(['xs', 'sm', 'md', 'lg']).nullable(),
        width: z.enum(['auto', 'full']).nullable(),
        disabled: z.boolean().nullable(),
      }),
      events: ['press'],
      description: 'Clickable button. Bind on.press for handler.',
    },

    ButtonGroup: {
      props: z.object({
        buttons: z.array(
          z.object({
            label: z.string(),
            value: z.string(),
          }),
        ),
        value: z.string().nullable(),
      }),
      events: ['change'],
      description: 'Segmented button group. Use { $bindState } on value for selection.',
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

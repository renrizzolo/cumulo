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
      }),
      slots: ['default', 'footer'],
      description:
        'Container card for compact forms, profile cards, or grouped sections. Body content goes in the default slot; form action buttons, footer links, and status go in the footer slot at the bottom.',
    },

    Stack: {
      props: z.object({
        direction: z.enum(['horizontal', 'vertical']).nullable(),
        gap: z.enum(['none', 'sm', 'md', 'lg']).nullable(),
        align: z.enum(['start', 'center', 'end', 'stretch']).nullable(),
        justify: z.enum(['start', 'center', 'end', 'between']).nullable(),
      }),
      slots: ['default'],
      description: 'Flex container for vertical page/section layouts or horizontal rows.',
    },

    Grid: {
      props: z.object({
        columns: z.number().nullable(),
        gap: z.enum(['sm', 'md', 'lg']).nullable(),
      }),
      slots: ['default'],
      description: 'Responsive CSS Grid layout (1-3 columns).',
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
      events: ['change'],
      description: 'Tab bar navigation. Use { $bindState } on value for active tab binding.',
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
      }),
      description: 'Text block, caption, muted subtitle, label, or inline code.',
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
      description: 'Structured data table with column headers and rows.',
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
      description: 'Key-value metadata summary list.',
    },

    List: {
      props: z.object({
        items: z.array(z.string()),
        variant: z.enum(['bullet', 'ordered', 'plain']).nullable(),
      }),
      description: 'Bulleted, numbered, or plain list of items.',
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
      description: 'Checkbox input. Use { $bindState } on checked for binding.',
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
        variant: z.enum(['primary', 'secondary', 'outline']).nullable(),
        intent: intentSchema.nullable(),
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
    setState: {
      params: z.object({
        statePath: z.string(),
        value: z.unknown(),
      }),
      description: 'Update a value in the state model at the given statePath.',
    },

    formSubmit: {
      params: z.object({
        formName: z.string().nullable(),
      }),
      description: 'Confirms form submission with a status message.',
    },

    buttonClick: {
      params: z.object({
        message: z.string().nullable(),
      }),
      description: 'Displays a status message for button clicks.',
    },

    linkClick: {
      params: z.object({
        href: z.string(),
      }),
      description: 'Displays a status message for link navigation.',
    },
  },
});

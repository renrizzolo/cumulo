import { defineCatalog } from '@json-render/core';
import { schema } from '@json-render/react/schema';
import { z } from 'zod';

const intentSchema = z.enum(['primary', 'success', 'warning', 'error', 'info']);
const alertIntentSchema = z.enum(['info', 'success', 'warning', 'error']);

export const catalog = defineCatalog(schema, {
  components: {
    Card: {
      props: z.object({
        title: z.string().optional(),
        description: z.string().optional(),
      }),
      slots: ['default'],
    },
    Stack: {
      props: z.object({
        direction: z.enum(['row', 'column']).optional(),
        gap: z.enum(['sm', 'md', 'lg']).optional(),
      }),
      slots: ['default'],
    },
    Grid: {
      props: z.object({
        columns: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
        gap: z.enum(['sm', 'md', 'lg']).optional(),
      }),
      slots: ['default'],
    },
    Heading: {
      props: z.object({
        text: z.string(),
        size: z.enum(['md', 'lg', 'xl', '2xl']).optional(),
      }),
    },
    Text: {
      props: z.object({
        text: z.string(),
        type: z.enum(['body', 'caption', 'label']).optional(),
      }),
    },
    Badge: {
      props: z.object({
        label: z.string(),
        intent: intentSchema.optional(),
      }),
    },
    Alert: {
      props: z.object({
        title: z.string(),
        description: z.string(),
        intent: alertIntentSchema.optional(),
      }),
    },
    Metric: {
      props: z.object({
        label: z.string(),
        value: z.string(),
        badge: z.string().optional(),
        intent: intentSchema.optional(),
      }),
    },
    Progress: {
      props: z.object({
        label: z.string(),
        value: z.number().min(0).max(100).nullable(),
        intent: intentSchema.optional(),
      }),
    },
    Table: {
      props: z.object({
        columns: z.array(z.string()),
        rows: z.array(z.array(z.string())),
      }),
    },
    DescriptionList: {
      props: z.object({
        items: z.array(
          z.object({
            term: z.string(),
            description: z.string(),
          }),
        ),
      }),
    },
    Divider: {
      props: z.object({}),
    },
    Input: {
      props: z.object({
        label: z.string(),
        placeholder: z.string().optional(),
        value: z.string(),
      }),
    },
    Textarea: {
      props: z.object({
        label: z.string(),
        placeholder: z.string().optional(),
        value: z.string(),
      }),
    },
    Select: {
      props: z.object({
        label: z.string(),
        value: z.string(),
        options: z.array(
          z.object({
            value: z.string(),
            label: z.string(),
          }),
        ),
      }),
    },
    Switch: {
      props: z.object({
        label: z.string(),
        description: z.string().optional(),
        checked: z.boolean(),
      }),
    },
    Slider: {
      props: z.object({
        label: z.string(),
        min: z.number(),
        max: z.number(),
        step: z.number().optional(),
        value: z.number(),
      }),
    },
    Button: {
      props: z.object({
        label: z.string(),
        variant: z.enum(['primary', 'secondary', 'outline']).optional(),
        intent: intentSchema.optional(),
      }),
      events: ['press'],
    },
  },
  actions: {
    saveSettings: {
      params: z.object({
        name: z.string().optional(),
        email: z.string().optional(),
        plan: z.string().optional(),
        notifications: z.boolean().optional(),
        limit: z.number().optional(),
      }),
    },
    submitContact: {
      params: z.object({
        name: z.string().optional(),
        email: z.string().optional(),
        message: z.string().optional(),
      }),
    },
    resetForm: {
      params: z.object({}),
    },
    exportReport: {
      params: z.object({
        format: z.string().optional(),
      }),
    },
  },
});

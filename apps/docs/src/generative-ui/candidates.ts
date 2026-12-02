import type { Experimental_CompositionCandidate } from '@json-render/core';

export const INITIAL_STATE: Record<string, unknown> = {
  name: 'Alex Rivera',
  email: 'alex@cumulo.dev',
  plan: 'pro',
  notifications: true,
  limit: 1000,
  message: '',
};

export const EXAMPLE_PROMPTS: readonly { id: string; label: string; prompt: string }[] = [
  {
    id: 'settings',
    label: 'Account settings',
    prompt:
      'Create an account settings card with name, email, plan selector, email notifications switch, and Save and Reset buttons',
  },
  {
    id: 'dashboard',
    label: 'Sales overview',
    prompt:
      'Build a sales dashboard with revenue, active users, and uptime metrics in a grid, a recent orders table, and an export button',
  },
  {
    id: 'contact',
    label: 'Contact form',
    prompt: 'Create a contact form with name, email, message textarea, and Send message button',
  },
  {
    id: 'status',
    label: 'Workspace status',
    prompt:
      'Show a workspace overview with a warning alert, API usage progress bar, account details list, and export button',
  },
];

export const candidates = [
  // Root & layout containers
  {
    id: 'page-stack',
    description: 'Vertical page layout stack for multi-section views and dashboards',
    element: {
      type: 'Stack',
      props: { direction: 'column', gap: 'lg' },
    },
  },
  {
    id: 'settings-card',
    description: 'Account settings card container',
    element: {
      type: 'Card',
      props: {
        title: 'Account settings',
        description: 'Manage your profile, plan, and notification preferences.',
      },
    },
  },
  {
    id: 'contact-card',
    description: 'Contact form card container',
    element: {
      type: 'Card',
      props: {
        title: 'Contact us',
        description: 'Send a note to the team and we will follow up shortly.',
      },
    },
  },
  {
    id: 'overview-card',
    description: 'Workspace overview card container',
    element: {
      type: 'Card',
      props: {
        title: 'Workspace overview',
        description: 'Live metrics, usage, and recent activity.',
      },
    },
  },
  {
    id: 'metrics-grid',
    description: 'Three-column responsive grid for KPI metric cards',
    root: false,
    maxUses: 2,
    element: {
      type: 'Grid',
      props: { columns: 3, gap: 'md' },
    },
  },
  {
    id: 'actions-row',
    description: 'Horizontal row for grouping form or toolbar buttons',
    root: false,
    maxUses: 2,
    element: {
      type: 'Stack',
      props: { direction: 'row', gap: 'sm' },
    },
  },

  // Headings, alerts & badges
  {
    id: 'heading-dashboard',
    description: 'Sales dashboard heading',
    root: false,
    resource: 'page-heading',
    element: {
      type: 'Heading',
      props: { text: 'Sales Dashboard', size: 'xl' },
    },
  },
  {
    id: 'heading-workspace',
    description: 'Workspace status heading',
    root: false,
    resource: 'page-heading',
    element: {
      type: 'Heading',
      props: { text: 'Workspace Status', size: 'xl' },
    },
  },
  {
    id: 'info-alert',
    description: 'Informational status banner',
    root: false,
    resource: 'status-alert',
    element: {
      type: 'Alert',
      props: {
        title: 'All systems operational',
        description: 'No active incidents across regional edge clusters.',
        intent: 'info',
      },
    },
  },
  {
    id: 'warning-alert',
    description: 'Warning alert banner for elevated usage or latency',
    root: false,
    resource: 'status-alert',
    element: {
      type: 'Alert',
      props: {
        title: 'Approaching monthly quota',
        description: 'Workspace API utilization is above 80% for the current billing cycle.',
        intent: 'warning',
      },
    },
  },
  {
    id: 'pro-badge',
    description: 'Pro plan membership badge',
    root: false,
    element: {
      type: 'Badge',
      props: { label: 'Pro Plan', intent: 'primary' },
    },
  },

  // Metrics, progress, tables & details
  {
    id: 'metric-revenue',
    description: 'Monthly revenue KPI metric card',
    root: false,
    element: {
      type: 'Metric',
      props: { label: 'Monthly Revenue', value: '$48,290', badge: '+14.2%', intent: 'success' },
    },
  },
  {
    id: 'metric-users',
    description: 'Active users KPI metric card',
    root: false,
    element: {
      type: 'Metric',
      props: { label: 'Active Users', value: '12,840', badge: '+6.8%', intent: 'primary' },
    },
  },
  {
    id: 'metric-uptime',
    description: 'Service uptime KPI metric card',
    root: false,
    element: {
      type: 'Metric',
      props: { label: 'Uptime (30d)', value: '99.98%', badge: 'Healthy', intent: 'info' },
    },
  },
  {
    id: 'usage-progress',
    description: 'API quota progress bar',
    root: false,
    element: {
      type: 'Progress',
      props: { label: 'Monthly API Quota', value: 82, intent: 'warning' },
    },
  },
  {
    id: 'orders-table',
    description: 'Recent orders table with customer, plan, amount, and status',
    root: false,
    element: {
      type: 'Table',
      props: {
        columns: ['Customer', 'Plan', 'Amount', 'Status'],
        rows: [
          ['Northwind Labs', 'Enterprise', '$1,200', 'Paid'],
          ['Solstice Studio', 'Pro', '$180', 'Paid'],
          ['Harbor Cloud', 'Enterprise', '$1,200', 'Pending'],
          ['Kestrel Audio', 'Starter', '$49', 'Paid'],
        ],
      },
    },
  },
  {
    id: 'account-details',
    description: 'Account details key-value description list',
    root: false,
    element: {
      type: 'DescriptionList',
      props: {
        items: [
          { term: 'Workspace', description: 'Cumulo Production' },
          { term: 'Region', description: 'us-east-1' },
          { term: 'Billing Cycle', description: 'Monthly · Renews Jan 1' },
        ],
      },
    },
  },
  {
    id: 'divider',
    description: 'Horizontal section divider',
    root: false,
    maxUses: 2,
    element: {
      type: 'Divider',
      props: {},
    },
  },

  // Form fields (two-way bound via $bindState)
  {
    id: 'name-input',
    description: 'Editable full name input field',
    root: false,
    element: {
      type: 'Input',
      props: {
        label: 'Name',
        placeholder: 'Your full name',
        value: { $bindState: '/name' },
      },
    },
  },
  {
    id: 'email-input',
    description: 'Editable email address input field',
    root: false,
    element: {
      type: 'Input',
      props: {
        label: 'Email',
        placeholder: 'you@company.com',
        value: { $bindState: '/email' },
      },
    },
  },
  {
    id: 'plan-select',
    description: 'Subscription plan dropdown selector',
    root: false,
    element: {
      type: 'Select',
      props: {
        label: 'Plan',
        value: { $bindState: '/plan' },
        options: [
          { value: 'starter', label: 'Starter' },
          { value: 'pro', label: 'Pro' },
          { value: 'enterprise', label: 'Enterprise' },
        ],
      },
    },
  },
  {
    id: 'notifications-switch',
    description: 'Email notifications toggle switch',
    root: false,
    element: {
      type: 'Switch',
      props: {
        label: 'Email notifications',
        description: 'Receive product updates and usage alerts by email.',
        checked: { $bindState: '/notifications' },
      },
    },
  },
  {
    id: 'limit-slider',
    description: 'Rate-limit slider control',
    root: false,
    element: {
      type: 'Slider',
      props: {
        label: 'Rate limit (req/min)',
        min: 100,
        max: 2000,
        step: 100,
        value: { $bindState: '/limit' },
      },
    },
  },
  {
    id: 'message-textarea',
    description: 'Multi-line message textarea field',
    root: false,
    element: {
      type: 'Textarea',
      props: {
        label: 'Message',
        placeholder: 'How can we help?',
        value: { $bindState: '/message' },
      },
    },
  },

  // Action buttons
  {
    id: 'save-button',
    description: 'Save settings primary button',
    root: false,
    element: {
      type: 'Button',
      props: { label: 'Save changes', variant: 'primary', intent: 'primary' },
      on: {
        press: {
          action: 'saveSettings',
          params: {
            name: { $state: '/name' },
            email: { $state: '/email' },
            plan: { $state: '/plan' },
            notifications: { $state: '/notifications' },
            limit: { $state: '/limit' },
          },
        },
      },
    },
  },
  {
    id: 'submit-button',
    description: 'Send contact message primary button',
    root: false,
    element: {
      type: 'Button',
      props: { label: 'Send message', variant: 'primary', intent: 'primary' },
      on: {
        press: {
          action: 'submitContact',
          params: {
            name: { $state: '/name' },
            email: { $state: '/email' },
            message: { $state: '/message' },
          },
        },
      },
    },
  },
  {
    id: 'reset-button',
    description: 'Reset form values secondary button',
    root: false,
    element: {
      type: 'Button',
      props: { label: 'Reset', variant: 'outline' },
      on: {
        press: {
          action: 'resetForm',
          params: {},
        },
      },
    },
  },
  {
    id: 'export-button',
    description: 'Export report secondary button',
    root: false,
    element: {
      type: 'Button',
      props: { label: 'Export report', variant: 'secondary' },
      on: {
        press: {
          action: 'exportReport',
          params: { format: 'csv' },
        },
      },
    },
  },
] satisfies Experimental_CompositionCandidate[];

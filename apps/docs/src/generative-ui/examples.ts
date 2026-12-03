export interface ExamplePrompt {
  id: string;
  label: string;
  prompt: string;
}

export const EXAMPLE_PROMPTS: readonly ExamplePrompt[] = [
  {
    id: 'profile',
    label: 'User profile',
    prompt:
      'Design a user profile card with avatar, name, role, bio, skill badges, contact metadata, and Edit profile / Message actions',
  },
  {
    id: 'settings',
    label: 'Account settings',
    prompt:
      'Create account settings with full name, email, plan selector, email notifications switch, Save changes and Reset buttons',
  },
  {
    id: 'dashboard',
    label: 'Sales dashboard',
    prompt:
      'Generate a sales overview with 4 KPI metrics, quarterly target progress, tabbed views for Recent Orders and Top Products, and an Export button',
  },
  {
    id: 'pricing',
    label: 'SaaS pricing',
    prompt:
      'Build a 3-tier SaaS pricing comparison (Starter, Pro, Enterprise) with a monthly/annual billing toggle, feature checklists, and plan selection buttons',
  },
  {
    id: 'tasks',
    label: 'Task tracker',
    prompt:
      'Create an interactive task tracker where I can add a new task, check items off as completed, and delete tasks from the list',
  },
  {
    id: 'checkout',
    label: 'Checkout',
    prompt:
      'Design a checkout page with shipping details form, delivery speed radio group, itemized order summary, and Place order button',
  },
  {
    id: 'status',
    label: 'Incident status',
    prompt:
      'Show a cloud service status page with a degraded performance alert, regional uptime progress bars, active components table, and incident timeline',
  },
  {
    id: 'shortcuts',
    label: 'Command shortcuts',
    prompt:
      'Build a keyboard shortcuts and editor preferences panel using keycap badges, collapsible shortcut groups, and compact density toggles',
  },
];

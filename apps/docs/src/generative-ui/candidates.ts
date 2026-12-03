import type { Experimental_CompositionCandidate, Spec, UIElement } from '@json-render/core';

export const MAX_ELEMENTS = 14;
export type Candidate = Experimental_CompositionCandidate;

type AvatarSize = 'sm' | 'md' | 'lg';
type AvatarColor = 'yellow' | 'blue' | 'green' | 'beige' | 'pink' | 'purple' | 'sky' | 'neutral';
type AvatarShape = 'circle' | 'square' | 'squircle' | 'rounded';

const AVATAR_COLOR_OPTIONS: readonly {
  color: AvatarColor;
  label: string;
  pattern: RegExp;
}[] = [
  { color: 'yellow', label: 'yellow / amber', pattern: /\b(yellow|amber|gold|warning)\b/i },
  { color: 'blue', label: 'blue', pattern: /\b(blue|primary|info)\b/i },
  { color: 'green', label: 'green', pattern: /\b(green|emerald|lime|success)\b/i },
  { color: 'beige', label: 'beige / warm neutral', pattern: /\b(beige|tan|sand|warm)\b/i },
  { color: 'pink', label: 'pink', pattern: /\b(pink|rose|magenta)\b/i },
  { color: 'purple', label: 'purple', pattern: /\b(purple|violet|indigo)\b/i },
  { color: 'sky', label: 'sky blue', pattern: /\b(sky|cyan|teal|aqua)\b/i },
  { color: 'neutral', label: 'neutral grey', pattern: /\b(neutral|grey|gray|default)\b/i },
];

const BADGE_COLOR_OPTIONS: readonly {
  color: Exclude<AvatarColor, 'neutral'>;
  label: string;
  pattern: RegExp;
}[] = [
  { color: 'yellow', label: 'yellow / amber', pattern: /\b(yellow|amber|gold|warning)\b/i },
  { color: 'blue', label: 'blue', pattern: /\b(blue|info)\b/i },
  { color: 'green', label: 'green', pattern: /\b(green|emerald|lime|success)\b/i },
  { color: 'beige', label: 'beige / warm neutral', pattern: /\b(beige|tan|sand|warm)\b/i },
  { color: 'pink', label: 'pink', pattern: /\b(pink|rose|magenta)\b/i },
  { color: 'purple', label: 'purple', pattern: /\b(purple|violet|indigo)\b/i },
  { color: 'sky', label: 'sky blue', pattern: /\b(sky|cyan|teal|aqua)\b/i },
];

const SHAPE_REQUEST_PATTERN = /\b(square|rounded|squircle|circle|circular)\b/i;
const RED_REQUEST_PATTERN = /\b(red|crimson|danger|error|destructive)\b/i;
const TITLE_REQUEST_PATTERN = /\b(title|heading|header)\b/i;

function readExistingAvatarProps(initialSpec?: Spec): {
  size: AvatarSize;
  color: AvatarColor;
  shape: AvatarShape;
} {
  const defaults = { size: 'lg' as const, color: 'neutral' as const, shape: 'circle' as const };
  if (!initialSpec) return defaults;
  for (const element of Object.values(initialSpec.elements)) {
    if (element.type !== 'Avatar') continue;
    const rawSize = element.props.size;
    const rawColor = element.props.color;
    const rawShape = element.props.shape;
    const size: AvatarSize =
      rawSize === 'sm' || rawSize === 'md' || rawSize === 'lg' ? rawSize : defaults.size;
    const color: AvatarColor =
      rawColor === 'yellow' ||
      rawColor === 'blue' ||
      rawColor === 'green' ||
      rawColor === 'beige' ||
      rawColor === 'pink' ||
      rawColor === 'purple' ||
      rawColor === 'sky' ||
      rawColor === 'neutral'
        ? rawColor
        : defaults.color;
    const shape: AvatarShape =
      rawShape === 'circle' ||
      rawShape === 'square' ||
      rawShape === 'squircle' ||
      rawShape === 'rounded'
        ? rawShape
        : defaults.shape;
    return { size, color, shape };
  }
  return defaults;
}

const fieldValues = {
  name: '',
  email: '',
  password: '',
  message: '',
  topic: 'General',
  plan: 'Pro',
  notifications: true,
  marketing: false,
  remember: false,
  limit: 1000,
  activeTab: 'overview',
  billingPeriod: 'monthly',
};

export const platformState = {
  form: fieldValues,
  status: 'No changes saved yet.',
  profile: {
    name: 'Maya Chen',
    role: 'Product Designer',
    bio: 'Designing thoughtful tools that make everyday work simpler.',
    email: 'maya@cumulo.dev',
    location: 'Portland, OR',
    membership: 'Pro member',
  },
};

export const EXAMPLE_PROMPTS: readonly { id: string; label: string; prompt: string }[] = [
  {
    id: 'profile',
    label: 'User profile',
    prompt: 'Design a user profile card with avatar, name, role, bio, email, and membership badge',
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
      'Generate a sales overview with revenue, orders, and new customers metrics in a 3-column grid, an orders table, and an export button',
  },
  {
    id: 'signin',
    label: 'Sign in',
    prompt: 'Build a sign in form with email, password, remember me checkbox, and Sign in button',
  },
  {
    id: 'contact',
    label: 'Contact form',
    prompt:
      'Create a contact form with full name, email, topic select, message textarea, and Send message button',
  },
  {
    id: 'status',
    label: 'Workspace status',
    prompt:
      'Show workspace status with a warning alert, monthly API quota progress bar, account details list, and team table',
  },
];

const DEFAULT_TITLES = [
  'Sign in',
  'Create account',
  'Account settings',
  'Contact us',
  'Support request',
  'Sales overview',
  'Workspace status',
  'Team members',
  'Billing & plan',
];

const ROOT_CANDIDATE_IDS = new Set(['card', 'stack_vertical', 'grid_two', 'grid_three']);
const REUSABLE_CONTAINER_TYPES = new Set(['Card', 'Stack', 'Grid', 'Divider']);

/** Builds atomic platform-owned element candidates, copying quoted headings from the prompt. */
export function buildCandidates(prompt: string, initialSpec?: Spec): Candidate[] {
  const candidates: Candidate[] = [];
  const existingAvatar = readExistingAvatarProps(initialSpec);
  const isEditing = initialSpec !== undefined;

  function add(
    id: string,
    description: string,
    type: string,
    props: Record<string, unknown>,
    resource?: string,
    on?: UIElement['on'],
  ): void {
    candidates.push({
      id,
      description,
      resource,
      root: ROOT_CANDIDATE_IDS.has(id),
      maxUses: !resource && REUSABLE_CONTAINER_TYPES.has(type) ? MAX_ELEMENTS : 1,
      element: { type, props, ...(on ? { on } : {}) },
    });
  }

  // ── Reusable Layout Containers ────────────────────────────────────────
  add(
    'card',
    'Card: container with default body slot and bottom footer slot for actions.',
    'Card',
    { title: null, description: null, padding: 'lg' },
  );
  add('stack_vertical', 'Stack: vertical layout for a page or section.', 'Stack', {
    direction: 'vertical',
    gap: 'md',
    align: 'stretch',
    justify: 'start',
  });
  add(
    'stack_horizontal',
    'Stack: horizontal row for side-by-side content (e.g. avatar beside name). Not for Card footer buttons.',
    'Stack',
    { direction: 'horizontal', gap: 'sm', align: 'center', justify: 'start' },
  );
  add('grid_two', 'Grid: two equal columns.', 'Grid', {
    columns: 2,
    gap: 'md',
  });
  add('grid_three', 'Grid: three equal columns (e.g. metric row).', 'Grid', {
    columns: 3,
    gap: 'md',
  });
  add(
    'collapsible_details',
    'Collapsible: expandable "Additional details" disclosure section.',
    'Collapsible',
    { title: 'Additional details', defaultOpen: false },
    'layout:collapsible_details',
  );

  // ── Headings (quoted prompt headings + defaults when creating/re-titling) ─
  const quoted = Array.from(
    prompt.matchAll(/["“]([^"”\n]{1,80})["”]/g),
    (match) => match[1],
  ).filter((text): text is string => typeof text === 'string' && text.trim().length > 0);
  const includeDefaults = !isEditing || (quoted.length === 0 && TITLE_REQUEST_PATTERN.test(prompt));
  const headingTexts = Array.from(
    new Set(includeDefaults ? [...quoted, ...DEFAULT_TITLES] : quoted),
  ).slice(0, 14);
  for (const [index, text] of headingTexts.entries()) {
    add(
      `heading_${index}`,
      `Heading: ${JSON.stringify(text)}. Only when requested as a title.`,
      'Heading',
      { text, level: 'h2' },
      `text:${text}`,
    );
  }

  // ── User Profile ──────────────────────────────────────────────────────
  for (const size of ['lg', 'md', 'sm'] as const) {
    add(
      `profile_avatar_${size}`,
      `Avatar: ${size} ${existingAvatar.color} profile avatar with initials.`,
      'Avatar',
      {
        src: null,
        name: { $state: '/profile/name' },
        size,
        color: existingAvatar.color,
        shape: existingAvatar.shape,
      },
      'data:profile_avatar',
    );
  }
  for (const { color, label, pattern } of AVATAR_COLOR_OPTIONS) {
    if (color === existingAvatar.color || !pattern.test(prompt)) continue;
    add(
      `profile_avatar_${color}`,
      `Avatar: ${label} profile avatar with initials.`,
      'Avatar',
      {
        src: null,
        name: { $state: '/profile/name' },
        size: existingAvatar.size,
        color,
        shape: existingAvatar.shape,
      },
      'data:profile_avatar',
    );
  }
  if (SHAPE_REQUEST_PATTERN.test(prompt)) {
    if (existingAvatar.shape !== 'rounded') {
      add(
        'profile_avatar_rounded',
        'Avatar: rounded-square profile avatar with initials.',
        'Avatar',
        {
          src: null,
          name: { $state: '/profile/name' },
          size: existingAvatar.size,
          color: existingAvatar.color,
          shape: 'rounded',
        },
        'data:profile_avatar',
      );
    } else {
      add(
        'profile_avatar_circle',
        'Avatar: circular profile avatar with initials.',
        'Avatar',
        {
          src: null,
          name: { $state: '/profile/name' },
          size: existingAvatar.size,
          color: existingAvatar.color,
          shape: 'circle',
        },
        'data:profile_avatar',
      );
    }
  }
  add(
    'profile_name',
    "Heading: user's profile name.",
    'Heading',
    { text: { $state: '/profile/name' }, level: 'h2' },
    'data:profile_name',
  );
  for (const [field, desc, variant] of [
    ['role', 'job title or role', 'label'],
    ['bio', 'biography', 'body'],
    ['email', 'email address', 'muted'],
    ['location', 'location', 'muted'],
  ] as const) {
    add(
      `profile_${field}`,
      `Text: user's profile ${desc} (read-only).`,
      'Text',
      { text: { $state: `/profile/${field}` }, variant },
      `data:profile_${field}`,
    );
  }
  add(
    'profile_membership',
    'Badge: default membership status badge.',
    'Badge',
    {
      text: { $state: '/profile/membership' },
      intent: 'primary',
      variant: 'secondary',
      color: null,
    },
    'data:profile_membership',
  );
  for (const { color, label, pattern } of BADGE_COLOR_OPTIONS) {
    if (!pattern.test(prompt)) continue;
    add(
      `profile_membership_${color}`,
      `Badge: ${label} membership status badge.`,
      'Badge',
      {
        text: { $state: '/profile/membership' },
        intent: null,
        variant: null,
        color,
      },
      'data:profile_membership',
    );
  }
  if (RED_REQUEST_PATTERN.test(prompt)) {
    add(
      'profile_membership_red',
      'Badge: red / error membership status badge.',
      'Badge',
      {
        text: { $state: '/profile/membership' },
        intent: 'error',
        variant: 'secondary',
        color: null,
      },
      'data:profile_membership',
    );
  }

  // ── Form Inputs & Controls ────────────────────────────────────────────
  for (const [name, label, type] of [
    ['name', 'Full name', 'text'],
    ['email', 'Email', 'email'],
    ['password', 'Password', 'password'],
  ] as const) {
    add(
      `input_${name}`,
      `Input: editable ${label.toLowerCase()} field.${name === 'password' ? ' For sign-in or account creation.' : ''}`,
      'Input',
      {
        name,
        label,
        type,
        placeholder: null,
        value: { $bindState: `/form/${name}` },
      },
      `field:${name}`,
    );
  }
  add(
    'message',
    'Textarea: editable multi-line message, comment, or support inquiry.',
    'Textarea',
    {
      name: 'message',
      label: 'Message',
      placeholder: 'Write your message...',
      rows: 4,
      value: { $bindState: '/form/message' },
    },
    'field:message',
  );
  add(
    'topic',
    'Select: choose a contact or support topic from General, Billing, Technical.',
    'Select',
    {
      name: 'topic',
      label: 'Topic',
      options: ['General', 'Billing', 'Technical'],
      placeholder: null,
      value: { $bindState: '/form/topic' },
    },
    'field:topic',
  );
  add(
    'plan_select',
    'Select: dropdown to choose a subscription plan (Starter, Pro, Enterprise).',
    'Select',
    {
      name: 'plan',
      label: 'Plan',
      options: ['Starter', 'Pro', 'Enterprise'],
      placeholder: null,
      value: { $bindState: '/form/plan' },
    },
    'field:plan',
  );
  add(
    'plan_radio',
    'RadioGroup: radio buttons to choose a subscription plan (Starter, Pro, Enterprise), if radio buttons are requested.',
    'RadioGroup',
    {
      name: 'plan',
      label: 'Plan',
      options: ['Starter', 'Pro', 'Enterprise'],
      value: { $bindState: '/form/plan' },
    },
    'field:plan',
  );
  add(
    'billing_period',
    'ButtonGroup: segmented control to toggle between Monthly and Annual billing.',
    'ButtonGroup',
    {
      buttons: [
        { label: 'Monthly', value: 'monthly' },
        { label: 'Annual', value: 'annual' },
      ],
      value: { $bindState: '/form/billingPeriod' },
    },
    'field:billing_period',
  );
  add(
    'remember',
    'Checkbox: remember me when signing in.',
    'Checkbox',
    {
      name: 'remember',
      label: 'Remember me',
      checked: { $bindState: '/form/remember' },
    },
    'field:remember',
  );
  add(
    'notifications_switch',
    'Switch: enable email notifications in account settings.',
    'Switch',
    {
      name: 'notifications',
      label: 'Email notifications',
      description: 'Receive account activity and billing updates by email.',
      checked: { $bindState: '/form/notifications' },
    },
    'field:notifications',
  );
  add(
    'notifications_checkbox',
    'Checkbox: enable email notifications, if a checkbox is requested.',
    'Checkbox',
    {
      name: 'notifications',
      label: 'Email notifications',
      checked: { $bindState: '/form/notifications' },
    },
    'field:notifications',
  );
  add(
    'marketing_switch',
    'Switch: opt in to product announcements and marketing updates.',
    'Switch',
    {
      name: 'marketing',
      label: 'Product updates',
      description: 'Hear about new releases and tips.',
      checked: { $bindState: '/form/marketing' },
    },
    'field:marketing',
  );
  add(
    'rate_limit_slider',
    'Slider: adjust monthly API rate limit between 100 and 2000 requests per minute.',
    'Slider',
    {
      label: 'Rate limit (req/min)',
      min: 100,
      max: 2000,
      step: 100,
      value: { $bindState: '/form/limit' },
    },
    'field:limit',
  );
  add(
    'view_tabs',
    'Tabs: switch between Overview, Activity, and Settings views.',
    'Tabs',
    {
      tabs: [
        { label: 'Overview', value: 'overview' },
        { label: 'Activity', value: 'activity' },
        { label: 'Settings', value: 'settings' },
      ],
      value: { $bindState: '/form/activeTab' },
    },
    'nav:tabs',
  );

  // ── Metrics, Tables, Progress, Alerts & Metadata ──────────────────────
  add(
    'revenue',
    'Metric: total sales revenue, $48,250, up 12.8%.',
    'Metric',
    {
      label: 'Revenue',
      value: '48,250',
      prefix: '$',
      suffix: null,
      change: '+12.8%',
      changeType: 'positive',
    },
    'data:revenue',
  );
  add(
    'orders',
    'Metric: 384 orders, up 8.2%.',
    'Metric',
    {
      label: 'Orders',
      value: '384',
      prefix: null,
      suffix: null,
      change: '+8.2%',
      changeType: 'positive',
    },
    'data:orders',
  );
  add(
    'customers',
    'Metric: 125 new customers, up 14.4%.',
    'Metric',
    {
      label: 'New customers',
      value: '125',
      prefix: null,
      suffix: null,
      change: '+14.4%',
      changeType: 'positive',
    },
    'data:customers',
  );
  add(
    'uptime',
    'Metric: 99.98% 30-day service uptime.',
    'Metric',
    {
      label: 'Uptime (30d)',
      value: '99.98',
      prefix: null,
      suffix: '%',
      change: 'Healthy',
      changeType: 'positive',
    },
    'data:uptime',
  );
  add(
    'orders_table',
    'Table: recent orders breakdown with Customer, Plan, Amount, and Status.',
    'Table',
    {
      columns: ['Customer', 'Plan', 'Amount', 'Status'],
      rows: [
        ['Northwind Labs', 'Enterprise', '$1,200', 'Paid'],
        ['Solstice Studio', 'Pro', '$180', 'Paid'],
        ['Harbor Cloud', 'Enterprise', '$1,200', 'Pending'],
        ['Kestrel Audio', 'Starter', '$49', 'Paid'],
      ],
      caption: null,
    },
    'data:orders_table',
  );
  add(
    'team_table',
    'Table: team members directory with Name, Role, and Status.',
    'Table',
    {
      columns: ['Member', 'Role', 'Status'],
      rows: [
        ['Maya Chen', 'Product Designer', 'Active'],
        ['Jordan Lee', 'Staff Engineer', 'Active'],
        ['Sam Patel', 'Operations Lead', 'Invited'],
      ],
      caption: null,
    },
    'data:team_table',
  );
  add(
    'quota_progress',
    'Progress: monthly API quota usage bar at 82%.',
    'Progress',
    {
      label: 'Monthly API Quota',
      value: 82,
      intent: 'warning',
    },
    'data:quota_progress',
  );
  add(
    'onboarding_progress',
    'Progress: workspace setup or onboarding completion progress bar at 65%.',
    'Progress',
    {
      label: 'Workspace Setup',
      value: 65,
      intent: 'primary',
    },
    'data:onboarding_progress',
  );
  add(
    'alert_operational',
    'Alert: success banner stating all systems are operational.',
    'Alert',
    {
      title: 'All systems operational',
      description: 'No active incidents across regional clusters.',
      intent: 'success',
    },
    'data:alert',
  );
  add(
    'alert_warning',
    'Alert: warning banner for elevated usage or approaching quota limits.',
    'Alert',
    {
      title: 'Approaching monthly quota',
      description: 'Workspace API utilization is above 80% for this billing cycle.',
      intent: 'warning',
    },
    'data:alert',
  );
  add(
    'alert_error',
    'Alert: error banner for an active service outage or elevated latency incident.',
    'Alert',
    {
      title: 'Elevated latency in us-east-1',
      description: 'Edge gateway response times are degraded. Mitigation is in progress.',
      intent: 'error',
    },
    'data:alert',
  );
  add(
    'alert_info',
    'Alert: informational notice banner.',
    'Alert',
    {
      title: 'Scheduled maintenance window',
      description: 'Zero-downtime database upgrades are scheduled for Sunday at 02:00 UTC.',
      intent: 'info',
    },
    'data:alert',
  );
  add(
    'account_details',
    'DescriptionList: workspace and billing metadata key-value summary.',
    'DescriptionList',
    {
      items: [
        { term: 'Workspace', description: 'Cumulo Production' },
        { term: 'Region', description: 'us-east-1' },
        { term: 'Billing cycle', description: 'Monthly · Renews Jan 1' },
      ],
      orientation: 'horizontal',
    },
    'data:account_details',
  );
  add(
    'checklist',
    'List: bulleted list of plan features or rollout checklist items.',
    'List',
    {
      items: [
        'Unlimited workspaces and collaborators',
        'Custom design token themes with automatic dark mode',
        'Priority support and audit logs',
      ],
      variant: 'bullet',
    },
    'data:checklist',
  );
  add('divider', 'Divider: horizontal dividing line, only when requested.', 'Divider', {
    orientation: 'horizontal',
  });

  // ── Footer Action Bar & Actions / Links ───────────────────────────────
  add(
    'actions_row',
    'Stack: bottom action bar with space-between alignment, placed last at the bottom of a vertical Stack page when holding footer actions. Not needed inside a Card (Card already has a footer slot).',
    'Stack',
    { direction: 'horizontal', gap: 'sm', align: 'center', justify: 'between' },
    'layout:actions_row',
  );
  add(
    'status',
    'Text: inline save status feedback bound to /status. Include only when the user asks to show save status text; place in the footer.',
    'Text',
    { text: { $state: '/status' }, variant: 'muted' },
    'data:status',
  );
  add(
    'forgot_password',
    'Link: "Forgot password?" secondary footer link for sign-in forms.',
    'Link',
    { label: 'Forgot password?', href: '#reset-password' },
    'link:forgot_password',
    { press: { action: 'linkClick', params: { href: '#reset-password' } } },
  );
  add(
    'reset',
    'Button: Reset secondary outline button in the form footer. Restores form fields to their initial values.',
    'Button',
    { label: 'Reset', variant: 'outline', intent: 'primary', disabled: false },
    'action:reset',
    {
      press: {
        action: 'setState',
        params: { statePath: '/form', value: structuredClone(fieldValues) },
      },
    },
  );
  add(
    'cancel',
    'Button: Cancel secondary outline button in the form footer.',
    'Button',
    { label: 'Cancel', variant: 'outline', intent: 'primary', disabled: false },
    'action:cancel',
    { press: { action: 'buttonClick', params: { message: 'Cancelled.' } } },
  );
  add(
    'export_report',
    'Button: Export report secondary button.',
    'Button',
    { label: 'Export report', variant: 'secondary', intent: 'primary', disabled: false },
    'action:export',
    { press: { action: 'buttonClick', params: { message: 'Report exported.' } } },
  );
  const submitLabels = ['Sign in', 'Create account', 'Send message', 'Submit'];
  for (const [index, label] of submitLabels.entries()) {
    add(
      `submit_${index}`,
      `Button labeled ${JSON.stringify(label)}. Primary submit button placed in the form footer.`,
      'Button',
      { label, variant: 'primary', intent: 'primary', disabled: false },
      'action:submit',
      { press: { action: 'formSubmit', params: { formName: label } } },
    );
  }
  add(
    'save',
    'Button: Save changes primary button placed in the form footer. Updates the saved-status state.',
    'Button',
    { label: 'Save changes', variant: 'primary', intent: 'primary', disabled: false },
    'action:save',
    {
      press: {
        action: 'setState',
        params: { statePath: '/status', value: 'Changes saved.' },
      },
    },
  );

  return candidates;
}

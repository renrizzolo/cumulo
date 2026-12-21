import { RuleTester } from 'oxlint/plugins-dev';
import { describe, it } from 'vitest';

import { cumuloInternalPlugin } from './index.mjs';

const {
  'max-style-rules': maxStyleRulesRule,
  'no-class-name-assertion': noClassNameAssertionRule,
  'no-hook-type-arg': noHookTypeArgRule,
  'no-is-type-guard': noIsTypeGuardRule,
  'no-raw-css-color': noRawCssColorRule,
  'no-tight-text-stack-gap': noTightTextStackGapRule,
  'no-zero-variant-recipe': noZeroVariantRecipeRule,
  'require-display-name': requireDisplayNameRule,
} = cumuloInternalPlugin.rules;

RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({
  languageOptions: {
    parserOptions: { lang: 'tsx' },
  },
});

ruleTester.run('no-raw-css-color', noRawCssColorRule, {
  valid: [
    {
      name: 'allows theme contract tokens and color-mix() with vars',
      code: `
        import { style } from '@cumulo/css';
        import { vars } from '@cumulo/core/contract';
        const card = style({
          color: vars.surface.fg,
          backgroundColor: \`color-mix(in oklch, \${vars.primary.DEFAULT} 12%, transparent)\`,
        });
      `,
    },
    {
      name: 'ignores colors outside @cumulo/css calls',
      code: `const swatch = '#ec4899';`,
    },
    {
      name: 'ignores CSS id selector keys and SVG data URLs',
      code: `
        import { style } from '@cumulo/css';
        const box = style({ '#abc': { display: 'flex' } });
        const bg = style({ backgroundImage: \`url("data:image/svg+xml,<svg fill='#fff'/>")\` });
      `,
    },
    {
      name: 'allows allowlisted colors and prefixes',
      options: [{ allow: ['#fff', 'rgba('] }],
      code: `
        import { style } from '@cumulo/css';
        const box = style({ color: '#fff', backgroundColor: 'rgba(0, 0, 0, 0.5)' });
      `,
    },
  ],
  invalid: [
    {
      name: 'flags hex and color functions inside @cumulo/css calls',
      code: `
        import { recipe } from '@cumulo/css';
        const badge = recipe({
          base: { backgroundColor: 'oklch(0.7 0.2 250)' },
          variants: { tone: { a: { color: '#ff0000' } } },
        });
      `,
      errors: [
        { messageId: 'rawCssColor', data: { color: 'oklch(...)' } },
        { messageId: 'rawCssColor', data: { color: '#ff0000' } },
      ],
    },
  ],
});

ruleTester.run('no-zero-variant-recipe', noZeroVariantRecipeRule, {
  valid: [
    {
      name: 'allows recipe() with variants or extend',
      code: `
        import { recipe } from '@cumulo/css';
        const a = recipe({ base: {}, variants: { s: { sm: {} } } });
        const b = recipe({ extend: a, base: {} });
        const c = recipe({ ...baseConfig, base: {} });
      `,
    },
    {
      name: 'allows style() and unrelated recipe()',
      code: `
        import { style } from '@cumulo/css';
        import { recipe } from './cooking.js';
        const s = style({ display: 'flex' });
        const pasta = recipe({ base: 'flour' });
      `,
    },
  ],
  invalid: [
    {
      name: 'flags recipe() without variants or extend',
      code: `
        import { recipe } from '@cumulo/css';
        const navItem = recipe({ base: { display: 'flex' } });
      `,
      errors: [{ messageId: 'zeroVariantRecipe' }],
    },
  ],
});

ruleTester.run('no-hook-type-arg', noHookTypeArgRule, {
  valid: [
    {
      name: 'allows callback return type annotation',
      code: `
        const value = useMemo((): Ctx => ({ id }), [id]);
        const fn = React.useCallback((id: string): void => { work(id); }, []);
      `,
    },
    {
      name: 'allows type arguments on useState/useRef',
      code: `
        const [v] = useState<string | null>(null);
        const ref = useRef<HTMLDivElement>(null);
      `,
    },
  ],
  invalid: [
    {
      name: 'flags useMemo<T> and React.useCallback<T>',
      code: `
        const value = useMemo<Ctx>(() => ({ id }), [id]);
        const fn = React.useCallback<() => void>(() => {}, []);
      `,
      errors: [
        { messageId: 'noHookTypeArg', data: { hook: 'useMemo' } },
        { messageId: 'noHookTypeArg', data: { hook: 'useCallback' } },
      ],
    },
  ],
});

ruleTester.run('require-display-name', requireDisplayNameRule, {
  valid: [
    {
      name: 'allows exported components with displayName',
      code: `
        export function Badge() { return <span />; }
        Badge.displayName = 'Badge';
        function DialogRoot() { return <div />; }
        DialogRoot.displayName = 'Dialog.Root';
        export { DialogRoot as Root };
      `,
    },
    {
      name: 'ignores non-exported components, contexts, hooks, and helpers',
      code: `
        function Internal() { return <span />; }
        export const FieldContext = createContext(null);
        export function useField() { return useContext(FieldContext); }
        export function FormatValue(n: number) { return String(n); }
      `,
    },
  ],
  invalid: [
    {
      name: 'flags exported component and renamed compound export missing displayName',
      code: `
        export function Badge() { return <span />; }
        function CardRoot() { return <div />; }
        export { CardRoot as Root };
      `,
      errors: [
        { messageId: 'missingDisplayName', data: { name: 'Badge', displayName: 'Badge' } },
        { messageId: 'missingDisplayName', data: { name: 'CardRoot', displayName: 'Root' } },
      ],
    },
  ],
});

ruleTester.run('no-tight-text-stack-gap', noTightTextStackGapRule, {
  valid: [
    {
      name: 'allows gap="sm" for stacked text and gap="xs" for buttons',
      code: `
        <>
          <VStack gap="sm"><Heading>T</Heading><Text>B</Text></VStack>
          <VStack gap="xs"><Button>1</Button><Button>2</Button></VStack>
          <Stack direction="row" gap="xs"><Text>A</Text><Text>B</Text></Stack>
        </>
      `,
    },
  ],
  invalid: [
    {
      name: 'flags VStack and column Stack with tight gap stacking typography',
      code: `
        <>
          <VStack gap="xs"><Heading>T</Heading><Text>B</Text></VStack>
          <Stack direction="column" gap={{ initial: '2xs', md: 'md' }}><Heading>T</Heading><p>B</p></Stack>
        </>
      `,
      errors: [
        { messageId: 'tightTextGap', data: { gap: 'xs' } },
        { messageId: 'tightTextGap', data: { gap: '2xs' } },
      ],
    },
  ],
});

ruleTester.run('no-class-name-assertion', noClassNameAssertionRule, {
  valid: [
    {
      name: 'allows ARIA/state assertions and direct recipe unit tests',
      code: `
        expect(trigger).toHaveAttribute('aria-expanded', 'true');
        expect(checkboxRecipe({ checked: true })).toContain(cvClass);
      `,
    },
  ],
  invalid: [
    {
      name: 'flags className, classList, getAttribute("class"), and toHaveClass',
      code: `
        expect(button.className).toContain('btn');
        expect(button.classList).toContain('active');
        expect(button.getAttribute('class')).toContain('active');
        expect(button).toHaveClass('active');
      `,
      errors: [
        { messageId: 'noClassNameAssertion', data: { target: 'className' } },
        { messageId: 'noClassNameAssertion', data: { target: 'classList' } },
        { messageId: 'noClassNameAssertion', data: { target: 'getAttribute("class")' } },
        { messageId: 'noClassNameAssertion', data: { target: 'toHaveClass' } },
      ],
    },
  ],
});

ruleTester.run('no-is-type-guard', noIsTypeGuardRule, {
  valid: [
    {
      name: 'allows regular boolean functions, typed-domain predicates, and inline narrowing',
      code: `
        function isOpen(state: string): boolean { return state === 'open'; }
        function isSecondaryIntent(intent: Intent): intent is SecondaryIntent {
          return intent === 'secondary';
        }
        function isRoutePath(path: string): path is RoutePath {
          return path.startsWith('/');
        }
        function read(input: unknown): string | undefined {
          if (input instanceof HTMLInputElement) return input.value;
          return undefined;
        }
        const rows = [null, ['a']].filter((row): row is string[] => row !== null);
      `,
    },
  ],
  invalid: [
    {
      name: 'flags function declarations and arrow functions narrowing unknown',
      code: `
        function isRecord(value: unknown): value is Record<string, unknown> {
          return typeof value === 'object' && value !== null;
        }
        const isString = (value: unknown): value is string => typeof value === 'string';
      `,
      errors: [
        { messageId: 'noIsTypeGuard', data: { name: 'isRecord' } },
        { messageId: 'noIsTypeGuard', data: { name: 'isString' } },
      ],
    },
  ],
});

ruleTester.run('max-style-rules', maxStyleRulesRule, {
  valid: [
    {
      name: 'allows files within max style/recipe count',
      options: [{ max: 2 }],
      code: `
        import { style, recipe } from '@cumulo/css';
        const a = style({ display: 'flex' });
        const b = recipe({ variants: { s: { sm: {} } } });
      `,
    },
    {
      name: 'ignores unrelated style()/recipe() calls',
      options: [{ max: 1 }],
      code: `
        import { style } from './other.js';
        const a = style({});
        const b = style({});
      `,
    },
  ],
  invalid: [
    {
      name: 'flags files exceeding max style/recipe count',
      options: [{ max: 2 }],
      code: `
        import { style, recipe } from '@cumulo/css';
        const a = style({ display: 'flex' });
        const b = recipe({ variants: { s: { sm: {} } } });
        const c = style({ padding: '8px' });
      `,
      errors: [{ messageId: 'tooManyStyleRules', data: { count: '3', max: '2' } }],
    },
  ],
});

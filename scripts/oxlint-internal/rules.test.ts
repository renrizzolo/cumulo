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
      name: 'ignores CSS id selector keys (static and computed) and SVG data URLs',
      code: `
        import { style } from '@cumulo/css';
        const sel = '.parent';
        const box = style({
          '#abc': { display: 'flex' },
          ['#def']: { display: 'block' },
          [\`\${sel} #123\`]: { display: 'grid' },
        });
        const bg = style({ backgroundImage: \`url("data:image/svg+xml,<svg fill='#fff'/>")\` });
        const bgInterp = style({
          backgroundImage: \`url("data:image/svg+xml,<svg fill='\${sel}' stroke='#fff'/>")\`,
        });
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
        import { recipe, style } from '@cumulo/css';
        const dir = 'to right';
        const badge = recipe({
          base: { backgroundColor: 'oklch(0.7 0.2 250)' },
          variants: { tone: { a: { color: '#ff0000' } } },
        });
        const grad = style({ background: \`linear-gradient(\${dir}, #fff, #000)\` });
      `,
      errors: [
        { messageId: 'rawCssColor', data: { color: 'oklch(...)' } },
        { messageId: 'rawCssColor', data: { color: '#ff0000' } },
        { messageId: 'rawCssColor', data: { color: '#fff' } },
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
      name: 'flags recipe() without variants or extend, or with empty variants/extend',
      code: `
        import { recipe } from '@cumulo/css';
        const navItem = recipe({ base: { display: 'flex' } });
        const emptyVariants = recipe({ base: {}, variants: {} });
        const emptyExtend = recipe({ base: {}, extend: [] });
        const undefVariants = recipe({ base: {}, variants: undefined });
      `,
      errors: [
        { messageId: 'zeroVariantRecipe' },
        { messageId: 'zeroVariantRecipe' },
        { messageId: 'zeroVariantRecipe' },
        { messageId: 'zeroVariantRecipe' },
      ],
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
      name: 'allows exported components (including memo) with displayName',
      code: `
        export function Badge() { return <span />; }
        Badge.displayName = 'Badge';
        function DialogRoot() { return <div />; }
        DialogRoot.displayName = 'Dialog.Root';
        export { DialogRoot as Root };
        export const MemoChip = memo(() => <span />);
        MemoChip.displayName = 'MemoChip';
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
      name: 'flags exported components, renamed compound parts, memo wrappers, and empty/nested displayName',
      code: `
        export function Badge() {
          Badge.displayName = 'Badge';
          return <span />;
        }
        function CardRoot() { return <div />; }
        CardRoot.displayName = '';
        export { CardRoot as Root };
        export const MemoChip = React.memo(() => <span />);
      `,
      errors: [
        { messageId: 'missingDisplayName', data: { name: 'Badge', displayName: 'Badge' } },
        { messageId: 'missingDisplayName', data: { name: 'CardRoot', displayName: 'Card.Root' } },
        { messageId: 'missingDisplayName', data: { name: 'MemoChip', displayName: 'MemoChip' } },
      ],
    },
  ],
});

ruleTester.run('no-tight-text-stack-gap', noTightTextStackGapRule, {
  valid: [
    {
      name: 'allows gap="sm", non-text children, horizontal stacks, and dynamic directions',
      code: `
        <>
          <VStack gap="sm"><Heading>T</Heading><Text>B</Text></VStack>
          <VStack gap="xs"><Button>1</Button><Button>2</Button></VStack>
          <VStack direction="row" gap="xs"><Text>A</Text><Text>B</Text></VStack>
          <HStack gap="xs"><Text>A</Text><Text>B</Text></HStack>
          <Stack direction="row" gap="xs"><Text>A</Text><Text>B</Text></Stack>
          <Stack direction={{ initial: 'row', md: 'column' }} gap={{ initial: 'xs', md: 'md' }}>
            <Heading>T</Heading><Text>B</Text>
          </Stack>
          <Stack direction={dir} gap="xs"><Text>A</Text><Text>B</Text></Stack>
        </>
      `,
    },
  ],
  invalid: [
    {
      name: 'flags vertical VStack, default/column Stack, and column HStack with tight gaps',
      code: `
        <>
          <VStack gap="xs"><Heading>T</Heading><Text>B</Text></VStack>
          <VStack gap="3xs"><Heading>T</Heading><Text>B</Text></VStack>
          <Stack gap="xs"><Heading>T</Heading><Text>B</Text></Stack>
          <Stack direction="column-reverse" gap="2xs"><Heading>T</Heading><p>B</p></Stack>
          <Stack direction={{ initial: 'column', md: 'row' }} gap="xs"><Heading>T</Heading><Text>B</Text></Stack>
          <Stack direction="column" gap={{ initial: '2xs', md: 'md' }}><Heading>T</Heading><p>B</p></Stack>
          <HStack direction="column" gap="xs"><Heading>T</Heading><Text>B</Text></HStack>
        </>
      `,
      errors: [
        { messageId: 'tightTextGap', data: { gap: 'xs' } },
        { messageId: 'tightTextGap', data: { gap: '3xs' } },
        { messageId: 'tightTextGap', data: { gap: 'xs' } },
        { messageId: 'tightTextGap', data: { gap: '2xs' } },
        { messageId: 'tightTextGap', data: { gap: 'xs' } },
        { messageId: 'tightTextGap', data: { gap: '2xs' } },
        { messageId: 'tightTextGap', data: { gap: 'xs' } },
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
      name: 'flags className, classList, chained/optional accesses, getAttribute("class"), toHaveClass, and toHaveAttribute("class")',
      code: `
        expect(button.className).toContain('btn');
        expect(button?.className).toContain('btn');
        expect(button.className.includes('btn')).toBe(true);
        expect(button.classList).toContain('active');
        expect(button.classList.contains('active')).toBe(true);
        expect(button.getAttribute('class')).toContain('active');
        expect(button?.getAttribute('class')).toContain('active');
        expect(button).toHaveClass('active');
        expect(button).not.toHaveClass('active');
        expect(button).toHaveAttribute('class', 'active');
      `,
      errors: [
        { messageId: 'noClassNameAssertion', data: { target: 'className' } },
        { messageId: 'noClassNameAssertion', data: { target: 'className' } },
        { messageId: 'noClassNameAssertion', data: { target: 'className' } },
        { messageId: 'noClassNameAssertion', data: { target: 'classList' } },
        { messageId: 'noClassNameAssertion', data: { target: 'classList' } },
        { messageId: 'noClassNameAssertion', data: { target: 'getAttribute("class")' } },
        { messageId: 'noClassNameAssertion', data: { target: 'getAttribute("class")' } },
        { messageId: 'noClassNameAssertion', data: { target: 'toHaveClass' } },
        { messageId: 'noClassNameAssertion', data: { target: 'toHaveClass' } },
        { messageId: 'noClassNameAssertion', data: { target: 'toHaveAttribute("class")' } },
      ],
    },
  ],
});

ruleTester.run('no-is-type-guard', noIsTypeGuardRule, {
  valid: [
    {
      name: 'allows boolean helpers, typed-domain predicates, non-is* predicates, assertion functions, and inline callbacks',
      code: `
        function isOpen(state: string): boolean { return state === 'open'; }
        function isSecondaryIntent(intent: Intent): intent is SecondaryIntent {
          return intent === 'secondary';
        }
        function isRoutePath(path: string): path is RoutePath {
          return path.startsWith('/');
        }
        function hasDisplayName(value: unknown): value is { displayName: string } {
          return typeof value === 'object' && value !== null && 'displayName' in value;
        }
        function assertRecord(value: unknown): asserts value is Record<string, unknown> {
          if (typeof value !== 'object' || value === null) throw new Error('Expected object');
        }
        function read(input: unknown): string | undefined {
          if (input instanceof HTMLInputElement) return input.value;
          return undefined;
        }
        const rows = [null, ['a']].filter((row: unknown): row is string[] => Array.isArray(row));
        const first = [1, 'a'].find((item: unknown): item is string => typeof item === 'string');
      `,
    },
  ],
  invalid: [
    {
      name: 'flags is[A-Z] helper declarations, arrows, and class methods narrowing unknown',
      code: `
        function isRecord(value: unknown): value is Record<string, unknown> {
          return typeof value === 'object' && value !== null;
        }
        const isString = (value: unknown): value is string => typeof value === 'string';
        class Parser {
          isNode(value: unknown): value is { type: string } {
            return typeof value === 'object' && value !== null;
          }
        }
      `,
      errors: [
        { messageId: 'noIsTypeGuard', data: { name: 'isRecord' } },
        { messageId: 'noIsTypeGuard', data: { name: 'isString' } },
        { messageId: 'noIsTypeGuard', data: { name: 'isNode' } },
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

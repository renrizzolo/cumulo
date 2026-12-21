# Cumulo Monorepo — Agent Instructions (`AGENTS.md`)

Always-on invariants for AI coding assistants contributing to the **Cumulo monorepo** (`packages/*`, `apps/docs`, `scripts/*`).

- **Detailed authoring, architecture, bundler, testing & PR workflows**: Use the auto-discovered `cumulo-authoring` skill (`.agents/skills/cumulo-authoring/SKILL.md` and its `references/`).
- **External consumer guidance**: Do not apply monorepo TypeScript/barrel rules to external consumer apps; refer to [`apps/docs/src/pages/ai.mdx`](apps/docs/src/pages/ai.mdx) for consumer Cumulo API rules.

---

## TypeScript & Module Standards

- **No `any` or `as` casts**: Use `unknown` with inline narrowing, discriminated unions (using `never` only on conflicting sibling keys), or typed-domain predicates. Avoid `is*` type-guard helpers taking `unknown` (e.g. `isRecord(value: unknown): value is ...`), which are a code smell (`cumulo-internal/no-is-type-guard`). In tests, narrow DOM nodes with `instanceof` throws instead of casting.
- **Direct callback return types**: Annotate return types on callbacks (`useMemo((): ReturnType => ({ ... }), [deps])`), never generic type args (`useMemo<ReturnType>(...)`) (`cumulo-internal/no-hook-type-arg`).
- **No intermediate barrel files (`oxc/no-barrel-file`)**: Import internal modules directly (e.g. `../hooks/useFocus.js`). Only `packages/core/src/index.ts` publishes compound namespaces; never export private styling utilities (`layout.ts`, `intents.ts`, `transitions.ts`, `typography.ts`) or private recipes from root entrypoints.
- **Workspace `tsconfig.json`**: Never set `"rootDir"` in workspace package `tsconfig.json` files.

## React 19 & Component Invariants

- **Direct `ref` prop**: Never use `React.forwardRef`. Accept `ref?: React.Ref<T>` and merge via `useMergeRefs(...)`.
- **Strict props & platform semantics**: Extend `ElementProps<T>` (`packages/core/src/ElementProps.ts`, never raw `React.HTMLAttributes<T>`). Hardcode fixed platform semantics internally (e.g. `role="tooltip"`, `popover="manual"`) and `Omit` them from the public prop type.
- **Explicit `displayName`**: Set explicit `.displayName` on exported components in `packages/core/src/{components,theme}/**/*.tsx` (e.g. `DialogRoot.displayName = 'Dialog.Root'`) (`cumulo-internal/require-display-name`).

## UI, Styling & Theming

- **Compose primitives over raw `<div>` / custom CSS**: Use `<HStack>`, `<VStack>`, `<Stack>`, `<Grid.Root>`/`<Grid.Item>`, `<Container>`, `<Flow>`, `<Surface>`, `<Card>`, `<Panel>`, `<Header>`, `<AppFrame>`, and compound `<Field.*>` subcomponents (`cumulo-internal/max-style-rules` enforces max 8 style/recipe rules per file outside `packages/**`).
- **Styling with `@cumulo/css` & static `vars.*`**: Use `style()`, `recipe()`, `cx()`, and static `vars.*` tokens from `packages/core/src/contract.ts` (never raw colors, raw `var(--...)`, dynamic `vars[k]` indexing, Tailwind classes, or arbitrary inline styles). Keep `style()`/`recipe()` calls top-level and never import `@cumulo/css/runtime` in source files.
- **Typography leading trim**: Because `<Heading>` and `<Text>` use `text-box: trim-both cap alphabetic`, use at least `gap="sm"` (never `3xs`/`2xs`/`xs`) when stacking text vertically (`cumulo-internal/no-tight-text-stack-gap`).
- **Theme vs. Color Mode**: Theme (`[data-theme='...']`) is brand identity (`default`, `docs`, `cloud`); Color Mode (`colorScheme` + CSS `light-dark()`) is `light | dark | system`. `'dark'` is never a theme name. Embed `<ThemeScript />` in `<head>`.

## Testing & Generated Artifacts

- **Assert behavior & ARIA, never CSS classes**: Never assert on `.className`, `.classList`, `getAttribute('class')`, `.toHaveAttribute('class', ...)`, or `.toHaveClass()` in component unit tests (`cumulo-internal/no-class-name-assertion`). Skip boilerplate `className`/`ref` forwarding tests. In JSDOM, assert `toBeInTheDocument()` / `data-state="open"` for native popovers and import `@testing-library/jest-dom/vitest`.
- **Generated files are read-only**: Never manually edit `apps/docs/docgen/components/*.json` or `apps/docs/routes.ts` — regenerate via `pnpm build` and commit any updates. In MDX, use `<Table.Root>` (never GFM markdown tables).

## Verification Commands

```bash
pnpm build          # Build packages, oxlint-plugin dist, docgen & routes
pnpm check          # Local autofix: lint:fix + format + type-check:mdx
pnpm check:ci       # CI check: oxlint + oxfmt --check . + type-check:mdx
pnpm test           # Run all unit and bundler test projects
```

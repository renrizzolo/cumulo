---
name: cumulo-authoring
description: >-
  Guides authoring, refactoring, and reviewing code in the Cumulo monorepo
  (`@cumulo/core`, `@cumulo/css`, `@cumulo/oxlint-plugin`, `@cumulo/unplugin`,
  `@cumulo/parcel-plugin`, `apps/docs`). Use when adding or modifying components,
  hooks, recipes, theme tokens, triggers, layouts, bundlers, docs/MDX pages,
  tests, or preparing a PR in this repository.
---

# Cumulo Authoring & PR Review Skill

Prevents the recurring bugs, review nits, and architectural drift observed across Cumulo PRs and commits. Static invariants are enforced automatically by `oxlint`:

- Public `@cumulo/oxlint-plugin` (`packages/oxlint-plugin/`): `cumulo/no-raw-css-var`, `cumulo/no-dynamic-vars`, `cumulo/no-non-top-level-styles`, `cumulo/no-runtime-css-import`.
- Repo-internal plugin (`scripts/oxlint-internal/`): `cumulo-internal/no-raw-css-color`, `cumulo-internal/no-hook-type-arg`, `cumulo-internal/require-display-name`, `cumulo-internal/no-tight-text-stack-gap`, `cumulo-internal/no-class-name-assertion`, `cumulo-internal/no-is-type-guard`, `cumulo-internal/max-style-rules`.

This skill covers the **semantic, architectural, and workflow rules** the linter cannot fully check.

## Before Editing

1. Check whether an existing primitive or helper already solves the need:
   - Layout & chrome: `AppFrame`, `TopNav`, `Sidebar`, `SidePanel`, `Panel`, `PanelSplitter`, `Header`, `HStack`, `VStack`, `Stack`, `Grid`, `Container`, `Flow`, `Bleed`, `Surface`, `Divider`.
   - Shared styling/hooks: `packages/core/src/layout.ts`, `intents.ts`, `typography.ts`, `transitions.ts`, `hooks/useRender.ts` (`mergeIdRefs`, `mergeAnchorNames`), `hooks/useAppFrame.ts` (`useRegisterSkipLink`), `components/PanelSplitter.tsx` (`usePanelResize`), `components/Sidebar.tsx` (`useHasScopedSidebarProvider`).
   - Icons: `<Icon name="..." />` / `renderIcon()` from `@cumulo/core/icons` (do not inline raw SVGs when a registered icon exists).
2. Read the detailed reference matching the area you are touching:
   - Repo layout, component/hook inventory, overlays, theming, or bundlers → [architecture.md](./references/architecture.md)
   - Components, triggers, recipes, tokens, layouts, or MDX docs → [components-and-css.md](./references/components-and-css.md)
   - Hooks, stores, tests, changesets, or PR prep → [state-testing-and-prs.md](./references/state-testing-and-prs.md)

## Critical Rules

1. **Avoid `is*` type-guard helper functions taking `unknown` (e.g. `function isRecord(value: unknown): value is Record<string, unknown>`)**:
   - `is` + uppercase helpers over `unknown` are usually a code smell masking loose types — tighten the types (discriminated unions, exact parameter/return shapes, typed prop maps) or narrow inline instead.
   - Type guards still make sense in targeted cases: narrowing an already-typed union (`(intent: Intent): intent is SecondaryIntent`, `(node: ESTree.Node): node is WrapperExpression`), inline `.filter(...)` predicates, or non-`is*` boundary checks where warranted.
   - Enforced on new code by `cumulo-internal/no-is-type-guard`.
2. **Don't pile up `style()` / `recipe()` rules in app/docs files**:
   - Many custom styles in one file is a strong sign core primitives aren't being used properly — handle flex/alignment/gaps with `Stack`/`HStack`/`VStack`/`Grid`, padding/elevation/borders with `Surface`/`Card`/`Panel`, headings with `Header`, and vertical prose spacing with `Flow`.
   - Enforced outside `packages/**` by `cumulo-internal/max-style-rules` (max 8 per file; `packages/**` is opted out).

## High-Impact Non-Lintable Rules

1. **Polymorphic triggers use `render`, not `as` or `ButtonProps`**:
   - Accept `render?: RenderProp<...>` and compose via internal `useRender()`.
   - Pass `baseWins` for component-owned ARIA/semantic attributes (`aria-expanded`, `aria-haspopup`, `aria-controls`, `popoverTarget`, disabled `href`/`download`/`role`/`tabIndex`/`onAuxClick`).
   - Spread `buttonTypeProps(render)` so custom button renders default to `type="button"` inside forms.
   - Use `eventHandlerOrder: 'base-first'` when disabled so base guards block element handlers.
   - Do **not** add auto-role shims (`role="button"`) to triggers for `render="span"|"div"`. Document caller responsibility instead.
2. **Pure recipe presets over arbitrary style props**:
   - Prefer discrete recipe variants (`sm | md | lg | xl | auto`) over arbitrary length props and runtime `toCssLength()` / inline `minHeight`/`width` helpers.
   - When runtime overrides are genuinely needed, define a `createThemeContract()` and apply overrides via `contract.$set(...)`.
   - Do not set `defaultVariants` for a dimension that does not apply universally; split competing CSS properties (e.g. `paddingInline` vs `size`) into separate variants.
3. **CSS cascade & `text-box-trim` safety**:
   - Keep child-scoped recipe variants self-contained per CSS chunk; do not reuse parent `extend()` classes cross-file in a way that breaks cascade order.
   - Scope `:has(...)` disabled rules narrowly (e.g. `&:has(> input:disabled)` instead of `&:has(:disabled)`).
   - Account for `text-box: trim-both cap alphabetic` when aligning inline icons/markers and always use at least `gap="sm"` for stacked text.
4. **Layout & scroll containment**:
   - Never apply `position: sticky` inside a container that is not the actual scrolling element.
   - In `AppFrame`, keep `height="screen"|"full"` chrome in fixed grid tracks and keep overlay sidebars/panels contained inside `AppFrame` rather than viewport-escaping `position: fixed`.
   - `Panel` has **no gap** between children: put child `Panel`s directly for flush dividers, or wrap content in a single `Stack` with `gap`.
   - Place `Card` action buttons in `Card.Footer`, never mixed into body content.
5. **State, hooks & minimalism**:
   - Stabilize `useSelector` calls that return new object literals (pass `shallowEqual` or a dedicated equality comparator) to prevent render loops.
   - Cancel pending `requestAnimationFrame` handles and timers on cleanup/re-trigger.
   - Keep component props extending `ElementProps<T>` (not raw `React.HTMLAttributes<T>`), omit hardcoded platform semantics (`role`, `popover`), and avoid `as` casts (use `unknown` + inline narrowing).
   - Never put repo-only lint rules into the published `@cumulo/oxlint-plugin` package — add repo-specific rules to `scripts/oxlint-internal/`.
6. **Generated artifacts & docs**:
   - Never manually edit `apps/docs/docgen/components/*.json` or `apps/docs/routes.ts`; regenerate via `pnpm build`.
   - When adding a design token in `theme.css`, update `apps/docs/src/components/TokenTable.tsx` and keep `vars.line.height.body` / token docs in sync.
   - In `apps/docs/src/pages/*.mdx`, use `<Table.Root>` (never GFM markdown tables), numeric `flex={1}` (not `flex="1"`), and keep `GuidanceTable` + `KeyboardTable` current for component pages.

## Verification Checklist

Run before finishing changes or opening a PR:

```bash
pnpm build          # Rebuilds workspace packages, oxlint-plugin dist, docgen & routes
pnpm check:ci       # Runs oxlint (with @cumulo/oxlint-plugin), oxfmt --check ., and type-check:mdx
pnpm test           # Runs all unit and bundler test projects
```

Then confirm:

1. `git status` is clean after `pnpm build` (or commit any regenerated `apps/docs/docgen/*.json` / `apps/docs/routes.ts` — CI fails on dirty build outputs).
2. Published package changes (`@cumulo/core`, `@cumulo/css`, `@cumulo/oxlint-plugin`, `@cumulo/unplugin`, `@cumulo/parcel-plugin`) include a `.changeset/*.md` file (split per package when scopes differ).
3. If `packages/fixtures` visual snapshots were intentionally changed, run `pnpm test:browser` and update snapshots.

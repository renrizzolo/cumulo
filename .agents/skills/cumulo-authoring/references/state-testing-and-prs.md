# State, Hooks, Testing & PR Hygiene Reference

Patterns derived from Cumulo PRs `#47`, `#63`, `#74`, `#77`, `#82`, `#84`, `#88`, `#91`, `#93`, and `#95`.

## 1. Hooks, Stores & Runtime Safety

- **Stabilize `useSelector` calls returning new objects** (`67d50a8`, `111782b`):
  - If a selector constructs a new object/array per call, pass `shallowEqual` (from `@xstate/store-react`), `dequal/lite`, or a targeted comparator (e.g. `areBasePromptInfoEqual`) as the third argument to `useSelector` — otherwise it causes infinite re-renders.
- **Guard hydration & persistence sync** (`107845a`):
  - Guard global theme/store sync while hydrating, deduplicate rehydration calls, and omit derived/ephemeral fields from persisted storage (`817af33`).
- **Cancel stale async work** (`b33c43d`):
  - Always cancel pending `requestAnimationFrame` IDs and `setTimeout` handles on effect cleanup or when scheduling a replacement callback (e.g. `useFocus` stale focus rAF fix).
- **Avoid `is*` type-guard helpers taking `unknown`** (`2ad5b56`, `cumulo-internal/no-is-type-guard`):
  - `is` + uppercase helpers like `function isRecord(value: unknown): value is Record<string, unknown>` are a code smell — make types strict enough (discriminated unions, typed shapes like `MergeableProps`, exact function signatures) or narrow inline instead.
  - Type guards still make sense in targeted cases: narrowing an already-typed union (e.g. `intent: Intent`), inline `.filter(...)` callbacks, or non-`is*` boundary checks where warranted.
- **Avoid custom boilerplate**:
  - Prefer existing repo dependencies (`@xstate/store-react`, `ai`, `@json-render/codegen`, `dequal/lite`) over hand-rolled stream parsers or state machines.
- **Strict function & return typing**:
  - Annotate callback return types directly (`useMemo((): ReturnType => ({ ... }), [deps])`) rather than generic type args (`useMemo<ReturnType>(...)`) — enforced by `cumulo-internal/no-hook-type-arg`.
  - Model mutually exclusive options with discriminated unions, using `never` only on conflicting sibling keys.
  - Never use `any` or `as` casts. Use `unknown` + inline narrowing or invariant throws.

## 2. Testing Standards

- **Behavior & a11y over styles**:
  - Never assert on `.className`, `.classList`, `.getAttribute('class')`, `.toHaveAttribute('class', ...)`, or `.toHaveClass(...)` in component unit tests (enforced by `cumulo-internal/no-class-name-assertion`).
  - Style compilation belongs in `packages/css/test/`; computed styles and visual regressions belong in `packages/fixtures/test/browser/`.
- **Invariant narrowing in tests** (never `as` cast DOM nodes):
  ```ts
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('Expected input to be HTMLInputElement');
  }
  expect(input).toBeDisabled();
  ```
- **No boilerplate tests**:
  - Do not write tests for "merges className" or "forwards ref".
  - Leaf presentational components need only a smoke render test.
  - Interactive and compound components should test ARIA wiring, controlled vs. uncontrolled transitions, late-arriving `defaultValue` adoption (`useValueGroup`), disabled guards (including `auxclick` / keyboard), focus trapping, roving `tabIndex`, and dynamic part registration.
- **JSDOM popover & jsdom 31 notes** (`94a1d2b`):
  - JSDOM does not render native top layers for `popover="auto"`. Assert `toBeInTheDocument()` and `data-state="open"` rather than `toBeVisible()`.
  - Always import `@testing-library/jest-dom/vitest`.
- **Snapshot guards for codegen/emitters** (`62b29bb`):
  - When refactoring emitters or normalizers (like `specToCumuloTsx`), commit a snapshot guard covering all supported components before refactoring behavior.

## 3. Changesets, CI & PR Discipline

- **Keep public vs internal lint rules separate**:
  - `@cumulo/oxlint-plugin` (`packages/oxlint-plugin/`) is published for external consumers — only add rules meant for consumer apps there.
  - Repo-specific conventions belong in `scripts/oxlint-internal/`.
- **Split changesets per package** (`af6dde5`, PR #51, PR #62):
  - When a PR modifies multiple published packages with distinct changes, create concise `.changeset/*.md` entries covering only the affected packages and accurate semver bumps (`patch`/`minor`).
- **Keep build outputs committed** (PR #88):
  - CI runs `pnpm build`, then `pnpm check:ci`, then fails if `git status --porcelain` is non-empty. Always run `pnpm build` after modifying component props/JSDoc, routes, or `packages/oxlint-plugin` rules and commit the regenerated outputs (`apps/docs/docgen/**`, `apps/docs/routes.ts`).
- **Test matrix when touching plugins or fixtures**:
  - `@cumulo/oxlint-plugin` → `pnpm --filter @cumulo/oxlint-plugin build && pnpm exec vitest run --project oxlint-plugin`
  - `scripts/oxlint-internal` → `pnpm exec vitest run --project scripts`
  - `@cumulo/unplugin` / `@cumulo/parcel-plugin` → `pnpm test` and (for Rust changes) `pnpm --filter @cumulo/parcel-plugin test:rust`
  - Layout/radius/visual CSS changes → `pnpm test:browser` (note: Linux Chromium snapshots run in CI; scope diff artifact checks accurately if debugging CI failures)
- **PR self-check before handoff**:
  1. Zero `any`, zero `as` casts, zero `is*` type-guard helpers taking `unknown`, zero barrel files.
  2. Component props extend `ElementProps<T>` (not raw `React.HTMLAttributes<T>`).
  3. Custom `style()`/`recipe()` counts stay low in app/docs files — core primitives handle layout and padding.
  4. Trigger/overlay changes preserve `baseWins`, disabled guards, and `type="button"` defaults.
  5. `pnpm build`, `pnpm check:ci`, and `pnpm test` all pass with zero warnings/errors.

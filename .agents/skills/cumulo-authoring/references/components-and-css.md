# Components, Triggers, CSS & Docs Reference

Patterns derived from Cumulo PRs `#33`, `#46`, `#47`, `#63`, `#74`, `#78`, `#79`, `#83`, `#85`, `#88`, `#89`, `#91`, `#93`, and `#98`.

## 1. Polymorphic Triggers & `useRender` (PR #91)

- **Standard API**: Expose `render?: RenderProp<TriggerRenderProps>` on triggers (`Dialog.Trigger`, `Popover.Trigger`, `Menu.Trigger`, `Collapsible.Trigger`, `Tooltip.Trigger`). Do **not** extend `ButtonProps` on triggers or reintroduce an `as` prop.
- **Keep `useRender` internal**: Do not export `useRender` or `mergeRenderProps` from `packages/core/src/index.ts`; export only `RenderProp` type.
- **Protect component-owned semantics with `baseWins`**:
  ```ts
  const MENU_TRIGGER_BASE_WINS: readonly string[] = [
    'aria-haspopup',
    'aria-expanded',
    'aria-controls',
    'popoverTarget',
    'popoverTargetAction',
  ];

  return useRender({
    render,
    props: { ...props, ...buttonTypeProps(render), ...ownedProps },
    baseWins: MENU_TRIGGER_BASE_WINS,
    eventHandlerOrder: disabled ? 'base-first' : 'element-first',
    defaultRender: (defaultProps) => <Button type="button" {...defaultProps} />,
  });
  ```
- **Disabled `ButtonAnchor`**:
  - Use `role="link"`, remove `href` and `download`, set `aria-disabled`, and block `onAuxClick` via `event.preventDefault(); event.stopPropagation();`.
  - Do **not** pair `cursor: 'not-allowed'` with `pointerEvents: 'none'` (the browser cannot show the cursor when pointer events are disabled).
- **Empty-string children**: Treat `''` children on `render={<El>{''}</El>}` as non-renderable so default trigger children are not wiped out.
- **No auto-role shims**: Do not auto-inject `role="button"` / `tabIndex={0}` when callers pass `render="span"` or `render="div"` on click triggers. Document the requirement clearly instead.
- **Reuse shared helpers**: Use `mergeIdRefs()` and `mergeAnchorNames()` from `packages/core/src/hooks/useRender.ts` rather than re-implementing space/comma list merging.

## 2. CSS Contracts, Recipes & Tokens

- **Pure presets over arbitrary length props** (`0ee2c7e`, `f25fed2`, `888d113`):
  - Prefer recipe preset variants (`auto | top-nav | sm | md | lg | xl`) over accepting arbitrary CSS length strings and formatting them with helper functions like `toCssLength()` or `resolveHeaderHeight()`.
  - When a component genuinely needs runtime CSS custom property overrides (e.g. `Container`, `Bleed`, `AppFrame`), use `createThemeContract()` and `contract.$set(...)` (`5f262c9`).
- **Avoid competing CSS properties across variants** (`7d8984b`):
  - If one variant (e.g. `Details` `variant="ghost"`) must omit `padding-inline`, split `inlinePadding` out from `size` instead of relying on override order.
- **Never set non-universal `defaultVariants`**:
  - `recipe()` applies `defaultVariants` whenever a prop is `undefined`. If a dimension (like `padding` or `size`) does not apply to every variant/caller, omit it from `defaultVariants`.
- **Per-chunk cascade safety** (`189fc01`):
  - Do not reuse parent `extend()` class names across separate CSS chunks where chunk load order can let parent rules override child `compoundVariants`.
- **Narrow `:has()` selectors** (`755d2a6`):
  - Use `&:has(> input:disabled)` instead of `&:has(:disabled)` so a disabled trailing action button inside an input wrapper does not dim the entire field.
- **Design tokens & `text-box-trim`** (`35d599f`, `4c0c223`, `4db291c`):
  - Use `var(--theme-line-height-body)` / `vars.line.height.body` instead of hardcoded line-height numbers.
  - Because `Heading` and `Text` apply `text-box: trim-both cap alphabetic`, optically center inline icons and list markers against cap height rather than full line-box height, and keep vertical text gaps at `>= sm`.
  - Keep concentric radius calculations using the shared helpers in `packages/core/src/layout.ts` rather than re-deriving `--parent-radius` math per component.
- **Keep `vars.*` static in JS/TS**:
  - Dynamic indexing (`vars.breakpoint[key]`) defeats build-time leaf inlining and pulls the full ~40 kB contract into client bundles (`1bf6cb3`). Map dynamic keys to static leaves instead.

## 3. Layout, App Shell & Compound Components

- **Sticky & scroll containers** (PR #33, `f21a8d8`, `1bf6cb3`):
  - Before writing `position: sticky`, verify the element's nearest scroll container is actually the element that scrolls.
  - In `height="screen"` or `height="full"` `AppFrame` layouts, keep `Banner`, `TopNav`, `Sidebar`, and `SidePanel` in fixed grid tracks while only `AppFrame.Main` scrolls (avoids ~1px fractional-scroll jitter).
  - Keep overlay `Sidebar` / `SidePanel` contained inside `AppFrame` (negative inline margins), not viewport-escaping `position: fixed`.
  - Isolate nested `Sidebar` / `AppFrame` contexts across `AppFrame.Main` and interactive doc previews (`bc2cb13`).
- **Component composition rules**:
  - Do **not** create many `style()` / `recipe()` rules in a single app/docs file (`cumulo-internal/max-style-rules`, max 8; `packages/**` is opted out). A growing list of custom styles usually means core primitives are being bypassed:
    - Flex rows/columns, alignment, wrapping, and gaps → `<HStack>`, `<VStack>`, `<Stack>`
    - Multi-column layouts → `<Grid.Root>` / `<Grid.Item>`
    - Padding, elevation, tinted insets, and borders → `<Surface>`, `<Card>`, `<Panel>`
    - Title/description/action rows → `<Header>`
    - Vertical prose rhythm → `<Flow>`
    - Max-width page wrappers → `<Container>`
    - Icons → `<Icon>` (instead of ad-hoc inline SVGs)
  - `Panel` has **no gap** between children: place child `Panel`s directly for flush dividers, or wrap content in a single `Stack` with `gap="sm"|"md"|"lg"`.
  - Put `Card` action buttons and save statuses in `Card.Footer`, not inline inside `Card` body children.
  - Keep `Table`, `List`, and `DescriptionList` structured; do not wrap unrelated blocks inside them.
  - Always pass numeric `flex={1}` (not `flex="1"`).
- **Skip links & observers** (`1bf6cb3`, `f21a8d8`):
  - Use `AppFrameSkipLinksContext` + `useRegisterSkipLink` instead of full-subtree `MutationObserver` scans.
  - Ensure skip-link landmark targets have `tabIndex={-1}` and receive `.focus()` on click.
- **Exports & subpath imports** (PR #46, PR #47, PR #63):
  - Never export private styling helpers (`layout.ts`, `intents.ts`, `typography.ts`, `transitions.ts`) or private recipes from `packages/core/src/index.ts`.
  - In apps and docs, import compound components as namespaces from subpaths (`import * as Field from '@cumulo/core/components/Field'`), never from the deprecated root `@cumulo/core` barrel.
  - Add explicit `.displayName` on every exported component (including `FooRoot.displayName = 'Foo.Root'` for renamed compound parts).
- **Build/Bundler compatibility** (PR #47):
  - Keep `vars` accesses static and use `@cumulo/css` (never `@cumulo/css/runtime`) in source files.
  - Ensure `generate-theme --in-place` emits valid ESM JS (no `as const` or `export type`) to `dist/contract.mjs`.
  - Clean `dist/` on non-watch `tsdown` builds so stale chunks do not accumulate.

## 4. Docs, MDX & Machine-Readability (PR #83, #85, #88)

- **MDX tables**: Never use GFM markdown tables (Parcel's MDX compiler does not enable them) — use `<Table.Root>`, `<Table.Header>`, `<Table.Body>`, `<Table.Row>`, `<Table.Head>`, `<Table.Cell>`.
- **MDX type checking**: `pnpm type-check:mdx` validates component props inside MDX examples — fix prop types rather than suppressing checks.
- **Generated files**: Never hand-edit `apps/docs/docgen/components/*.json` or `apps/docs/routes.ts`. Run `pnpm build` and commit updated generated outputs so CI's dirty-tree check passes.
- **JSDoc & audit tables**: Document component props with clear JSDoc descriptions and `@default` tags (docgen extracts prop tables directly from TS interfaces). Keep `<GuidanceTable>` and `<KeyboardTable>` updated on component MDX pages.
- **Token table**: When adding or renaming a token in `theme.css`, update `apps/docs/src/components/TokenTable.tsx`.

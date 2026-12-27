# @cumulo/css

## 0.2.0-alpha.5

### Minor Changes

- a3d1032: Improve `@cumulo/css` reliability, nesting, deduplication, type safety, and runtime diagnostics.

  ### Features & Fixes
  - **`keyframes()` numeric units & array fallbacks**: Reuses `serializeProperties()` so numeric dimensions emit `px` while unitless properties and custom properties (`--*`) stay unitless, and array fallbacks expand cleanly.
  - **Array fallback declarations**: `serializeProperties()` now expands arrays into ordered CSS fallback declarations (e.g. `height: ['100vh', '100dvh']`).
  - **Safe responsive cascade layering**: Mapped `components` and `base` responsive rules to `@layer responsive.bp-*` while keeping unlayered recipes' responsive rules unlayered so they override unlayered base styles.
  - **Recursive nested rules**: `compileStyleRule()` now recursively compiles nested pseudo-classes, comma-separated `selectors`, `@media`, `@container`, `@supports`, and `@starting-style`, and emits a one-time dev warning for unrecognized inline `'@media ...'` / `'@container ...'` / `'@supports ...'` keys.
  - **Complete pseudo & token types**: Wired `PseudoClass` and `PseudoElement` into `ComplexStyleRule`, allowed recursive `ComplexStyleRule` inside at-rules, pseudo-classes, and `selectors`, and tightened `MapTokensToVars<T>` leaf values to `CSSVarRef`.
  - **Build/runtime type parity**: Marked `.css` optional on `CompiledStyle`, `KeyframeAnimation`, `CreatedTheme`, `createGlobalStyles()`, and `createGlobalTheme()`, and `.options` optional on `RecipeFunction`.
  - **`recipe({ extend })` hardening**: Throws an explicit error when extending a recipe rewritten to a runtime lookup, and union-merges parent + child `breakpoints` and `responsiveVariants`.
  - **`createGlobalStyles()` & `createGlobalTheme()`**: Upgraded to accept full `StyleProperties` and optional `{ layer?: CssLayer }`.
  - **Dev diagnostics**: Added a one-time dev-mode browser warning when no extracted stylesheet is present (guarded against JSDOM/happyDOM).

### Patch Changes

- fe5b8dd: Update packages

## 0.2.0-alpha.4

### Minor Changes

- af6dde5: Add CSS cascade layer support (`@layer`):

  - `style()`, `create()`, `recipe()`, and `createTheme()` accept a `layer` option (with isolated hashes for non-empty layered rules).
  - Export `LAYER_ORDER`, `LAYER_ORDER_STATEMENT`, and `CssLayer`, `StyleOptions`, and `RecipeDefinition` types.
  - Allow CSS `var(--...)` references on all `StyleProperties`.

- 97d0f1e: Add responsive recipe variants, configurable breakpoints, container query support, and deduplicated responsive CSS layers:

  - Add opt-in `responsiveVariants` (array or per-variant breakpoint subset map) and per-recipe `breakpoints` to `recipe()`, with `extend` propagation and `ResponsiveValue<Value, BP>` typing.
  - Add `BreakpointQuery`, `DEFAULT_BREAKPOINTS`, `CustomBreakpoints` module augmentation interface, `defineBreakpoints()`, `configureBreakpoints()`, `getBreakpoints()`, `resetBreakpoints()`, and `normalizeBreakpointQuery()` supporting length shorthands (`'768px'`), `@media`, `@container`, and `@container style(...)` queries.
  - Add `'responsive'` to `LAYER_ORDER` (`reset, base, components, responsive, utilities`) with ordered `@layer responsive.bp-*` sublayers, prefix-independent content-hashed classes (`rv-<bp>-<hash>`) for cross-recipe deduplication, and grouped at-rule emission in `StyleSheetManager`.
  - Update `runtimeRecipe()` to resolve `{ initial, ...breakpoints }` maps with fallback to `defaultVariants` when `initial` is omitted.

## 0.2.0-alpha.3

### Minor Changes

- 981d8d3: - `@cumulo/css`:
  - Add support for `@starting-style` rules (both top-level and nested within `selectors`) and selector-nested `@media` rules in `style()` and `recipe()`.
  - Deep-merge nested rule objects (such as `selectors` and `@starting-style`) when combining `recipe()` `base` arrays and `extend` presets.
  - `@cumulo/core`:
    - Add `Dialog` sheet placements (`placement?: 'center' | 'bottom' | 'left' | 'right'`), `Dialog.Handle` drag-to-dismiss subcomponent, and reusable `useDrag` / `useSwipeDismiss` gesture hooks.
    - Add `@cumulo/core/transitions` (`discreteFade`, `discreteFadeScale`, `discreteSlide`, `discreteBackdrop`, `popoverTransition`, `selectPickerTransition`) with `prefers-reduced-motion: reduce` support.
    - Add CSS discrete property enter/exit transitions (`allow-discrete` + `@starting-style`) across all `Dialog` placements and `::backdrop`, as well as `Popover`, `Tooltip`, `Menu`, and `Select` picker.

### Patch Changes

- 7f1708b: Share runtime wrappers (`runtimeStyle`, `runtimeKeyframes`, `runtimeTheme`, `runtimeRecipe`) between `@cumulo/css` and `@cumulo/css/runtime` to eliminate duplicate lookup logic, and mark `CUMULO_META_KEY` as `/* @__PURE__ */` so bundlers cleanly tree-shake unused metadata from client bundles.

## 0.2.0-alpha.2

### Minor Changes

- da9fe31: **Breaking:** Remove the unused `props()` helper. Use `cx()` and pass `className` directly.

  Add the lean `@cumulo/css/runtime` entrypoint (`cx`, `createThemeContract`, `assignVars` and lightweight `style`/`recipe`/`keyframes`/`createTheme` stand-ins) with no stylesheet registry, hashing or CSS compiler. `createThemeContract()` and `assignVars()` now live in `contract.ts`, `RecipeFunction` exposes `defaultVariants`, `runtimeRecipe()` guards `null` variant values to match `recipe()`, and package `types`/`exports` point to `.d.mts` with explicit `types` conditions.

## 0.2.0-alpha.1

### Patch Changes

- 7935d33: **unplugin:**

  - Added dedicated `@cumulo/unplugin/next` entrypoint with `withCumulo` Webpack plugin wrapper.
  - Added dedicated `@cumulo/unplugin/postcss` entrypoint with `cumuloPostcss` for seamless zero-config CSS extraction in Next.js (Turbopack and Webpack) and standalone PostCSS pipelines.
  - Standardized a single `cumulo` named export alongside the default export across all bundler subpaths (`/vite`, `/webpack`, `/rollup`, `/esbuild`, `/parcel`, `/next`, `/postcss`, and root `/index`).
  - Added dual ESM and CommonJS outputs for universal bundler loader compatibility.

  **parcel-transformer:**

  - Standardized `cumulo` named export alongside default export.

  **css:**

  - `recipe`: Added a compile-time type error when both `variants` and `extend` are omitted (use `style()` for static styles).

  **core:**

  - `Slider`: Added `Slider` range input component with `Field.Slider` integration.
  - `List` & `DescriptionList`: Added `List` and `DescriptionList` compound components.
  - `Card`, `Select`, `Grid`: Standardized compound namespace exports (`export * as ...`).
  - `Link`: Added polymorphic `as` prop support with full generic type preservation (`LinkProps<E>`).
  - `Sidebar`: Added `Sidebar.Content` (`SidebarContent`) subcomponent with configurable collapse behaviors (`clip`, `fade`, `collapse`, `none`) and `flex` filling.
  - `Menu` & `Popover`: Fixed nested menu/popover dismissal and focus restoration (`useDismissible`, `useFocus`), and added `MenuLevel` / `PopoverLevel` exports.
  - `Theme`: Fixed color mode regression and `theme.css` / contract / intent token styling across form controls (`Input`, `Textarea`, `Select`, `Checkbox`, `Radio`, `Switch`, `Field`) and layout primitives.
  - `ElementProps`: Added `'hint'` support to `popover` prop type.
  - `Heading`: Calibrated default sizes across heading levels (`h1: '2xl'`, `h2: 'xl'`, `h3: 'lg'`, `h4: 'md'`, `h5: 'sm'`).
  - `Badge`: Added `whiteSpace: 'nowrap'` and `flexShrink: 0` for consistent label layout.
  - `Code`: Refined font size to `0.9em` and updated base variant background token.
  - `Flow`: Adjusted default spacing variant to `lg`.
  - Removed `reset.ts` in favor of `@layer reset` in `@cumulo/core/theme.css`.

- 863b888: chore: switch to Oxlint tsrs backend for type-aware linting and type checking, and resolve newly surfaced type-aware lint diagnostics

## 0.2.0-alpha.0

### Minor Changes

- 4610509: more WIP
- 9ecc189: **core:**

  - Added new UI components:
    - `Alert` compound primitive (`Alert.Root`, `Alert.Title`, `Alert.Description`, `Alert.Action`, `Alert.Close`) with `useAlert()` and semantic intent variants (`info`, `success`, `warning`, `error`, `neutral`, `primary`).
    - `Grid` layout component (`Grid`, `GridItem`, `gridContract`) for responsive, token-aware CSS grid layouts.
    - `Kbd` component for displaying keyboard shortcuts and keys.
    - `Link` accessible styled anchor component.
    - `Menu` accessible popup/context menu primitive (`Menu.Root`, `Menu.Trigger`, `Menu.Content`, `Menu.Item`, `Menu.Separator`, `Menu.Group`, `Menu.Label`) with top-layer popover support and roving focus.
    - `RadioGroup` repalces `RadioList`. Compound primitive (`RadioGroup.Root`, `RadioGroup.Item`, `useRadioGroup()`) with flex/stack layout integration (`orientation`, `direction`, `gap`, `align`, `justify`) and `Field.RadioGroup` integration.
    - `Select` styled select component with chevron indicator, custom select styles, and `appearance: 'base-select'` support.
    - `Spinner` animated loading indicator with intent and size variants.
  - Added headless hooks and typed compound factories:
    - Added generic headless `useValueGroup` hook (`value`, `defaultValue`, `onValueChange`) for single-selection controls.
    - Added strictly typed factories: `createRadioGroup<T>()`, `createTabs<T>()`, `createButtonGroup<T>()`, and `createSelect<T>()` constraining value unions to string literal types `T`.
  - Added polymorphic `as` prop support to `Stack` (`HStack`, `VStack`) and `Surface`.
  - Enhanced existing components:
    - `Button`: added prefix/suffix slots, loading indicator support, and variant refinements.
    - `ButtonGroup`: added support for attached styling, orientation, and roving keyboard navigation via `useValueGroup`.
    - `Checkbox`: added support for indeterminate state and improved accessibility associations.
    - `Dialog`: enhanced native `<dialog>` handling, size variants, responsive display, and scroll lock behavior.
    - `Divider`: added orientation support (vertical/horizontal) and embedded label/content styling.
    - `Field`: improved dynamic part registration, ARIA attribute coordination, and registered `Field.RadioGroup`.
    - `Input`: added input prefixes, suffixes, clear button, and size variants.
    - `Popover`: improved anchor positioning fallbacks and dismissible layering.
    - `Radio`: enhanced integration with `RadioGroupContext` and `useValueGroup`.
    - `Switch`: added integrated label support, intent colors, and size variants.
    - `Tabs`: enhanced roving focus, orientation options, and unified value state via `useValueGroup`.
    - Added `controlIntent` to share error styles between checkbox, switch and radio.

  **css:**

  - Extended `CSSProperties` type definition with modern web features: `appearance: 'base-select'`, `interpolateSize`, CSS Anchor Positioning properties (`anchorName`, `positionAnchor`, `positionArea`, `positionTryFallbacks`, `positionTry`, `positionTryOrder`), and CSS corner shapes.
  - Updated `props(...)` helper to seamlessly accept and type combined `React.CSSProperties & CSSProperties` inline styles alongside class names.

- 91b78da: **core:** Add `setDefaultTheme()` to set the fallback theme once at startup. `useTheme()` no longer accepts a default theme argument. `setTheme()` ignores blank names, and `Theme` no longer lists `'cloud'` and `'docs'`.

  **core (breaking):** The `cumulo` theme generator CLI now requires `--out` or `--in-place`. It no longer writes a fallback `theme-vars.ts`.

  **css:** `createThemeContract()` returns a contract with a `$set()` helper and remembers its prefix, so `createTheme()`, `createGlobalTheme()` and `assignVars()` no longer need the prefix passed again.

### Patch Changes

- 0471aeb: Alpha WIP not ready

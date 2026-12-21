# @cumulo/core

## 0.2.0-alpha.7

### Minor Changes

- 3ac2435: Add `ButtonAnchor` and the `--theme-line-height-body` token (`vars.line.height.body`).

  **Behavior change:** `body { line-height }` now uses `--theme-line-height-body`, which defaults to `var(--theme-line-height-relaxed)` (`1.65`). Previously it was a hardcoded `1.5`. Override `--theme-line-height-body` in your theme to restore the old value (e.g. `--theme-line-height-body: 1.5;`).

  **Breaking (alpha):** `Popover.Trigger`, `Tooltip.Trigger`, `Menu.Trigger`, `Dialog.Trigger`, and `Collapsible.Trigger` now share a `render` prop (an intrinsic tag name, an element to clone, or `(props) => element`). The forwarded `ButtonProps` and `as` props are removed, so props like `variant`, `size`, `disabled`, or `type` are no longer accepted directly on triggers.

  ```tsx
  // Before
  <Dialog.Trigger variant="secondary" size="sm">Open</Dialog.Trigger>
  <Tooltip.Trigger as="span">...</Tooltip.Trigger>

  // After
  <Dialog.Trigger render={<Button variant="secondary" size="sm" />}>Open</Dialog.Trigger>
  <Tooltip.Trigger render="span">...</Tooltip.Trigger>
  ```

  Trigger accessibility props (`aria-expanded`, `aria-haspopup`, `aria-controls`, `popoverTarget`, ...) are owned by the trigger and cannot be overridden by the render element. When using `render="span"`/`"div"` on a click-mode `Popover.Trigger`, add `role="button"` and `tabIndex={0}` yourself.

### Patch Changes

- fe5b8dd: Update packages
- Updated dependencies [fe5b8dd]
  - @cumulo/css@0.2.0-alpha.5

## 0.2.0-alpha.6

### Minor Changes

- b33c43d: Improve `PanelSplitter` hit-area/inset edges and add focus management props to `SidePanel` and `useFocus`:

  - **`SidePanel.Root` & `useFocus`**: Add `focusOnOpen`, `restoreFocus`, and `focusKey` props on `SidePanel.Root` (and `skipInitialFocus` / `focusKey` on `useFocus`) to move focus into panels on open or item-selection changes without stealing focus on initial mount, and restore focus reliably on close even when `inert` evicts focus.
  - **`PanelSplitter`, `Sidebar`, & `SidePanel`**: Center `end`/`start` splitter hit areas across panel borders (`8px` hit width, `1px` indicator line), add `endInset` and `startInset` edge variants, register active splitters via `data-resizable="true"` so panels allow `overflow: visible` without clipping, and ensure `SidePanel.Header`/`Footer` use `overflow-x: clip`.
  - **`AppFrame.Main`**: Add `scrollbar` prop (`'default' | 'thin'`) for contained scrolling layouts.
  - **`Popover` & `Button`**: Ignore async native `toggle` feedback on `popover="manual"` popovers (such as `Tooltip`) to prevent rapid hover-in/hover-out race conditions, and replace `transition: all` on `Button` with explicit transitioned properties.

## 0.2.0-alpha.5

### Minor Changes

- 904ac79: Add `Bleed` layout component for breaking out of `Container` bounds (with optional `contain` alignment and responsive `size`/`contain` variants), add `3xl` (`1680px`) container size token/variant, and update `Container` to provide inline-size containment and grid tracks for nested `Bleed` elements.
- fe4f6f2: Add BYO icon registry (`@cumulo/core/icons`) and `<Icon>` primitive (`@cumulo/core/components/Icon`):

  - Add imperative, RSC-safe `registerIcons()`, `getIcon()`, `renderIcon()`, and `resetIcons()` APIs with `CustomIcons` module augmentation support.
  - Add `<Icon>` wrapper component supporting token sizing (`inherit`, `2xs`–`xl`), semantic foreground colors, accessible `label` handling, and both registered icon names and arbitrary icon children.
  - Wire built-in icons across `Alert`, `Avatar`, `Checkbox`, `Details`, `Select`, `SideNav`, `SidePanel`, `Sidebar`, and `ThemeToggle` to resolve from the icon registry with tree-shakeable inline SVG fallbacks.
  - Remove `SunIcon`, `MoonIcon`, and `SystemIcon` exports from `ThemeToggle` and the package root.

- 66eceb1: Consolidate application layout primitives with sticky-compatible CSS Grid architecture, top navigation, side panels, and drag-to-resize support:

  - **AppFrame**: Rebuild `AppFrame.Root` on a sticky-compatible CSS Grid (`banner`, `top-nav`, `sidebar`, `main`, `panel`, `aside`) with default `height="auto"` (no `overflow: hidden` trapping sticky content) plus `height="screen"` and `height="full"` (`100cqh` container-scoped sticky). Add `AppFrame.Banner`, `AppFrame.StickyHeader`, `layout="top-nav" | "sidebar"`, `sidebarShortcut` (`Ctrl+[` / `⌘+[`), `skipLinks`, `appFrameContract`, `useAppFrame`, shared `ResizeObserver` coordination, and automatic `Sidebar.Provider` scoping.
  - **TopNav**: Add new `TopNav` compound component (`Root`, `Start`, `Middle`, `End`, `Brand`, `Nav`, `Item`, `Divider`, `topNavContract`) with `vars.size.*` `height` presets (`'sm' | 'md' | 'lg' | 'xl'`), `TopNav.Middle` `maxWidth` presets (`'xs' | 'sm' | 'md' | 'lg' | 'full'`), CSS variable overrides via `topNavContract`, and automatic height synchronization into `AppFrame`.
  - **SidePanel**: Add new `SidePanel` compound component (`Root`, `Header`, `Body`, `Footer`, `Close`, `useSidePanel`, `sidePanelContract`) supporting both content-height (`slot="panel"`) and full-height (`slot="aside"`) trailing slots, inline `push` and `overlay` modes (`overlayBelow`), width retention across open/close cycles, and `SidePanel.Header` `height` presets (`'auto' | 'top-nav' | 'sm' | 'md' | 'lg' | 'xl'`) that automatically align flush with `TopNav.Root` in `slot="aside"` (plus `sidePanelContract.headerHeight`).
  - **PanelSplitter**: Add accessible pointer-drag (`useDrag`) and WAI-ARIA keyboard resize handle (`role="separator"`, arrow keys, `Shift` multiplier, `Home`/`End`, double-click/`Enter` reset) plus shared `usePanelResize` hook integrating automatically with `Sidebar.Root`, `SidePanel.Root`, and standalone split panes.
  - **Sidebar**: Integrate `Sidebar.Root` with `AppFrame` sticky grid positioning, `PanelSplitter` drag-to-resize (`defaultWidth`, `minWidth`, `maxWidth`, `onWidthChange`), `Sidebar.Body`, optional `bordered`/`padding`/`height` (`'auto' | 'top-nav' | 'sm' | 'md' | 'lg' | 'xl'`, auto-aligned to `TopNav.Root` in `layout="sidebar"` + `sidebarContract.headerHeight`) on `Sidebar.Header`, `bordered`/`padding` on `Sidebar.Footer`, responsive `collapseBelow`, and `expandOnHover` / custom labels on `Sidebar.Toggle`.
  - **Header & SideNav**: Add `descriptionSize` prop to `Header`, and allow `SideNav.Item` / `SideNav.GroupTrigger` to render safely outside `Sidebar.Provider`.

- 6a99c2d: - Add `Progress` primitive supporting determinate and indeterminate states, track height sizes (`xs`, `sm`, `md`, `lg`), semantic color intents, accessible ARIA attributes, and `prefers-reduced-motion` support
  - Add `Skeleton` primitive supporting `rect`, `circle`, and single/multi-line `text` streaming placeholders with `prefers-reduced-motion` support
  - Add `onValueChange` callback prop to `Input` and `Textarea` (forwarded through `Field.Input` and `Field.Textarea`)
  - Update `useValueGroup` so uncontrolled value groups (`Tabs`, `Select`, `RadioGroup`, `ButtonGroup`) adopt a late-arriving `defaultValue` during progressive streaming without overriding user selection
  - Add `Shimmer` overlay component for sweeping loading states over existing content with `prefers-reduced-motion` support
  - Add `Details` native `<details>` / `<summary>` disclosure component with a left-aligned header, rotating caret, `bordered` / `subtle` / `ghost` variants, `sm` / `md` / `lg` sizes, optional `trailing` slot, smooth `::details-content` transition, and native `name` exclusive-accordion support
  - Lighten base surface elevation levels (`--theme-bg-1`–`4`), decouple secondary control fills into dedicated `--theme-secondary-0`–`3` tokens mapped per surface level, and add higher-contrast `--theme-control-border` / `--surface-control-border` tokens for form fields, selection controls, and outline buttons (especially in dark mode)

## 0.2.0-alpha.4

### Minor Changes

- af6dde5: Add CSS cascade layers, `Stack`-based `Surface`/`Card`, and control/field appearance tokens:

  - Move all component styles into `@layer components` (matching `theme.css`'s `@layer reset, base, components, utilities;`) so unlayered consumer `className` overrides deterministically win regardless of bundle order.
  - Build `Surface` (and `Card`) on top of `Stack` so `direction`, `gap`, `align`, `justify`, `wrap`, and `flex` props work directly without wrapper elements.
  - Render `Dialog.Content` inside a scrollable `Surface` configurable via `contentProps` (fixing scroll/corner clipping; padding and gap now apply to the inner `Surface` rather than the `<dialog>` element).
  - Add `vars.control.*`, `vars.field.*`, `vars.surface.bg.image`, and `vars.surface.stroke.width` tokens with built-in `[data-control-style='raised']` and `[data-control-style='3d']` presets, and tighten default motion durations.
  - **Visual changes:** migrate focus rings from `box-shadow` to `outline` + `outline-offset` (preserving custom control shadows on focus) and clamp `Checkbox` border-radius to `min(vars.radius.md, 30%)`.

- 97d0f1e: Add theme breakpoints, responsive layout props, `Code` inline display mode, and `Popover.Content` auto sizing:

  - Add `--theme-breakpoint-{sm,md,lg,xl,2xl}` and the `responsive` cascade layer to `theme.css`.
  - Generate `vars.breakpoint` with resolved length/query strings directly, export `ThemeBreakpoints`, narrow `VarValue` to `var(--*)` tokens, and emit `CustomBreakpoints` module augmentation in standalone `generate-theme` contracts when custom breakpoints are defined.
  - Enable responsive variant props on `Stack` (`HStack`/`VStack` preserve their implicit base direction when `initial` is omitted), `Grid` (`Grid.Root` and `Grid.Item`), `Container`, and `Flow`.
  - Add `display` (`'inline' | 'inline-block'`) to `Code`, defaulting to `'inline'` with `box-decoration-break: clone` (`-webkit-box-decoration-break: clone`) and tighter vertical padding (`vars.spacing['3xs']`) so wrapped inline code snippets clone their background, padding, and border radius across line fragments; pass `display="inline-block"` for the previous atomic pill layout.
  - Add `size="auto"` (`width: max-content`) to `Popover.Content` and relax the base `max-width` cap to `90vw` so `size="lg"` and `size="auto"` are not clamped to `360px`.

### Patch Changes

- 8343a1b: - Adjust transition timings
  - Remove all transitions when switching theme
  - Fix input disabled selector
  - Add data attributes for Slider track/thumb
  - Tweak Surface background values
- 5fd58b8: Fix `Table` layout on small screens by resetting `word-break` and `overflow-wrap` for nested `<code>` elements, constraining the horizontal scroll wrapper and keeping the `bordered` frame on the wrapper, keeping table headers unwrapped, and tightening mobile cell padding.
- Updated dependencies [af6dde5]
- Updated dependencies [97d0f1e]
  - @cumulo/css@0.2.0-alpha.4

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

- Updated dependencies [7f1708b]
- Updated dependencies [981d8d3]
  - @cumulo/css@0.2.0-alpha.3

## 0.2.0-alpha.2

### Minor Changes

- da9fe31: **Breaking:** Remove the `generate-theme --in-place` CLI flag (mutating `node_modules` is ephemeral and unsafe with pnpm hard links); use `--out <path>` or the bundler plugin `theme` option instead.

  Add opt-in `--include-custom` / `includeCustomVars` to include custom consumer CSS variables in generated `vars` contracts, skip disk writes when output is unchanged, export `generateTheme`/`runThemeGeneration` from `@cumulo/core/cli`, attach build-time metadata to `vars`, decouple `Heading` from `Text` via `textSharedRecipe`, and resolve `intents.ts` secondary var map lazily.

- ab3bef3: **core (deprecation):** The root @cumulo/core barrel is deprecated. Import from per-component paths (e.g. @cumulo/core/components/Button) so RSC client boundaries are explicit and per-component CSS keeps a stable, shared order across bundles.

  fix: add `useTheme` missing `'use client'` directive.

### Patch Changes

- Updated dependencies [da9fe31]
  - @cumulo/css@0.2.0-alpha.2

## 0.2.0-alpha.1

### Minor Changes

- 877db68: feat: add Avatar and AvatarGroup components with image fallback, initials derivation, status badges, and group stacking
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

### Patch Changes

- 863b888: chore: switch to Oxlint tsrs backend for type-aware linting and type checking, and resolve newly surfaced type-aware lint diagnostics
- Updated dependencies [7935d33]
- Updated dependencies [863b888]
  - @cumulo/css@0.2.0-alpha.1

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
- Updated dependencies [4610509]
- Updated dependencies [0471aeb]
- Updated dependencies [9ecc189]
- Updated dependencies [91b78da]
  - @cumulo/css@0.2.0-alpha.0

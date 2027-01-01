# @cumulo/core

## 0.2.0-alpha.8

### Minor Changes

- 6bcb679: Add accessible CSS scroll-snap `Carousel` compound component (`Carousel.Root`, `Carousel.Viewport`, `Carousel.Slide`, `Carousel.Prev`, `Carousel.Next`, `Carousel.Indicators`, `useCarousel`, `carouselContract`) with immutable-DOM wrap-around looping (no cloning or CSS reordering), reachable snap stops for multi-slide views, axis-specific overscroll containment, WCAG 2.5.8 24px+ hit targets, shape-and-color active indicators, focus redirection on finite ends, RTL support, and polite settled-scroll announcements.
- 9cacfae: Support responsive breakpoint objects on `Carousel.Root` for `slidesPerView` (`ResponsiveValue<CarouselSlidesPerView>`) and `gap` (`ResponsiveValue<CarouselGap>`) via `responsiveVariants` on `carouselSlideRecipe` and `carouselRootRecipe`, precompute `slideClassName` with stable responsive keys to avoid unnecessary slide re-renders or `ResizeObserver` re-subscriptions, use the `initial` breakpoint for pre-effect snap counts, and infer visible slide counts from measured layout for `announceSlide`.
- 24e14c4: Add nested submenu support to `Menu` with `Menu.Sub`, `Menu.SubTrigger`, and `Menu.SubContent`, including shared lateral anchor placements (`left-start`, `left-end`, `right-start`, `right-end` across `Menu`, `Popover`, and `Tooltip`), top-down submenu path and hover-intent coordination with delayed close/switch grace period, keyboard navigation (`ArrowRight`/`ArrowLeft` with RTL mirroring and scoped `Escape` dismissal), sibling submenu switching, `closeAll()` cascading on leaf item selection, and declarative roving tabindex via an internal `useRovingList` collection hook.
- c414e15: Add the `Tag` compound component (`Tag.Group`, `Tag.Item`, `useTagGroup`) for removable and selectable pill chips with single/multiple selection modes, horizontal roving arrow-key navigation, `Backspace`/`Delete` removal, semantic intents, palette colors, variants, sizes, and non-nested accessible button semantics.

### Patch Changes

- 6a7b0b0: Move the active `Carousel` indicator pill immediately during scroll via native `scrollsnapchanging` (with a `requestAnimationFrame`-throttled `scroll` fallback) using DOM-direct preview attributes (`data-has-preview` / `data-preview-active`) so slides do not re-render mid-scroll, while keeping `activeIndex`, `aria-current`, `onActiveIndexChange`, focus redirects, and live-region announcements strictly on settle.
- 9759ffa: Prevent `Menu` (including `Menu.Sub`), `Popover`, overlay `Sidebar`, `SidePanel`, and other `useDismissible`/`useFocus` overlays from stealing focus back to their trigger when dismissed via outside pointer-down or tab-out: remove `preventDefault()` on outside `pointerdown`/`mousedown` in `useDismissible`, stabilize its document listeners with `useEffectEvent`, and suppress focus restoration on outside pointer interactions or `onTabOut` while keeping `Escape`/keyboard dismissal restoring focus.
- d3c2633: Migrate `Tabs`, `ButtonGroup`, and `Tag.Group` to the shared declarative `useRovingList` collection primitive (plus `useRovingListItem` for `Tabs` and `ButtonGroup` and shared `isElementNavigable` checks), removing DOM-querying navigation from all three components and supporting selected-value initial tab stops via `fallbackActiveId`.

## 0.2.0-alpha.7

### Minor Changes

- 8c62178: Fix accessibility, focus management, overlay semantics, and RTL support across core hooks and components:

  - `useDismissible`: stack-aware Escape and outside-click dismissal even when focus is outside the layer, deduplicated pointer listener, and `dismissOnEscape` option.
  - `useFocus`: fixed inverted caret guard for text inputs, RTL horizontal arrow reversal, complete `FOCUSABLE_SELECTOR` with `[inert]` and `fieldset[disabled]` filtering, optional `typeahead`, and unmount timer cleanup.
  - `Popover` / `Tooltip`: WCAG 1.4.13 hover-intent bridge (150ms grace period), Escape dismissal on tooltips, logical CSS Anchor Positioning with `@supports` guard, `aria-modal` restricted to `alertdialog`, WCAG 2.5.3 Label-in-Name fix on `Popover.Close`, and new `Popover.Title` auto-wiring `aria-labelledby`.
  - `Menu`: `aria-labelledby` linked to trigger, `ArrowUp` focuses last item, `typeahead: true`, `Menu.Group`→`Menu.Label` labeling, and new `Menu.CheckboxItem`, `Menu.RadioGroup`, `Menu.RadioItem`.
  - `Tabs`: unified `useFocus` roving tabindex with RTL support, `activationMode: 'automatic' | 'manual'`, fixed unreachable tablist when `value` is undefined, focus-visible ring on `Tabs.Panel`, logical borders.
  - `Sidebar` / `SideNav` / `SidePanel` / `TopNav` / `AppFrame`: `inert` on collapsed hidden sidebar regions, `aria-controls` on `Sidebar.Toggle`, mobile overlay focus trap & outside-click dismiss, slot-specific default labels and logical borders on `SidePanel`, owned attributes placed after prop spreads, disabled `SideNav.Item` hardening, shortened default nav labels (`'Primary'`, `'Sidebar'`), and new `AppFrame.Footer` landmark.
  - `Button` / `ButtonGroup` / `ThemeToggle` / `Link` / `Icon` / `Alert` / `Avatar` / `Table` / `Collapsible`: focusable `loading` buttons via `aria-disabled` + `aria-busy`, conditional `aria-pressed` in `ButtonGroup`, WCAG 2.5.3 Label-in-Name fixes in `ThemeToggle`, external link announcement in `Link`, `aria-labelledby` check in `Icon`, `live` prop and region `aria-labelledby` in `Alert`, `Avatar.Badge` moved outside `role="img"`, `Table.Footer` and `sortDirection` (`aria-sort`), focusable scroll region wrapper, `Collapsible` non-landmark `<div>`, and `Dialog` focus-visible ring.
  - RTL controls: `:dir(rtl)` transforms in `Switch` and `Slider`, logical `insetInlineStart` in `Slider` and `Select`, and RTL-aware drag/keyboard sign inversion in `PanelSplitter`.

- 083fea7: Improve accessibility foundations across tokens and components:

  - Fix semantic text color tokens (`error`, `success`, `warning`, `info`, `subtle`) and add logical `start`/`end` alignments in typography.
  - Fix dark-mode solid intent foreground contrast via `--theme-inverse-fg` (`vars.inverse.fg`), strengthen focus-ring contrast (WCAG 1.4.3 & 1.4.11), and add `vars.z.*` and `vars.disabled.opacity` tokens.
  - Add shared `forced-colors: active` (WHCM) helper/presets (`forcedColors.ts`) and `prefers-reduced-motion: reduce` support across custom controls, overlays, and navigation primitives, and expand form control hit targets to at least 24×24px (44×44px on coarse pointers; `PanelSplitter` remains at `8px` to avoid blocking panel scrollbars).
  - Add `VisuallyHidden`, `LiveAnnouncerProvider` / `useAnnounce` / `useOptionalAnnounce`, and `useControllableState` (adopted across `Dialog`, `Menu`, `Popover`, `Collapsible`, `Details`, `Switch`, and `Slider`).
  - Remove redundant `baseIntentStyles`, `allIntentStyles`, and `buttonIntentStyles` aliases from `intents.ts`.

- a20da03: Standardize component APIs, standalone form field wiring, `render` prop polymorphism, and `ElementProps` typing across `@cumulo/core`.

  ### Breaking Changes
  - **`Field.Root`**: Renamed `isInvalid` to `invalid`. Added `disabled` and `required` context propagation.
  - **`Flow`**: Renamed `space` to `gap`.
  - **`Panel`**: Renamed `overflow` to `scroll`. Added responsive support for `direction`, `padding`, and `divider`.
  - **`Sidebar.Root` / `Sidebar.Provider`**: Renamed `hoverBehaviour` to `hoverBehavior`. Updated `useSidebar()` error message to `'useSidebar must be used within a Sidebar.Provider or Sidebar.Root'`.
  - **`Sidebar.Content`**: Replaced boolean `flex` prop with `flexStyles` (`1 | 'auto' | 'initial' | 'none'`).
  - **`AppFrame.Root`**: Renamed `sidebarHoverBehaviour` to `sidebarHoverBehavior`.
  - **Polymorphic `render` prop**: Replaced `as` / `to` polymorphism on `Link`, `SideNav.Item`, `TopNav.Brand`, `TopNav.Item`, and `Menu.Item` with `render?: RenderProp<...>` via `useRender`.
  - **Dead subpath exports removed**: Removed `./tokens/*`, `./field/*`, and `./reset` from `@cumulo/core/package.json`.
  - **Canonical `displayName`**: Updated `Card.Root`, `Grid.Root`, and `Select.Root` display names to include `.Root`.

  ### Features & Fixes
  - **Standalone field auto-wiring**: Extracted `useField` / `useOptionalField` / `useOptionalFieldItem` (`hooks/useField.ts`) so standalone `Input`, `Textarea`, `Checkbox`, `Switch`, `Slider`, `Radio`, `RadioGroup`, `Select.Root`, and `Label` automatically connect IDs, `aria-labelledby`, `aria-describedby` (merged via `mergeIdRefs`), `aria-invalid`, `disabled`, and `required` (with `*` indicator on `Label`) inside `<Field.Root>`.
  - **`Field.Error` & `Field.Group`**: Added `aria-live="polite"` to `Field.Error` and changed `Field.Group` to render a semantic `<fieldset>`.
  - **Visible `Panel` dividers**: Fixed invisible borders on `divider="all" | "top" | "left" | "right" | "x" | "y"`.
  - **Polymorphic layout tags**: Added `as` prop to `Container` and `Sidebar.Root`; reused shared `LayoutTag` / `LandmarkTag` types.
  - **Responsive layout variants**: Added responsive variants to `Surface` (`padding`), `Divider` (`orientation`, `spacing`), and `DescriptionList` (`layout`, `gapX`, `gapY`, `orientation`).
  - **Completed `ElementProps<T>`**: Added missing HTML element attribute maps and essential native attributes (`rel`, `title`, `lang`, `inputMode`, `enterKeyHint`, etc.) while removing unconditional `defaultChecked`/`defaultValue` from non-form elements.
  - **Exports & React 19 cleanup**: Exported `tableContract` and `useOptionalField`; migrated remaining `useContext`/`<Context.Provider>` usages to React 19 `use()`/`<Context value>`.
  - **Fixes**: Aligned `Kbd`/`Code`/`Surface` recipe `defaultVariants`, removed hardcoded `borderWidth` on `Switch` size variants, and added `Button` `width: 'square', size: '2xs'` compound variant.

- 89080a5: Improve developer experience across RSC boundaries, hooks, CLI, bundler plugins, PostCSS, oxlint autofixes, and documentation tooling.

  ### `@cumulo/core`
  - **Button & ButtonAnchor split**: Extracted `ButtonAnchor` into `ButtonAnchor.tsx` (`'use client'`) alongside `Button.tsx` (`'use client'`) so `render={<Button />}` crosses RSC boundaries safely without Server Component lazy chunks (and re-exporting `ButtonAnchor` + types from `Button.tsx`).
  - **`useMergeRefs` modernization**: Dropped deprecated `MutableRefObject` and `as` cast, added React 19 ref callback cleanup support, and exported `useMergeRefs`, `mergeRefs`, `assignRef`, and `PossibleRef` from the root entry.
  - **`useTheme` enhancements**: Added optional `UseThemeOptions` (`themeStorageKey`, `modeStorageKey`, `defaultTheme`, `defaultMode`) with per-key cached stores, and made the `matchMedia` listener lazy/reference-counted.
  - **CLI improvements**: Explicitly invoked `runCli()` in `bin/cumulo.mjs`, removed the stray `"core"` bin alias, switched version output to read `package.json` dynamically, enabled `strict: true` in `parseArgs`, added `-w`/`--watch` debounced regeneration, replaced regex CSS parsing with a scope-aware `extractCssVarDeclarations()` parser supporting omitted trailing semicolons and nested parentheses, and always extracted `--theme-breakpoint-*` / `--breakpoint-*` even when `--include-custom` is false.
  - **Internal decomposition**: Split `Sidebar.tsx` internal styles and context into `sidebar/SidebarStyles.ts` and `sidebar/SidebarContext.tsx` (zero barrel files; public API unchanged).

  ### `@cumulo/unplugin`
  - **PostCSS fixes**: Early-returns immediately when no `@cumulo` at-rule is present, removes only `@cumulo` (never `@import '@cumulo/core/theme.css'`), exports named `cumulo`, replaces substring exclude matching with path-segment/glob matching, and honors `onExtractionError`.
  - **Plugin reliability**: Added `onExtractionError?: 'error' | 'warn'` (default `'error'` in production builds, `'warn'` in dev/watch), removed dead `injectStyles`, scoped `cssMap` per plugin instance, handled Vite query suffixes cleanly, returned valid empty sourcemap mappings, forwarded options & transitive dependencies in `parcel.ts`, and extracted shared AST helpers into `src/core/ast.ts`.

  ### `@cumulo/parcel-plugin`
  - Added `onExtractionError` config support and split `src/lib.rs` into `config.rs`, `protocol.rs`, `worker.rs`, and `filter.rs` submodules.

  ### `@cumulo/oxlint-plugin`
  - Added safe autofix to `no-runtime-css-import` for public runtime helpers (`cx`, `createThemeContract`, `assignVars`).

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

- 1cac562: Improve active `SideNav.Item` text contrast from `vars.primary['600']` to `vars.primary['700']` so active items on `vars.surface.secondary.DEFAULT` meet WCAG 2.2 AA (≥ 4.5:1) across themes in dark mode.
- 1da0dde: Position `PanelSplitter` `edge="end"` and `edge="start"` hit areas on the scrollbar-free side of panel borders (aligned with the border via `::after`) so adjacent vertical scrollbars in `Sidebar.Body`, `AppFrame.Main`, and `SidePanel.Body` remain unobstructed and clickable in both LTR and RTL.
- fe5b8dd: Update packages
- Updated dependencies [a3d1032]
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

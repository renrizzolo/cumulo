# @cumulo/unplugin

## 0.2.0-alpha.5

### Minor Changes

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

### Patch Changes

- fe5b8dd: Update packages
- Updated dependencies [a3d1032]
- Updated dependencies [fe5b8dd]
  - @cumulo/css@0.2.0-alpha.5

## 0.2.0-alpha.4

### Minor Changes

- af6dde5: Prepend the canonical `@layer` order declaration (`LAYER_ORDER_STATEMENT`) to extracted CSS containing `@layer` rules so cascade layer precedence is preserved regardless of stylesheet import order.
- 97d0f1e: Add breakpoint configuration, theme breakpoint derivation, and production responsive CSS pruning:

  - Add `breakpoints`, `pruneResponsive` (default `true`), and `responsiveSafelist` plugin options, plus automatic breakpoint derivation from `theme.css` when `theme` is configured.
  - Add conservative whole-project AST usage tracking and dead responsive CSS rule/at-rule pruning in production builds across PostCSS (Next.js), Vite/Rollup, and Webpack (skipped in dev/HMR).
  - Export `createResponsiveUsageTracker`, `extractRecipeResponsiveMetaFromJs`, `pruneDeadResponsiveClasses`, `ResponsiveUsageTracker`, and `CumuloResponsiveSafelist` helpers.

### Patch Changes

- 49dafcf: Cache the loaded `@cumulo/css` module and Babel-transpiled non-target dependencies inside `getJitiContext`, and prune unreferenced top-level functions, pure declarations, and runtime-only imports before `evalModule` during isolated CSS extraction (with automatic fallback to unpruned evaluation).
- Updated dependencies [af6dde5]
- Updated dependencies [97d0f1e]
  - @cumulo/css@0.2.0-alpha.4

## 0.2.0-alpha.3

### Patch Changes

- Updated dependencies [7f1708b]
- Updated dependencies [981d8d3]
  - @cumulo/css@0.2.0-alpha.3

## 0.2.0-alpha.2

### Minor Changes

- da9fe31: Rewrite evaluated top-level `style()`, `create()`, `keyframes()`, `recipe()`, `createTheme()`, `createGlobalTheme()` and `createGlobalStyles()` calls to `@cumulo/css/runtime` lookups, inline static `vars.a.b` accesses (including aliased `@cumulo/core/contract` and standalone generated `--out` `vars` files), and prune imports left unused.

  Add optional `theme` auto-sync (`{ css, out, includeCustomVars? }`) across `@cumulo/unplugin` and `@cumulo/unplugin/postcss`. Fix `@cumulo/unplugin/postcss` to extract CSS for pages importing `@cumulo/core` components without `@cumulo/css`.

### Patch Changes

- Updated dependencies [da9fe31]
  - @cumulo/css@0.2.0-alpha.2

## 0.2.0-alpha.1

### Minor Changes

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

### Patch Changes

- 0471aeb: Alpha WIP not ready
- Updated dependencies [4610509]
- Updated dependencies [0471aeb]
- Updated dependencies [9ecc189]
- Updated dependencies [91b78da]
  - @cumulo/css@0.2.0-alpha.0

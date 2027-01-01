# @cumulo/parcel-plugin

## 0.2.0-alpha.6

### Minor Changes

- 2405d85: Upgrade Parcel v3 support to `3.0.0-alpha.6`.

  - Pin `parcel-plugin` crate to `v3.0.0-alpha.6` and bump `engines.parcel` to `^3.0.0-alpha.6`.
  - Export presets at `@cumulo/parcel-plugin/parcelrc.json` (extends `@parcel/config-default`) and `@cumulo/parcel-plugin/rsc.parcelrc.json` (extends `@parcel/config-rsc`) using `configBindings`.
  - Tag assets emitting responsive `.rv-*` rules with `Asset::add_tag` and look them up directly via `BundleGraph::assets_tagged` in the CSS optimizer instead of scanning all JS assets.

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
- Updated dependencies [89080a5]
- Updated dependencies [fe5b8dd]
  - @cumulo/css@0.2.0-alpha.5
  - @cumulo/unplugin@0.2.0-alpha.5

## 0.2.0-alpha.4

### Minor Changes

- 97d0f1e: Add breakpoint configuration and a Parcel v3 CSS post-optimizer for pruning unused responsive rules:

  - Add ordered `breakpoints`, `pruneResponsive`, and `responsiveSafelist` configuration support under `"@cumulo/parcel-plugin"` in `package.json`, with theme-synced breakpoint fallback.
  - Implement a Parcel v3 CSS optimizer (`Plugin::optimize`, enabled via `"optimizers": { "*.css": ["@cumulo/parcel-plugin", "..."] }` in `.parcelrc`) that prunes unused responsive `.rv-*` CSS rules across Server Components, Client Components, and compiled MDX in production builds before LightningCSS runs.

### Patch Changes

- cd3f8cc: Share the extraction cache, theme sync stamps, dead responsive class cache, and a bounded pool of Node extractor workers process-wide across all `.parcelrc` pipeline instances, eliminating 3× redundant CSS extractions across Pass 1a, Pass 1b, and Pass 2 and enabling parallel extraction across CPU cores.
- Updated dependencies [af6dde5]
- Updated dependencies [97d0f1e]
- Updated dependencies [49dafcf]
- Updated dependencies [af6dde5]
- Updated dependencies [97d0f1e]
  - @cumulo/css@0.2.0-alpha.4
  - @cumulo/unplugin@0.2.0-alpha.4

## 0.2.0-alpha.3

### Patch Changes

- Updated dependencies [7f1708b]
- Updated dependencies [981d8d3]
  - @cumulo/css@0.2.0-alpha.3
  - @cumulo/unplugin@0.2.0-alpha.3

## 0.2.0-alpha.2

### Minor Changes

- da9fe31: Introduce the native Rust `@cumulo/parcel-plugin` for Parcel v3 (`^3.0.0-alpha.3`) with a two-stage `["@cumulo/parcel-plugin", "...", "@cumulo/parcel-plugin"]` pipeline, re-export dependency detection, bounded per-file watch cache, optional `theme` auto-sync (`{ css, out, includeCustomVars? }`) via `package.json`, and `prepack` JS build support.

  Rewrite evaluated top-level `style()`, `create()`, `keyframes()`, `recipe()`, `createTheme()`, `createGlobalTheme()` and `createGlobalStyles()` calls to `@cumulo/css/runtime` lookups, inline static `vars.a.b` accesses (including aliased `@cumulo/core/contract` and standalone generated `--out` `vars` files), and prune imports left unused.

### Patch Changes

- Updated dependencies [da9fe31]
- Updated dependencies [da9fe31]
  - @cumulo/css@0.2.0-alpha.2
  - @cumulo/unplugin@0.2.0-alpha.2

# @cumulo/parcel-plugin

## 0.2.0-alpha.5

### Patch Changes

- fe5b8dd: Update packages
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

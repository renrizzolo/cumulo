---
'@cumulo/css': minor
'@cumulo/core': minor
'@cumulo/unplugin': minor
'@cumulo/parcel-plugin': minor
---

Add responsive recipe variants, theme-driven breakpoints, container query support, and build-time responsive CSS pruning:

- **`@cumulo/css`**:
  - Add opt-in `responsiveVariants` (array or per-variant breakpoint subset map) and per-recipe `breakpoints` to `recipe()`.
  - Add `BreakpointQuery`, `DEFAULT_BREAKPOINTS`, `CustomBreakpoints` augmentation interface, `defineBreakpoints()`, `configureBreakpoints()`, `getBreakpoints()`, `resetBreakpoints()`, and `normalizeBreakpointQuery()` supporting length shorthands (`'768px'`), `@media`, `@container`, and `@container style(...)` queries.
  - Add `'responsive'` to `LAYER_ORDER` (`reset, base, components, responsive, utilities`) with ordered `@layer responsive.bp-*` sublayers, prefix-independent content-hashed responsive classes (`rv-<bp>-<hash>`) for cross-recipe deduplication, and grouped at-rule emission.
- **`@cumulo/core`**:
  - Add `--theme-breakpoint-{sm,md,lg,xl,2xl}` and the `responsive` cascade layer to `theme.css`.
  - Generate `vars.breakpoint` with resolved pixel/query strings directly (and emit `ThemeBreakpoints` plus `CustomBreakpoints` module augmentation in standalone `generate-theme` contracts when custom breakpoints are defined).
  - Enable responsive variant props on `Stack` (`HStack`/`VStack` preserve their implicit base direction when `initial` is omitted), `Grid` (`Grid.Root` and `Grid.Item`), `Container`, and `Flow`.
  - Add `size="auto"` (`width: max-content`) to `Popover.Content` and relax the base `max-width` cap to `90vw` so `size="lg"` and `size="auto"` aren't clamped to `360px`.
- **`@cumulo/unplugin`**:
  - Add `breakpoints`, `pruneResponsive`, and `responsiveSafelist` options, plus automatic breakpoint derivation from `theme.css` when `theme` is configured.
  - Add conservative whole-project AST usage tracking and dead responsive CSS rule/at-rule pruning in production builds across PostCSS (Next.js), Vite/Rollup, and Webpack (skipped in dev/HMR).
- **`@cumulo/parcel-plugin`**:
  - Add ordered `breakpoints`, `pruneResponsive`, and `responsiveSafelist` configuration support under `"@cumulo/parcel-plugin"` in `package.json`, with theme-synced breakpoint fallback.
  - Implement a Parcel v3 CSS optimizer (`Plugin::optimize`, configured via `"optimizers": { "*.css": ["@cumulo/parcel-plugin", "..."] }` in `.parcelrc`) that prunes unused responsive `.rv-*` CSS rules across Server Components, Client Components, and compiled MDX before LightningCSS runs.

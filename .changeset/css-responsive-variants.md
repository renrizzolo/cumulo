---
'@cumulo/css': minor
---

Add responsive recipe variants, configurable breakpoints, container query support, and deduplicated responsive CSS layers:

- Add opt-in `responsiveVariants` (array or per-variant breakpoint subset map) and per-recipe `breakpoints` to `recipe()`, with `extend` propagation and `ResponsiveValue<Value, BP>` typing.
- Add `BreakpointQuery`, `DEFAULT_BREAKPOINTS`, `CustomBreakpoints` module augmentation interface, `defineBreakpoints()`, `configureBreakpoints()`, `getBreakpoints()`, `resetBreakpoints()`, and `normalizeBreakpointQuery()` supporting length shorthands (`'768px'`), `@media`, `@container`, and `@container style(...)` queries.
- Add `'responsive'` to `LAYER_ORDER` (`reset, base, components, responsive, utilities`) with ordered `@layer responsive.bp-*` sublayers, prefix-independent content-hashed classes (`rv-<bp>-<hash>`) for cross-recipe deduplication, and grouped at-rule emission in `StyleSheetManager`.
- Update `runtimeRecipe()` to resolve `{ initial, ...breakpoints }` maps with fallback to `defaultVariants` when `initial` is omitted.

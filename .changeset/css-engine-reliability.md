---
'@cumulo/css': minor
---

Improve `@cumulo/css` reliability, nesting, deduplication, type safety, and runtime diagnostics.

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

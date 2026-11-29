---
'@cumulo/unplugin': minor
---

Add breakpoint configuration, theme breakpoint derivation, and production responsive CSS pruning:

- Add `breakpoints`, `pruneResponsive` (default `true`), and `responsiveSafelist` plugin options, plus automatic breakpoint derivation from `theme.css` when `theme` is configured.
- Add conservative whole-project AST usage tracking and dead responsive CSS rule/at-rule pruning in production builds across PostCSS (Next.js), Vite/Rollup, and Webpack (skipped in dev/HMR).
- Export `createResponsiveUsageTracker`, `extractRecipeResponsiveMetaFromJs`, `pruneDeadResponsiveClasses`, `ResponsiveUsageTracker`, and `CumuloResponsiveSafelist` helpers.

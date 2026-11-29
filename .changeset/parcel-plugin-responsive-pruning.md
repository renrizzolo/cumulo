---
'@cumulo/parcel-plugin': minor
---

Add breakpoint configuration and a Parcel v3 CSS post-optimizer for pruning unused responsive rules:

- Add ordered `breakpoints`, `pruneResponsive`, and `responsiveSafelist` configuration support under `"@cumulo/parcel-plugin"` in `package.json`, with theme-synced breakpoint fallback.
- Implement a Parcel v3 CSS optimizer (`Plugin::optimize`, enabled via `"optimizers": { "*.css": ["@cumulo/parcel-plugin", "..."] }` in `.parcelrc`) that prunes unused responsive `.rv-*` CSS rules across Server Components, Client Components, and compiled MDX in production builds before LightningCSS runs.

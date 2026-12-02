---
'@cumulo/unplugin': patch
---

Cache the loaded `@cumulo/css` module and Babel-transpiled non-target dependencies inside `getJitiContext`, and prune unreferenced top-level functions, pure declarations, and runtime-only imports before `evalModule` during isolated CSS extraction (with automatic fallback to unpruned evaluation).

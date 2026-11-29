---
'@cumulo/core': minor
---

Add a `display` prop (`'inline' | 'inline-block'`) to `Code` and default to `'inline'` with `box-decoration-break: clone` (`-webkit-box-decoration-break: clone`) and tighter vertical padding (`vars.spacing['3xs']`) so wrapped inline code snippets clone their background, padding, and border radius across line fragments. Pass `display="inline-block"` for the previous atomic pill box layout.

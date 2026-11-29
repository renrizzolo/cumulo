---
'@cumulo/core': minor
---

Add a `display` prop (`'inline-block' | 'inline'`) to `Code`. The default remains `'inline-block'`; setting `display="inline"` applies `display: inline` with `box-decoration-break: clone` (`-webkit-box-decoration-break: clone`) and tighter vertical padding so wrapped inline code snippets clone their background, padding, and border radius across line fragments.

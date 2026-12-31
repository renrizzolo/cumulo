---
'@cumulo/core': minor
---

Add nested submenu support to `Menu` with `Menu.Sub`, `Menu.SubTrigger`, and `Menu.SubContent`, including shared lateral anchor placements (`left-start`, `left-end`, `right-start`, `right-end` across `Menu`, `Popover`, and `Tooltip`), top-down submenu path and hover-intent coordination with delayed close/switch grace period, keyboard navigation (`ArrowRight`/`ArrowLeft` with RTL mirroring and scoped `Escape` dismissal), sibling submenu switching, `closeAll()` cascading on leaf item selection, and declarative roving tabindex via an internal `useRovingList` collection hook.

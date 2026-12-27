---
'@cumulo/core': minor
---

Add nested submenu support to `Menu` with `Menu.Sub`, `Menu.SubTrigger`, and `Menu.SubContent`, including `right-start`/`left-start` anchor placements, hover-intent open/close timers with diagonal grace period, keyboard navigation (`ArrowRight`/`ArrowLeft` with RTL mirroring and scoped `Escape` dismissal), sibling submenu switching, `closeAll()` cascading on leaf item selection, and an optional `itemFilter` predicate on `useFocus`.

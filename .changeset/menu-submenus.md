---
'@cumulo/core': minor
---

Add nested submenu support to `Menu` with `Menu.Sub`, `Menu.SubTrigger`, and `Menu.SubContent`, including `right-start`/`left-start` anchor placements, top-down submenu path and hover-intent coordination with diagonal grace period, keyboard navigation (`ArrowRight`/`ArrowLeft` with RTL mirroring and scoped `Escape` dismissal), sibling submenu switching, `closeAll()` cascading on leaf item selection, and declarative roving tabindex via a shared `useRovingList` collection hook.

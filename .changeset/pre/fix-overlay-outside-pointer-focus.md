---
'@cumulo/core': patch
---

Prevent `Menu` (including `Menu.Sub`), `Popover`, overlay `Sidebar`, `SidePanel`, and other `useDismissible`/`useFocus` overlays from stealing focus back to their trigger when dismissed via outside pointer-down or tab-out: remove `preventDefault()` on outside `pointerdown`/`mousedown` in `useDismissible`, stabilize its document listeners with `useEffectEvent`, and suppress focus restoration on outside pointer interactions or `onTabOut` while keeping `Escape`/keyboard dismissal restoring focus.

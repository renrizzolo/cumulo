---
'@cumulo/core': patch
---

Position `PanelSplitter` `edge="end"` and `edge="start"` hit areas on the scrollbar-free side of panel borders (aligned with the border via `::after`) so adjacent vertical scrollbars in `Sidebar.Body`, `AppFrame.Main`, and `SidePanel.Body` remain unobstructed and clickable in both LTR and RTL.

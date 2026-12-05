---
'@cumulo/core': minor
---

Consolidate application layout primitives with sticky-compatible CSS Grid architecture, top navigation, side panels, and drag-to-resize support:

- **AppFrame**: Rebuild `AppFrame.Root` on a sticky-compatible CSS Grid (`banner`, `top-nav`, `sidebar`, `main`, `panel`, `aside`) with default `height="auto"` (no `overflow: hidden` trapping sticky content) plus `height="screen"` and `height="full"` (`100cqh` container-scoped sticky). Add `AppFrame.Banner`, `AppFrame.StickyHeader`, `layout="top-nav" | "sidebar"`, `sidebarShortcut` (`Ctrl+[`), `skipLinks`, `appFrameContract`, `useAppFrame`, and automatic `Sidebar.Provider` coordination.
- **TopNav**: Add new `TopNav` compound component (`Root`, `Start`, `Middle`, `End`, `Brand`, `Nav`, `Item`, `Divider`, `topNavContract`) with automatic height synchronization into `AppFrame`.
- **SidePanel**: Add new `SidePanel` compound component (`Root`, `Header`, `Body`, `Footer`, `Close`, `useSidePanel`, `sidePanelContract`) supporting both content-height (`slot="panel"`) and full-height (`slot="aside"`) trailing slots, inline `push` and `overlay` modes (`overlayBelow`), and width retention across open/close cycles.
- **PanelSplitter**: Add accessible pointer-drag (`useDrag`) and WAI-ARIA keyboard resize handle (`role="separator"`, arrow keys, `Shift` multiplier, `Home`/`End`, double-click/`Enter` reset) plus shared `usePanelResize` hook integrating automatically with `Sidebar.Root`, `SidePanel.Root`, and standalone split panes.
- **Sidebar**: Integrate `Sidebar.Root` with `AppFrame` sticky grid positioning, `PanelSplitter` drag-to-resize (`defaultWidth`, `minWidth`, `maxWidth`, `onWidthChange`), `Sidebar.Body`, optional `bordered`/`padding` on `Sidebar.Header` and `Sidebar.Footer`, responsive `collapseBelow`, and `expandOnHover` / custom labels on `Sidebar.Toggle`.

---
'@cumulo/core': minor
---

Improve `PanelSplitter` hit-area/inset edges and add focus management props to `SidePanel` and `useFocus`:

- **`SidePanel.Root` & `useFocus`**: Add `focusOnOpen`, `restoreFocus`, and `focusKey` props on `SidePanel.Root` (and `skipInitialFocus` / `focusKey` on `useFocus`) to move focus into panels on open or item-selection changes without stealing focus on initial mount, and restore focus reliably on close even when `inert` evicts focus.
- **`PanelSplitter`, `Sidebar`, & `SidePanel`**: Center `end`/`start` splitter hit areas across panel borders (`8px` hit width, `1px` indicator line), add `endInset` and `startInset` edge variants, register active splitters via `data-resizable="true"` so panels allow `overflow: visible` without clipping, and ensure `SidePanel.Header`/`Footer` use `overflow-x: clip`.
- **`AppFrame.Main`**: Add `scrollbar` prop (`'default' | 'thin'`) for contained scrolling layouts.
- **`Popover` & `Button`**: Ignore async native `toggle` feedback on `popover="manual"` popovers (such as `Tooltip`) to prevent rapid hover-in/hover-out race conditions, and replace `transition: all` on `Button` with explicit transitioned properties.

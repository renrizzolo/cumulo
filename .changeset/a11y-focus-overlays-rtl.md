---
'@cumulo/core': minor
---

Fix accessibility, focus management, overlay semantics, and RTL support across core hooks and components:

- `useDismissible`: stack-aware Escape and outside-click dismissal even when focus is outside the layer, deduplicated pointer listener, and `dismissOnEscape` option.
- `useFocus`: fixed inverted caret guard for text inputs, RTL horizontal arrow reversal, complete `FOCUSABLE_SELECTOR` with `[inert]` and `fieldset[disabled]` filtering, optional `typeahead`, and unmount timer cleanup.
- `Popover` / `Tooltip`: WCAG 1.4.13 hover-intent bridge (150ms grace period), Escape dismissal on tooltips, logical CSS Anchor Positioning with `@supports` guard, `aria-modal` restricted to `alertdialog`, WCAG 2.5.3 Label-in-Name fix on `Popover.Close`, and new `Popover.Title` auto-wiring `aria-labelledby`.
- `Menu`: `aria-labelledby` linked to trigger, `ArrowUp` focuses last item, `typeahead: true`, `Menu.Group`→`Menu.Label` labeling, and new `Menu.CheckboxItem`, `Menu.RadioGroup`, `Menu.RadioItem`.
- `Tabs`: unified `useFocus` roving tabindex with RTL support, `activationMode: 'automatic' | 'manual'`, fixed unreachable tablist when `value` is undefined, focus-visible ring on `Tabs.Panel`, logical borders.
- `Sidebar` / `SideNav` / `SidePanel` / `TopNav` / `AppFrame`: `inert` on collapsed hidden sidebar regions, `aria-controls` on `Sidebar.Toggle`, mobile overlay focus trap & outside-click dismiss, slot-specific default labels and logical borders on `SidePanel`, owned attributes placed after prop spreads, disabled `SideNav.Item` hardening, shortened default nav labels (`'Primary'`, `'Sidebar'`), and new `AppFrame.Footer` landmark.
- `Button` / `ButtonGroup` / `ThemeToggle` / `Link` / `Icon` / `Alert` / `Avatar` / `Table` / `Collapsible`: focusable `loading` buttons via `aria-disabled` + `aria-busy`, conditional `aria-pressed` in `ButtonGroup`, WCAG 2.5.3 Label-in-Name fixes in `ThemeToggle`, external link announcement in `Link`, `aria-labelledby` check in `Icon`, `live` prop and region `aria-labelledby` in `Alert`, `Avatar.Badge` moved outside `role="img"`, `Table.Footer` and `sortDirection` (`aria-sort`), focusable scroll region wrapper, `Collapsible` non-landmark `<div>`, and `Dialog` focus-visible ring.
- RTL controls: `:dir(rtl)` transforms in `Switch` and `Slider`, logical `insetInlineStart` in `Slider` and `Select`, and RTL-aware drag/keyboard sign inversion in `PanelSplitter`.

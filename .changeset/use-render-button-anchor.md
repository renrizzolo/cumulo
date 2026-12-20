---
'@cumulo/core': minor
---

Add `ButtonAnchor` and the `--theme-line-height-body` token (`vars.line.height.body`).

**Behavior change:** `body { line-height }` now uses `--theme-line-height-body`, which defaults to `var(--theme-line-height-relaxed)` (`1.65`). Previously it was a hardcoded `1.5`. Override `--theme-line-height-body` in your theme to restore the old value (e.g. `--theme-line-height-body: 1.5;`).

**Breaking (alpha):** `Popover.Trigger`, `Tooltip.Trigger`, `Menu.Trigger`, `Dialog.Trigger`, and `Collapsible.Trigger` now share a `render` prop (an intrinsic tag name, an element to clone, or `(props) => element`). The forwarded `ButtonProps` and `as` props are removed, so props like `variant`, `size`, `disabled`, or `type` are no longer accepted directly on triggers.

```tsx
// Before
<Dialog.Trigger variant="secondary" size="sm">Open</Dialog.Trigger>
<Tooltip.Trigger as="span">...</Tooltip.Trigger>

// After
<Dialog.Trigger render={<Button variant="secondary" size="sm" />}>Open</Dialog.Trigger>
<Tooltip.Trigger render="span">...</Tooltip.Trigger>
```

Trigger accessibility props (`aria-expanded`, `aria-haspopup`, `aria-controls`, `popoverTarget`, ...) are owned by the trigger and cannot be overridden by the render element. When using `render="span"`/`"div"` on a click-mode `Popover.Trigger`, add `role="button"` and `tabIndex={0}` yourself.

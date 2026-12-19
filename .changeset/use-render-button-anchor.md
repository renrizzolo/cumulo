---
'@cumulo/core': minor
---

Add `useRender` and `mergeRenderProps` polymorphic render utilities, `ButtonAnchor` component, and `--theme-line-height-body` token for `body` line-height.

**Breaking (alpha):** Standardized `Popover.Trigger`, `Tooltip.Trigger`, `Menu.Trigger`, `Dialog.Trigger`, and `Collapsible.Trigger` on the `render` prop and removed forwarded `ButtonProps` / `as` props from triggers. Use `render={<Button variant="..." />}` to customize the trigger button appearance or element.

---
'@cumulo/core': minor
---

- Add `Progress` primitive supporting determinate and indeterminate states, track height sizes (`xs`, `sm`, `md`, `lg`), semantic color intents, accessible ARIA attributes, and `prefers-reduced-motion` support
- Add `Skeleton` primitive supporting `rect`, `circle`, and single/multi-line `text` streaming placeholders with `prefers-reduced-motion` support
- Add `onValueChange` callback prop to `Input` and `Textarea` (forwarded through `Field.Input` and `Field.Textarea`)
- Update `useValueGroup` so uncontrolled value groups (`Tabs`, `Select`, `RadioGroup`, `ButtonGroup`) adopt a late-arriving `defaultValue` during progressive streaming without overriding user selection
- Add `Shimmer` overlay component for sweeping loading states over existing content with `prefers-reduced-motion` support
- Add `Details` native `<details>` / `<summary>` disclosure component with a left-aligned header, rotating caret, `bordered` / `subtle` / `ghost` variants, `sm` / `md` / `lg` sizes, optional `trailing` slot, smooth `::details-content` transition, and native `name` exclusive-accordion support
- Lighten base surface elevation levels (`--theme-bg-1`–`4`), decouple secondary control fills into dedicated `--theme-secondary-0`–`3` tokens mapped per surface level, and add higher-contrast `--theme-control-border` / `--surface-control-border` tokens for form fields, selection controls, and outline buttons (especially in dark mode)

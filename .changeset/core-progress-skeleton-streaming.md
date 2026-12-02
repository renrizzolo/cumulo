---
'@cumulo/core': minor
---

- Add `Progress` primitive supporting determinate and indeterminate states, track height sizes (`xs`, `sm`, `md`, `lg`), semantic color intents, accessible ARIA attributes, and `prefers-reduced-motion` support
- Add `Skeleton` primitive supporting `rect`, `circle`, and single/multi-line `text` streaming placeholders with `prefers-reduced-motion` support
- Add `onValueChange` callback prop to `Input` and `Textarea` (forwarded through `Field.Input` and `Field.Textarea`)
- Update `useValueGroup` so uncontrolled value groups (`Tabs`, `Select`, `RadioGroup`, `ButtonGroup`) adopt a late-arriving `defaultValue` during progressive streaming without overriding user selection

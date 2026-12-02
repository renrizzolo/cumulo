---
'@cumulo/core': minor
---

Add theme breakpoints, responsive layout props, `Code` inline display mode, and `Popover.Content` auto sizing:

- Add `--theme-breakpoint-{sm,md,lg,xl,2xl}` and the `responsive` cascade layer to `theme.css`.
- Generate `vars.breakpoint` with resolved length/query strings directly, export `ThemeBreakpoints`, narrow `VarValue` to `var(--*)` tokens, and emit `CustomBreakpoints` module augmentation in standalone `generate-theme` contracts when custom breakpoints are defined.
- Enable responsive variant props on `Stack` (`HStack`/`VStack` preserve their implicit base direction when `initial` is omitted), `Grid` (`Grid.Root` and `Grid.Item`), `Container`, and `Flow`.
- Add `display` (`'inline' | 'inline-block'`) to `Code`, defaulting to `'inline'` with `box-decoration-break: clone` (`-webkit-box-decoration-break: clone`) and tighter vertical padding (`vars.spacing['3xs']`) so wrapped inline code snippets clone their background, padding, and border radius across line fragments; pass `display="inline-block"` for the previous atomic pill layout.
- Add `size="auto"` (`width: max-content`) to `Popover.Content` and relax the base `max-width` cap to `90vw` so `size="lg"` and `size="auto"` are not clamped to `360px`.

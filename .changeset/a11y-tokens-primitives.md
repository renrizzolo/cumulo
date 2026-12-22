---
'@cumulo/core': minor
---

Improve accessibility foundations across tokens and components:

- Fix semantic text color tokens (`error`, `success`, `warning`, `info`, `subtle`) and add logical `start`/`end` alignments in typography.
- Fix dark-mode solid intent foreground contrast via `--theme-inverse-fg` (`vars.inverse.fg`), strengthen focus-ring contrast (WCAG 1.4.3 & 1.4.11), and add `vars.z.*` and `vars.disabled.opacity` tokens.
- Add shared `forced-colors: active` (WHCM) helper/presets (`forcedColors.ts`) and `prefers-reduced-motion: reduce` support across custom controls, overlays, and navigation primitives, and expand form control hit targets to at least 24×24px (44×44px on coarse pointers; `PanelSplitter` remains at `8px` to avoid blocking panel scrollbars).
- Add `VisuallyHidden`, `LiveAnnouncerProvider` / `useAnnounce` / `useOptionalAnnounce`, and `useControllableState` (adopted across `Dialog`, `Menu`, `Popover`, `Collapsible`, `Details`, `Switch`, and `Slider`).
- Remove redundant `baseIntentStyles`, `allIntentStyles`, and `buttonIntentStyles` aliases from `intents.ts`.

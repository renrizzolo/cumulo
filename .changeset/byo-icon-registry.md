---
'@cumulo/core': minor
---

Add BYO icon registry (`@cumulo/core/icons`) and `<Icon>` primitive (`@cumulo/core/components/Icon`):

- Add imperative, RSC-safe `registerIcons()`, `getIcon()`, `renderIcon()`, and `resetIcons()` APIs with `CustomIcons` module augmentation support.
- Add `<Icon>` wrapper component supporting token sizing (`inherit`, `2xs`–`xl`), semantic foreground colors, accessible `label` handling, and both registered icon names and arbitrary icon children.
- Wire built-in icons across `Alert`, `Avatar`, `Checkbox`, `Details`, `Select`, `SideNav`, `SidePanel`, `Sidebar`, and `ThemeToggle` to resolve from the icon registry with tree-shakeable inline SVG fallbacks.
- Remove `SunIcon`, `MoonIcon`, and `SystemIcon` exports from `ThemeToggle` and the package root.

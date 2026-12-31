---
'@cumulo/core': patch
---

Improve `Carousel` mouse-wheel UX without regressing settled state semantics: move the active indicator pill immediately during scroll via native `scrollsnapchanging` (with a `requestAnimationFrame`-throttled `scroll` fallback) using DOM preview attributes while keeping `aria-current`, `onActiveIndexChange`, and announcements strictly on settle, and allow looping carousels (`loop` with 2+ snap stops) to wrap across start/end boundaries on fresh dominant-axis wheel gestures (including vertical and RTL) while ignoring trackpad momentum arriving at the edge.

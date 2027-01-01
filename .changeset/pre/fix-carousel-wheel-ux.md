---
'@cumulo/core': patch
---

Move the active `Carousel` indicator pill immediately during scroll via native `scrollsnapchanging` (with a `requestAnimationFrame`-throttled `scroll` fallback) using DOM-direct preview attributes (`data-has-preview` / `data-preview-active`) so slides do not re-render mid-scroll, while keeping `activeIndex`, `aria-current`, `onActiveIndexChange`, focus redirects, and live-region announcements strictly on settle.

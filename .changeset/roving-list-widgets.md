---
'@cumulo/core': patch
---

Migrate `Tabs`, `ButtonGroup`, and `Tag.Group` to the shared declarative `useRovingList` collection primitive (plus `useRovingListItem` for `Tabs` and `ButtonGroup` and shared `isElementNavigable` checks), removing DOM-querying navigation from all three components and supporting selected-value initial tab stops via `fallbackActiveId`.

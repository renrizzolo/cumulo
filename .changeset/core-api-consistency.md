---
'@cumulo/core': minor
---

Standardize component APIs, standalone form field wiring, `render` prop polymorphism, and `ElementProps` typing across `@cumulo/core`.

### Breaking Changes

- **`Field.Root`**: Renamed `isInvalid` to `invalid`. Added `disabled` and `required` context propagation.
- **`Flow`**: Renamed `space` to `gap`.
- **`Panel`**: Renamed `overflow` to `scroll`. Added responsive support for `direction`, `padding`, and `divider`.
- **`Sidebar.Root` / `Sidebar.Provider`**: Renamed `hoverBehaviour` to `hoverBehavior`. Updated `useSidebar()` error message to `'useSidebar must be used within a Sidebar.Provider or Sidebar.Root'`.
- **`Sidebar.Content`**: Replaced boolean `flex` prop with `flexStyles` (`1 | 'auto' | 'initial' | 'none'`).
- **`AppFrame.Root`**: Renamed `sidebarHoverBehaviour` to `sidebarHoverBehavior`.
- **Polymorphic `render` prop**: Replaced `as` / `to` polymorphism on `Link`, `SideNav.Item`, `TopNav.Brand`, `TopNav.Item`, and `Menu.Item` with `render?: RenderProp<...>` via `useRender`.
- **Dead subpath exports removed**: Removed `./tokens/*`, `./field/*`, and `./reset` from `@cumulo/core/package.json`.
- **Canonical `displayName`**: Updated `Card.Root`, `Grid.Root`, and `Select.Root` display names to include `.Root`.

### Features & Fixes

- **Standalone field auto-wiring**: Extracted `useField` / `useOptionalField` / `useOptionalFieldItem` (`hooks/useField.ts`) so standalone `Input`, `Textarea`, `Checkbox`, `Switch`, `Slider`, `Radio`, `RadioGroup`, `Select.Root`, and `Label` automatically connect IDs, `aria-labelledby`, `aria-describedby` (merged via `mergeIdRefs`), `aria-invalid`, `disabled`, and `required` (with `*` indicator on `Label`) inside `<Field.Root>`.
- **`Field.Error` & `Field.Group`**: Added `aria-live="polite"` to `Field.Error` and changed `Field.Group` to render a semantic `<fieldset>`.
- **Visible `Panel` dividers**: Fixed invisible borders on `divider="all" | "top" | "left" | "right" | "x" | "y"`.
- **Polymorphic layout tags**: Added `as` prop to `Container` and `Sidebar.Root`; reused shared `LayoutTag` / `LandmarkTag` types.
- **Responsive layout variants**: Added responsive variants to `Surface` (`padding`), `Divider` (`orientation`, `spacing`), and `DescriptionList` (`layout`, `gapX`, `gapY`, `orientation`).
- **Completed `ElementProps<T>`**: Added missing HTML element attribute maps and essential native attributes (`rel`, `title`, `lang`, `inputMode`, `enterKeyHint`, etc.) while removing unconditional `defaultChecked`/`defaultValue` from non-form elements.
- **Exports & React 19 cleanup**: Exported `tableContract` and `useOptionalField`; migrated remaining `useContext`/`<Context.Provider>` usages to React 19 `use()`/`<Context value>`.
- **Fixes**: Aligned `Kbd`/`Code`/`Surface` recipe `defaultVariants`, removed hardcoded `borderWidth` on `Switch` size variants, and added `Button` `width: 'square', size: '2xs'` compound variant.

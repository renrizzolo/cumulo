# Monorepo Architecture, Feature Map & Bundlers Reference

On-demand reference for repository layout, component/hook inventory, theming/overlay architecture, and bundler CSS extraction.

## 1. Monorepo Directory Index

```
cumulo/
├── packages/
│   ├── core/                  # React 19 UI component library (@cumulo/core)
│   │   └── src/
│   │       ├── cli/           # Theme generation CLI (`generate-theme`)
│   │       ├── components/    # 50+ UI, layout, form, app-shell, and overlay components
│   │       ├── hooks/         # Headless logic (focus, dismissal, drag, swipe, render, app frame, value groups)
│   │       ├── theme/         # Theme runtime, useTheme hook, ThemeScript
│   │       ├── contract.ts    # Generated zero-runtime CSS variable contract (`vars`)
│   │       ├── ElementProps.ts# Strict React 19 HTML element typing
│   │       ├── icons.ts       # Registered icon map + `renderIcon()`
│   │       ├── intents.ts     # Shared intent & variant styling utilities
│   │       ├── layout.ts      # Shared layout & concentric radius CSS helpers
│   │       ├── theme.css      # Prebuilt reset (`@layer reset`) & token variables (`@layer base`)
│   │       ├── transitions.ts # Shared CSS discrete-property transition helpers & presets
│   │       └── typography.ts  # Shared typography CSS helper rules
│   ├── css/                   # Zero-dependency, type-safe CSS engine (@cumulo/css)
│   │   └── src/               # breakpoints, create, contract, createTheme, cx, hash, keyframes, layers, meta, recipe, runtime, sheet, types
│   ├── oxlint-plugin/         # Public consumer Oxlint plugin (@cumulo/oxlint-plugin)
│   ├── unplugin/              # Compile-time CSS extraction & responsive pruner (Vite, Rollup, Webpack, esbuild, Parcel, Next.js, PostCSS)
│   ├── parcel-plugin/         # Native Parcel v3 plugin (Rust + Node worker pool): CSS extraction, JS rewriting, CSS responsive optimizer, RSC support
│   ├── parcel-transformer/    # Parcel v2 transformer for static/RSC CSS compilation
│   └── fixtures/              # Bundler integration tests & Vitest Playwright browser visual tests
├── apps/
│   └── docs/                  # React Static / Parcel documentation site
│       ├── docgen/components/ # Generated prop tables (READ-ONLY — regenerate via `pnpm build`)
│       ├── routes.ts          # Generated routes manifest (READ-ONLY — regenerate via `pnpm build`)
│       └── src/pages/         # Interactive MDX documentation & component previews
├── scripts/
│   ├── oxlint-internal/       # Repo-internal Oxlint rules (`cumulo-internal/*`, zero build step)
│   └── pr-metrics/            # CI AST-based API diffing & bundle sizing tools
├── .changeset/                # Release management & version bumping configs
└── vitest.config.ts           # Root Vitest workspace project configuration
```

## 2. Core Component & Hook Inventory

### Components (`packages/core/src/components/`)

| Category               | Components                                                                                                                                                              |
| :--------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Forms & Input**      | `Field`, `Input`, `Textarea`, `Select`, `Checkbox`, `Radio`, `RadioGroup`, `Switch`, `Slider`, `Label`                                                                  |
| **Overlays**           | `Dialog`, `Popover`, `Tooltip`, `Menu`                                                                                                                                  |
| **App Shell**          | `AppFrame`, `TopNav`, `Sidebar`, `SideNav`, `SidePanel`, `Panel`, `PanelSplitter`, `Header`                                                                             |
| **Layout & Flow**      | `Stack` (`HStack`, `VStack`), `Grid`, `Container`, `Flow`, `Bleed`, `Divider`, `Table`, `List`, `DescriptionList`                                                       |
| **Navigation & Tabs**  | `Tabs`, `ButtonGroup`, `Link`                                                                                                                                           |
| **Feedback & Display** | `Surface`, `Card`, `Alert`, `Avatar`, `Badge`, `Button` (`ButtonAnchor`), `Collapsible`, `Details`, `Icon`, `Progress`, `Shimmer`, `Skeleton`, `Spinner`, `ThemeToggle` |
| **Typography**         | `Heading`, `Text`, `Code`, `Kbd`                                                                                                                                        |

### Headless Hooks (`packages/core/src/hooks/`)

- `useAppFrame.ts`: `appFrameContract`, `AppFrameContext`, `AppFrameSkipLinksContext`, `useAppFrame`, `useOptionalAppFrame`, `useRegisterSkipLink`, `createSharedResizeObserver`.
- `useDismissible.ts`: Layer-isolated click-outside and Escape key stack dismissal.
- `useDrag.ts`: Pointer-capture drag primitive (`'x' | 'y' | 'both'`, threshold gating, displacement & velocity).
- `useFocus.ts`: Discriminated focus management (`type: 'modality'` for Dialog/Popover traps; `type: 'navigation'` for roving `tabIndex` / arrow keys).
- `useMergeRefs.ts`: Composes multiple internal and external React 19 refs.
- `usePartsRegistry.ts`: Coordinates dynamic child component presence within compound parents.
- `useRender.ts`: Internal polymorphic `render` prop composition (`useRender`, `mergeIdRefs`, `mergeAnchorNames`, public `RenderProp` type).
- `useSwipeDismiss.ts`: Swipe-to-dismiss gesture hook built on `useDrag` (used by `Dialog.Handle`).
- `useValueGroup.ts`: Shared selection state and typed compound factory for `RadioGroup`, `Tabs`, and `ButtonGroup`.
- `packages/core/src/theme/useTheme.ts`: Controls active theme, color mode (`light`, `dark`, `system`), and resolved mode.

## 3. Design System Architecture

- **Tokens (`packages/core/src/contract.ts`)**:
  - Generated from `theme.css` (`vars.bg.*`, `vars.surface.*`, `vars.fg`, `vars.muted`, `vars.subtle`, `vars.border`, `vars.primary.*`, `vars.secondary.*`, `vars.success.*`, `vars.warning.*`, `vars.error.*`, `vars.info.*`, `vars.grey.*`, `vars.spacing.*`, `vars.radius.*`, `vars.size.*`, `vars.shadow.*`, `vars.container.*`, `vars.font.{sans,mono}`, `vars.font.size.*`, `vars.font.weight.*`, `vars.line.height.*`, `vars.duration.*`, `vars.ease.*`).
  - `vars.breakpoint.{sm,md,lg,xl,'2xl'}` store resolved length/query strings (`'640px'`, `'768px'`, etc.) directly rather than `var(--...)` so they can be passed to `recipe({ breakpoints })`, bundler configs, or `window.matchMedia()`.
- **Theme vs. Color Mode**:
  - **Theme** (`default`, `docs`, `cloud`): visual branding via `[data-theme='...']` on `<html>` (pure CSS variable overrides, no runtime `<style>` injection). `'dark'` is never a theme name.
  - **Color Mode** (`light | dark | system`): appearance via `document.documentElement.style.colorScheme` and CSS `light-dark()`. Embed `<ThemeScript />` in `<head>` for zero-FOUC restoration.
- **Cascade Layers & Responsive Variants**:
  - `@layer reset, base, components, responsive, utilities;`.
  - Responsive rules emit content-hashed `.rv-<bp>-<hash>` classes into ordered `@layer responsive.bp-*` sublayers above `@layer components`, while unlayered consumer styles still win without `!important`.
- **Top-Layer Overlays**:
  - `<Dialog>` uses native `<dialog>` (`.showModal()`, `::backdrop`, `closedby="any"` / `cancel`, `center`/`bottom`/`left`/`right` placements + `Dialog.Handle`).
  - `<Popover>` uses native `popover="auto"` with CSS Anchor Positioning (`position-anchor`, `anchor-name`, `@position-try`).
  - `<Tooltip>` builds on `<Popover>` (`popover="manual"`, `variant="tooltip"`) so tooltips are never clipped by scroll containers.
- **Compound Component Exports**:
  - Component modules export renamed parts (`export { FieldRoot as Root, FieldInput as Input, ... }`) and `packages/core/src/index.ts` re-exports namespaces (`export * as Field from './components/Field.js'`) for RSC compatibility.

## 4. Bundler Integrations & CSS Extraction

- **`@cumulo/unplugin`**: Universal plugin with entrypoints `/vite`, `/webpack`, `/rollup`, `/esbuild`, `/parcel`, `/next`, and `/postcss` (each exporting `cumulo` and `default`). Accepts `breakpoints`, `theme`, `pruneResponsive`, and `responsiveSafelist`; prunes unused `.rv-*` CSS rules in production builds (skipped in dev/HMR).
- **Next.js (Turbopack & Webpack)**: Recommended zero-config path is `'@cumulo/unplugin/postcss': {}` in `postcss.config.mjs` plus `@cumulo;` in the global stylesheet. `@cumulo/unplugin/next` provides an optional `withCumulo` Webpack wrapper.
- **`@cumulo/parcel-plugin`** (Parcel v3): Two-stage transformer pipeline `["@cumulo/parcel-plugin", "...", "@cumulo/parcel-plugin"]` rewrites JS before `@parcel/transformer-js` and attaches CSS afterward. Register `"optimizers": { "*.css": ["@cumulo/parcel-plugin", "..."] }` in `.parcelrc` for production responsive CSS pruning (`Plugin::optimize()`, before LightningCSS). Configured via `"@cumulo/parcel-plugin"` in `package.json`.
- **`@cumulo/parcel-transformer`** (Parcel v2): Static and RSC CSS compilation without JS rewriting.
- **Compile-time JS Rewriting**: Unplugin and `parcel-plugin` replace top-level `style()`, `create()`, `keyframes()`, `recipe()`, and `createTheme()` calls with `@cumulo/css/runtime` lookups, redirect `cx`/`createThemeContract`/`assignVars` to `@cumulo/css/runtime`, and inline static `vars.a.b` leaf accesses (dynamic indexing defeats inlining).

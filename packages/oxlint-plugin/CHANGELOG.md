# @cumulo/oxlint-plugin

## 0.1.0-alpha.2

### Minor Changes

- 89080a5: Improve developer experience across RSC boundaries, hooks, CLI, bundler plugins, PostCSS, oxlint autofixes, and documentation tooling.

  ### `@cumulo/core`
  - **Button & ButtonAnchor split**: Extracted `ButtonAnchor` into `ButtonAnchor.tsx` (`'use client'`) alongside `Button.tsx` (`'use client'`) so `render={<Button />}` crosses RSC boundaries safely without Server Component lazy chunks (and re-exporting `ButtonAnchor` + types from `Button.tsx`).
  - **`useMergeRefs` modernization**: Dropped deprecated `MutableRefObject` and `as` cast, added React 19 ref callback cleanup support, and exported `useMergeRefs`, `mergeRefs`, `assignRef`, and `PossibleRef` from the root entry.
  - **`useTheme` enhancements**: Added optional `UseThemeOptions` (`themeStorageKey`, `modeStorageKey`, `defaultTheme`, `defaultMode`) with per-key cached stores, and made the `matchMedia` listener lazy/reference-counted.
  - **CLI improvements**: Explicitly invoked `runCli()` in `bin/cumulo.mjs`, removed the stray `"core"` bin alias, switched version output to read `package.json` dynamically, enabled `strict: true` in `parseArgs`, added `-w`/`--watch` debounced regeneration, replaced regex CSS parsing with a scope-aware `extractCssVarDeclarations()` parser supporting omitted trailing semicolons and nested parentheses, and always extracted `--theme-breakpoint-*` / `--breakpoint-*` even when `--include-custom` is false.
  - **Internal decomposition**: Split `Sidebar.tsx` internal styles and context into `sidebar/SidebarStyles.ts` and `sidebar/SidebarContext.tsx` (zero barrel files; public API unchanged).

  ### `@cumulo/unplugin`
  - **PostCSS fixes**: Early-returns immediately when no `@cumulo` at-rule is present, removes only `@cumulo` (never `@import '@cumulo/core/theme.css'`), exports named `cumulo`, replaces substring exclude matching with path-segment/glob matching, and honors `onExtractionError`.
  - **Plugin reliability**: Added `onExtractionError?: 'error' | 'warn'` (default `'error'` in production builds, `'warn'` in dev/watch), removed dead `injectStyles`, scoped `cssMap` per plugin instance, handled Vite query suffixes cleanly, returned valid empty sourcemap mappings, forwarded options & transitive dependencies in `parcel.ts`, and extracted shared AST helpers into `src/core/ast.ts`.

  ### `@cumulo/parcel-plugin`
  - Added `onExtractionError` config support and split `src/lib.rs` into `config.rs`, `protocol.rs`, `worker.rs`, and `filter.rs` submodules.

  ### `@cumulo/oxlint-plugin`
  - Added safe autofix to `no-runtime-css-import` for public runtime helpers (`cx`, `createThemeContract`, `assignVars`).

### Patch Changes

- fe5b8dd: Update packages

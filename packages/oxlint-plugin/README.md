# `@cumulo/oxlint-plugin`

Oxlint (and ESLint-compatible) plugin that enforces Cumulo CSS design-system invariants and catches patterns that opt out of compile-time CSS extraction, `vars` inlining, and JS rewriting.

## Rules

| Rule                             | Description                                                                                                                                                                                                                                                                                                                   |
| :------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cumulo/no-raw-css-var`          | Disallows raw `var(--...)` strings inside `style()`, `create()`, `recipe()`, `keyframes()`, `createTheme()`, `createGlobalTheme()`, and `createGlobalStyles()`. Use typed theme contracts (`vars.*` or `createThemeContract(...)`) instead. Supports `{ allow?: string[] }` for exact names (`--foo`) or prefixes (`--ext-`). |
| `cumulo/no-dynamic-vars`         | Disallows dynamic indexing (`vars.breakpoint[key]`), bare runtime references (`Object.keys(vars)`), and local shadowing (`const vars = ...`) of imported theme contracts, which opt out of compile-time leaf inlining and retain `contract.mjs` in client bundles.                                                            |
| `cumulo/no-non-top-level-styles` | Requires compile-time `@cumulo/css` APIs (`style`, `create`, `recipe`, `keyframes`, `createTheme`, `createGlobalTheme`, `createGlobalStyles`) to be declared at module top level so static CSS extraction and JS rewriting can strip the compiler.                                                                            |
| `cumulo/no-runtime-css-import`   | Disallows direct value imports from `@cumulo/css/runtime` in source files (which break build-time Jiti extraction and opt the module out of `vars` inlining). Import from `@cumulo/css` and let the bundler plugin redirect runtime-safe imports automatically.                                                               |

## Usage with Oxlint

Add `@cumulo/oxlint-plugin` to `jsPlugins` in `.oxlintrc.json`:

```json
{
  "jsPlugins": ["@cumulo/oxlint-plugin"],
  "rules": {
    "cumulo/no-raw-css-var": "error",
    "cumulo/no-dynamic-vars": "error",
    "cumulo/no-non-top-level-styles": "error",
    "cumulo/no-runtime-css-import": "error"
  }
}
```

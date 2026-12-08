# `@cumulo/oxlint-plugin`

An Oxlint plugin that catches patterns that break build-time CSS extraction, disable token inlining, or bypass typed theme contracts.


## Installation

```bash
pnpm add -D @cumulo/oxlint-plugin oxlint
```

## Usage with Oxlint

Add `@cumulo/oxlint-plugin` to `jsPlugins` in `.oxlintrc.json`:

```json
{
  "jsPlugins": ["@cumulo/oxlint-plugin"],
  "rules": {
    "cumulo/no-dynamic-vars": "error",
    "cumulo/no-raw-css-var": "error",
    "cumulo/no-non-top-level-styles": "error",
    "cumulo/no-runtime-css-import": "error"
  }
}
```

## Rules

| Rule                             | Description                                                                                                                                                                                                                     | Options                                                                                     |
| :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------ |
| `cumulo/no-dynamic-vars`         | Requires static property access on Cumulo theme contracts (`vars` from `@cumulo/core` or `@cumulo/core/contract`, local `createThemeContract()` calls, or configured `contractSources`) so values can be inlined at build time. | `{ contractSources?: Array<{ source: string; names?: string[] }> }`                         |
| `cumulo/no-raw-css-var`          | Disallows raw `var(--...)` strings inside `@cumulo/css` style definitions; use typed theme contract tokens instead.                                                                                                             | `{ allow?: string[] }` (exact names like `--foo` or prefixes ending with `-` like `--ext-`) |
| `cumulo/no-non-top-level-styles` | Requires `@cumulo/css` style definitions (`style`, `create`, `recipe`, `keyframes`, `createTheme`, `createGlobalTheme`, `createGlobalStyles`) to be called at module top level so CSS can be extracted at build time.           | None                                                                                        |
| `cumulo/no-runtime-css-import`   | Disallows direct value imports from `@cumulo/css/runtime`; import from `@cumulo/css` and let the bundler plugin redirect runtime helpers at build time.                                                                         | None                                                                                        |

## Rule options examples

```json
{
  "rules": {
    "cumulo/no-dynamic-vars": [
      "error",
      {
        "contractSources": [
          { "source": "^\\./theme/vars(\\.js)?$" },
          { "source": "^@myorg/theme$", "names": ["vars", "brandVars"] },
          { "source": "^\\./panel-contract(\\.js)?$", "names": ["default"] }
        ]
      }
    ],
    "cumulo/no-raw-css-var": [
      "error",
      {
        "allow": ["--external-offset", "--third-party-"]
      }
    ]
  }
}
```

# @cumulo/parcel-plugin

Native Parcel v3 (`^3.0.0-alpha.6`) plugin for Cumulo static CSS extraction.

Cumulo is a zero-runtime CSS system: styles written with `@cumulo/core` and `@cumulo/css` generate scoped atomic classes, while the CSS declarations are extracted ahead of time during the build. **A bundler plugin is required for `@cumulo/core` and `@cumulo/css` to emit static CSS.**

> Using Parcel v2? Use [`@cumulo/parcel-transformer`](../parcel-transformer/README.md) instead.

## Installation

```bash
pnpm add -D @cumulo/parcel-plugin
# or
npm install -D @cumulo/parcel-plugin
# or
yarn add -D @cumulo/parcel-plugin
```

## Configuration

### Preset (recommended, Parcel `3.0.0-alpha.6+`)

Extend `@cumulo/parcel-plugin/parcelrc.json` (which extends `@parcel/config-default`), or `@cumulo/parcel-plugin/rsc.parcelrc.json` (which extends `@parcel/config-rsc`) for React Server Components. Pass optional plugin configuration directly inside the preset object:

```json
{
  "extends": {
    "preset": "@cumulo/parcel-plugin/parcelrc.json",
    "config": {
      "exclude": [".stories.tsx"],
      "breakpoints": {
        "sm": "640px",
        "md": "768px",
        "lg": "1024px"
      },
      "pruneResponsive": true,
      "responsiveSafelist": {
        "breakpoints": [],
        "variants": []
      }
    }
  }
}
```

### Manual configuration

You can also register `@cumulo/parcel-plugin` manually in `.parcelrc` for JS/TS/JSX/TSX sources, the `cumulo-css:*` named pipeline, and (recommended for production builds) the `*.css` optimizer to prune unused responsive recipe rules:

```json
{
  "extends": "@parcel/config-default",
  "transformers": {
    "*.{js,mjs,jsx,ts,tsx}": ["@cumulo/parcel-plugin", "...", "@cumulo/parcel-plugin"],
    "cumulo-css:*": ["@cumulo/parcel-plugin"]
  },
  "optimizers": {
    "*.css": ["@cumulo/parcel-plugin", "..."]
  }
}
```

### Optional `package.json` configuration

If not passed through the preset `config` object, you can configure `include`, `exclude`, `breakpoints`, `pruneResponsive`, or `responsiveSafelist` in `package.json`:

```json
{
  "@cumulo/parcel-plugin": {
    "exclude": [".stories.tsx"],
    "breakpoints": {
      "sm": "640px",
      "md": "768px",
      "lg": "1024px"
    },
    "pruneResponsive": true,
    "responsiveSafelist": {
      "breakpoints": [],
      "variants": []
    }
  }
}
```

## How It Works

Parcel v3 transformers mutate assets in place rather than returning multiple assets. `@cumulo/parcel-plugin` uses a native Rust `parcel-plugin` (`cdylib`) with a named pipeline (`cumulo-css:*`) and a CSS optimizer:

1. **Pass 1a (before `"..."`)**: Fast-filters files in Rust for `@cumulo/css` and `@cumulo/core` style usage. Evaluates style/recipe/theme definitions in a shared pool of persistent Node/Jiti workers and rewrites top-level `style()`, `create()`, `keyframes()`, `recipe()`, and `createTheme()` calls into lightweight `@cumulo/css/runtime` lookups and inlining static `vars.a.b` accesses to their `var(--…)` strings—stripping style definitions, build-time `vars` imports, and the CSS compiler from client bundles. Use static `vars` paths; dynamic indexing such as `vars[intent][step]` cannot be inlined and keeps `vars` in the client bundle while preserving top-of-file directives such as `"use client"`.
2. **Pass 1b (after `"..."`)**: Reuses the cached extraction result to append the `cumulo-css:./<filename>` stylesheet dependency _after_ Parcel's JS transformer has registered all imported modules, ensuring base component stylesheets always precede dependent stylesheets.
3. **Pass 2 (`cumulo-css:*` asset)**: Reuses the cached extraction result, registers imported local dependencies with Parcel for cache invalidation, and converts the asset in place to `css` so Parcel's built-in CSS pipeline bundles and optimizes it.
4. **CSS Optimizer (`*.css`, production builds)**: Inspects the final Parcel `BundleGraph` to map emitted responsive `.rv-*` classes against responsive variant usage across the project (including Server Components, Client Components, and compiled MDX), stripping unused responsive rules and empty `@media`/`@container`/`@layer` wrappers before Parcel's CSS minifier runs.

Works cleanly across standard browser builds and Parcel v3 React Server Components (RSC) builds (both Server Components and `"use client"` components).

## License

MIT

# @cumulo/unplugin

Universal build plugin for Cumulo CSS with support for Vite, Webpack, Next.js, Rollup, and esbuild.

Cumulo is a zero-runtime CSS system: styles written in `@cumulo/core` and `@cumulo/css` generate scoped atomic classes, but the CSS declarations are extracted ahead-of-time at build time. **A bundler plugin is mandatory for `@cumulo/core` and `@cumulo/css` to emit static CSS.**

## Installation

```bash
pnpm add -D @cumulo/unplugin
# or
npm install -D @cumulo/unplugin
# or
yarn add -D @cumulo/unplugin
```

## Bundler Integration

### Vite

```ts
import { cumulo } from '@cumulo/unplugin/vite';
import react from '@vitejs/plugin-react';
// vite.config.ts
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), cumulo()],
});
```

### Next.js

Cumulo supports Next.js with both **Turbopack** (default in Next.js 16+) and **Webpack**, across App Router and Pages Router.

#### Option A: PostCSS (Recommended for Turbopack & Webpack)

Because Turbopack executes CSS transforms via PostCSS rather than Webpack plugins, use `@cumulo/unplugin/postcss`. This requires **zero** changes to `next.config.mjs` and works identically under Turbopack and Webpack.

1. **Configure PostCSS** in `postcss.config.mjs`:

```js
// postcss.config.mjs
export default {
  plugins: {
    '@cumulo/unplugin/postcss': {},
  },
};
```

2. **Import `@cumulo/core/theme.css` and add `@cumulo;`** to your global stylesheet (`app/globals.css` for App Router, or `styles/globals.css` for Pages Router):

```css
/* app/globals.css or styles/globals.css */
@import '@cumulo/core/theme.css';
@cumulo;
```

`@cumulo/core/theme.css` provides the CSS reset and default theme variables. `@cumulo;` marks where PostCSS injects extracted component styles. If you maintain a custom stylesheet with your own CSS variables, import your custom stylesheet instead.

#### Option B: Webpack via `withCumulo`

If you are using Next.js with Webpack (`next build --webpack` or Next.js 14/15) and prefer not to use PostCSS, wrap your `next.config.mjs` with `withCumulo` from `@cumulo/unplugin/next`:

```js
// next.config.mjs
import { withCumulo } from '@cumulo/unplugin/next';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Your Next.js config options
};

export default withCumulo(nextConfig);
```

### Webpack

```js
// webpack.config.js
const { cumulo } = require('@cumulo/unplugin/webpack');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

module.exports = {
  module: {
    rules: [
      {
        test: /\.css$/,
        use: [MiniCssExtractPlugin.loader, 'css-loader'],
      },
    ],
  },
  plugins: [
    cumulo(),
    new MiniCssExtractPlugin({
      filename: '[name].css',
    }),
  ],
};
```

### Rollup

```js
// rollup.config.js
import { cumulo } from '@cumulo/unplugin/rollup';

export default {
  plugins: [cumulo()],
};
```

### esbuild

```js
import { cumulo } from '@cumulo/unplugin/esbuild';
// build.js
import * as esbuild from 'esbuild';

await esbuild.build({
  entryPoints: ['src/index.tsx'],
  bundle: true,
  outdir: 'dist',
  plugins: [cumulo()],
});
```

### Universal Unplugin

You can also import the core unplugin directly:

```ts
import { cumulo, unplugin } from '@cumulo/unplugin';
```

## Plugin Options

```ts
cumulo({
  include: ['./src/**/*.{ts,tsx}'],
  exclude: ['**/*.stories.{ts,tsx}'],
  theme: {
    css: './src/styles.css',
    out: './src/vars.ts',
    includeCustomVars: true,
  },
  breakpoints: {
    sm: '640px',
    md: '768px',
    lg: '1024px',
    cardWide: '@container card (min-width: 520px)',
  },
  pruneResponsive: true,
  responsiveSafelist: {
    breakpoints: [],
    variants: [],
  },
});
```

- `include`: `(string | RegExp)[]` — Custom file patterns to process.
- `exclude`: `(string | RegExp)[]` — File patterns to exclude.
- `virtualModuleId`: `string` — Custom virtual CSS module identifier (default: `'.cumulo.css'`).
- `onExtractionError`: `'error' | 'warn'` — Controls whether extraction errors fail the build (default `'error'` in production, `'warn'` in dev/watch).
- `theme`: `{ css: string; out: string; includeCustomVars?: boolean; baseCss?: string }` — Auto-regenerates a standalone `vars.ts` contract on build/watch and derives `--theme-breakpoint-*` queries when `breakpoints` is omitted.
- `breakpoints`: `BreakpointMap` — Ordered global breakpoint map (`'768px'`, `@media ...`, or `@container ...`) registered before evaluating recipes.
- `pruneResponsive`: `boolean` — Prunes provably unused responsive `.rv-*` CSS rules and empty at-rule blocks in production builds (default: `true`, skipped in dev/HMR).
- `responsiveSafelist`: `{ breakpoints?: string[]; variants?: string[] }` — Preserves responsive rules for dynamically constructed responsive props.

## Exports

Every bundler entrypoint (`/vite`, `/webpack`, `/next`, `/postcss`, `/rollup`, `/esbuild`) exports:

- `cumulo` (named export)
- `default` (default export)

## License

MIT

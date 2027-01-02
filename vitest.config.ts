import path from 'path';
import { fileURLToPath } from 'url';

import { defineConfig } from 'vitest/config';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'fixtures',
          include: ['packages/fixtures/test/bundlers/**/*.test.{ts,tsx}'],
          environment: 'node',
          globals: true,
          benchmark: { include: [] },
        },
      },
      {
        test: {
          name: 'core',
          include: ['packages/core/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          globals: true,
          benchmark: { include: [] },
        },
      },
      {
        test: {
          name: 'media',
          include: ['packages/media/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          globals: true,
          benchmark: { include: [] },
        },
      },
      {
        test: {
          name: 'css',
          include: ['packages/css/**/*.test.{ts,tsx}'],
          environment: 'node',
          globals: true,
          benchmark: { include: [] },
        },
      },
      {
        test: {
          name: 'unplugin',
          include: ['packages/unplugin/**/*.test.{ts,tsx}'],
          environment: 'node',
          globals: true,
          benchmark: { include: [] },
        },
      },
      {
        test: {
          name: 'parcel-plugin',
          include: ['packages/parcel-plugin/**/*.test.{ts,tsx}'],
          environment: 'node',
          globals: true,
          benchmark: { include: [] },
        },
      },
      {
        test: {
          name: 'oxlint-plugin',
          include: ['packages/oxlint-plugin/**/*.test.{ts,tsx}'],
          environment: 'node',
          globals: true,
          benchmark: { include: [] },
        },
      },
      {
        test: {
          name: 'docs',
          include: ['apps/docs/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          globals: true,
          benchmark: { include: [] },
        },
      },
      {
        test: {
          name: 'scripts',
          include: ['scripts/**/*.test.{ts,tsx}'],
          environment: 'node',
          globals: true,
          benchmark: { include: [] },
        },
      },
      {
        test: {
          name: 'benchmarks',
          include: [],
          environment: 'node',
          benchmark: {
            include: ['packages/**/*.bench.{ts,tsx}'],
            suppressExportGetterWarnings: true,
          },
        },
      },
    ],
  },
  resolve: {
    alias: [
      {
        find: /^@cumulo\/css\/runtime$/,
        replacement: path.resolve(__dirname, './packages/css/src/runtime.ts'),
      },
      {
        find: /^@cumulo\/css\/inject$/,
        replacement: path.resolve(__dirname, './packages/css/src/inject.ts'),
      },
      {
        find: /^@cumulo\/css$/,
        replacement: path.resolve(__dirname, './packages/css/src/index.ts'),
      },
      {
        find: /^@cumulo\/core$/,
        replacement: path.resolve(__dirname, './packages/core/src/index.ts'),
      },
      {
        find: /^@cumulo\/core\/(.+)$/,
        replacement: path.resolve(__dirname, './packages/core/src/$1'),
      },
      {
        find: /^@cumulo\/media$/,
        replacement: path.resolve(__dirname, './packages/media/src/index.ts'),
      },
      {
        find: /^@cumulo\/media\/(.+)$/,
        replacement: path.resolve(__dirname, './packages/media/src/$1'),
      },
    ],
  },
});

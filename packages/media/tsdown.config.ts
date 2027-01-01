import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/icons.tsx',
    'src/engine/*.ts',
    'src/waveform/*.ts',
    'src/utils/*.ts',
    'src/components/*.tsx',
    '!src/**/*.test.*',
  ],
  format: ['esm'],
  dts: true,
  clean: !process.argv.includes('--watch'),
  exports: false,
  target: 'es2022',
  unbundle: true,
});

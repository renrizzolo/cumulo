import { createRequire } from 'node:module';

import { createMdxLanguagePlugin } from '@mdx-js/language-service';
import { runTsc } from '@volar/typescript/lib/quickstart/runTsc.js';

const require = createRequire(import.meta.url);
const tscPath = require.resolve('typescript/lib/tsc');

runTsc(tscPath, ['.mdx'], () => [createMdxLanguagePlugin([], [], true)]);

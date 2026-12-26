import { serializeProperties } from './create.js';
import { hash } from './hash.js';
import { attachMeta } from './meta.js';
import { runtimeKeyframes } from './runtime.js';
import { sheet } from './sheet.js';
import type { StyleProperties } from './types.js';

export type KeyframeSteps = {
  [step: string]: StyleProperties;
};

export interface KeyframeAnimation {
  name: string;
  /** Compiled `@keyframes` CSS; omitted in `@cumulo/css/runtime` lookups. */
  css?: string;
  toString(): string;
}

/**
 * Creates type-safe CSS @keyframes animation.
 */
export function keyframes(steps: KeyframeSteps, prefix = 'k'): KeyframeAnimation {
  const stepEntries: string[] = [];

  for (const [step, props] of Object.entries(steps)) {
    stepEntries.push(`${step}{${serializeProperties(props)}}`);
  }

  const stepsBody = stepEntries.join('');
  const name = `${prefix}-${hash(stepsBody)}`;
  const css = `@keyframes ${name}{${stepsBody}}`;

  sheet.insertRule(css);

  return attachMeta(Object.assign(runtimeKeyframes(name), { css }), { kind: 'keyframes', name });
}

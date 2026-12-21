import type { RuleTester } from 'oxlint/plugins-dev';

type Rule = Parameters<RuleTester['run']>[1];

export declare const cumuloInternalPlugin: {
  meta: { name: 'cumulo-internal' };
  rules: {
    'no-raw-css-color': Rule;
    'no-zero-variant-recipe': Rule;
    'no-hook-type-arg': Rule;
    'require-display-name': Rule;
    'no-tight-text-stack-gap': Rule;
    'no-class-name-assertion': Rule;
    'no-is-type-guard': Rule;
    'max-style-rules': Rule;
  };
};

export default cumuloInternalPlugin;

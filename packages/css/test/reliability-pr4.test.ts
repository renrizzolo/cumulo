// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  compileResponsiveStyleRule,
  compileStyleRule,
  createGlobalStyles,
  createGlobalTheme,
  createThemeContract,
  defineBreakpoints,
  getSheetCss,
  keyframes,
  recipe,
  resetSheet,
  style,
} from '../src/index.js';
import { runtimeRecipe } from '../src/runtime.js';

beforeEach(() => {
  resetSheet();
});

describe('CSS engine reliability', () => {
  it('formats numeric dimensions as px in keyframes() while keeping unitless and custom properties unitless', () => {
    const anim = keyframes({
      from: { opacity: 0, height: 10, '--step': 1 },
      to: { opacity: 1, height: ['100vh', '100dvh'], zIndex: 5, '--step': 2 },
    });

    expect(anim.css).toContain('opacity:0;');
    expect(anim.css).toContain('height:10px;');
    expect(anim.css).toContain('--step:1;');
    expect(anim.css).toContain('opacity:1;');
    expect(anim.css).toContain('height:100vh;height:100dvh;');
    expect(anim.css).toContain('z-index:5;');
    expect(anim.css).toContain('--step:2;');
  });

  it('emits ordered CSS fallback declarations for array property values', () => {
    const s = style({
      height: ['100vh', '100dvh'],
      display: ['-webkit-box', 'flex'],
    });

    expect(s.css).toContain('height:100vh;height:100dvh;');
    expect(s.css).toContain('display:-webkit-box;display:flex;');
  });

  it('preserves distinct hashes for order-sensitive shorthand/longhand rules while deduplicating identical rules', () => {
    const shorthandFirst = style({ padding: '12px', paddingTop: '24px' });
    const longhandFirst = style({ paddingTop: '24px', padding: '12px' });
    expect(shorthandFirst.className).not.toBe(longhandFirst.className);

    const first = compileResponsiveStyleRule(
      { padding: '12px', display: 'flex' },
      {
        conditionKey: 'md',
        atRule: '@media (min-width: 768px)',
        layer: 'components',
        variantName: 'layout',
        optionName: 'a',
      },
    );
    const second = compileResponsiveStyleRule(
      { padding: '12px', display: 'flex' },
      {
        conditionKey: 'md',
        atRule: '@media (min-width: 768px)',
        layer: 'components',
        variantName: 'layout',
        optionName: 'b',
      },
    );

    expect(first).toBe(second);
    expect(getSheetCss()).toContain('@layer responsive.bp-md{');
  });

  it('expands comma-separated parent selectors for nested pseudos and child selectors', () => {
    const { cssRules } = compileStyleRule(
      {
        selectors: {
          '&:hover, &:focus': {
            '::after': { content: '""' },
            selectors: {
              '& > span': { color: 'blue' },
            },
          },
        },
      },
      'btn',
    );
    const joined = cssRules.join('\n');
    expect(joined).toContain('.btn:hover::after, .btn:focus::after{content:"";}');
    expect(joined).toContain('.btn:hover > span, .btn:focus > span{color:blue;}');
  });

  it('keeps responsive rules unlayered when the recipe itself is unlayered', () => {
    compileResponsiveStyleRule(
      { gap: '8px' },
      {
        conditionKey: 'sm',
        atRule: '@media (min-width: 640px)',
        variantName: 'gap',
        optionName: 'sm',
      },
    );

    const css = getSheetCss();
    expect(css).not.toContain('@layer responsive.');
    expect(css).toContain('@media (min-width: 640px){');
  });

  it('compiles recursive nested pseudo-classes, selectors, and at-rules', () => {
    const { cssRules } = compileStyleRule(
      {
        color: 'black',
        ':checked': { color: 'blue' },
        '::selection': { backgroundColor: 'yellow' },
        '@media': {
          '(hover: hover)': {
            color: 'red',
            ':hover': { color: 'green' },
            '@supports': {
              '(selector(:has(*)))': {
                selectors: {
                  '& > span': { opacity: 0.5 },
                },
              },
            },
          },
        },
      },
      'nested-box',
    );

    const joined = cssRules.join('\n');
    expect(joined).toContain('.nested-box:checked{color:blue;}');
    expect(joined).toContain('.nested-box::selection{background-color:yellow;}');
    expect(joined).toContain('@media (hover: hover){.nested-box{color:red;}}');
    expect(joined).toContain('@media (hover: hover){.nested-box:hover{color:green;}}');
    expect(joined).toContain(
      '@media (hover: hover){@supports (selector(:has(*))){.nested-box > span{opacity:0.5;}}}',
    );
  });

  it('warns once in dev mode when inline @media string keys are passed directly', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const invalidRule = { '@media (min-width: 900px)': { color: 'red' } };
    compileStyleRule(invalidRule, 'warn-test');
    compileStyleRule(invalidRule, 'warn-test-2');

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0]?.[0]).toContain('@media (min-width: 900px)');
    warnSpy.mockRestore();
  });

  it('throws loudly when recipe({ extend }) receives a rewritten runtime recipe', () => {
    const rewrittenParent = runtimeRecipe({
      variants: { size: { sm: 'p-sm' } },
    });

    expect(() =>
      recipe({
        extend: rewrittenParent,
        variants: { tone: { info: { color: 'blue' } } },
      }),
    ).toThrow(/rewritten to a runtime lookup/);
  });

  it('union-merges parent and child breakpoints and responsiveVariants', () => {
    const parent = recipe({
      breakpoints: defineBreakpoints({ sm: '640px' }),
      variants: {
        gap: { sm: { gap: '4px' }, md: { gap: '8px' } },
        dir: { row: { flexDirection: 'row' }, col: { flexDirection: 'column' } },
      },
      responsiveVariants: { gap: ['sm'] },
    });

    const child = recipe({
      extend: parent,
      breakpoints: defineBreakpoints({ lg: '1024px' }),
      responsiveVariants: { gap: ['lg'], dir: true },
    });

    expect(child.classNames.responsive?.gap?.sm?.md).toBeDefined();
    expect(child.classNames.responsive?.gap?.lg?.md).toBeDefined();
    expect(child.classNames.responsive?.dir?.sm?.row).toBeDefined();
    expect(child.classNames.responsive?.dir?.lg?.row).toBeDefined();
  });

  it('supports StyleProperties and optional layer in createGlobalStyles and createGlobalTheme', () => {
    const globalRes = createGlobalStyles(
      ':root',
      {
        boxSizing: 'border-box',
        scrollPaddingTop: 64,
        '--brand': 'rebeccapurple',
        '--cols': 12,
      },
      { layer: 'base' },
    );

    expect(globalRes.css).toBe(
      '@layer base{:root{box-sizing:border-box;scroll-padding-top:64px;--brand:rebeccapurple;--cols:12;}}',
    );
    expect(globalRes.vars).toEqual({ '--brand': 'rebeccapurple', '--cols': '12' });

    const contract = createThemeContract({ bg: null }, 't');
    const themeRes = createGlobalTheme(
      '[data-brand="acme"]',
      contract,
      { bg: '#fff' },
      { layer: 'base' },
    );
    expect(themeRes.css).toBe('@layer base{[data-brand="acme"]{--t-bg:#fff;}}');
  });
});

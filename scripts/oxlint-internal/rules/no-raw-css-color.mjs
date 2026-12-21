import {
  createCumuloCssImports,
  insideRewritableStyleCall,
  recordCumuloCssImport,
} from '../ast.mjs';

const HEX_COLOR_PATTERN =
  /(?:^|[\s,:(/])(#[0-9a-fA-F]{3,4}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8})(?=$|[\s,;)/])/g;
const COLOR_FN_PATTERN = /\b(rgba?|hsla?|hwb|oklch|oklab|lch|lab|color)\s*\(/gi;

function parseAllowedColors(options) {
  const first = options[0];
  if (typeof first !== 'object' || first === null || Array.isArray(first)) {
    return [];
  }
  if (!Array.isArray(first.allow)) {
    return [];
  }
  return first.allow
    .filter((item) => typeof item === 'string' && item.length > 0)
    .map((item) => item.toLowerCase());
}

function allowedColor(value, allowed) {
  const lower = value.toLowerCase();
  for (const entry of allowed) {
    if (lower === entry) {
      return true;
    }
    if ((entry.endsWith('(') || entry.endsWith('-')) && lower.startsWith(entry)) {
      return true;
    }
  }
  return false;
}

function findDisallowedColor(text, allowed) {
  if (text.includes('data:image/')) {
    return undefined;
  }

  HEX_COLOR_PATTERN.lastIndex = 0;
  let hexMatch = HEX_COLOR_PATTERN.exec(text);
  while (hexMatch !== null) {
    const color = hexMatch[1];
    if (color && !allowedColor(color, allowed)) {
      return color;
    }
    hexMatch = HEX_COLOR_PATTERN.exec(text);
  }

  COLOR_FN_PATTERN.lastIndex = 0;
  let fnMatch = COLOR_FN_PATTERN.exec(text);
  while (fnMatch !== null) {
    const fnName = fnMatch[1];
    if (fnName && !allowedColor(`${fnName.toLowerCase()}(`, allowed)) {
      return `${fnName}(...)`;
    }
    fnMatch = COLOR_FN_PATTERN.exec(text);
  }

  return undefined;
}

function objectPropertyKey(node) {
  const parent = node.parent;
  return parent !== null && parent.type === 'Property' && parent.key === node;
}

export const noRawCssColorRule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow raw hex, rgb(), hsl(), and oklch() color literals inside `@cumulo/css` style definitions; use `vars.*` design tokens instead.',
      recommended: true,
    },
    schema: [
      {
        type: 'object',
        properties: {
          allow: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      rawCssColor:
        'Replace raw color "{{color}}" with a theme contract token (`vars.*`) so themes and light/dark modes stay consistent.',
    },
  },
  createOnce(context) {
    let cssImports;
    let allowed;

    const checkText = (node, text) => {
      if (objectPropertyKey(node)) {
        return;
      }
      const disallowed = findDisallowedColor(text, allowed);
      if (!disallowed || !insideRewritableStyleCall(node, cssImports)) {
        return;
      }
      context.report({ node, messageId: 'rawCssColor', data: { color: disallowed } });
    };

    return {
      before() {
        cssImports = createCumuloCssImports();
        allowed = parseAllowedColors(context.options);
      },
      ImportDeclaration(node) {
        recordCumuloCssImport(node, cssImports);
      },
      Literal(node) {
        if (typeof node.value !== 'string') {
          return;
        }
        if (!node.value.includes('#') && !node.value.includes('(')) {
          return;
        }
        checkText(node, node.value);
      },
      TemplateLiteral(node) {
        if (objectPropertyKey(node)) {
          return;
        }
        const texts = node.quasis.map((quasi) => quasi.value.cooked ?? quasi.value.raw);
        if (texts.some((text) => text.includes('data:image/'))) {
          return;
        }
        for (const text of texts) {
          if (!text.includes('#') && !text.includes('(')) {
            continue;
          }
          const disallowed = findDisallowedColor(text, allowed);
          if (disallowed && insideRewritableStyleCall(node, cssImports)) {
            context.report({ node, messageId: 'rawCssColor', data: { color: disallowed } });
            return;
          }
        }
      },
    };
  },
};

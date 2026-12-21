const TIGHT_GAPS = new Set(['2xs', 'xs']);
const TEXT_PRIMITIVES = new Set(['Text', 'Heading', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

function getJsxElementName(name) {
  return name.type === 'JSXIdentifier' ? name.name : undefined;
}

function getStaticStringAttr(attributes, attrName) {
  for (const attr of attributes) {
    if (attr.type !== 'JSXAttribute' || attr.name.type !== 'JSXIdentifier') {
      continue;
    }
    if (attr.name.name !== attrName || !attr.value) {
      continue;
    }
    if (attr.value.type === 'Literal' && typeof attr.value.value === 'string') {
      return attr.value.value;
    }
    if (
      attr.value.type === 'JSXExpressionContainer' &&
      attr.value.expression.type === 'Literal' &&
      typeof attr.value.expression.value === 'string'
    ) {
      return attr.value.expression.value;
    }
  }
  return undefined;
}

function getTightGap(attributes) {
  for (const attr of attributes) {
    if (attr.type !== 'JSXAttribute' || attr.name.type !== 'JSXIdentifier') {
      continue;
    }
    if (attr.name.name !== 'gap' || !attr.value) {
      continue;
    }
    if (
      attr.value.type === 'Literal' &&
      typeof attr.value.value === 'string' &&
      TIGHT_GAPS.has(attr.value.value)
    ) {
      return attr.value.value;
    }
    if (attr.value.type === 'JSXExpressionContainer') {
      const expr = attr.value.expression;
      if (expr.type === 'Literal' && typeof expr.value === 'string' && TIGHT_GAPS.has(expr.value)) {
        return expr.value;
      }
      if (expr.type === 'ObjectExpression') {
        for (const prop of expr.properties) {
          if (
            prop.type === 'Property' &&
            prop.value.type === 'Literal' &&
            typeof prop.value.value === 'string' &&
            TIGHT_GAPS.has(prop.value.value)
          ) {
            return prop.value.value;
          }
        }
      }
    }
  }
  return undefined;
}

function hasStackedTextChildren(children) {
  let count = 0;
  for (const child of children) {
    if (child.type !== 'JSXElement') {
      continue;
    }
    const name = getJsxElementName(child.openingElement.name);
    if (name !== undefined && TEXT_PRIMITIVES.has(name)) {
      count += 1;
      if (count >= 2) {
        return true;
      }
    }
  }
  return false;
}

export const noTightTextStackGapRule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow `gap="2xs"` or `gap="xs"` on vertical `<VStack>` / `<Stack direction="column">` containers that stack multiple typography elements.',
      recommended: true,
    },
    schema: [],
    messages: {
      tightTextGap:
        'Use at least `gap="sm"` (instead of `gap="{{gap}}"`) when stacking `<Text>` or `<Heading>` elements vertically so Cumulo\'s `text-box-trim` typography does not collide.',
    },
  },
  createOnce(context) {
    return {
      JSXElement(node) {
        const opening = node.openingElement;
        const name = getJsxElementName(opening.name);
        if (name !== 'VStack' && name !== 'Stack') {
          return;
        }
        if (name === 'Stack' && getStaticStringAttr(opening.attributes, 'direction') !== 'column') {
          return;
        }
        const gap = getTightGap(opening.attributes);
        if (!gap) {
          return;
        }
        if (hasStackedTextChildren(node.children)) {
          context.report({
            node: opening,
            messageId: 'tightTextGap',
            data: { gap },
          });
        }
      },
    };
  },
};

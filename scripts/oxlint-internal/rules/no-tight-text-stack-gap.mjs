const TIGHT_GAPS = new Set(['3xs', '2xs', 'xs']);
const VERTICAL_DIRECTIONS = new Set(['column', 'column-reverse']);
const HORIZONTAL_DIRECTIONS = new Set(['row', 'row-reverse']);
const TEXT_PRIMITIVES = new Set(['Text', 'Heading', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

function getJsxElementName(name) {
  return name.type === 'JSXIdentifier' ? name.name : undefined;
}

function getObjectPropKey(prop) {
  if (!prop.computed && prop.key.type === 'Identifier') {
    return prop.key.name;
  }
  if (prop.key.type === 'Literal' && typeof prop.key.value === 'string') {
    return prop.key.value;
  }
  return undefined;
}

function getStaticStringValue(attrValue) {
  if (attrValue.type === 'Literal' && typeof attrValue.value === 'string') {
    return attrValue.value;
  }
  if (
    attrValue.type === 'JSXExpressionContainer' &&
    attrValue.expression.type === 'Literal' &&
    typeof attrValue.expression.value === 'string'
  ) {
    return attrValue.expression.value;
  }
  return undefined;
}

function findJsxAttr(attributes, attrName) {
  for (const attr of attributes) {
    if (
      attr.type === 'JSXAttribute' &&
      attr.name.type === 'JSXIdentifier' &&
      attr.name.name === attrName
    ) {
      return attr;
    }
  }
  return undefined;
}

function getDirectionInfo(attributes, defaultDirection) {
  const attr = findJsxAttr(attributes, 'direction');
  if (!attr || !attr.value) {
    return { kind: 'scalar', value: defaultDirection };
  }
  const str = getStaticStringValue(attr.value);
  if (str !== undefined) {
    return { kind: 'scalar', value: str };
  }
  if (
    attr.value.type === 'JSXExpressionContainer' &&
    attr.value.expression.type === 'ObjectExpression'
  ) {
    const values = new Map();
    let hasSpread = false;
    for (const prop of attr.value.expression.properties) {
      if (prop.type === 'SpreadElement') {
        hasSpread = true;
        continue;
      }
      const key = getObjectPropKey(prop);
      if (
        key !== undefined &&
        prop.value.type === 'Literal' &&
        typeof prop.value.value === 'string'
      ) {
        values.set(key, prop.value.value);
      }
    }
    if (!hasSpread && !values.has('initial')) {
      values.set('initial', defaultDirection);
    }
    return { kind: 'responsive', values };
  }
  return { kind: 'dynamic' };
}

function getTightGapEntries(attributes) {
  const attr = findJsxAttr(attributes, 'gap');
  if (!attr || !attr.value) {
    return [];
  }
  const str = getStaticStringValue(attr.value);
  if (str !== undefined) {
    return TIGHT_GAPS.has(str) ? [{ breakpoint: null, gap: str }] : [];
  }
  if (
    attr.value.type === 'JSXExpressionContainer' &&
    attr.value.expression.type === 'ObjectExpression'
  ) {
    const entries = [];
    for (const prop of attr.value.expression.properties) {
      if (
        prop.type === 'Property' &&
        prop.value.type === 'Literal' &&
        typeof prop.value.value === 'string' &&
        TIGHT_GAPS.has(prop.value.value)
      ) {
        entries.push({ breakpoint: getObjectPropKey(prop) ?? null, gap: prop.value.value });
      }
    }
    return entries;
  }
  return [];
}

function findVerticalTightGap(directionInfo, tightGaps) {
  if (directionInfo.kind === 'scalar') {
    return VERTICAL_DIRECTIONS.has(directionInfo.value) ? tightGaps[0]?.gap : undefined;
  }
  if (directionInfo.kind !== 'responsive') {
    return undefined;
  }
  const initialDir = directionInfo.values.get('initial');
  let anyVertical = false;
  for (const dir of directionInfo.values.values()) {
    if (VERTICAL_DIRECTIONS.has(dir)) {
      anyVertical = true;
      break;
    }
  }
  for (const entry of tightGaps) {
    if (entry.breakpoint === null) {
      if (anyVertical) {
        return entry.gap;
      }
      continue;
    }
    const dirAtBp = directionInfo.values.get(entry.breakpoint);
    if (dirAtBp !== undefined) {
      if (VERTICAL_DIRECTIONS.has(dirAtBp)) {
        return entry.gap;
      }
      if (HORIZONTAL_DIRECTIONS.has(dirAtBp)) {
        continue;
      }
    }
    if (initialDir !== undefined && VERTICAL_DIRECTIONS.has(initialDir)) {
      return entry.gap;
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
        'Disallow `gap="3xs"`, `gap="2xs"`, or `gap="xs"` on vertical `<VStack>` / `<Stack>` / `<HStack direction="column">` containers that stack multiple typography elements.',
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
        if (name !== 'VStack' && name !== 'Stack' && name !== 'HStack') {
          return;
        }
        const defaultDirection = name === 'HStack' ? 'row' : 'column';
        const directionInfo = getDirectionInfo(opening.attributes, defaultDirection);
        if (directionInfo.kind === 'dynamic') {
          return;
        }
        const tightGaps = getTightGapEntries(opening.attributes);
        if (tightGaps.length === 0) {
          return;
        }
        const gap = findVerticalTightGap(directionInfo, tightGaps);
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

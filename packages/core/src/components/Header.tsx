import React from 'react';

import type { ElementProps } from '../ElementProps.js';
import { Heading, HeadingVariants, type HeadingLevel } from './Heading.js';
import { VStack, HStack, type StackVariants } from './Stack.js';
import { Text, type TextVariants } from './Text.js';

export interface HeaderProps extends Omit<ElementProps<HTMLDivElement>, 'title'> {
  /** Primary heading text or custom node. */
  title?: React.ReactNode;
  /** Secondary descriptive subtitle or custom node. */
  description?: React.ReactNode;
  /**
   * Semantic heading tag used when `title` is a string.
   * @default 'h4'
   */
  headingAs?: HeadingLevel;
  /** Font size scale for the heading when `title` is a string. */
  size?: HeadingVariants['size'];
  /** Typography size scale for string `description` content. */
  descriptionSize?: TextVariants['size'];
  /**
   * Vertical spacing between `title`, `description`, and `children`.
   * @default 'sm'
   */
  gap?: StackVariants['gap'];
  /**
   * Cross-axis alignment of header text content.
   * @default 'start'
   */
  align?: StackVariants['align'];
  /** Optional trailing action controls (buttons, links, etc.). */
  actions?: React.ReactNode;
  /** Optional custom content rendered below the title/description. */
  children?: React.ReactNode;
}

export function Header({
  title,
  description,
  headingAs = 'h4',
  gap = 'sm',
  align = 'start',
  size,
  descriptionSize,
  actions,
  children,
  className,
  ref,
  ...props
}: HeaderProps): React.JSX.Element {
  const content = (
    <VStack gap={gap} align={align} className={className} ref={ref} {...props}>
      {title &&
        (typeof title === 'string' ? (
          <Heading size={size} as={headingAs}>
            {title}
          </Heading>
        ) : (
          title
        ))}
      {description &&
        (typeof description === 'string' ? (
          <Text type="label" size={descriptionSize} color="subtle">
            {description}
          </Text>
        ) : (
          description
        ))}
      {children}
    </VStack>
  );

  if (actions) {
    return (
      <HStack justify="between" align="center" wrap="wrap" gap="sm">
        {content}
        {actions}
      </HStack>
    );
  }

  return content;
}

Header.displayName = 'Header';

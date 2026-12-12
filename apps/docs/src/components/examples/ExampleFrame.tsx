import { recipe, cx } from '@cumulo/css';
import React from 'react';

const exampleFrameRecipe = recipe(
  {
    layer: 'components',
    base: { width: '100%' },
    variants: {
      height: {
        md: { height: '340px' },
        lg: { height: '380px' },
        xl: { height: '520px' },
      },
    },
    defaultVariants: { height: 'md' },
  },
  'example-frame',
);

interface ExampleFrameProps {
  /** Fixed viewport height for the embedded `AppFrame` (`height='full'`). */
  height?: 'md' | 'lg' | 'xl';
  children?: React.ReactNode;
}

/** Fixed-size host for docs examples that render an `AppFrame.Root height='full'`. */
export function ExampleFrame({ height, children }: ExampleFrameProps): React.JSX.Element {
  return <div className={cx(exampleFrameRecipe({ height }))}>{children}</div>;
}

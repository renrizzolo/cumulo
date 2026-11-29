import { style } from '@cumulo/css';
import React from 'react';

import { Code } from '../../../core/src/components/Code.js';
import { Text } from '../../../core/src/components/Text.js';

const narrowContainerStyle = style(
  {
    width: '220px',
  },
  'code-narrow-container',
);

export function CodeDisplayFixture(): React.JSX.Element {
  return (
    <div data-testid="code-narrow-container" className={narrowContainerStyle.className}>
      <Text>
        Default code:{' '}
        <Code data-testid="code-default">
          @cumulo/unplugin/vite --extract-css --inline-static-vars
        </Code>
      </Text>
      <Text>
        Inline code:{' '}
        <Code data-testid="code-inline" display="inline">
          @cumulo/unplugin/vite --extract-css --inline-static-vars
        </Code>
      </Text>
    </div>
  );
}

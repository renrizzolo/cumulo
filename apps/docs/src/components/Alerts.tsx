import * as Alert from '@cumulo/core/components/Alert';
import { Code } from '@cumulo/core/components/Code';

import { Link } from './Link';

export const BundlerAlert = () => {
  return (
    <Alert.Root intent="warning">
      <Alert.Icon />
      <Alert.Content>
        <Alert.Title>Bundler plugin</Alert.Title>
        <Alert.Description>
          Cumulo components and styles rely on compile-time static CSS extraction. Both{' '}
          <Code>@cumulo/core</Code> and <Code>@cumulo/css</Code> <strong>will not work</strong>{' '}
          without a bundler plugin. See <Link href="/css">CSS</Link> for setup instructions.
        </Alert.Description>
      </Alert.Content>
    </Alert.Root>
  );
};

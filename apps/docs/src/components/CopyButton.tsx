'use client';

import { Button } from '@cumulo/core/components/Button';
import { Icon } from '@cumulo/core/components/Icon';
import React, { useState, useCallback } from 'react';

export interface CopyButtonProps {
  text: string;
  className?: string;
}

export function CopyButton({ text, className }: CopyButtonProps): React.JSX.Element {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback
    }
  }, [text]);

  return (
    <Button
      size="xs"
      variant="secondary"
      icon={<Icon name={copied ? 'check' : 'copy'} />}
      onClick={handleCopy}
      aria-label="Copy code snippet"
      className={className}
    >
      {copied ? 'Copied!' : 'Copy'}
    </Button>
  );
}

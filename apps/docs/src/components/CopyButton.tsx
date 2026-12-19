'use client';

import { Button } from '@cumulo/core/components/Button';
import { Icon } from '@cumulo/core/components/Icon';
import { vars } from '@cumulo/core/contract';
import { recipe, style } from '@cumulo/css';
import React, { useCallback, useEffect, useRef, useState } from 'react';

const iconStackStyle = style(
  {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '1em',
    height: '1em',
  },
  'copy-button-icon-stack',
);

const iconLayerRecipe = recipe(
  {
    base: {
      position: 'absolute',
      inset: 0,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      transition: `opacity ${vars.duration.fast} ${vars.ease.default}, transform ${vars.duration.fast} ${vars.ease.default}, filter ${vars.duration.fast} ${vars.ease.default}`,
      '@media': {
        '(prefers-reduced-motion: reduce)': {
          transition: 'none',
        },
      },
    },
    variants: {
      visible: {
        true: {
          opacity: 1,
          transform: 'scale(1)',
          filter: 'blur(0px)',
        },
        false: {
          opacity: 0,
          transform: 'scale(0.25)',
          filter: 'blur(4px)',
          pointerEvents: 'none',
        },
      },
    },
    defaultVariants: {
      visible: false,
    },
  },
  'copy-button-icon-layer',
);

export interface CopyButtonProps {
  text: string;
  className?: string;
}

export function CopyButton({ text, className }: CopyButtonProps): React.JSX.Element {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    return () => {
      if (timerRef.current !== undefined) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timerRef.current !== undefined) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        timerRef.current = undefined;
        setCopied(false);
      }, 2000);
    } catch {
      // Clipboard fallback
    }
  }, [text]);

  return (
    <Button
      size="xs"
      variant="secondary"
      icon={
        <span aria-hidden="true" className={iconStackStyle.className}>
          <span className={iconLayerRecipe({ visible: !copied })}>
            <Icon name="copy" />
          </span>
          <span className={iconLayerRecipe({ visible: copied })}>
            <Icon name="check" />
          </span>
        </span>
      }
      onClick={handleCopy}
      aria-label={copied ? 'Copied code snippet' : 'Copy code snippet'}
      className={className}
    >
      {copied ? 'Copied' : 'Copy'}
    </Button>
  );
}

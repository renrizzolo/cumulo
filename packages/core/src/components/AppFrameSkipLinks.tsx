'use client';

import { style } from '@cumulo/css';
import React, { useSyncExternalStore } from 'react';

import { vars } from '../contract.js';
import type { SkipLinksStore } from '../hooks/useAppFrame.js';
import { focusRingStyles } from '../intents.js';

const skipLinksNavStyle = style(
  {
    position: 'fixed',
    top: vars.spacing.xs,
    insetInlineStart: vars.spacing.xs,
    zIndex: 100,
    display: 'flex',
    flexDirection: 'column',
    gap: vars.spacing['2xs'],
    padding: vars.spacing.xs,
    borderRadius: vars.radius.lg,
    backgroundColor: vars.surface.bg.DEFAULT,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: vars.surface.border,
    boxShadow: vars.shadow['2'],
    opacity: 0,
    pointerEvents: 'none',
    transform: 'translateY(-120%)',
    transition: `opacity ${vars.duration.fast} ${vars.ease.default}, transform ${vars.duration.fast} ${vars.ease.default}`,
    ':focus-within': {
      opacity: 1,
      pointerEvents: 'auto',
      transform: 'translateY(0)',
    },
    selectors: {
      '& > span': {
        fontSize: vars.font.size.xs,
        fontWeight: vars.font.weight.semibold,
        color: vars.surface.subtle,
        paddingInline: vars.spacing.xs,
      },
      '& > ul': {
        display: 'flex',
        flexDirection: 'column',
        gap: vars.spacing['3xs'],
        listStyle: 'none',
        margin: 0,
        padding: 0,
      },
    },
  },
  { prefix: 'app-frame-skip-links', layer: 'components' },
);

const skipLinkAnchorStyle = style(
  {
    ...focusRingStyles,
    display: 'block',
    padding: `${vars.spacing['2xs']} ${vars.spacing.xs}`,
    borderRadius: vars.radius.md,
    fontSize: vars.font.size.sm,
    fontWeight: vars.font.weight.medium,
    color: vars.surface.fg,
    textDecoration: 'none',
    ':hover': {
      backgroundColor: vars.surface.bg.x1,
    },
  },
  { layer: 'components' },
);

interface AppFrameSkipLinksProps {
  store: SkipLinksStore;
  label: string;
}

export function AppFrameSkipLinks({
  store,
  label,
}: AppFrameSkipLinksProps): React.JSX.Element | null {
  const entries = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  if (entries.length === 0) {
    return null;
  }

  return (
    <nav aria-label={label} className={skipLinksNavStyle.className}>
      <span>{label}</span>
      <ul>
        {entries.map((entry) => (
          <li key={entry.id}>
            <a
              href={`#${entry.id}`}
              className={skipLinkAnchorStyle.className}
              onClick={() => {
                const target = document.getElementById(entry.id);
                if (target instanceof HTMLElement) {
                  target.focus();
                }
              }}
            >
              {entry.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

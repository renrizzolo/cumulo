'use client';

import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import { Input } from '@cumulo/core/components/Input';
import * as TopNav from '@cumulo/core/components/TopNav';
import { style } from '@cumulo/css';
import React, { useState } from 'react';

const searchStyle = style({
  width: '100%',
  maxWidth: '300px',
});

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'projects', label: 'Projects', badge: '4' },
  { id: 'deployments', label: 'Deployments' },
  { id: 'settings', label: 'Settings' },
];

export function TopNavInteractiveExample(): React.JSX.Element {
  const [activeId, setActiveId] = useState('projects');

  return (
    <TopNav.Root>
      <TopNav.Start>
        <TopNav.Brand href="#top-nav-demo">Cumulo</TopNav.Brand>
        <TopNav.Divider />
        <TopNav.Nav aria-label="Primary workspace navigation">
          {NAV_ITEMS.map((item) => (
            <TopNav.Item
              key={item.id}
              label={item.label}
              active={activeId === item.id}
              badge={
                item.badge ? (
                  <Badge variant="secondary" size="xs">
                    {item.badge}
                  </Badge>
                ) : undefined
              }
              onClick={() => setActiveId(item.id)}
            />
          ))}
        </TopNav.Nav>
      </TopNav.Start>

      <TopNav.Middle>
        <div className={searchStyle.className}>
          <Input size="sm" placeholder="Jump to..." aria-label="Jump to" />
        </div>
      </TopNav.Middle>

      <TopNav.End>
        <Button size="sm" variant="primary">
          New Project
        </Button>
      </TopNav.End>
    </TopNav.Root>
  );
}

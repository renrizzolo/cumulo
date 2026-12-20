'use client';

import { Button } from '@cumulo/core/components/Button';
import { Icon } from '@cumulo/core/components/Icon';
import * as Menu from '@cumulo/core/components/Menu';
import { HStack } from '@cumulo/core/components/Stack';
import { ThemeToggle } from '@cumulo/core/components/ThemeToggle';
import * as Tooltip from '@cumulo/core/components/Tooltip';
import { vars } from '@cumulo/core/contract';
import { setDefaultTheme } from '@cumulo/core/theme/theme';
import { useTheme } from '@cumulo/core/theme/useTheme';
import { createThemeContract, style } from '@cumulo/css';
import { useRouter } from '@renr/parcel-rsc-router';
import { useSelector } from '@xstate/store-react';
import React, { useEffect } from 'react';

import {
  ensureThemeBuilderRehydrated,
  selectActiveThemeLabel,
  selectIsHydrated,
  themeBuilderStore,
} from '../theme-builder/themeBuilderStore';
import { syncGlobalDocsTheme } from '../theme-builder/themeCss';

setDefaultTheme('docs');

const swatchContract = createThemeContract({ swatchColor: null }, 'docs-theme-swatch');

const swatchDotStyle = style(
  {
    display: 'inline-block',
    width: '10px',
    height: '10px',
    borderRadius: vars.radius.full,
    backgroundColor: swatchContract.swatchColor,
    border: `1px solid color-mix(in oklch, ${vars.surface.fg}, transparent 75%)`,
    flexShrink: 0,
  },
  'docs-theme-swatch-dot',
);

const menuContentStyle = style(
  {
    minWidth: '210px',
  },
  'docs-theme-menu',
);

export function ThemeSwitcher(): React.JSX.Element {
  const router = useRouter();
  const { resolvedMode } = useTheme();

  const hydrated = useSelector(themeBuilderStore, selectIsHydrated);
  const theme = useSelector(themeBuilderStore, (snapshot) => snapshot.context.theme);
  const applyToSite = useSelector(themeBuilderStore, (snapshot) => snapshot.context.applyToSite);
  const activeThemeLabel = useSelector(themeBuilderStore, (snapshot) =>
    selectActiveThemeLabel(snapshot.context),
  );

  useEffect(() => {
    void ensureThemeBuilderRehydrated();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    syncGlobalDocsTheme(theme, applyToSite);
  }, [hydrated, theme, applyToSite]);

  return (
    <HStack gap="xs" align="center">
      <Menu.Root>
        <Tooltip.Root>
          <Tooltip.Trigger
            render={(props) => (
              <Menu.Trigger
                aria-label={
                  applyToSite
                    ? `Custom site theme active (${activeThemeLabel})`
                    : 'Configure site theme'
                }
                {...props}
                render={
                  <Button
                    size="sm"
                    shape="round"
                    variant={applyToSite ? 'secondary' : 'ghost'}
                    width={applyToSite ? undefined : 'square'}
                  />
                }
              >
                {applyToSite ? (
                  <HStack gap="xs" align="center">
                    <span
                      aria-hidden="true"
                      className={swatchDotStyle.className}
                      style={swatchContract.$set({ swatchColor: theme.colors.primary })}
                    />
                    <span>Custom</span>
                  </HStack>
                ) : (
                  <Icon name="palette" />
                )}
              </Menu.Trigger>
            )}
          ></Tooltip.Trigger>
          <Tooltip.Content placement="bottom">
            {applyToSite ? `Custom theme · ${activeThemeLabel}` : 'Site theme'}
          </Tooltip.Content>
        </Tooltip.Root>

        <Menu.Content placement="bottom-end" className={menuContentStyle.className}>
          <Menu.Group>
            <Menu.Label>
              {applyToSite ? `Custom theme · ${activeThemeLabel}` : 'Site theme'}
            </Menu.Label>
            {applyToSite ? (
              <Menu.Item
                intent="error"
                onSelect={() => themeBuilderStore.trigger.globalThemeReset()}
              >
                Reset to docs theme
              </Menu.Item>
            ) : (
              <Menu.Item
                onSelect={() => themeBuilderStore.trigger.applyToSiteToggled({ apply: true })}
              >
                Apply {activeThemeLabel}
              </Menu.Item>
            )}
            <Menu.Item onSelect={() => router.navigate('/theme-builder')}>
              Customize in Theme Builder…
            </Menu.Item>
          </Menu.Group>
        </Menu.Content>
      </Menu.Root>

      <Tooltip.Root>
        <Tooltip.Trigger render="span">
          <ThemeToggle />
        </Tooltip.Trigger>
        <Tooltip.Content placement="bottom-end">
          {resolvedMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        </Tooltip.Content>
      </Tooltip.Root>
    </HStack>
  );
}

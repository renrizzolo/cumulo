'use client';

import { Badge } from '@cumulo/core/components/Badge';
import * as Menu from '@cumulo/core/components/Menu';
import { HStack } from '@cumulo/core/components/Stack';
import { ThemeToggle } from '@cumulo/core/components/ThemeToggle';
import { vars } from '@cumulo/core/contract';
import { setDefaultTheme } from '@cumulo/core/theme/theme';
import { createThemeContract, style } from '@cumulo/css';
import { useRouter } from '@renr/parcel-rsc-router';
import { useSelector } from '@xstate/store-react';
import { isHydrated, rehydrateStore } from '@xstate/store/persist';
import React, { useEffect } from 'react';

import {
  PRESET_THEMES,
  selectActivePresetId,
  selectActiveThemeLabel,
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
    minWidth: '220px',
  },
  'docs-theme-menu',
);

const triggerLabelStyle = style(
  {
    maxWidth: '120px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  'docs-theme-trigger-label',
);

function PaletteIcon(): React.JSX.Element {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
      <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
      <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
      <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
    </svg>
  );
}

export function ThemeSwitcher(): React.JSX.Element {
  const router = useRouter();

  const theme = useSelector(themeBuilderStore, (snapshot) => snapshot.context.theme);
  const applyToSite = useSelector(themeBuilderStore, (snapshot) => snapshot.context.applyToSite);
  const activePresetId = useSelector(themeBuilderStore, (snapshot) =>
    selectActivePresetId(snapshot.context),
  );
  const activeThemeLabel = useSelector(themeBuilderStore, (snapshot) =>
    selectActiveThemeLabel(snapshot.context),
  );

  useEffect(() => {
    if (!isHydrated(themeBuilderStore)) {
      void rehydrateStore(themeBuilderStore);
    }
  }, []);

  useEffect(() => {
    syncGlobalDocsTheme(theme, applyToSite);
  }, [theme, applyToSite]);

  return (
    <HStack gap="xs" align="center">
      <Menu.Root>
        <Menu.Trigger
          size="sm"
          variant={applyToSite ? 'secondary' : 'ghost'}
          aria-label={
            applyToSite ? `Site theme: ${activeThemeLabel} (custom)` : 'Configure site theme'
          }
        >
          {applyToSite ? (
            <HStack gap="xs" align="center">
              <span
                aria-hidden="true"
                className={swatchDotStyle.className}
                style={swatchContract.$set({ swatchColor: theme.colors.primary })}
              />
              <span className={triggerLabelStyle.className}>{activeThemeLabel}</span>
              <Badge variant="primary" intent="primary" size="xs">
                Custom
              </Badge>
            </HStack>
          ) : (
            <HStack gap="xs" align="center">
              <PaletteIcon />
              <span>Theme</span>
            </HStack>
          )}
        </Menu.Trigger>

        <Menu.Content placement="bottom-end" className={menuContentStyle.className}>
          <Menu.Group>
            <Menu.Label>Site theme</Menu.Label>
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

          <Menu.Separator />

          <Menu.Group>
            <Menu.Label>Presets</Menu.Label>
            {PRESET_THEMES.map((preset) => (
              <Menu.Item
                key={preset.id}
                icon={
                  <span
                    className={swatchDotStyle.className}
                    style={swatchContract.$set({ swatchColor: preset.config.colors.primary })}
                  />
                }
                shortcut={applyToSite && activePresetId === preset.id ? 'Active' : undefined}
                onSelect={() =>
                  themeBuilderStore.trigger.presetApplied({
                    presetId: preset.id,
                    applyToSite: true,
                  })
                }
              >
                {preset.name}
              </Menu.Item>
            ))}
          </Menu.Group>
        </Menu.Content>
      </Menu.Root>

      <ThemeToggle />
    </HStack>
  );
}

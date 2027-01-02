import { vars } from '@cumulo/core/contract';
import { style } from '@cumulo/css';
import React from 'react';

import type { ComponentRoutePath } from './componentCatalog';

const svgStyle = style(
  {
    display: 'block',
    width: '100%',
    height: '100%',
  },
  'component-illustration-svg',
);

const C = {
  card: vars.surface.bg.DEFAULT,
  recessed: vars.surface.bg.x2,
  border: vars.surface.border,
  fg: vars.surface.fg,
  subtle: vars.surface.subtle,
  line: vars.grey['300'],
  lineSoft: vars.grey['200'],
  accent: vars.primary.DEFAULT,
  accentFg: vars.primary.fg,
  accentSoft: vars.primary.subtle,
  accentBorder: vars.primary.border,
} as const;

interface SvgFrameProps {
  children: React.ReactNode;
}

function SvgFrame({ children }: SvgFrameProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 240 150"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      className={svgStyle.className}
    >
      {children}
    </svg>
  );
}

const ILLUSTRATIONS: Record<ComponentRoutePath, () => React.JSX.Element> = {
  // ── Layout ──────────────────────────────────────────────────────────
  '/components/app-frame': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="36"
        y="24"
        width="168"
        height="102"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <path d="M36 44H204" stroke={C.border} strokeWidth="1.5" />
      <path d="M84 44V126" stroke={C.border} strokeWidth="1.5" />
      <circle cx="48" cy="34" r="3" fill={C.accent} />
      <rect x="56" y="31" width="28" height="6" rx="3" fill={C.line} />
      <rect
        x="44"
        y="54"
        width="32"
        height="6"
        rx="3"
        fill={C.accentSoft}
        stroke={C.accentBorder}
        strokeWidth="1"
      />
      <rect x="44" y="66" width="26" height="5" rx="2.5" fill={C.lineSoft} />
      <rect x="44" y="77" width="30" height="5" rx="2.5" fill={C.lineSoft} />
      <rect x="96" y="56" width="94" height="24" rx="5" fill={C.recessed} />
      <rect x="96" y="88" width="44" height="26" rx="5" fill={C.recessed} />
      <rect x="146" y="88" width="44" height="26" rx="5" fill={C.recessed} />
    </SvgFrame>
  ),

  '/components/bleed': (): React.JSX.Element => (
    <SvgFrame>
      <line
        x1="66"
        y1="22"
        x2="66"
        y2="128"
        stroke={C.border}
        strokeWidth="1.25"
        strokeDasharray="3 3"
      />
      <line
        x1="174"
        y1="22"
        x2="174"
        y2="128"
        stroke={C.border}
        strokeWidth="1.25"
        strokeDasharray="3 3"
      />
      <rect x="74" y="32" width="92" height="18" rx="4" fill={C.recessed} />
      <rect
        x="30"
        y="60"
        width="180"
        height="30"
        rx="6"
        fill={C.accentSoft}
        stroke={C.accent}
        strokeWidth="1.5"
      />
      <path
        d="M46 75H38M38 75L42 71M38 75L42 79"
        stroke={C.accent}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M194 75H202M202 75L198 71M202 75L198 79"
        stroke={C.accent}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="74" y="100" width="92" height="18" rx="4" fill={C.recessed} />
    </SvgFrame>
  ),

  '/components/container': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="28"
        y="28"
        width="184"
        height="94"
        rx="8"
        fill={C.recessed}
        stroke={C.border}
        strokeWidth="1.25"
        strokeDasharray="4 3"
      />
      <rect
        x="60"
        y="28"
        width="120"
        height="94"
        rx="6"
        fill={C.card}
        stroke={C.accent}
        strokeWidth="1.5"
      />
      <rect x="74" y="44" width="60" height="8" rx="4" fill={C.line} />
      <rect x="74" y="60" width="92" height="6" rx="3" fill={C.lineSoft} />
      <rect x="74" y="72" width="84" height="6" rx="3" fill={C.lineSoft} />
      <rect x="74" y="88" width="92" height="20" rx="4" fill={C.accentSoft} />
    </SvgFrame>
  ),

  '/components/description-list': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="40"
        y="28"
        width="160"
        height="94"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="54" y="42" width="38" height="6" rx="3" fill={C.line} />
      <rect x="112" y="42" width="68" height="6" rx="3" fill={C.fg} opacity="0.65" />
      <line x1="54" y1="60" x2="186" y2="60" stroke={C.border} strokeWidth="1" />
      <rect x="54" y="72" width="44" height="6" rx="3" fill={C.line} />
      <rect x="112" y="72" width="52" height="6" rx="3" fill={C.accent} />
      <line x1="54" y1="90" x2="186" y2="90" stroke={C.border} strokeWidth="1" />
      <rect x="54" y="102" width="34" height="6" rx="3" fill={C.line} />
      <rect x="112" y="102" width="62" height="6" rx="3" fill={C.fg} opacity="0.65" />
    </SvgFrame>
  ),

  '/components/divider': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="44"
        y="34"
        width="152"
        height="24"
        rx="6"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <line
        x1="44"
        y1="75"
        x2="96"
        y2="75"
        stroke={C.accent}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <rect
        x="104"
        y="67"
        width="32"
        height="16"
        rx="8"
        fill={C.accentSoft}
        stroke={C.accentBorder}
        strokeWidth="1.25"
      />
      <line
        x1="144"
        y1="75"
        x2="196"
        y2="75"
        stroke={C.accent}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <rect
        x="44"
        y="92"
        width="152"
        height="24"
        rx="6"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
    </SvgFrame>
  ),

  '/components/header': (): React.JSX.Element => (
    <SvgFrame>
      <rect x="44" y="46" width="88" height="10" rx="5" fill={C.fg} opacity="0.78" />
      <rect x="44" y="64" width="112" height="6" rx="3" fill={C.line} />
      <rect x="44" y="76" width="80" height="6" rx="3" fill={C.lineSoft} />
      <rect
        x="156"
        y="50"
        width="40"
        height="20"
        rx="6"
        fill={C.accentSoft}
        stroke={C.accentBorder}
        strokeWidth="1.25"
      />
      <line x1="44" y1="98" x2="196" y2="98" stroke={C.border} strokeWidth="1.25" />
    </SvgFrame>
  ),

  '/components/label': (): React.JSX.Element => (
    <SvgFrame>
      <rect x="52" y="44" width="64" height="8" rx="4" fill={C.fg} opacity="0.78" />
      <circle cx="123" cy="46" r="3" fill={C.accent} />
      <rect
        x="52"
        y="62"
        width="136"
        height="30"
        rx="7"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="64" y="74" width="68" height="6" rx="3" fill={C.lineSoft} />
    </SvgFrame>
  ),

  '/components/radio-group': (): React.JSX.Element => (
    <SvgFrame>
      <circle cx="66" cy="46" r="8" fill={C.accentSoft} stroke={C.accent} strokeWidth="1.5" />
      <circle cx="66" cy="46" r="3.5" fill={C.accent} />
      <rect x="84" y="43" width="90" height="6" rx="3" fill={C.line} />
      <circle cx="66" cy="74" r="8" fill={C.card} stroke={C.border} strokeWidth="1.5" />
      <rect x="84" y="71" width="76" height="6" rx="3" fill={C.lineSoft} />
      <circle cx="66" cy="102" r="8" fill={C.card} stroke={C.border} strokeWidth="1.5" />
      <rect x="84" y="99" width="84" height="6" rx="3" fill={C.lineSoft} />
    </SvgFrame>
  ),

  '/components/flow': (): React.JSX.Element => (
    <SvgFrame>
      <rect x="60" y="28" width="84" height="10" rx="5" fill={C.fg} opacity="0.7" />
      <rect x="60" y="50" width="124" height="6" rx="3" fill={C.line} />
      <rect x="60" y="62" width="108" height="6" rx="3" fill={C.lineSoft} />
      <rect
        x="60"
        y="80"
        width="124"
        height="24"
        rx="6"
        fill={C.accentSoft}
        stroke={C.accentBorder}
        strokeWidth="1.25"
      />
      <rect x="60" y="116" width="96" height="6" rx="3" fill={C.line} />
      <line
        x1="46"
        y1="38"
        x2="46"
        y2="50"
        stroke={C.accent}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <line
        x1="46"
        y1="68"
        x2="46"
        y2="80"
        stroke={C.accent}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <line
        x1="46"
        y1="104"
        x2="46"
        y2="116"
        stroke={C.accent}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </SvgFrame>
  ),

  '/components/grid': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="44"
        y="30"
        width="98"
        height="40"
        rx="6"
        fill={C.accentSoft}
        stroke={C.accent}
        strokeWidth="1.5"
      />
      <rect
        x="150"
        y="30"
        width="46"
        height="40"
        rx="6"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect
        x="44"
        y="78"
        width="45"
        height="42"
        rx="6"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect
        x="97"
        y="78"
        width="45"
        height="42"
        rx="6"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect
        x="150"
        y="78"
        width="46"
        height="42"
        rx="6"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
    </SvgFrame>
  ),

  '/components/list': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="44"
        y="28"
        width="152"
        height="94"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <circle cx="64" cy="48" r="4" fill={C.accent} />
      <rect x="78" y="45" width="96" height="6" rx="3" fill={C.line} />
      <circle cx="64" cy="75" r="4" fill={C.accent} />
      <rect x="78" y="72" width="80" height="6" rx="3" fill={C.line} />
      <circle cx="64" cy="102" r="4" fill={C.accent} />
      <rect x="78" y="99" width="88" height="6" rx="3" fill={C.line} />
    </SvgFrame>
  ),

  '/components/panel': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="46"
        y="26"
        width="148"
        height="98"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <path d="M46 50H194" stroke={C.border} strokeWidth="1.5" />
      <rect x="60" y="35" width="52" height="6" rx="3" fill={C.fg} opacity="0.65" />
      <rect x="60" y="62" width="106" height="6" rx="3" fill={C.line} />
      <rect x="60" y="76" width="92" height="6" rx="3" fill={C.lineSoft} />
      <rect x="60" y="90" width="102" height="6" rx="3" fill={C.lineSoft} />
      <rect x="60" y="104" width="76" height="6" rx="3" fill={C.lineSoft} />
      <rect x="182" y="58" width="4" height="28" rx="2" fill={C.accent} opacity="0.7" />
    </SvgFrame>
  ),

  '/components/panel-splitter': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="36"
        y="28"
        width="76"
        height="94"
        rx="7"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect
        x="128"
        y="28"
        width="76"
        height="94"
        rx="7"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <line
        x1="120"
        y1="30"
        x2="120"
        y2="120"
        stroke={C.accent}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect x="115" y="61" width="10" height="28" rx="5" fill={C.accent} />
      <circle cx="120" cy="70" r="1.25" fill={C.accentFg} />
      <circle cx="120" cy="75" r="1.25" fill={C.accentFg} />
      <circle cx="120" cy="80" r="1.25" fill={C.accentFg} />
      <rect x="48" y="44" width="44" height="6" rx="3" fill={C.line} />
      <rect x="48" y="58" width="52" height="6" rx="3" fill={C.lineSoft} />
      <rect x="140" y="44" width="52" height="6" rx="3" fill={C.line} />
      <rect x="140" y="58" width="40" height="6" rx="3" fill={C.lineSoft} />
    </SvgFrame>
  ),

  '/components/side-panel': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="36"
        y="26"
        width="168"
        height="98"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect
        x="136"
        y="26"
        width="68"
        height="98"
        rx="8"
        fill={C.accentSoft}
        stroke={C.accent}
        strokeWidth="1.5"
      />
      <rect x="50" y="42" width="64" height="8" rx="4" fill={C.line} />
      <rect x="50" y="58" width="72" height="50" rx="5" fill={C.recessed} />
      <rect x="148" y="42" width="38" height="6" rx="3" fill={C.accent} />
      <rect x="148" y="58" width="44" height="6" rx="3" fill={C.accentBorder} />
      <rect x="148" y="72" width="36" height="6" rx="3" fill={C.accentBorder} />
      <rect x="148" y="86" width="44" height="6" rx="3" fill={C.accentBorder} />
    </SvgFrame>
  ),

  '/components/stack': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="36"
        y="42"
        width="48"
        height="66"
        rx="7"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect
        x="96"
        y="42"
        width="48"
        height="66"
        rx="7"
        fill={C.accentSoft}
        stroke={C.accent}
        strokeWidth="1.5"
      />
      <rect
        x="156"
        y="42"
        width="48"
        height="66"
        rx="7"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <path d="M87 75H93" stroke={C.accent} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M147 75H153" stroke={C.accent} strokeWidth="1.5" strokeLinecap="round" />
    </SvgFrame>
  ),

  '/components/surface': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="34"
        y="26"
        width="172"
        height="98"
        rx="10"
        fill={C.recessed}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect
        x="52"
        y="42"
        width="136"
        height="72"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect
        x="70"
        y="58"
        width="100"
        height="44"
        rx="6"
        fill={C.accentSoft}
        stroke={C.accent}
        strokeWidth="1.5"
      />
    </SvgFrame>
  ),

  // ── Navigation ──────────────────────────────────────────────────────
  '/components/collapsible': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="44"
        y="30"
        width="152"
        height="32"
        rx="7"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="58" y="43" width="68" height="6" rx="3" fill={C.fg} opacity="0.7" />
      <path
        d="M174 43L180 49L186 43"
        stroke={C.accent}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="44"
        y="70"
        width="152"
        height="50"
        rx="7"
        fill={C.accentSoft}
        stroke={C.accentBorder}
        strokeWidth="1.25"
      />
      <rect x="58" y="84" width="112" height="6" rx="3" fill={C.accent} opacity="0.55" />
      <rect x="58" y="98" width="84" height="6" rx="3" fill={C.accent} opacity="0.35" />
    </SvgFrame>
  ),

  '/components/details': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="44"
        y="26"
        width="152"
        height="62"
        rx="7"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <path
        d="M58 40L64 46L70 40"
        stroke={C.accent}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="78" y="40" width="72" height="6" rx="3" fill={C.fg} opacity="0.7" />
      <rect x="58" y="58" width="116" height="5" rx="2.5" fill={C.line} />
      <rect x="58" y="70" width="92" height="5" rx="2.5" fill={C.lineSoft} />
      <rect
        x="44"
        y="96"
        width="152"
        height="28"
        rx="7"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <path
        d="M60 105L66 110L60 115"
        stroke={C.subtle}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="78" y="107" width="64" height="6" rx="3" fill={C.line} />
    </SvgFrame>
  ),

  '/components/link': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="42"
        y="54"
        width="156"
        height="42"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="58" y="72" width="38" height="6" rx="3" fill={C.line} />
      <rect x="102" y="72" width="58" height="6" rx="3" fill={C.accent} />
      <line
        x1="102"
        y1="82"
        x2="160"
        y2="82"
        stroke={C.accent}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M168 78L176 70M176 70H170M176 70V76"
        stroke={C.accent}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </SvgFrame>
  ),

  '/components/sidebar': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="36"
        y="24"
        width="168"
        height="102"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect
        x="36"
        y="24"
        width="60"
        height="102"
        rx="8"
        fill={C.accentSoft}
        stroke={C.accent}
        strokeWidth="1.5"
      />
      <circle cx="52" cy="40" r="4.5" fill={C.accent} />
      <rect x="62" y="37" width="24" height="6" rx="3" fill={C.accent} opacity="0.6" />
      <rect x="46" y="56" width="40" height="8" rx="4" fill={C.accent} />
      <rect x="46" y="72" width="34" height="6" rx="3" fill={C.accentBorder} />
      <rect x="46" y="86" width="38" height="6" rx="3" fill={C.accentBorder} />
      <rect x="46" y="100" width="28" height="6" rx="3" fill={C.accentBorder} />
      <rect x="110" y="40" width="76" height="8" rx="4" fill={C.line} />
      <rect x="110" y="58" width="80" height="52" rx="5" fill={C.recessed} />
    </SvgFrame>
  ),

  '/components/side-nav': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="54"
        y="22"
        width="132"
        height="106"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="68" y="34" width="36" height="5" rx="2.5" fill={C.subtle} opacity="0.6" />
      <rect x="64" y="46" width="112" height="20" rx="5" fill={C.accentSoft} />
      <rect x="64" y="50" width="3" height="12" rx="1.5" fill={C.accent} />
      <rect x="76" y="53" width="64" height="6" rx="3" fill={C.accent} />
      <rect x="76" y="76" width="74" height="6" rx="3" fill={C.line} />
      <rect x="76" y="94" width="58" height="6" rx="3" fill={C.line} />
      <rect x="76" y="110" width="66" height="6" rx="3" fill={C.lineSoft} />
    </SvgFrame>
  ),

  '/components/tabs': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="40"
        y="28"
        width="160"
        height="94"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <line x1="40" y1="58" x2="200" y2="58" stroke={C.border} strokeWidth="1.25" />
      <rect x="54" y="40" width="32" height="6" rx="3" fill={C.accent} />
      <line
        x1="50"
        y1="58"
        x2="90"
        y2="58"
        stroke={C.accent}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <rect x="102" y="40" width="32" height="6" rx="3" fill={C.line} />
      <rect x="148" y="40" width="32" height="6" rx="3" fill={C.line} />
      <rect x="54" y="72" width="112" height="7" rx="3.5" fill={C.line} />
      <rect x="54" y="88" width="132" height="6" rx="3" fill={C.lineSoft} />
      <rect x="54" y="100" width="96" height="6" rx="3" fill={C.lineSoft} />
    </SvgFrame>
  ),

  '/components/top-nav': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="30"
        y="48"
        width="180"
        height="40"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <circle cx="48" cy="68" r="6" fill={C.accent} />
      <rect x="74" y="65" width="26" height="6" rx="3" fill={C.accent} />
      <rect x="108" y="65" width="24" height="6" rx="3" fill={C.line} />
      <rect x="140" y="65" width="24" height="6" rx="3" fill={C.line} />
      <rect
        x="176"
        y="60"
        width="22"
        height="16"
        rx="5"
        fill={C.accentSoft}
        stroke={C.accentBorder}
        strokeWidth="1.25"
      />
      <rect x="30" y="96" width="180" height="24" rx="6" fill={C.recessed} />
    </SvgFrame>
  ),

  // ── Forms & Inputs ──────────────────────────────────────────────────
  '/components/button': (): React.JSX.Element => (
    <SvgFrame>
      <rect x="44" y="57" width="84" height="36" rx="8" fill={C.accent} />
      <rect x="64" y="72" width="44" height="6" rx="3" fill={C.accentFg} />
      <rect
        x="138"
        y="57"
        width="58"
        height="36"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="152" y="72" width="30" height="6" rx="3" fill={C.line} />
    </SvgFrame>
  ),

  '/components/button-group': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="36"
        y="57"
        width="168"
        height="36"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <path
        d="M36 65C36 60.5817 39.5817 57 44 57H92V93H44C39.5817 93 36 89.4183 36 85V65Z"
        fill={C.accent}
      />
      <line x1="92" y1="57" x2="92" y2="93" stroke={C.border} strokeWidth="1.5" />
      <line x1="148" y1="57" x2="148" y2="93" stroke={C.border} strokeWidth="1.5" />
      <rect x="52" y="72" width="24" height="6" rx="3" fill={C.accentFg} />
      <rect x="108" y="72" width="24" height="6" rx="3" fill={C.line} />
      <rect x="164" y="72" width="24" height="6" rx="3" fill={C.line} />
    </SvgFrame>
  ),

  '/components/checkbox': (): React.JSX.Element => (
    <SvgFrame>
      <rect x="64" y="44" width="24" height="24" rx="6" fill={C.accent} />
      <path
        d="M70.5 56L74.5 60L82 51.5"
        stroke={C.accentFg}
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="100" y="53" width="76" height="6" rx="3" fill={C.fg} opacity="0.7" />
      <rect
        x="64"
        y="82"
        width="24"
        height="24"
        rx="6"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="100" y="91" width="60" height="6" rx="3" fill={C.line} />
    </SvgFrame>
  ),

  '/components/field': (): React.JSX.Element => (
    <SvgFrame>
      <rect x="46" y="38" width="52" height="6" rx="3" fill={C.fg} opacity="0.7" />
      <rect
        x="46"
        y="52"
        width="148"
        height="36"
        rx="7"
        fill={C.card}
        stroke={C.accent}
        strokeWidth="1.5"
      />
      <rect x="58" y="67" width="68" height="6" rx="3" fill={C.line} />
      <line
        x1="130"
        y1="62"
        x2="130"
        y2="78"
        stroke={C.accent}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <rect x="46" y="96" width="96" height="5" rx="2.5" fill={C.subtle} opacity="0.65" />
    </SvgFrame>
  ),

  '/components/input': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="40"
        y="56"
        width="160"
        height="38"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="54" y="72" width="74" height="6" rx="3" fill={C.line} />
      <line
        x1="133"
        y1="66"
        x2="133"
        y2="84"
        stroke={C.accent}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </SvgFrame>
  ),

  '/components/radio': (): React.JSX.Element => (
    <SvgFrame>
      <circle cx="76" cy="48" r="10" fill={C.card} stroke={C.accent} strokeWidth="2" />
      <circle cx="76" cy="48" r="4.5" fill={C.accent} />
      <rect x="98" y="45" width="76" height="6" rx="3" fill={C.fg} opacity="0.7" />
      <circle cx="76" cy="76" r="10" fill={C.card} stroke={C.border} strokeWidth="1.5" />
      <rect x="98" y="73" width="64" height="6" rx="3" fill={C.line} />
      <circle cx="76" cy="104" r="10" fill={C.card} stroke={C.border} strokeWidth="1.5" />
      <rect x="98" y="101" width="54" height="6" rx="3" fill={C.line} />
    </SvgFrame>
  ),

  '/components/select': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="48"
        y="26"
        width="144"
        height="32"
        rx="7"
        fill={C.card}
        stroke={C.accent}
        strokeWidth="1.5"
      />
      <rect x="60" y="39" width="60" height="6" rx="3" fill={C.fg} opacity="0.7" />
      <path
        d="M172 39L177 45L182 39"
        stroke={C.accent}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="48"
        y="64"
        width="144"
        height="60"
        rx="7"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="54" y="70" width="132" height="18" rx="4" fill={C.accentSoft} />
      <rect x="62" y="76" width="54" height="6" rx="3" fill={C.accent} />
      <rect x="62" y="96" width="72" height="6" rx="3" fill={C.line} />
      <rect x="62" y="110" width="48" height="6" rx="3" fill={C.lineSoft} />
    </SvgFrame>
  ),

  '/components/slider': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="38"
        y="71"
        width="164"
        height="8"
        rx="4"
        fill={C.recessed}
        stroke={C.border}
        strokeWidth="1"
      />
      <rect x="38" y="71" width="102" height="8" rx="4" fill={C.accent} />
      <circle cx="140" cy="75" r="11" fill={C.card} stroke={C.accent} strokeWidth="2.5" />
      <circle cx="140" cy="75" r="4" fill={C.accent} />
    </SvgFrame>
  ),

  '/components/switch': (): React.JSX.Element => (
    <SvgFrame>
      <rect x="64" y="42" width="50" height="28" rx="14" fill={C.accent} />
      <circle cx="100" cy="56" r="10" fill={C.accentFg} />
      <rect x="128" y="53" width="48" height="6" rx="3" fill={C.fg} opacity="0.7" />
      <rect
        x="64"
        y="82"
        width="50"
        height="28"
        rx="14"
        fill={C.recessed}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <circle cx="78" cy="96" r="10" fill={C.card} stroke={C.border} strokeWidth="1.25" />
      <rect x="128" y="93" width="40" height="6" rx="3" fill={C.line} />
    </SvgFrame>
  ),

  '/components/textarea': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="42"
        y="34"
        width="156"
        height="82"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="56" y="48" width="116" height="6" rx="3" fill={C.line} />
      <rect x="56" y="62" width="128" height="6" rx="3" fill={C.lineSoft} />
      <rect x="56" y="76" width="84" height="6" rx="3" fill={C.lineSoft} />
      <line
        x1="145"
        y1="71"
        x2="145"
        y2="87"
        stroke={C.accent}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M188 106L182 112M190 99L175 114"
        stroke={C.subtle}
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.7"
      />
    </SvgFrame>
  ),

  // ── Data Display ────────────────────────────────────────────────────
  '/components/alert': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="34"
        y="44"
        width="172"
        height="62"
        rx="8"
        fill={C.accentSoft}
        stroke={C.accentBorder}
        strokeWidth="1.5"
      />
      <circle cx="56" cy="66" r="9" fill={C.accent} />
      <line
        x1="56"
        y1="62"
        x2="56"
        y2="66.5"
        stroke={C.accentFg}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="56" cy="70.5" r="1.2" fill={C.accentFg} />
      <rect x="74" y="60" width="74" height="7" rx="3.5" fill={C.accent} />
      <rect x="74" y="75" width="114" height="5" rx="2.5" fill={C.accent} opacity="0.45" />
      <rect x="74" y="86" width="88" height="5" rx="2.5" fill={C.accent} opacity="0.35" />
    </SvgFrame>
  ),

  '/components/avatar': (): React.JSX.Element => (
    <SvgFrame>
      <circle cx="82" cy="75" r="24" fill={C.recessed} stroke={C.card} strokeWidth="3" />
      <circle cx="82" cy="69" r="7" fill={C.line} />
      <path d="M68 90C71 83 76 80 82 80C88 80 93 83 96 90" fill={C.line} />
      <circle cx="120" cy="75" r="26" fill={C.accentSoft} stroke={C.card} strokeWidth="3" />
      <circle cx="120" cy="68" r="8" fill={C.accent} />
      <path d="M104 92C107.5 84.5 113 81 120 81C127 81 132.5 84.5 136 92" fill={C.accent} />
      <circle cx="158" cy="75" r="24" fill={C.card} stroke={C.border} strokeWidth="1.5" />
      <rect x="148" y="72" width="20" height="6" rx="3" fill={C.subtle} />
    </SvgFrame>
  ),

  '/components/badge': (): React.JSX.Element => (
    <SvgFrame>
      <rect x="40" y="61" width="52" height="28" rx="14" fill={C.accent} />
      <rect x="53" y="72" width="26" height="6" rx="3" fill={C.accentFg} />
      <rect
        x="100"
        y="61"
        width="54"
        height="28"
        rx="14"
        fill={C.accentSoft}
        stroke={C.accentBorder}
        strokeWidth="1.25"
      />
      <rect x="114" y="72" width="26" height="6" rx="3" fill={C.accent} />
      <rect
        x="162"
        y="61"
        width="38"
        height="28"
        rx="14"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="172" y="72" width="18" height="6" rx="3" fill={C.line} />
    </SvgFrame>
  ),

  '/components/tag': (): React.JSX.Element => (
    <SvgFrame>
      <rect x="34" y="61" width="66" height="28" rx="14" fill={C.accent} />
      <rect x="47" y="72" width="26" height="6" rx="3" fill={C.accentFg} />
      <path
        d="M82 72l6 6M88 72l-6 6"
        stroke={C.accentFg}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <rect
        x="108"
        y="61"
        width="68"
        height="28"
        rx="14"
        fill={C.accentSoft}
        stroke={C.accentBorder}
        strokeWidth="1.25"
      />
      <rect x="121" y="72" width="28" height="6" rx="3" fill={C.accent} />
      <path
        d="M158 72l6 6M164 72l-6 6"
        stroke={C.accent}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <rect
        x="184"
        y="61"
        width="26"
        height="28"
        rx="14"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="192" y="72" width="10" height="6" rx="3" fill={C.line} />
    </SvgFrame>
  ),

  '/components/card': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="48"
        y="24"
        width="144"
        height="102"
        rx="9"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="62" y="38" width="68" height="8" rx="4" fill={C.fg} opacity="0.7" />
      <rect x="62" y="54" width="116" height="5" rx="2.5" fill={C.line} />
      <rect x="62" y="65" width="98" height="5" rx="2.5" fill={C.lineSoft} />
      <line x1="62" y1="84" x2="178" y2="84" stroke={C.border} strokeWidth="1" />
      <rect x="132" y="94" width="46" height="20" rx="5" fill={C.accent} />
      <rect x="143" y="102" width="24" height="4" rx="2" fill={C.accentFg} />
    </SvgFrame>
  ),

  '/components/carousel': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="24"
        y="38"
        width="32"
        height="62"
        rx="6"
        fill={C.recessed}
        stroke={C.border}
        strokeWidth="1.25"
      />
      <rect
        x="64"
        y="30"
        width="112"
        height="78"
        rx="9"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="78" y="46" width="56" height="7" rx="3.5" fill={C.fg} opacity="0.7" />
      <rect x="78" y="61" width="84" height="5" rx="2.5" fill={C.line} />
      <rect x="78" y="72" width="68" height="5" rx="2.5" fill={C.lineSoft} />
      <rect
        x="184"
        y="38"
        width="32"
        height="62"
        rx="6"
        fill={C.recessed}
        stroke={C.border}
        strokeWidth="1.25"
      />
      <circle cx="44" cy="69" r="10" fill={C.card} stroke={C.border} strokeWidth="1.25" />
      <path
        d="M46 65L42 69L46 73"
        stroke={C.fg}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="196" cy="69" r="10" fill={C.card} stroke={C.border} strokeWidth="1.25" />
      <path
        d="M194 65L198 69L194 73"
        stroke={C.fg}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="102" cy="122" r="3.5" fill={C.line} />
      <rect x="111" y="118.5" width="16" height="7" rx="3.5" fill={C.accent} />
      <circle cx="136" cy="122" r="3.5" fill={C.line} />
    </SvgFrame>
  ),

  '/components/timeline': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="24"
        y="28"
        width="192"
        height="72"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <line x1="24" y1="48" x2="216" y2="48" stroke={C.border} strokeWidth="1" />
      <line x1="56" y1="40" x2="56" y2="48" stroke={C.line} strokeWidth="1.5" />
      <line x1="96" y1="38" x2="96" y2="48" stroke={C.line} strokeWidth="1.5" />
      <line x1="136" y1="40" x2="136" y2="48" stroke={C.line} strokeWidth="1.5" />
      <line x1="176" y1="38" x2="176" y2="48" stroke={C.line} strokeWidth="1.5" />
      <rect
        x="38"
        y="58"
        width="68"
        height="12"
        rx="4"
        fill={C.accentSoft}
        stroke={C.accentBorder}
        strokeWidth="1.25"
      />
      <rect
        x="88"
        y="76"
        width="92"
        height="12"
        rx="4"
        fill={C.recessed}
        stroke={C.border}
        strokeWidth="1.25"
      />
      <line x1="120" y1="28" x2="120" y2="100" stroke={C.accent} strokeWidth="2" />
      <circle cx="120" cy="30" r="4" fill={C.accent} />
      <rect
        x="24"
        y="108"
        width="192"
        height="14"
        rx="4"
        fill={C.recessed}
        stroke={C.border}
        strokeWidth="1"
      />
      <rect
        x="72"
        y="108"
        width="76"
        height="14"
        rx="4"
        fill={C.accentSoft}
        stroke={C.accent}
        strokeWidth="1.25"
      />
    </SvgFrame>
  ),

  '/components/icon': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="68"
        y="32"
        width="44"
        height="38"
        rx="8"
        fill={C.accentSoft}
        stroke={C.accentBorder}
        strokeWidth="1.5"
      />
      <path
        d="M90 42L92.6 47.6L98.8 48.4L94.3 52.6L95.4 58.7L90 55.7L84.6 58.7L85.7 52.6L81.2 48.4L87.4 47.6L90 42Z"
        stroke={C.accent}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect
        x="128"
        y="32"
        width="44"
        height="38"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <circle cx="150" cy="51" r="8" stroke={C.subtle} strokeWidth="1.5" />
      <path d="M150 47V51L153 53" stroke={C.subtle} strokeWidth="1.5" strokeLinecap="round" />
      <rect
        x="68"
        y="80"
        width="44"
        height="38"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <path
        d="M82 99L88 105L99 93"
        stroke={C.subtle}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="128"
        y="80"
        width="44"
        height="38"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <path d="M150 91V107M142 99H158" stroke={C.subtle} strokeWidth="1.75" strokeLinecap="round" />
    </SvgFrame>
  ),

  '/components/progress': (): React.JSX.Element => (
    <SvgFrame>
      <rect x="40" y="56" width="54" height="6" rx="3" fill={C.line} />
      <rect x="172" y="56" width="28" height="6" rx="3" fill={C.accent} opacity="0.7" />
      <rect
        x="40"
        y="72"
        width="160"
        height="12"
        rx="6"
        fill={C.recessed}
        stroke={C.border}
        strokeWidth="1"
      />
      <rect x="40" y="72" width="112" height="12" rx="6" fill={C.accent} />
    </SvgFrame>
  ),

  '/components/shimmer': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="44"
        y="36"
        width="152"
        height="78"
        rx="9"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="60" y="52" width="76" height="8" rx="4" fill={C.line} />
      <rect x="60" y="70" width="120" height="7" rx="3.5" fill={C.lineSoft} />
      <rect x="60" y="86" width="96" height="7" rx="3.5" fill={C.lineSoft} />
      <path d="M114 36H138L110 114H86L114 36Z" fill={C.accentSoft} opacity="0.85" />
      <path d="M124 36H130L102 114H96L124 36Z" fill={C.accent} opacity="0.35" />
    </SvgFrame>
  ),

  '/components/skeleton': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="44"
        y="34"
        width="152"
        height="82"
        rx="9"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <circle cx="72" cy="62" r="14" fill={C.line} />
      <rect x="96" y="53" width="84" height="8" rx="4" fill={C.line} />
      <rect x="96" y="67" width="58" height="6" rx="3" fill={C.lineSoft} />
      <rect x="58" y="88" width="122" height="6" rx="3" fill={C.lineSoft} />
      <rect x="58" y="100" width="90" height="6" rx="3" fill={C.lineSoft} />
    </SvgFrame>
  ),

  '/components/spinner': (): React.JSX.Element => (
    <SvgFrame>
      <circle cx="120" cy="75" r="24" stroke={C.recessed} strokeWidth="5" />
      <path
        d="M120 51A24 24 0 0 1 144 75"
        stroke={C.accent}
        strokeWidth="5"
        strokeLinecap="round"
      />
    </SvgFrame>
  ),

  '/components/table': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="36"
        y="26"
        width="168"
        height="98"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <path
        d="M36 34C36 29.5817 39.5817 26 44 26H196C200.418 26 204 29.5817 204 34V50H36V34Z"
        fill={C.recessed}
      />
      <line x1="36" y1="50" x2="204" y2="50" stroke={C.border} strokeWidth="1.25" />
      <line x1="36" y1="75" x2="204" y2="75" stroke={C.border} strokeWidth="1" />
      <line x1="36" y1="100" x2="204" y2="100" stroke={C.border} strokeWidth="1" />
      <rect x="48" y="35" width="32" height="6" rx="3" fill={C.fg} opacity="0.65" />
      <rect x="104" y="35" width="32" height="6" rx="3" fill={C.fg} opacity="0.65" />
      <rect x="160" y="35" width="28" height="6" rx="3" fill={C.fg} opacity="0.65" />
      <rect x="48" y="60" width="38" height="5" rx="2.5" fill={C.line} />
      <rect x="104" y="60" width="28" height="5" rx="2.5" fill={C.accent} />
      <rect x="160" y="60" width="24" height="5" rx="2.5" fill={C.lineSoft} />
      <rect x="48" y="85" width="30" height="5" rx="2.5" fill={C.line} />
      <rect x="104" y="85" width="36" height="5" rx="2.5" fill={C.lineSoft} />
      <rect x="160" y="85" width="24" height="5" rx="2.5" fill={C.lineSoft} />
      <rect x="48" y="109" width="34" height="5" rx="2.5" fill={C.line} />
      <rect x="104" y="109" width="32" height="5" rx="2.5" fill={C.lineSoft} />
      <rect x="160" y="109" width="20" height="5" rx="2.5" fill={C.lineSoft} />
    </SvgFrame>
  ),

  '/components/theme-toggle': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="66"
        y="51"
        width="108"
        height="48"
        rx="24"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <circle
        cx="94"
        cy="75"
        r="18"
        fill={C.accentSoft}
        stroke={C.accentBorder}
        strokeWidth="1.25"
      />
      <circle cx="94" cy="75" r="6" fill={C.accent} />
      <path
        d="M94 63V65.5M94 84.5V87M82 75H84.5M103.5 75H106M85.5 66.5L87.3 68.3M100.7 81.7L102.5 83.5M102.5 66.5L100.7 68.3M87.3 81.7L85.5 83.5"
        stroke={C.accent}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M150 67.5A7.5 7.5 0 1 0 157.5 75A6 6 0 0 1 150 67.5Z"
        stroke={C.subtle}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </SvgFrame>
  ),

  // ── Typography ──────────────────────────────────────────────────────
  '/components/code': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="64"
        y="55"
        width="112"
        height="40"
        rx="8"
        fill={C.accentSoft}
        stroke={C.accentBorder}
        strokeWidth="1.5"
      />
      <path
        d="M98 67L89 75L98 83"
        stroke={C.accent}
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M142 67L151 75L142 83"
        stroke={C.accent}
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M124 64L116 86" stroke={C.accent} strokeWidth="2" strokeLinecap="round" />
    </SvgFrame>
  ),

  '/components/heading': (): React.JSX.Element => (
    <SvgFrame>
      <path
        d="M62 96L76 52H82L96 96M67.5 82H90.5"
        stroke={C.accent}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="112" y="56" width="76" height="10" rx="5" fill={C.fg} opacity="0.75" />
      <rect x="112" y="74" width="58" height="7" rx="3.5" fill={C.line} />
      <rect x="112" y="88" width="44" height="5" rx="2.5" fill={C.lineSoft} />
    </SvgFrame>
  ),

  '/components/kbd': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="70"
        y="55"
        width="42"
        height="42"
        rx="8"
        fill={C.recessed}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect
        x="70"
        y="51"
        width="42"
        height="40"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <path
        d="M86 67A3 3 0 1 1 89 70H93A3 3 0 1 1 96 67V75A3 3 0 1 1 93 72H89A3 3 0 1 1 86 75V67Z"
        stroke={C.fg}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect
        x="128"
        y="55"
        width="42"
        height="42"
        rx="8"
        fill={C.recessed}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect
        x="128"
        y="51"
        width="42"
        height="40"
        rx="8"
        fill={C.card}
        stroke={C.accent}
        strokeWidth="1.5"
      />
      <path
        d="M144 63V79M154 63L145 71L155 79"
        stroke={C.accent}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </SvgFrame>
  ),

  '/components/text': (): React.JSX.Element => (
    <SvgFrame>
      <rect x="44" y="42" width="152" height="8" rx="4" fill={C.fg} opacity="0.7" />
      <rect x="44" y="60" width="144" height="6" rx="3" fill={C.line} />
      <rect x="44" y="74" width="152" height="6" rx="3" fill={C.line} />
      <rect x="44" y="88" width="132" height="6" rx="3" fill={C.lineSoft} />
      <rect x="44" y="102" width="92" height="6" rx="3" fill={C.lineSoft} />
    </SvgFrame>
  ),

  // ── Overlays ────────────────────────────────────────────────────────
  '/components/dialog': (): React.JSX.Element => (
    <SvgFrame>
      <rect x="30" y="20" width="180" height="110" rx="9" fill={C.recessed} />
      <rect
        x="54"
        y="34"
        width="132"
        height="82"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="68" y="47" width="54" height="7" rx="3.5" fill={C.fg} opacity="0.75" />
      <path
        d="M168 47L174 53M174 47L168 53"
        stroke={C.subtle}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <rect x="68" y="64" width="104" height="5" rx="2.5" fill={C.line} />
      <rect x="68" y="75" width="84" height="5" rx="2.5" fill={C.lineSoft} />
      <rect x="108" y="92" width="30" height="14" rx="4" fill={C.recessed} />
      <rect x="144" y="92" width="30" height="14" rx="4" fill={C.accent} />
    </SvgFrame>
  ),

  '/components/menu': (): React.JSX.Element => (
    <SvgFrame>
      <rect
        x="58"
        y="24"
        width="56"
        height="22"
        rx="6"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="68" y="32" width="24" height="6" rx="3" fill={C.line} />
      <path
        d="M100 33L104 37L108 33"
        stroke={C.subtle}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="58"
        y="52"
        width="124"
        height="74"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="64" y="58" width="112" height="18" rx="4" fill={C.accentSoft} />
      <rect x="72" y="64" width="56" height="6" rx="3" fill={C.accent} />
      <rect x="72" y="84" width="68" height="5" rx="2.5" fill={C.line} />
      <line x1="66" y1="98" x2="174" y2="98" stroke={C.border} strokeWidth="1" />
      <rect x="72" y="108" width="50" height="5" rx="2.5" fill={C.lineSoft} />
    </SvgFrame>
  ),

  '/components/popover': (): React.JSX.Element => (
    <SvgFrame>
      <rect x="92" y="26" width="56" height="22" rx="6" fill={C.accent} />
      <rect x="104" y="34" width="32" height="6" rx="3" fill={C.accentFg} />
      <path
        d="M120 52L126 59H114L120 52Z"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect
        x="56"
        y="58"
        width="128"
        height="66"
        rx="8"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="70" y="72" width="64" height="7" rx="3.5" fill={C.fg} opacity="0.7" />
      <rect x="70" y="88" width="100" height="5" rx="2.5" fill={C.line} />
      <rect x="70" y="100" width="80" height="5" rx="2.5" fill={C.lineSoft} />
    </SvgFrame>
  ),

  '/components/tooltip': (): React.JSX.Element => (
    <SvgFrame>
      <rect x="74" y="38" width="92" height="32" rx="7" fill={C.fg} />
      <rect x="92" y="51" width="56" height="6" rx="3" fill={C.card} opacity="0.9" />
      <path d="M120 76L114 70H126L120 76Z" fill={C.fg} />
      <rect
        x="94"
        y="86"
        width="52"
        height="24"
        rx="6"
        fill={C.card}
        stroke={C.border}
        strokeWidth="1.5"
      />
      <rect x="106" y="95" width="28" height="6" rx="3" fill={C.line} />
    </SvgFrame>
  ),
};

export interface ComponentIllustrationProps {
  path: ComponentRoutePath;
}

export function ComponentIllustration({ path }: ComponentIllustrationProps): React.JSX.Element {
  const Illustration = ILLUSTRATIONS[path];
  return <Illustration />;
}

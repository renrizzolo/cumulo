'use client';

import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import * as Card from '@cumulo/core/components/Card';
import { Code } from '@cumulo/core/components/Code';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import { Text } from '@cumulo/core/components/Text';
import * as Timeline from '@cumulo/core/components/Timeline';
import { useTimeline } from '@cumulo/core/components/Timeline';
import { vars } from '@cumulo/core/contract';
import { style } from '@cumulo/css';
import React, { useMemo, useState } from 'react';

const SAMPLE_COUNT = 200;
const INCIDENT_START = 112;
const INCIDENT_END = 148;
const DEPLOY_INDEX = 110;
const MAX_LATENCY_MS = 220;

const SAMPLES: readonly number[] = Array.from({ length: SAMPLE_COUNT + 1 }, (_, i) => {
  const baseline = 42 + Math.sin(i * 0.22) * 8 + Math.cos(i * 0.47) * 5;
  const spike =
    i >= INCIDENT_START && i <= INCIDENT_END
      ? 110 * Math.sin(((i - INCIDENT_START) / (INCIDENT_END - INCIDENT_START)) * Math.PI) +
        Math.sin(i * 1.1) * 18
      : 0;
  return Math.max(12, Math.min(MAX_LATENCY_MS - 10, Math.round(baseline + spike)));
});

const chartTrackStyle = style(
  {
    minHeight: '140px',
    overflow: 'hidden',
  },
  'chart-timeline-track',
);

const chartSvgStyle = style(
  {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    display: 'block',
    pointerEvents: 'none',
  },
  'chart-timeline-svg',
);

function buildPaths(start: number, end: number): { line: string; area: string } {
  const span = Math.max(1, end - start);
  const firstIdx = Math.max(0, Math.floor(start));
  const lastIdx = Math.min(SAMPLE_COUNT, Math.ceil(end));
  const points: string[] = [];

  for (let i = firstIdx; i <= lastIdx; i += 1) {
    const x = ((i - start) / span) * 1000;
    const y = 100 - ((SAMPLES[i] ?? 0) / MAX_LATENCY_MS) * 90;
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }

  if (points.length === 0) {
    return { line: '', area: '' };
  }

  const firstX = ((firstIdx - start) / span) * 1000;
  const lastX = ((lastIdx - start) / span) * 1000;
  const line = `M ${points.join(' L ')}`;
  const area = `${line} L ${lastX.toFixed(1)},100 L ${firstX.toFixed(1)},100 Z`;
  return { line, area };
}

const CHART_LABELS: Timeline.TimelineLabels = {
  timeline: 'Request latency chart',
  scrubber: 'Inspect sample index',
  minimap: 'Full latency overview',
  minimapWindow: 'Visible sample window',
};

function MetricsChartWorkspace({ sampleIndex }: { sampleIndex: number }): React.ReactElement {
  const timeline = useTimeline();

  const { line, area } = useMemo(
    (): { line: string; area: string } => buildPaths(timeline.range.start, timeline.range.end),
    [timeline.range.start, timeline.range.end],
  );
  const overviewPaths = useMemo(
    (): { line: string; area: string } => buildPaths(0, SAMPLE_COUNT),
    [],
  );

  const clampedIndex = Math.max(0, Math.min(SAMPLE_COUNT, Math.round(sampleIndex)));
  const latencyMs = SAMPLES[clampedIndex] ?? 0;
  const inIncident = clampedIndex >= INCIDENT_START && clampedIndex <= INCIDENT_END;

  return (
    <VStack gap="md">
      <HStack justify="between" align="center" wrap="wrap" gap="sm">
        <HStack gap="sm" align="center">
          <Text size="sm" weight="medium">
            Sample #{clampedIndex}
          </Text>
          <Badge
            size="xs"
            color={inIncident ? 'yellow' : undefined}
            variant={inIncident ? 'primary' : 'outline'}
          >
            {latencyMs} ms
          </Badge>
        </HStack>
        <HStack gap="xs">
          <Button
            size="sm"
            variant="outline"
            onClick={() => timeline.zoomToRange(DEPLOY_INDEX - 15, INCIDENT_END + 17)}
          >
            Zoom to spike
          </Button>
          <Button size="sm" variant="ghost" onClick={() => timeline.resetZoom()}>
            Reset
          </Button>
        </HStack>
      </HStack>

      <Card.Root padding="none">
        <Timeline.Viewport>
          <Timeline.Ruler minTickSpacingPx={72} />
          <Timeline.Track className={chartTrackStyle.className}>
            <Timeline.Region
              id="incident-window"
              start={INCIDENT_START}
              end={INCIDENT_END}
              intent="warning"
            />
            <svg
              viewBox="0 0 1000 100"
              preserveAspectRatio="none"
              aria-hidden="true"
              className={chartSvgStyle.className}
            >
              <path d={area} fill={vars.primary.subtle} />
              <path
                d={line}
                fill="none"
                stroke={vars.primary.DEFAULT}
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <Timeline.Marker
              id="deploy-marker"
              time={DEPLOY_INDEX}
              aria-label={`Deploy v2.14 at sample ${DEPLOY_INDEX}`}
              title={`Deploy v2.14 at sample ${DEPLOY_INDEX}`}
            >
              D
            </Timeline.Marker>
            <Timeline.Scrubber step={1} largeStep={10} />
            <Timeline.Playhead />
          </Timeline.Track>
        </Timeline.Viewport>
      </Card.Root>

      <Card.Root padding="none">
        <Timeline.Minimap>
          <svg
            viewBox="0 0 1000 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className={chartSvgStyle.className}
          >
            <path d={overviewPaths.area} fill={vars.primary.subtle} />
            <path
              d={overviewPaths.line}
              fill="none"
              stroke={vars.primary.DEFAULT}
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </Timeline.Minimap>
      </Card.Root>

      <Surface level={1} bordered padding="sm" radius="md">
        <Text size="xs" color="muted">
          Uses Timeline&apos;s default decimal 1-2-5 ruler ticks and numeric formatting—no custom{' '}
          <Code>getTicks</Code> or time utilities required. Drag the minimap, Ctrl/Cmd + wheel to
          zoom, or hold Space and drag to pan.
        </Text>
      </Surface>
    </VStack>
  );
}

export function MetricsChartTimelineExample(): React.JSX.Element {
  const [sampleIndex, setSampleIndex] = useState(128);

  return (
    <Timeline.Root
      duration={SAMPLE_COUNT}
      currentTime={sampleIndex}
      onSeek={setSampleIndex}
      maxZoom={10}
      labels={CHART_LABELS}
    >
      <MetricsChartWorkspace sampleIndex={sampleIndex} />
    </Timeline.Root>
  );
}

'use client';

import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import { Text } from '@cumulo/core/components/Text';
import * as Timeline from '@cumulo/core/components/Timeline';
import {
  useTimeline,
  type TimelineRulerTick,
  type TimelineRulerTickContext,
} from '@cumulo/core/components/Timeline';
import { vars } from '@cumulo/core/contract';
import { useTimelineLanes } from '@cumulo/core/hooks/useTimelineLanes';
import { style } from '@cumulo/css';
import React, { useMemo, useState } from 'react';

interface SprintTask {
  readonly id: string;
  readonly title: string;
  readonly owner: string;
  readonly start: number;
  readonly end: number;
  readonly intent: 'default' | 'info' | 'success' | 'warning';
  readonly status: string;
}

interface Milestone {
  readonly id: string;
  readonly day: number;
  readonly label: string;
}

const TOTAL_DAYS = 42;
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const TASKS: readonly SprintTask[] = [
  {
    id: 'auth-api',
    title: 'Auth API',
    owner: 'Maya',
    start: 1,
    end: 11,
    intent: 'info',
    status: 'Done',
  },
  {
    id: 'schema-v2',
    title: 'Schema migration',
    owner: 'Leo',
    start: 4,
    end: 15,
    intent: 'default',
    status: 'In review',
  },
  {
    id: 'design-sys',
    title: 'Design system audit',
    owner: 'Priya',
    start: 7,
    end: 19,
    intent: 'success',
    status: 'In progress',
  },
  {
    id: 'billing-ui',
    title: 'Billing flows',
    owner: 'Sam',
    start: 12,
    end: 26,
    intent: 'warning',
    status: 'At risk',
  },
  {
    id: 'onboarding',
    title: 'Onboarding checklist',
    owner: 'Maya',
    start: 16,
    end: 28,
    intent: 'info',
    status: 'In progress',
  },
  {
    id: 'perf-pass',
    title: 'Latency tuning',
    owner: 'Leo',
    start: 22,
    end: 34,
    intent: 'default',
    status: 'Planned',
  },
  {
    id: 'qa-beta',
    title: 'Beta QA & polish',
    owner: 'Priya',
    start: 27,
    end: 39,
    intent: 'success',
    status: 'Planned',
  },
];

const MILESTONES: readonly Milestone[] = [
  { id: 'ms-freeze', day: 14, label: 'Design freeze' },
  { id: 'ms-beta', day: 28, label: 'Beta launch' },
  { id: 'ms-ga', day: 40, label: 'GA release' },
];

const regionLabelStyle = style(
  {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: vars.font.size.xs,
    fontWeight: vars.font.weight.medium,
  },
  'sprint-region-label',
);

const minimapBarStyle = style(
  {
    position: 'absolute',
    height: '4px',
    borderRadius: vars.radius.full,
    backgroundColor: vars.primary.DEFAULT,
    opacity: 0.45,
    pointerEvents: 'none',
  },
  'sprint-minimap-bar',
);

const milestoneTrackStyle = style(
  {
    minHeight: '36px',
  },
  'sprint-milestone-track',
);

function formatDay(day: number): string {
  const clamped = Math.max(0, Math.min(TOTAL_DAYS, Math.round(day)));
  const week = Math.floor(clamped / 7) + 1;
  const dayName = DAY_NAMES[clamped % 7] ?? 'Mon';
  return `W${week} ${dayName}`;
}

function getSprintTicks({
  start,
  end,
  viewportWidth,
  minTickSpacingPx,
}: TimelineRulerTickContext): readonly TimelineRulerTick[] {
  const span = end - start;
  if (span <= 0) return [];
  const effectiveWidth = viewportWidth > 0 ? viewportWidth : 600;
  const maxMajorTicks = Math.max(2, Math.floor(effectiveWidth / Math.max(1, minTickSpacingPx)));
  const ticks: TimelineRulerTick[] = [];

  if (span / 7 <= maxMajorTicks && span > 18) {
    const firstDay = Math.max(0, Math.floor(start));
    const lastDay = Math.min(TOTAL_DAYS, Math.ceil(end));
    for (let d = firstDay; d <= lastDay; d += 1) {
      const isWeekStart = d % 7 === 0;
      ticks.push({
        value: d,
        major: isWeekStart,
        label: isWeekStart ? `Week ${d / 7 + 1}` : undefined,
      });
    }
    return ticks;
  }

  const dayStep = Math.max(1, Math.ceil(span / maxMajorTicks));
  const firstDay = Math.max(0, Math.floor(start));
  const lastDay = Math.min(TOTAL_DAYS, Math.ceil(end));
  for (let d = firstDay; d <= lastDay; d += 1) {
    const major = d % dayStep === 0;
    ticks.push({
      value: d,
      major,
      label: major ? formatDay(d) : undefined,
    });
  }
  return ticks;
}

const SPRINT_LABELS: Timeline.TimelineLabels = {
  timeline: 'Release sprint schedule',
  scrubber: 'Current day marker',
  minimap: 'Schedule overview',
  minimapWindow: 'Visible schedule window',
  formatTick: formatDay,
  formatValueText: (day, total) => `${formatDay(day)} of ${formatDay(total)}`,
};

function SprintWorkspace(): React.ReactElement {
  const timeline = useTimeline();
  const [selectedTaskId, setSelectedTaskId] = useState<string>('billing-ui');

  const packed = useTimelineLanes(TASKS, { minGap: 0.4 });
  const selectedTask = useMemo(
    (): SprintTask | undefined => TASKS.find((task) => task.id === selectedTaskId),
    [selectedTaskId],
  );

  return (
    <VStack gap="md">
      <HStack justify="between" align="center" wrap="wrap" gap="sm">
        <Text size="sm" color="muted">
          Showing {formatDay(timeline.range.start)} – {formatDay(timeline.range.end)}
        </Text>
        <HStack gap="xs">
          <Button size="sm" variant="outline" onClick={() => timeline.zoomIn()}>
            Zoom in
          </Button>
          <Button size="sm" variant="outline" onClick={() => timeline.zoomOut()}>
            Zoom out
          </Button>
          <Button size="sm" variant="ghost" onClick={() => timeline.resetZoom()}>
            Reset
          </Button>
        </HStack>
      </HStack>

      <Timeline.Viewport>
        <Timeline.Ruler getTicks={getSprintTicks} minTickSpacingPx={84} />
        <Timeline.Track className={milestoneTrackStyle.className}>
          {MILESTONES.map((ms) => (
            <Timeline.Marker
              key={ms.id}
              id={ms.id}
              time={ms.day}
              aria-label={`${ms.label} (${formatDay(ms.day)})`}
              title={`${ms.label} (${formatDay(ms.day)})`}
            >
              {ms.label
                .split(' ')
                .map((word) => word[0])
                .join('')}
            </Timeline.Marker>
          ))}
          <Timeline.Scrubber step={1} largeStep={7} />
          <Timeline.Playhead />
        </Timeline.Track>
        <Timeline.Lanes laneCount={packed.laneCount}>
          {packed.items.map(({ item, lane }) => (
            <Timeline.Region
              key={item.id}
              id={item.id}
              start={item.start}
              end={item.end}
              lane={lane}
              intent={item.intent}
              interactive
              onSelect={(id) => setSelectedTaskId(id)}
              aria-label={`${item.title}, ${item.owner}, ${formatDay(item.start)} to ${formatDay(item.end)}`}
            >
              <span className={regionLabelStyle.className}>{item.title}</span>
            </Timeline.Region>
          ))}
        </Timeline.Lanes>
      </Timeline.Viewport>

      <Timeline.Minimap>
        {packed.items.map(({ item, lane }) => (
          <div
            key={item.id}
            aria-hidden="true"
            className={minimapBarStyle.className}
            style={{
              left: `${(item.start / TOTAL_DAYS) * 100}%`,
              width: `${((item.end - item.start) / TOTAL_DAYS) * 100}%`,
              top: `${8 + lane * 8}px`,
            }}
          />
        ))}
      </Timeline.Minimap>

      {selectedTask ? (
        <Surface level={1} bordered padding="sm" radius="md">
          <HStack justify="between" align="center" wrap="wrap" gap="sm">
            <HStack gap="sm" align="center">
              <Text size="sm" weight="medium">
                {selectedTask.title}
              </Text>
              <Badge size="xs" variant="outline">
                {selectedTask.owner}
              </Badge>
              <Badge size="xs" color={selectedTask.intent === 'warning' ? 'yellow' : 'blue'}>
                {selectedTask.status}
              </Badge>
            </HStack>
            <Text size="xs" color="muted">
              {formatDay(selectedTask.start)} – {formatDay(selectedTask.end)} (
              {selectedTask.end - selectedTask.start}d)
            </Text>
          </HStack>
        </Surface>
      ) : null}
    </VStack>
  );
}

export function SprintPlannerTimelineExample(): React.JSX.Element {
  return (
    <Timeline.Root duration={TOTAL_DAYS} defaultCurrentTime={16} maxZoom={6} labels={SPRINT_LABELS}>
      <SprintWorkspace />
    </Timeline.Root>
  );
}

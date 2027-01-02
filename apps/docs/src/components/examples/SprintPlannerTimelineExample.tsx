'use client';

import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import * as Card from '@cumulo/core/components/Card';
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
import type { ViewRange } from '@cumulo/core/hooks/useZoomPan';
import { style } from '@cumulo/css';
import React, { useCallback, useMemo, useState } from 'react';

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

const INITIAL_TASKS: readonly SprintTask[] = [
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
  const clamped = Math.max(0, Math.min(TOTAL_DAYS - 1, Math.round(day)));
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
    const lastDay = Math.min(TOTAL_DAYS - 1, Math.ceil(end));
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
  minimap: 'Schedule overview',
  minimapWindow: 'Visible schedule window',
  formatTick: formatDay,
  formatValueText: (day, total) => `${formatDay(day)} of ${formatDay(total)}`,
};

function SprintWorkspace(): React.ReactElement {
  const timeline = useTimeline();
  const [tasks, setTasks] = useState<readonly SprintTask[]>(INITIAL_TASKS);
  const [committedTasks, setCommittedTasks] = useState<readonly SprintTask[]>(INITIAL_TASKS);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('billing-ui');

  // Pack lanes from committedTasks so dragging an item does not jump rows mid-drag.
  // minGap: 0 allows adjacent tasks that are flush against each other (end === start) to share a lane.
  const packed = useTimelineLanes(committedTasks, { minGap: 0 });
  const laneById = useMemo((): ReadonlyMap<string, number> => {
    const map = new Map<string, number>();
    for (const entry of packed.items) {
      map.set(entry.item.id, entry.lane);
    }
    return map;
  }, [packed.items]);

  const handleTaskRangeChange = useCallback((id: string, nextRange: ViewRange): void => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === id ? { ...task, start: nextRange.start, end: nextRange.end } : task,
      ),
    );
  }, []);

  const handleTaskRangeChangeEnd = useCallback((id: string, nextRange: ViewRange): void => {
    const apply = (prev: readonly SprintTask[]): readonly SprintTask[] =>
      prev.map((task) =>
        task.id === id ? { ...task, start: nextRange.start, end: nextRange.end } : task,
      );
    setTasks(apply);
    setCommittedTasks(apply);
  }, []);

  const selectedTask = useMemo(
    (): SprintTask | undefined => tasks.find((task) => task.id === selectedTaskId),
    [tasks, selectedTaskId],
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

      <Card.Root padding="none">
        <Timeline.Viewport>
          <Timeline.Ruler getTicks={getSprintTicks} minTickSpacingPx={84} seekOnClick={false} />
          <Timeline.Track className={milestoneTrackStyle.className}>
            {MILESTONES.map((ms) => (
              <Timeline.Marker
                key={ms.id}
                id={ms.id}
                time={ms.day}
                seekOnSelect={false}
                aria-label={`${ms.label} (${formatDay(ms.day)})`}
                title={`${ms.label} (${formatDay(ms.day)})`}
              >
                {ms.label
                  .split(' ')
                  .map((word) => word[0])
                  .join('')}
              </Timeline.Marker>
            ))}
          </Timeline.Track>
          <Timeline.Lanes laneCount={packed.laneCount} syncHover>
            {tasks.map((task) => (
              <Timeline.Region
                key={task.id}
                id={task.id}
                start={task.start}
                end={task.end}
                lane={laneById.get(task.id) ?? 0}
                intent={task.intent}
                interactive
                movable
                resizable
                minSpan={1}
                onSelect={(id) => setSelectedTaskId(id)}
                onRangeChange={handleTaskRangeChange}
                onRangeChangeEnd={handleTaskRangeChangeEnd}
                aria-label={`${task.title}, ${task.owner}, ${formatDay(task.start)} to ${formatDay(task.end)}`}
              >
                <Text as="span" size="xs" weight="medium" truncate>
                  {task.title}
                </Text>
              </Timeline.Region>
            ))}
          </Timeline.Lanes>
          <Timeline.HoverLine showLabel />
        </Timeline.Viewport>
      </Card.Root>

      <Card.Root padding="none">
        <Timeline.Minimap>
          {tasks.map((task) => (
            <div
              key={task.id}
              aria-hidden="true"
              className={minimapBarStyle.className}
              style={{
                left: `${(task.start / TOTAL_DAYS) * 100}%`,
                width: `${((task.end - task.start) / TOTAL_DAYS) * 100}%`,
                top: `${8 + (laneById.get(task.id) ?? 0) * 8}px`,
              }}
            />
          ))}
        </Timeline.Minimap>
      </Card.Root>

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
              {Math.round((selectedTask.end - selectedTask.start) * 10) / 10}d) · Drag to move or
              resize edges
            </Text>
          </HStack>
        </Surface>
      ) : null}
    </VStack>
  );
}

export function SprintPlannerTimelineExample(): React.JSX.Element {
  return (
    <Timeline.Root
      duration={TOTAL_DAYS}
      defaultActiveItemId="billing-ui"
      maxZoom={6}
      snap={1}
      labels={SPRINT_LABELS}
    >
      <SprintWorkspace />
    </Timeline.Root>
  );
}

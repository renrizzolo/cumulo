'use client';

import * as Alert from '@cumulo/core/components/Alert';
import * as Avatar from '@cumulo/core/components/Avatar';
import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import * as Card from '@cumulo/core/components/Card';
import { Divider } from '@cumulo/core/components/Divider';
import * as Grid from '@cumulo/core/components/Grid';
import { Header } from '@cumulo/core/components/Header';
import { Heading } from '@cumulo/core/components/Heading';
import { Input } from '@cumulo/core/components/Input';
import { Kbd } from '@cumulo/core/components/Kbd';
import * as Popover from '@cumulo/core/components/Popover';
import { HStack, VStack } from '@cumulo/core/components/Stack';
import { Surface } from '@cumulo/core/components/Surface';
import { Text } from '@cumulo/core/components/Text';
import * as Timeline from '@cumulo/core/components/Timeline';
import { useTimeline } from '@cumulo/core/components/Timeline';
import { vars } from '@cumulo/core/contract';
import {
  findActiveTimelineItem,
  useTimelineClusters,
} from '@cumulo/core/hooks/useTimelineClusters';
import { useTimelineLanes } from '@cumulo/core/hooks/useTimelineLanes';
import { style } from '@cumulo/css';
import * as Media from '@cumulo/media/components/Media';
import { useMedia, useMediaTime } from '@cumulo/media/components/Media';
import * as Transport from '@cumulo/media/components/Transport';
import { Waveform, type WaveformRenderVariant } from '@cumulo/media/components/Waveform';
import { WebAudioBufferEngine } from '@cumulo/media/engine/webAudioEngine';
import { formatSpokenTime, formatTime, getTimeRulerTicks } from '@cumulo/media/utils/formatTime';
import { extractPeaks, normalizePeaks, type PeakPyramid } from '@cumulo/media/waveform/peaks';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

interface TrackComment {
  readonly id: string;
  readonly author: string;
  readonly initials: string;
  readonly time: number;
  readonly endTime?: number;
  readonly intent?: 'default' | 'info' | 'success' | 'warning';
  readonly text: string;
}

interface TrackSection {
  readonly id: string;
  readonly label: string;
  readonly start: number;
  readonly end: number;
  readonly intent: 'default' | 'info' | 'success' | 'warning';
}

const DEMO_DURATION = 32;

const DEMO_SECTIONS: readonly TrackSection[] = [
  { id: 'sec-intro', label: 'Intro', start: 0, end: 8, intent: 'info' },
  { id: 'sec-groove', label: 'Main Groove', start: 8, end: 20, intent: 'default' },
  { id: 'sec-bridge', label: 'Bridge', start: 20, end: 26, intent: 'warning' },
  { id: 'sec-outro', label: 'Outro', start: 26, end: 32, intent: 'success' },
];

const INITIAL_COMMENTS: readonly TrackComment[] = [
  {
    id: 'c1',
    author: 'Maya Lin',
    initials: 'ML',
    time: 2.4,
    text: 'Warm synth pad fades in nicely here — maybe pull down 200Hz by 1.5 dB.',
  },
  {
    id: 'c2',
    author: 'Devon Cole',
    initials: 'DC',
    time: 3.1,
    text: 'Agreed, subtle high-pass on the pad will leave room for the bass entrance.',
  },
  {
    id: 'c-range-1',
    author: 'Maya Lin',
    initials: 'ML',
    time: 6.5,
    endTime: 14.5,
    intent: 'info',
    text: 'Automate filter cutoff slowly across the intro-to-groove transition.',
  },
  {
    id: 'c-range-2',
    author: 'Devon Cole',
    initials: 'DC',
    time: 10.0,
    endTime: 18.0,
    intent: 'default',
    text: 'Keep bass mono below 120Hz through this entire groove phrase.',
  },
  {
    id: 'c3',
    author: 'Sora Takahashi',
    initials: 'ST',
    time: 10.5,
    text: 'Love the harmonic swell right as the groove locks in.',
  },
  {
    id: 'c-range-3',
    author: 'Sora Takahashi',
    initials: 'ST',
    time: 16.0,
    endTime: 23.5,
    intent: 'warning',
    text: 'Subtle tape saturation lift leading into the bridge.',
  },
  {
    id: 'c4',
    author: 'Maya Lin',
    initials: 'ML',
    time: 18.2,
    text: 'Check stereo width before the bridge transition.',
  },
  {
    id: 'c5',
    author: 'Devon Cole',
    initials: 'DC',
    time: 24.0,
    text: 'Clean resolution heading into the outro.',
  },
  {
    id: 'c-range-own',
    author: 'You',
    initials: 'YO',
    time: 20.5,
    endTime: 26.5,
    intent: 'success',
    text: 'Trim reverb tail slightly before the outro drop (drag to move or resize).',
  },
];

const commentRowStyle = style(
  {
    width: '100%',
    textAlign: 'start',
    padding: vars.spacing.sm,
    borderRadius: vars.radius.md,
    border: `1px solid ${vars.border}`,
    backgroundColor: vars.surface.bg.DEFAULT,
    cursor: 'pointer',
    selectors: {
      '&:hover, &[data-hovered="true"]': {
        borderColor: vars.grey['400'],
        backgroundColor: vars.surface.bg.x1,
      },
      '&[data-active="true"]': {
        borderColor: vars.grey['500'],
        backgroundColor: vars.surface.bg.x2,
        boxShadow: vars.shadow['0'],
      },
    },
  },
  'audio-playground-comment-row',
);

const commentSelectButtonStyle = style(
  {
    width: '100%',
    padding: 0,
    border: 'none',
    backgroundColor: 'transparent',
    textAlign: 'start',
    cursor: 'pointer',
    color: 'inherit',
  },
  'audio-playground-comment-select',
);

const popoverBodyStyle = style(
  {
    maxWidth: '18rem',
  },
  'audio-playground-popover-body',
);

const commentMarkerStyle = style(
  {
    top: 'auto',
    bottom: vars.spacing.xs,
  },
  'audio-playground-comment-marker',
);

/**
 * Generates deterministic fallback peaks so SSR and initial render show a rich waveform
 * before Web Audio synthesizes the playable AudioBuffer.
 */
function buildFallbackPeaks(): PeakPyramid {
  const count = 512;
  const amps = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const envelope = Math.sin(t * Math.PI) * 0.65 + 0.25;
    const beat = 0.55 + 0.45 * Math.abs(Math.sin(t * Math.PI * 32));
    const detail = 0.8 + 0.2 * Math.sin(i * 1.7);
    amps[i] = Math.min(0.98, envelope * beat * detail);
  }
  return normalizePeaks(amps, { format: 'amplitudes', duration: DEMO_DURATION });
}

/**
 * Synthesizes a 32-second ambient chord progression in-browser using Web Audio API
 * so the playground plays real audio with zero external media dependencies.
 */
function synthesizeDemoAudioBuffer(ctx: AudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * DEMO_DURATION);
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  const chords = [
    [220, 261.63, 329.63, 392.0], // Am7
    [174.61, 220, 261.63, 329.63], // Fmaj7
    [130.81, 196.0, 246.94, 329.63], // Cmaj7
    [196.0, 246.94, 293.66, 392.0], // G6
  ];

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.floor(t / 4) % chords.length;
    const chord = chords[chordIdx];
    const barPhase = (t % 4) / 4;
    const barEnv = Math.sin(Math.min(1, barPhase * 6) * (Math.PI / 2)) * (1 - barPhase * 0.35);
    const pulse = 0.65 + 0.35 * Math.sin(t * Math.PI * 2);
    const fadeIn = Math.min(1, t / 1.5);
    const fadeOut = Math.min(1, (DEMO_DURATION - t) / 2.5);
    const master = fadeIn * fadeOut * barEnv * pulse * 0.16;

    let sampleL = 0;
    let sampleR = 0;
    for (let n = 0; n < chord.length; n++) {
      const freq = chord[n];
      sampleL += Math.sin(2 * Math.PI * freq * t);
      sampleR += Math.sin(2 * Math.PI * (freq * 1.003) * t + n * 0.4);
    }

    left[i] = Math.max(-1, Math.min(1, sampleL * master));
    right[i] = Math.max(-1, Math.min(1, sampleR * master));
  }

  return buffer;
}

interface PlaygroundWorkspaceProps {
  peaks: PeakPyramid;
  variant: WaveformRenderVariant;
  isDemoTrack: boolean;
  comments: readonly TrackComment[];
  followPlayback: Timeline.TimelineFollowMode;
  onToggleFollow: () => void;
  selectionMode: boolean;
  onToggleSelectionMode: () => void;
  snapEnabled: boolean;
  onToggleSnap: () => void;
  onAddComment: (time: number, text: string, endTime?: number) => void;
  onUpdateCommentRange: (id: string, nextRange: { start: number; end: number }) => void;
}

function PlaygroundWorkspace({
  peaks,
  variant,
  isDemoTrack,
  comments,
  followPlayback,
  onToggleFollow,
  selectionMode,
  onToggleSelectionMode,
  snapEnabled,
  onToggleSnap,
  onAddComment,
  onUpdateCommentRange,
}: PlaygroundWorkspaceProps): React.ReactElement {
  const media = useMedia();
  const timeline = useTimeline();
  const throttledTime = useMediaTime(250);
  const [draftText, setDraftText] = useState('');
  const commentInputRef = useRef<HTMLInputElement | null>(null);
  const [loopIn, setLoopIn] = useState((): number | null => null);
  const [loopOut, setLoopOut] = useState((): number | null => null);
  const [previewRanges, setPreviewRanges] = useState<
    Readonly<Record<string, { start: number; end: number }>>
  >(() => ({}));

  const customLoopRange = useMemo((): { start: number; end: number } | undefined => {
    if (loopIn !== null && loopOut !== null && loopOut > loopIn + 0.1) {
      return { start: loopIn, end: loopOut };
    }
    return undefined;
  }, [loopIn, loopOut]);

  const activeLoopRange = useMemo((): { start: number; end: number } | null => {
    if (typeof media.state.loop === 'object') {
      return media.state.loop;
    }
    return null;
  }, [media.state.loop]);

  const handleSetLoopIn = useCallback((): void => {
    const t = Math.round(media.getCurrentTime() * 10) / 10;
    setLoopIn(t);
    if (loopOut !== null && loopOut > t + 0.1) {
      media.setLoop({ start: t, end: loopOut });
    }
  }, [media, loopOut]);

  const handleSetLoopOut = useCallback((): void => {
    const t = Math.round(media.getCurrentTime() * 10) / 10;
    const start = loopIn ?? 0;
    if (t > start + 0.1) {
      setLoopIn(start);
      setLoopOut(t);
      media.setLoop({ start, end: t });
    }
  }, [media, loopIn]);

  const handleClearLoop = useCallback((): void => {
    setLoopIn(null);
    setLoopOut(null);
    media.setLoop(false);
  }, [media]);

  const sortedComments = useMemo(
    (): readonly TrackComment[] => comments.toSorted((a, b) => a.time - b.time),
    [comments],
  );

  const pointComments = useMemo(
    (): readonly TrackComment[] => sortedComments.filter((c) => c.endTime === undefined),
    [sortedComments],
  );

  const rangeLaneInputs = useMemo(
    () =>
      comments
        .filter((c): c is TrackComment & { readonly endTime: number } => c.endTime !== undefined)
        .map((comment) => ({
          id: comment.id,
          start: comment.time,
          end: comment.endTime,
          comment,
        })),
    [comments],
  );

  const packedRangeComments = useTimelineLanes(rangeLaneInputs, { minGap: 0.25 });
  const rangeLaneById = useMemo((): ReadonlyMap<string, number> => {
    const map = new Map<string, number>();
    for (const entry of packedRangeComments.items) {
      map.set(entry.item.id, entry.lane);
    }
    return map;
  }, [packedRangeComments.items]);

  const clusters = useTimelineClusters(pointComments, {
    viewStart: timeline.range.start,
    viewEnd: timeline.range.end,
    viewportWidth: timeline.viewportWidth,
    minDistancePx: 26,
  });

  const playingComment = useMemo(
    (): TrackComment | null => findActiveTimelineItem(pointComments, throttledTime, 0.75),
    [pointComments, throttledTime],
  );

  const handleSelectComment = useCallback(
    (comment: TrackComment): void => {
      timeline.setActiveItemId(comment.id);
      media.seek(comment.time);
      timeline.scrollToTime(comment.time, 'center');
    },
    [timeline, media],
  );

  const handleCommentRangeChange = useCallback(
    (id: string, nextRange: { start: number; end: number }): void => {
      setPreviewRanges((prev) => ({ ...prev, [id]: nextRange }));
    },
    [],
  );

  const handleCommentRangeChangeEnd = useCallback(
    (id: string, nextRange: { start: number; end: number }): void => {
      setPreviewRanges((prev) => {
        const { [id]: _removed, ...rest } = prev;
        return rest;
      });
      onUpdateCommentRange(id, nextRange);
    },
    [onUpdateCommentRange],
  );

  const handleSubmitDraft = useCallback(
    (event: React.FormEvent<HTMLElement>): void => {
      event.preventDefault();
      const trimmed = draftText.trim();
      if (!trimmed) return;
      if (timeline.selection && timeline.selection.end - timeline.selection.start > 0.05) {
        onAddComment(timeline.selection.start, trimmed, timeline.selection.end);
        timeline.setSelection(null);
      } else {
        onAddComment(media.getCurrentTime(), trimmed);
      }
      setDraftText('');
    },
    [draftText, onAddComment, media, timeline],
  );

  const activeSelection = timeline.selection;
  const displayedLoopRange = activeLoopRange ?? customLoopRange;

  const isLoopMatching = useCallback(
    (start: number, end: number): boolean =>
      activeLoopRange !== null &&
      Math.abs(activeLoopRange.start - start) < 0.05 &&
      Math.abs(activeLoopRange.end - end) < 0.05,
    [activeLoopRange],
  );

  const handleLoopRangeChange = useCallback(
    (nextRange: { start: number; end: number }): void => {
      setLoopIn(nextRange.start);
      setLoopOut(nextRange.end);
      if (activeLoopRange !== null) {
        media.setLoop(nextRange);
      }
    },
    [activeLoopRange, media],
  );

  const handleToggleRangeLoop = useCallback(
    (start: number, end: number): void => {
      if (isLoopMatching(start, end)) {
        media.setLoop(false);
        return;
      }
      setLoopIn(start);
      setLoopOut(end);
      media.setLoop({ start, end });
    },
    [isLoopMatching, media],
  );

  const handleRulerSetLoopIn = useCallback(
    (time: number): void => {
      const clampedIn = Math.max(0, Math.min(timeline.duration, time));
      const existingOut = loopOut ?? activeLoopRange?.end ?? null;
      const nextOut =
        existingOut !== null && existingOut > clampedIn + 0.1
          ? existingOut
          : Math.min(timeline.duration, clampedIn + 4);
      setLoopIn(clampedIn);
      setLoopOut(nextOut);
      if (activeLoopRange !== null && nextOut > clampedIn + 0.1) {
        media.setLoop({ start: clampedIn, end: nextOut });
      }
    },
    [timeline.duration, loopOut, activeLoopRange, media],
  );

  const handleRulerSetLoopOut = useCallback(
    (time: number): void => {
      const clampedOut = Math.max(0, Math.min(timeline.duration, time));
      const existingIn = loopIn ?? activeLoopRange?.start ?? null;
      const nextIn =
        existingIn !== null && existingIn < clampedOut - 0.1
          ? existingIn
          : Math.max(0, clampedOut - 4);
      setLoopIn(nextIn);
      setLoopOut(clampedOut);
      if (activeLoopRange !== null && clampedOut > nextIn + 0.1) {
        media.setLoop({ start: nextIn, end: clampedOut });
      }
    },
    [timeline.duration, loopIn, activeLoopRange, media],
  );

  return (
    <Grid.Root columns={{ initial: 1, lg: 3 }} gap="xl">
      <Grid.Item colSpan={{ initial: 1, lg: 2 }}>
        <VStack gap="lg">
          <Card.Root padding="none">
            <Timeline.Viewport>
              <Timeline.Ruler
                getTicks={getTimeRulerTicks}
                onSetRangeStart={handleRulerSetLoopIn}
                onSetRangeEnd={handleRulerSetLoopOut}
              >
                {displayedLoopRange ? (
                  <Timeline.LoopRange
                    start={displayedLoopRange.start}
                    end={displayedLoopRange.end}
                    active={activeLoopRange !== null}
                    onRangeChange={handleLoopRangeChange}
                  />
                ) : null}
              </Timeline.Ruler>
              <Timeline.Track>
                <Waveform peaks={peaks} variant={variant} size="lg" />
                {isDemoTrack
                  ? DEMO_SECTIONS.map((section) => (
                      <Timeline.Region
                        key={section.id}
                        id={section.id}
                        start={section.start}
                        end={section.end}
                        intent={section.intent}
                        interactive
                        aria-label={`${section.label} (${formatTime(section.start)} to ${formatTime(section.end)})`}
                        onSelect={(_id, range) => {
                          setLoopIn(range.start);
                          setLoopOut(range.end);
                          media.seek(range.start);
                          media.setLoop(range);
                        }}
                      >
                        <Text as="span" size="2xs" weight="semibold" truncate>
                          {section.label}
                        </Text>
                      </Timeline.Region>
                    ))
                  : null}
                <Timeline.Selection>
                  {activeSelection ? (
                    <>
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() => commentInputRef.current?.focus()}
                      >
                        Comment
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() => {
                          setLoopIn(activeSelection.start);
                          setLoopOut(activeSelection.end);
                          media.seek(activeSelection.start);
                          media.setLoop(activeSelection);
                        }}
                      >
                        Loop
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() =>
                          timeline.zoomToRange(activeSelection.start, activeSelection.end)
                        }
                      >
                        Zoom
                      </Button>
                      <Button size="xs" variant="ghost" onClick={() => timeline.setSelection(null)}>
                        Clear
                      </Button>
                    </>
                  ) : null}
                </Timeline.Selection>
                {clusters.map((entry) => {
                  if (entry.type === 'cluster') {
                    return (
                      <Popover.Root key={entry.id}>
                        <Popover.Trigger
                          render={
                            <Timeline.Marker
                              id={entry.id}
                              time={entry.time}
                              seekOnSelect={false}
                              aria-label={`${entry.items.length} comments near ${formatTime(entry.time)}`}
                              className={commentMarkerStyle.className}
                            >
                              {entry.items.length}
                            </Timeline.Marker>
                          }
                        />
                        <Popover.Content placement="top">
                          <VStack gap="sm" className={popoverBodyStyle.className}>
                            <HStack justify="between" align="center" gap="sm">
                              <Text size="xs" weight="semibold">
                                {entry.items.length} comments
                              </Text>
                              <Button
                                size="xs"
                                variant="ghost"
                                onClick={() =>
                                  timeline.zoomToRange(
                                    Math.max(0, entry.minTime - 2),
                                    Math.min(timeline.duration, entry.maxTime + 2),
                                  )
                                }
                              >
                                Zoom in
                              </Button>
                            </HStack>
                            {entry.items.map((item) => (
                              <VStack key={item.id} gap="sm">
                                <HStack gap="xs" align="center">
                                  <Badge size="sm" variant="secondary">
                                    {formatTime(item.time)}
                                  </Badge>
                                  <Text size="xs" weight="medium">
                                    {item.author}
                                  </Text>
                                </HStack>
                                <Text size="xs" color="muted">
                                  {item.text}
                                </Text>
                              </VStack>
                            ))}
                          </VStack>
                        </Popover.Content>
                      </Popover.Root>
                    );
                  }

                  const comment = entry.item;
                  return (
                    <Popover.Root key={comment.id}>
                      <Popover.Trigger
                        render={
                          <Timeline.Marker
                            id={comment.id}
                            time={comment.time}
                            aria-label={`${comment.author} at ${formatTime(comment.time)}`}
                            className={commentMarkerStyle.className}
                          >
                            {comment.initials}
                          </Timeline.Marker>
                        }
                      />
                      <Popover.Content placement="top">
                        <VStack gap="sm" className={popoverBodyStyle.className}>
                          <HStack gap="xs" align="center" justify="between">
                            <HStack gap="xs" align="center">
                              <Avatar.Root size="xs">
                                <Avatar.Fallback>{comment.initials}</Avatar.Fallback>
                              </Avatar.Root>
                              <Text size="xs" weight="semibold">
                                {comment.author}
                              </Text>
                            </HStack>
                            <Badge size="sm" variant="secondary">
                              {formatTime(comment.time)}
                            </Badge>
                          </HStack>
                          <Text size="xs" color="muted">
                            {comment.text}
                          </Text>
                        </VStack>
                      </Popover.Content>
                    </Popover.Root>
                  );
                })}
                <Timeline.Scrubber step={0.5} largeStep={4} />
                <Timeline.HoverLine showLabel formatLabel={(t) => formatTime(t)} />
                <Timeline.Playhead />
              </Timeline.Track>
              <Timeline.Lanes laneCount={packedRangeComments.laneCount} syncHover>
                {rangeLaneInputs.map((entry) => {
                  const { comment } = entry;
                  const preview = previewRanges[comment.id];
                  const displayStart = preview?.start ?? entry.start;
                  const displayEnd = preview?.end ?? entry.end;
                  const lane = rangeLaneById.get(comment.id) ?? 0;
                  const isOwn = comment.author === 'You';
                  const isLoopingThis = isLoopMatching(displayStart, displayEnd);
                  return (
                    <Popover.Root key={comment.id}>
                      <Popover.Trigger
                        render={
                          <Timeline.Region
                            id={comment.id}
                            start={displayStart}
                            end={displayEnd}
                            lane={lane}
                            intent={comment.intent ?? 'info'}
                            interactive
                            movable={isOwn}
                            resizable={isOwn}
                            minSpan={0.5}
                            onRangeChange={isOwn ? handleCommentRangeChange : undefined}
                            onRangeChangeEnd={isOwn ? handleCommentRangeChangeEnd : undefined}
                            aria-label={`${comment.author} (${formatTime(displayStart)} to ${formatTime(displayEnd)}): ${comment.text}`}
                            onSelect={() => {
                              media.seek(displayStart);
                            }}
                          >
                            <Text as="span" size="xs" weight="medium" truncate>
                              {comment.initials}: {comment.text}
                            </Text>
                          </Timeline.Region>
                        }
                      />
                      <Popover.Content placement="bottom">
                        <VStack gap="sm" className={popoverBodyStyle.className}>
                          <HStack gap="xs" align="center" justify="between">
                            <HStack gap="xs" align="center">
                              <Avatar.Root size="xs">
                                <Avatar.Fallback>{comment.initials}</Avatar.Fallback>
                              </Avatar.Root>
                              <Text size="xs" weight="semibold">
                                {comment.author}
                              </Text>
                            </HStack>
                            <Badge size="sm" variant="secondary">
                              {formatTime(displayStart)} – {formatTime(displayEnd)}
                            </Badge>
                          </HStack>
                          <Text size="xs" color="muted">
                            {comment.text}
                          </Text>
                          <HStack justify="end">
                            <Button
                              size="xs"
                              variant={isLoopingThis ? 'primary' : 'outline'}
                              aria-pressed={isLoopingThis}
                              onClick={() => handleToggleRangeLoop(displayStart, displayEnd)}
                            >
                              {isLoopingThis ? 'Looping' : 'Loop'}
                            </Button>
                          </HStack>
                        </VStack>
                      </Popover.Content>
                    </Popover.Root>
                  );
                })}
              </Timeline.Lanes>
            </Timeline.Viewport>
          </Card.Root>

          <Card.Root padding="none">
            <Timeline.Minimap>
              <Waveform
                peaks={peaks}
                variant={variant}
                viewStart={0}
                viewEnd={timeline.duration}
                size="sm"
              />
            </Timeline.Minimap>
          </Card.Root>

          <Surface level={1} padding="md" radius="md" bordered>
            <VStack gap="md">
              <HStack justify="between" align="center" wrap="wrap" gap="sm">
                <Transport.Root shortcuts="global">
                  <Transport.SkipButton direction="back" seconds={5} />
                  <Transport.PlayButton />
                  <Transport.SkipButton direction="forward" seconds={5} />
                  <Transport.Time mode="elapsed-duration" />
                  <Transport.LoopButton range={customLoopRange} />
                  <Transport.PlaybackRate />
                  <Transport.Volume />
                  <Transport.ZoomControls />
                </Transport.Root>
              </HStack>

              <Divider />

              <HStack justify="between" align="center" wrap="wrap" gap="sm">
                <HStack gap="xs" wrap="wrap" align="center">
                  <Button
                    size="xs"
                    variant={selectionMode ? 'primary' : 'outline'}
                    aria-pressed={selectionMode}
                    onClick={onToggleSelectionMode}
                  >
                    Select range <Kbd>Alt</Kbd>
                  </Button>
                  <Button
                    size="xs"
                    variant={snapEnabled ? 'primary' : 'outline'}
                    aria-pressed={snapEnabled}
                    onClick={onToggleSnap}
                  >
                    {snapEnabled ? 'Snap: 0.25s' : 'Snap: Off'}
                  </Button>
                  <Button
                    size="xs"
                    variant={followPlayback ? 'primary' : 'outline'}
                    aria-pressed={Boolean(followPlayback)}
                    onClick={onToggleFollow}
                  >
                    {followPlayback === 'keepInBounds'
                      ? 'Follow: Bounds'
                      : followPlayback
                        ? 'Follow: Center'
                        : 'Follow: Off'}
                  </Button>
                  <Button size="xs" variant="outline" onClick={handleSetLoopIn}>
                    Loop In{loopIn !== null ? ` (${formatTime(loopIn)})` : ''}
                  </Button>
                  <Button size="xs" variant="outline" onClick={handleSetLoopOut}>
                    Loop Out{loopOut !== null ? ` (${formatTime(loopOut)})` : ''}
                  </Button>
                  {media.state.loop !== false || loopIn !== null || loopOut !== null ? (
                    <Button size="xs" variant="ghost" onClick={handleClearLoop}>
                      Clear loop
                    </Button>
                  ) : null}
                </HStack>

                {media.state.loop !== false ? (
                  <Badge size="sm" variant="primary">
                    {activeLoopRange
                      ? `Loop ${formatTime(activeLoopRange.start)} – ${formatTime(activeLoopRange.end)}`
                      : 'Looping full track'}
                  </Badge>
                ) : null}
              </HStack>
            </VStack>
          </Surface>

          {isDemoTrack ? (
            <HStack gap="xs" wrap="wrap" align="center">
              <Text size="xs" color="muted">
                Sections:
              </Text>
              {DEMO_SECTIONS.map((sec) => (
                <Button
                  key={sec.id}
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    setLoopIn(sec.start);
                    setLoopOut(sec.end);
                    media.seek(sec.start);
                    media.setLoop({ start: sec.start, end: sec.end });
                    timeline.zoomToRange(sec.start, sec.end);
                  }}
                >
                  {sec.label}
                </Button>
              ))}
            </HStack>
          ) : null}
        </VStack>
      </Grid.Item>

      <Grid.Item colSpan={{ initial: 1, lg: 1 }}>
        <Card.Root gap="md">
          <Card.Header
            title={
              <Heading as="h2" size="sm">
                Timed Comments ({sortedComments.length})
              </Heading>
            }
            description="Drag with Alt/Option or toggle Select range to comment on a span."
          />
          <Card.Body gap="sm">
            {sortedComments.length === 0 ? (
              <Text size="xs" color="muted">
                No comments on this track yet. Click the waveform or drag with Alt/Option to add
                one.
              </Text>
            ) : null}
            {sortedComments.map((comment) => {
              const isRange = comment.endTime !== undefined;
              const isPlayingInRange =
                isRange &&
                comment.endTime !== undefined &&
                throttledTime >= comment.time &&
                throttledTime <= comment.endTime;
              const isActive =
                timeline.activeItemId === comment.id ||
                playingComment?.id === comment.id ||
                isPlayingInRange;
              const isHovered = timeline.hoveredItemId === comment.id;
              const timeBadge =
                comment.endTime !== undefined
                  ? `${formatTime(comment.time)} – ${formatTime(comment.endTime)}`
                  : formatTime(comment.time);
              const endTime = comment.endTime;
              const isLoopingThis = endTime !== undefined && isLoopMatching(comment.time, endTime);
              return (
                <div
                  key={comment.id}
                  data-active={isActive ? 'true' : 'false'}
                  data-hovered={isHovered ? 'true' : 'false'}
                  className={commentRowStyle.className}
                  onPointerEnter={() => timeline.setHoveredItemId(comment.id)}
                  onPointerLeave={() => {
                    if (timeline.hoveredItemId === comment.id) {
                      timeline.setHoveredItemId(null);
                    }
                  }}
                >
                  <VStack gap="sm">
                    <button
                      type="button"
                      aria-label={`${comment.author} at ${timeBadge}: ${comment.text}`}
                      className={commentSelectButtonStyle.className}
                      onClick={() => handleSelectComment(comment)}
                    >
                      <VStack gap="sm">
                        <HStack justify="between" align="center" gap="xs">
                          <HStack gap="xs" align="center">
                            <Avatar.Root size="xs">
                              <Avatar.Fallback>{comment.initials}</Avatar.Fallback>
                            </Avatar.Root>
                            <Text size="xs" weight="semibold">
                              {comment.author}
                            </Text>
                          </HStack>
                          <Badge size="sm" variant={isActive ? 'primary' : 'secondary'}>
                            {timeBadge}
                          </Badge>
                        </HStack>
                        <Text size="xs" color="muted">
                          {comment.text}
                        </Text>
                      </VStack>
                    </button>
                    {endTime !== undefined ? (
                      <HStack justify="end">
                        <Button
                          size="xs"
                          variant={isLoopingThis ? 'primary' : 'outline'}
                          aria-pressed={isLoopingThis}
                          aria-label={`Loop ${comment.author} range ${timeBadge}`}
                          onClick={() => handleToggleRangeLoop(comment.time, endTime)}
                        >
                          {isLoopingThis ? 'Looping' : 'Loop'}
                        </Button>
                      </HStack>
                    ) : null}
                  </VStack>
                </div>
              );
            })}
          </Card.Body>
          <Divider />
          <Card.Footer>
            <VStack as="form" width="full" gap="xs" onSubmit={handleSubmitDraft}>
              {activeSelection && activeSelection.end - activeSelection.start > 0.05 ? (
                <HStack justify="between" align="center" gap="xs">
                  <Badge size="sm" variant="primary">
                    Range {formatTime(activeSelection.start)} – {formatTime(activeSelection.end)}
                  </Badge>
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={() => timeline.setSelection(null)}
                  >
                    Clear
                  </Button>
                </HStack>
              ) : null}
              <HStack gap="xs" align="center">
                <Input
                  ref={commentInputRef}
                  size="sm"
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder={
                    activeSelection && activeSelection.end - activeSelection.start > 0.05
                      ? `Comment on ${formatTime(activeSelection.start)} – ${formatTime(activeSelection.end)}...`
                      : `Comment at ${formatTime(throttledTime)}...`
                  }
                  aria-label="Add a comment"
                />
                <Button type="submit" size="sm" disabled={!draftText.trim()}>
                  Post
                </Button>
              </HStack>
            </VStack>
          </Card.Footer>
        </Card.Root>
      </Grid.Item>
    </Grid.Root>
  );
}

/**
 * Interactive scratchpad demonstrating `@cumulo/core` Timeline + `@cumulo/media`
 * playback engine, multi-resolution Waveform, Transport controls, clustered markers,
 * anchored comment Popovers, and a synced comment panel.
 */
export function AudioPlayground(): React.ReactElement {
  const [engine, setEngine] = useState((): WebAudioBufferEngine | null => null);
  const [peaks, setPeaks] = useState((): PeakPyramid => buildFallbackPeaks());
  const [variant, setVariant] = useState((): WaveformRenderVariant => 'bars');
  const [followPlayback, setFollowPlayback] = useState((): Timeline.TimelineFollowMode => false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [snapEnabled, setSnapEnabled] = useState(false);
  const [comments, setComments] = useState((): readonly TrackComment[] => INITIAL_COMMENTS);
  const [uploadedFileName, setUploadedFileName] = useState((): string | null => null);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [uploadError, setUploadError] = useState((): string | null => null);
  const [trackKey, setTrackKey] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeResourceRef = useRef<{ engine: WebAudioBufferEngine; ctx: AudioContext } | null>(
    null,
  );
  const loadControllerRef = useRef<AbortController | null>(null);

  const disposeActiveResource = useCallback((): void => {
    const active = activeResourceRef.current;
    if (!active) return;
    activeResourceRef.current = null;
    active.engine.destroy();
    void active.ctx.close();
  }, []);

  const loadDemoTrack = useCallback(
    (signal: AbortSignal, resetUi: boolean): void => {
      if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return;
      const ctx = new AudioContext();
      const buffer = synthesizeDemoAudioBuffer(ctx);
      const extracted = extractPeaks(buffer, { baseResolution: 2048, normalize: true });
      const nextEngine = new WebAudioBufferEngine({ buffer, audioContext: ctx });

      void Promise.resolve().then(() => {
        if (signal.aborted) {
          nextEngine.destroy();
          void ctx.close();
          return;
        }
        disposeActiveResource();
        activeResourceRef.current = { engine: nextEngine, ctx };
        setPeaks(extracted);
        setEngine(nextEngine);
        setUploadedFileName(null);
        setUploadError(null);
        setIsLoadingAudio(false);
        if (resetUi) {
          setComments(INITIAL_COMMENTS);
          setTrackKey((prev) => prev + 1);
        }
      });
    },
    [disposeActiveResource],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadControllerRef.current = controller;
    loadDemoTrack(controller.signal, false);

    return () => {
      loadControllerRef.current?.abort();
      loadControllerRef.current = null;
      disposeActiveResource();
    };
  }, [loadDemoTrack, disposeActiveResource]);

  const handleFileChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
      const file = event.currentTarget.files?.[0];
      // Clear input value so re-selecting the same file triggers onChange again.
      event.currentTarget.value = '';
      if (!file) return;
      if (typeof window === 'undefined' || typeof AudioContext === 'undefined') {
        setUploadError('Web Audio API is not available in this browser.');
        return;
      }

      loadControllerRef.current?.abort();
      const controller = new AbortController();
      loadControllerRef.current = controller;

      setIsLoadingAudio(true);
      setUploadError(null);

      let ctx: AudioContext | null = null;
      try {
        ctx = new AudioContext();
        const arrayBuffer = await file.arrayBuffer();
        if (controller.signal.aborted) {
          void ctx.close().catch(() => {});
          return;
        }
        const decoded = await ctx.decodeAudioData(arrayBuffer);
        if (controller.signal.aborted) {
          void ctx.close().catch(() => {});
          return;
        }
        const extracted = extractPeaks(decoded, { baseResolution: 4096, normalize: true });
        const nextEngine = new WebAudioBufferEngine({ buffer: decoded, audioContext: ctx });

        disposeActiveResource();
        activeResourceRef.current = { engine: nextEngine, ctx };
        setPeaks(extracted);
        setEngine(nextEngine);
        setUploadedFileName(file.name);
        setComments([]);
        setTrackKey((prev) => prev + 1);
      } catch {
        if (ctx && ctx.state !== 'closed') {
          void ctx.close().catch(() => {});
        }
        if (!controller.signal.aborted) {
          setUploadError(
            'Could not decode that audio file. Try a WAV, MP3, OGG, M4A, or FLAC file.',
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingAudio(false);
        }
      }
    },
    [disposeActiveResource],
  );

  const handleResetDemo = useCallback((): void => {
    loadControllerRef.current?.abort();
    const controller = new AbortController();
    loadControllerRef.current = controller;
    setUploadError(null);
    loadDemoTrack(controller.signal, true);
  }, [loadDemoTrack]);

  const handleAddComment = useCallback((time: number, text: string, endTime?: number): void => {
    setComments((prev) => [
      ...prev,
      {
        id: `c-${Date.now()}`,
        author: 'You',
        initials: 'YO',
        time,
        endTime,
        intent: endTime !== undefined ? 'success' : undefined,
        text,
      },
    ]);
  }, []);

  const handleUpdateCommentRange = useCallback(
    (id: string, nextRange: { start: number; end: number }): void => {
      setComments((prev) =>
        prev.map((comment) =>
          comment.id === id
            ? { ...comment, time: nextRange.start, endTime: nextRange.end }
            : comment,
        ),
      );
    },
    [],
  );

  const handleToggleFollow = useCallback((): void => {
    setFollowPlayback((prev) =>
      prev === false ? 'keepInBounds' : prev === 'keepInBounds' ? 'center' : false,
    );
  }, []);

  const handleToggleSelectionMode = useCallback((): void => {
    setSelectionMode((prev) => !prev);
  }, []);

  const handleToggleSnap = useCallback((): void => {
    setSnapEnabled((prev) => !prev);
  }, []);

  const timelineLabels = useMemo(
    () => ({
      formatTick: (seconds: number): string =>
        formatTime(seconds, {
          showMinutes: false,
          padMinutes: true,
          padHours: true,
          showMilliseconds: true,
          millisecondDigits: 3,
        }),
      formatValueText: (time: number, duration: number): string =>
        `${formatSpokenTime(time)} of ${formatSpokenTime(duration)}`,
    }),
    [],
  );

  const isDemoTrack = uploadedFileName === null;

  return (
    <VStack gap="xl">
      <Header
        title={
          <Heading as="h1" size="xl">
            Audio &amp; Timeline Playground
          </Heading>
        }
        description="Interactive scratchpad composing @cumulo/core Timeline primitives with @cumulo/media playback, multi-resolution Waveform rendering, clustered markers, range selection, and calendar-style overlapping comment lanes."
        actions={
          <HStack gap="xs" wrap="wrap" align="center">
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              hidden
              aria-label="Upload audio file"
              onChange={(event) => {
                void handleFileChange(event);
              }}
            />
            <Button
              size="sm"
              variant="outline"
              disabled={isLoadingAudio}
              onClick={() => fileInputRef.current?.click()}
            >
              {isLoadingAudio ? 'Decoding…' : 'Upload audio'}
            </Button>
            {!isDemoTrack ? (
              <Button size="sm" variant="ghost" onClick={handleResetDemo}>
                Reset demo
              </Button>
            ) : null}
            <Button
              size="sm"
              variant={variant === 'bars' ? 'primary' : 'outline'}
              aria-pressed={variant === 'bars'}
              onClick={() => setVariant('bars')}
            >
              Bars
            </Button>
            <Button
              size="sm"
              variant={variant === 'mirror' ? 'primary' : 'outline'}
              aria-pressed={variant === 'mirror'}
              onClick={() => setVariant('mirror')}
            >
              Mirror
            </Button>
          </HStack>
        }
      />

      {uploadedFileName ? (
        <HStack gap="sm" align="center">
          <Badge size="sm" variant="secondary">
            Local file
          </Badge>
          <Text size="sm" weight="medium" truncate>
            {uploadedFileName}
          </Text>
        </HStack>
      ) : null}

      {uploadError ? (
        <Alert.Root intent="error">
          <Alert.Content>
            <Alert.Description>{uploadError}</Alert.Description>
          </Alert.Content>
          <Alert.Actions>
            <Button size="xs" variant="ghost" onClick={() => setUploadError(null)}>
              Dismiss
            </Button>
          </Alert.Actions>
        </Alert.Root>
      ) : null}

      <Media.Root engine={engine}>
        <TimelineBridge
          key={trackKey}
          peaks={peaks}
          variant={variant}
          isDemoTrack={isDemoTrack}
          comments={comments}
          followPlayback={followPlayback}
          onToggleFollow={handleToggleFollow}
          selectionMode={selectionMode}
          onToggleSelectionMode={handleToggleSelectionMode}
          snapEnabled={snapEnabled}
          onToggleSnap={handleToggleSnap}
          labels={timelineLabels}
          onAddComment={handleAddComment}
          onUpdateCommentRange={handleUpdateCommentRange}
        />
      </Media.Root>
    </VStack>
  );
}

interface TimelineBridgeProps extends PlaygroundWorkspaceProps {
  labels: Timeline.TimelineLabels;
}

function TimelineBridge({
  peaks,
  variant,
  isDemoTrack,
  comments,
  followPlayback,
  onToggleFollow,
  selectionMode,
  onToggleSelectionMode,
  snapEnabled,
  onToggleSnap,
  labels,
  onAddComment,
  onUpdateCommentRange,
}: TimelineBridgeProps): React.ReactElement {
  const media = useMedia();
  const wasPlayingBeforeScrubRef = useRef(false);

  const handleScrubStart = useCallback((): void => {
    if (media.state.playing) {
      wasPlayingBeforeScrubRef.current = true;
      media.pause();
    } else {
      wasPlayingBeforeScrubRef.current = false;
    }
  }, [media]);

  const handleScrubEnd = useCallback((): void => {
    if (wasPlayingBeforeScrubRef.current) {
      wasPlayingBeforeScrubRef.current = false;
      void media.play().catch(() => {});
    }
  }, [media]);

  return (
    <Timeline.Root
      duration={media.state.duration || peaks.duration || DEMO_DURATION}
      subscribeTime={media.subscribeTime}
      onSeek={media.seek}
      onScrubStart={handleScrubStart}
      onScrubEnd={handleScrubEnd}
      followPlayback={followPlayback}
      selectionMode={selectionMode}
      snap={snapEnabled ? 0.25 : undefined}
      keyboardShortcuts="global"
      labels={labels}
    >
      <PlaygroundWorkspace
        peaks={peaks}
        variant={variant}
        isDemoTrack={isDemoTrack}
        comments={comments}
        followPlayback={followPlayback}
        onToggleFollow={onToggleFollow}
        selectionMode={selectionMode}
        onToggleSelectionMode={onToggleSelectionMode}
        snapEnabled={snapEnabled}
        onToggleSnap={onToggleSnap}
        onAddComment={onAddComment}
        onUpdateCommentRange={onUpdateCommentRange}
      />
    </Timeline.Root>
  );
}

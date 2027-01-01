'use client';

import * as Avatar from '@cumulo/core/components/Avatar';
import { Badge } from '@cumulo/core/components/Badge';
import { Button } from '@cumulo/core/components/Button';
import * as Card from '@cumulo/core/components/Card';
import { Divider } from '@cumulo/core/components/Divider';
import * as Grid from '@cumulo/core/components/Grid';
import { Header } from '@cumulo/core/components/Header';
import { Heading } from '@cumulo/core/components/Heading';
import { Input } from '@cumulo/core/components/Input';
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
import { style } from '@cumulo/css';
import * as Media from '@cumulo/media/components/Media';
import { useMedia, useMediaTime } from '@cumulo/media/components/Media';
import * as Transport from '@cumulo/media/components/Transport';
import { Waveform, type WaveformRenderVariant } from '@cumulo/media/components/Waveform';
import { WebAudioBufferEngine } from '@cumulo/media/engine/webAudioEngine';
import { formatSpokenTime, formatTime } from '@cumulo/media/utils/formatTime';
import { extractPeaks, normalizePeaks, type PeakPyramid } from '@cumulo/media/waveform/peaks';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

interface TrackComment {
  readonly id: string;
  readonly author: string;
  readonly initials: string;
  readonly time: number;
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
    id: 'c3',
    author: 'Sora Takahashi',
    initials: 'ST',
    time: 10.5,
    text: 'Love the harmonic swell right as the groove locks in.',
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
        borderColor: vars.primary.border,
        backgroundColor: vars.surface.bg.x1,
      },
      '&[data-active="true"]': {
        borderColor: vars.primary.DEFAULT,
        backgroundColor: vars.primary.subtle,
      },
    },
  },
  'audio-playground-comment-row',
);

const popoverBodyStyle = style(
  {
    maxWidth: '18rem',
  },
  'audio-playground-popover-body',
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
  comments: readonly TrackComment[];
  onAddComment: (time: number, text: string) => void;
}

function PlaygroundWorkspace({
  peaks,
  variant,
  comments,
  onAddComment,
}: PlaygroundWorkspaceProps): React.ReactElement {
  const media = useMedia();
  const timeline = useTimeline();
  const throttledTime = useMediaTime(250);
  const [draftText, setDraftText] = useState('');

  const sortedComments = useMemo(
    (): readonly TrackComment[] => comments.toSorted((a, b) => a.time - b.time),
    [comments],
  );

  const clusters = useTimelineClusters(sortedComments, {
    viewStart: timeline.range.start,
    viewEnd: timeline.range.end,
    viewportWidth: timeline.viewportWidth,
    minDistancePx: 26,
  });

  const playingComment = useMemo(
    (): TrackComment | null => findActiveTimelineItem(sortedComments, throttledTime, 0.75),
    [sortedComments, throttledTime],
  );

  const handleSelectComment = useCallback(
    (comment: TrackComment): void => {
      timeline.setActiveItemId(comment.id);
      media.seek(comment.time);
      timeline.scrollToTime(comment.time, 'center');
    },
    [timeline, media],
  );

  const handleSubmitDraft = useCallback(
    (event: React.FormEvent<HTMLFormElement>): void => {
      event.preventDefault();
      const trimmed = draftText.trim();
      if (!trimmed) return;
      onAddComment(media.getCurrentTime(), trimmed);
      setDraftText('');
    },
    [draftText, onAddComment, media],
  );

  return (
    <Grid.Root columns={{ initial: 1, lg: 3 }} gap="lg">
      <Grid.Item colSpan={{ initial: 1, lg: 2 }}>
        <VStack gap="md">
          <Timeline.Viewport>
            <Timeline.Ruler />
            <Timeline.Track>
              <Waveform peaks={peaks} variant={variant} size="lg" />
              {DEMO_SECTIONS.map((section) => (
                <Timeline.Region
                  key={section.id}
                  id={section.id}
                  start={section.start}
                  end={section.end}
                  intent={section.intent}
                  interactive
                  aria-label={`${section.label} (${formatTime(section.start)} to ${formatTime(section.end)})`}
                  onSelect={(_id, range) => {
                    media.seek(range.start);
                    media.setLoop(range);
                  }}
                />
              ))}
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
                                  Math.min(DEMO_DURATION, entry.maxTime + 2),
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
              <Timeline.Playhead />
            </Timeline.Track>
          </Timeline.Viewport>

          <Timeline.Minimap>
            <Waveform
              peaks={peaks}
              variant={variant}
              viewStart={0}
              viewEnd={DEMO_DURATION}
              size="sm"
            />
          </Timeline.Minimap>

          <Surface level={1} padding="sm" radius="md" bordered>
            <Transport.Root>
              <Transport.SkipButton direction="back" seconds={5} />
              <Transport.PlayButton />
              <Transport.SkipButton direction="forward" seconds={5} />
              <Transport.Time mode="elapsed-duration" />
              <Transport.LoopButton />
              <Transport.PlaybackRate />
              <Transport.Volume />
              <Transport.ZoomControls />
            </Transport.Root>
          </Surface>

          <HStack gap="xs" wrap="wrap" align="center">
            <Text size="xs" color="muted">
              Sections (click to loop):
            </Text>
            {DEMO_SECTIONS.map((sec) => (
              <Button
                key={sec.id}
                size="xs"
                variant="outline"
                onClick={() => {
                  media.seek(sec.start);
                  media.setLoop({ start: sec.start, end: sec.end });
                  timeline.zoomToRange(sec.start, sec.end);
                }}
              >
                {sec.label}
              </Button>
            ))}
            {media.state.loop !== false ? (
              <Button size="xs" variant="ghost" onClick={() => media.setLoop(false)}>
                Clear loop
              </Button>
            ) : null}
          </HStack>
        </VStack>
      </Grid.Item>

      <Grid.Item colSpan={{ initial: 1, lg: 1 }}>
        <Card.Root>
          <Card.Header>
            <Header
              title={
                <Heading as="h3" size="sm">
                  Timed Comments ({sortedComments.length})
                </Heading>
              }
              description="Synced with timeline pins — hover or click to navigate."
            />
          </Card.Header>
          <Card.Body>
            <VStack gap="sm">
              {sortedComments.map((comment) => {
                const isActive =
                  timeline.activeItemId === comment.id || playingComment?.id === comment.id;
                const isHovered = timeline.hoveredItemId === comment.id;
                return (
                  <button
                    key={comment.id}
                    type="button"
                    aria-label={`${comment.author} at ${formatTime(comment.time)}: ${comment.text}`}
                    data-active={isActive ? 'true' : 'false'}
                    data-hovered={isHovered ? 'true' : 'false'}
                    className={commentRowStyle.className}
                    onClick={() => handleSelectComment(comment)}
                    onPointerEnter={() => timeline.setHoveredItemId(comment.id)}
                    onPointerLeave={() => {
                      if (timeline.hoveredItemId === comment.id) {
                        timeline.setHoveredItemId(null);
                      }
                    }}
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
                          {formatTime(comment.time)}
                        </Badge>
                      </HStack>
                      <Text size="xs" color="muted">
                        {comment.text}
                      </Text>
                    </VStack>
                  </button>
                );
              })}
            </VStack>
          </Card.Body>
          <Divider />
          <Card.Footer>
            <form onSubmit={handleSubmitDraft} style={{ width: '100%' }}>
              <HStack gap="xs" align="center">
                <Input
                  size="sm"
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder={`Comment at ${formatTime(throttledTime)}...`}
                  aria-label="Add a comment at the current timestamp"
                />
                <Button type="submit" size="sm" disabled={!draftText.trim()}>
                  Post
                </Button>
              </HStack>
            </form>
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
  const [comments, setComments] = useState((): readonly TrackComment[] => INITIAL_COMMENTS);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return;
    const controller = new AbortController();
    const ctx = new AudioContext();
    const buffer = synthesizeDemoAudioBuffer(ctx);
    const extracted = extractPeaks(buffer, { baseResolution: 2048, normalize: true });
    const nextEngine = new WebAudioBufferEngine({ buffer, audioContext: ctx });

    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setPeaks(extracted);
      setEngine(nextEngine);
    });

    return () => {
      controller.abort();
      nextEngine.destroy();
      void ctx.close();
    };
  }, []);

  const handleAddComment = useCallback((time: number, text: string): void => {
    setComments((prev) => [
      ...prev,
      {
        id: `c-${Date.now()}`,
        author: 'You',
        initials: 'YO',
        time,
        text,
      },
    ]);
  }, []);

  const timelineLabels = useMemo(
    () => ({
      formatValueText: (time: number, duration: number): string =>
        `${formatSpokenTime(time)} of ${formatSpokenTime(duration)}`,
      formatTick: (time: number): string => formatTime(time),
    }),
    [],
  );

  return (
    <VStack gap="lg">
      <Header
        title={
          <Heading as="h1" size="xl">
            Audio &amp; Timeline Playground
          </Heading>
        }
        description="Interactive scratchpad composing @cumulo/core Timeline primitives with @cumulo/media playback, multi-resolution Waveform rendering, clustered markers, and a synced comment panel."
        actions={
          <HStack gap="xs">
            <Button
              size="sm"
              variant={variant === 'bars' ? 'primary' : 'outline'}
              onClick={() => setVariant('bars')}
            >
              Bars
            </Button>
            <Button
              size="sm"
              variant={variant === 'mirror' ? 'primary' : 'outline'}
              onClick={() => setVariant('mirror')}
            >
              Mirror
            </Button>
          </HStack>
        }
      />

      <Media.Root engine={engine}>
        <TimelineBridge
          peaks={peaks}
          variant={variant}
          comments={comments}
          labels={timelineLabels}
          onAddComment={handleAddComment}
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
  comments,
  labels,
  onAddComment,
}: TimelineBridgeProps): React.ReactElement {
  const media = useMedia();
  const wasPlayingBeforeScrubRef = React.useRef(false);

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
      void media.play();
    }
  }, [media]);

  return (
    <Timeline.Root
      duration={media.state.duration || DEMO_DURATION}
      subscribeTime={media.subscribeTime}
      onSeek={media.seek}
      onScrubStart={handleScrubStart}
      onScrubEnd={handleScrubEnd}
      labels={labels}
    >
      <PlaygroundWorkspace
        peaks={peaks}
        variant={variant}
        comments={comments}
        onAddComment={onAddComment}
      />
    </Timeline.Root>
  );
}

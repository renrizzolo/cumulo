import { describe, expect, it } from 'vitest';

import {
  formatSpokenTime,
  formatTime,
  getTimeRulerTicks,
  type FormatTimeOptions,
} from '../src/utils/formatTime.js';

describe('formatTime', () => {
  it('formats seconds as M:SS, H:MM:SS, and with milliseconds', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(65)).toBe('1:05');
    expect(formatTime(65, { padMinutes: true })).toBe('01:05');
    expect(formatTime(3661)).toBe('1:01:01');
    expect(formatTime(12.34, { showMilliseconds: true })).toBe('0:12.34');
    expect(formatTime(-5)).toBe('0:00');
    expect(formatTime(Number.NaN)).toBe('0:00');
  });

  it('supports adaptive ruler timecodes with optional hours/minutes and 3-digit milliseconds', () => {
    const opts: FormatTimeOptions = {
      showMinutes: false,
      padMinutes: true,
      padHours: true,
      showMilliseconds: true,
      millisecondDigits: 3,
    };
    expect(formatTime(10.25, opts)).toBe('10.250');
    expect(formatTime(60.25, opts)).toBe('01:00.250');
    expect(formatTime(3600.25, opts)).toBe('01:00:00.250');
    expect(formatTime(-1, opts)).toBe('00.000');
  });
});

describe('formatSpokenTime', () => {
  it('formats human-readable duration strings for aria-valuetext', () => {
    expect(formatSpokenTime(0)).toBe('0 seconds');
    expect(formatSpokenTime(1)).toBe('1 second');
    expect(formatSpokenTime(83)).toBe('1 minute, 23 seconds');
    expect(formatSpokenTime(3661)).toBe('1 hour, 1 minute, 1 second');
  });
});

describe('getTimeRulerTicks', () => {
  it('generates base-60 major and minor ticks for zoomed-in and zoomed-out ranges', () => {
    const zoomedIn = getTimeRulerTicks({
      start: 60,
      end: 61,
      viewportWidth: 600,
      minTickSpacingPx: 108,
    });
    const majorIn = zoomedIn.filter((t) => t.major).map((t) => t.value);
    expect(majorIn).toEqual([60, 60.25, 60.5, 60.75, 61]);

    const zoomedOut = getTimeRulerTicks({
      start: 0,
      end: 300,
      viewportWidth: 600,
      minTickSpacingPx: 108,
    });
    const majorOut = zoomedOut.filter((t) => t.major).map((t) => t.value);
    expect(majorOut).toEqual([0, 60, 120, 180, 240, 300]);
  });
});

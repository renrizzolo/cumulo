import { describe, expect, it } from 'vitest';

import { formatSpokenTime, formatTime } from '../src/utils/formatTime.js';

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
});

describe('formatSpokenTime', () => {
  it('formats human-readable duration strings for aria-valuetext', () => {
    expect(formatSpokenTime(0)).toBe('0 seconds');
    expect(formatSpokenTime(1)).toBe('1 second');
    expect(formatSpokenTime(83)).toBe('1 minute, 23 seconds');
    expect(formatSpokenTime(3661)).toBe('1 hour, 1 minute, 1 second');
  });
});

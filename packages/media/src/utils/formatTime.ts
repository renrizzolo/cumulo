export interface FormatTimeOptions {
  /** Always include hours (`0:00:00`) even when under 1 hour. @default false */
  showHours?: boolean;
  /**
   * Include minutes even when under 1 minute (`0:12` vs `12.345`).
   * When `false`, values under 1 minute omit the minutes prefix (useful for ruler ticks).
   * @default true
   */
  showMinutes?: boolean;
  /** Include fractional seconds (`01:23.45` or `01:23.450`). @default false */
  showMilliseconds?: boolean;
  /** Number of fractional second digits when `showMilliseconds` is enabled. @default 2 */
  millisecondDigits?: 2 | 3;
  /** Zero-pad minutes (`01:23` vs `1:23`). @default false */
  padMinutes?: boolean;
  /** Zero-pad hours (`01:02:03` vs `1:02:03`). @default false */
  padHours?: boolean;
}

/**
 * Formats a duration or timestamp in seconds as `M:SS`, `MM:SS`, `H:MM:SS`,
 * `HH:MM:SS.mmm`, or `SS.mmm` (when `showMinutes: false`).
 */
export function formatTime(seconds: number, options: FormatTimeOptions = {}): string {
  const {
    showHours = false,
    showMinutes = true,
    showMilliseconds = false,
    millisecondDigits = 2,
    padMinutes = false,
    padHours = false,
  } = options;

  const scale = millisecondDigits === 3 ? 1000 : 100;
  const safeSeconds = !Number.isFinite(seconds) || seconds < 0 ? 0 : seconds;
  const totalSubSeconds = Math.round(safeSeconds * scale);
  const wholeSeconds = Math.floor(totalSubSeconds / scale);
  const hours = Math.floor(wholeSeconds / 3600);
  const minutes = Math.floor((wholeSeconds % 3600) / 60);
  const secs = wholeSeconds % 60;
  const sub = totalSubSeconds % scale;

  const secStr = secs < 10 ? `0${secs}` : `${secs}`;
  const msStr = showMilliseconds ? `.${String(sub).padStart(millisecondDigits, '0')}` : '';

  if (showHours || hours > 0) {
    const hourStr = padHours && hours < 10 ? `0${hours}` : `${hours}`;
    const minStr = minutes < 10 ? `0${minutes}` : `${minutes}`;
    return `${hourStr}:${minStr}:${secStr}${msStr}`;
  }

  if (!showMinutes && minutes === 0) {
    return `${secStr}${msStr}`;
  }

  const minStr = padMinutes && minutes < 10 ? `0${minutes}` : `${minutes}`;
  return `${minStr}:${secStr}${msStr}`;
}

/**
 * Formats seconds into human-readable spoken text for `aria-valuetext`
 * (e.g. `"1 minute, 23 seconds"`).
 */
export function formatSpokenTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '0 seconds';
  }

  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const secs = whole % 60;

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`);
  if (minutes > 0) parts.push(`${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`);
  if (secs > 0 || parts.length === 0) {
    parts.push(`${secs} ${secs === 1 ? 'second' : 'seconds'}`);
  }
  return parts.join(', ');
}

const TIME_RULER_INTERVALS = [
  0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200,
] as const;

export interface TimeRulerTickContext {
  readonly start: number;
  readonly end: number;
  readonly viewportWidth: number;
  readonly minTickSpacingPx: number;
}

export interface TimeRulerTick {
  readonly value: number;
  readonly major: boolean;
}

/**
 * Generates base-60 time ruler ticks suitable for `Timeline.Ruler`'s `getTicks` prop.
 */
export function getTimeRulerTicks({
  start,
  end,
  viewportWidth,
  minTickSpacingPx,
}: TimeRulerTickContext): readonly TimeRulerTick[] {
  const span = end - start;
  if (span <= 0) return [];
  const effectiveWidth = viewportWidth > 0 ? viewportWidth : 600;
  const maxMajorTicks = Math.max(2, Math.floor(effectiveWidth / Math.max(1, minTickSpacingPx)));
  const rawStep = span / maxMajorTicks;

  let majorStep: number = TIME_RULER_INTERVALS[TIME_RULER_INTERVALS.length - 1];
  for (const candidate of TIME_RULER_INTERVALS) {
    if (candidate >= rawStep) {
      majorStep = candidate;
      break;
    }
  }
  if (rawStep > majorStep) {
    majorStep = Math.ceil(rawStep / 3600) * 3600;
  }

  const minorStep = majorStep / 4;
  const firstMinor = Math.ceil(start / minorStep) * minorStep;
  const ticks: TimeRulerTick[] = [];

  for (let t = firstMinor; t <= end + 1e-6; t += minorStep) {
    const rounded = Math.round(t * 1000) / 1000;
    const majorMod = Math.abs(rounded / majorStep - Math.round(rounded / majorStep));
    const major = majorMod < 1e-4;
    ticks.push({ value: Object.is(rounded, -0) ? 0 : rounded, major });
  }

  return ticks;
}

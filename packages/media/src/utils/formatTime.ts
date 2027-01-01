export interface FormatTimeOptions {
  /** Always include hours (`0:00:00`) even when under 1 hour. @default false */
  showHours?: boolean;
  /** Include hundredths of a second (`01:23.45`). @default false */
  showMilliseconds?: boolean;
  /** Zero-pad minutes (`01:23` vs `1:23`). @default false */
  padMinutes?: boolean;
}

/**
 * Formats a duration or timestamp in seconds as `M:SS`, `MM:SS`, `H:MM:SS`, or `M:SS.cc`.
 */
export function formatTime(seconds: number, options: FormatTimeOptions = {}): string {
  const { showHours = false, showMilliseconds = false, padMinutes = false } = options;

  if (!Number.isFinite(seconds) || seconds < 0) {
    if (showHours) return showMilliseconds ? '0:00:00.00' : '0:00:00';
    return showMilliseconds ? (padMinutes ? '00:00.00' : '0:00.00') : padMinutes ? '00:00' : '0:00';
  }

  const totalCentis = Math.round(seconds * 100);
  const wholeSeconds = Math.floor(totalCentis / 100);
  const hours = Math.floor(wholeSeconds / 3600);
  const minutes = Math.floor((wholeSeconds % 3600) / 60);
  const secs = wholeSeconds % 60;
  const centis = totalCentis % 100;

  const secStr = secs < 10 ? `0${secs}` : `${secs}`;
  const msStr = showMilliseconds ? `.${centis < 10 ? `0${centis}` : `${centis}`}` : '';

  if (showHours || hours > 0) {
    const minStr = minutes < 10 ? `0${minutes}` : `${minutes}`;
    return `${hours}:${minStr}:${secStr}${msStr}`;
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

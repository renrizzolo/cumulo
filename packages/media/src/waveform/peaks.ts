export interface PeakLevel {
  /** Number of peak buckets in this resolution level. */
  readonly length: number;
  /**
   * Interleaved `[min, max]` pairs in `[-1, 1]`, length `2 * bucketCount`.
   * Flat `Float32Array` avoids per-frame object allocations during canvas rendering.
   */
  readonly data: Float32Array;
}

export interface PeakPyramid {
  /** Duration in seconds if known (optional for normalized external peaks). */
  readonly duration?: number;
  /** Number of source channels represented (`1` for merged mono). */
  readonly channels: number;
  /**
   * Ordered from highest resolution (`levels[0]`) to lowest resolution (`levels[n - 1]`).
   * Each subsequent level downsamples the previous by 2×.
   */
  readonly levels: readonly PeakLevel[];
}

export interface ExtractPeaksOptions {
  /**
   * Number of buckets in the highest-resolution base level.
   * @default 4096
   */
  baseResolution?: number;
  /**
   * Minimum bucket count at which mipmap generation stops.
   * @default 128
   */
  minLevelResolution?: number;
  /**
   * Normalize peak amplitudes so the loudest peak reaches `1.0`.
   * @default false
   */
  normalize?: boolean;
}

export interface NormalizePeaksOptions {
  /** Optional known track duration in seconds. */
  duration?: number;
  /**
   * Input format of the raw array:
   * - `'signed-pairs'`: interleaved `[min, max, min, max, ...]` in `[-1, 1]`
   * - `'amplitudes'`: single non-negative amplitude per bucket in `[0, 1]` (mirrored to `[-a, +a]`)
   * - `'int16-pairs'`: interleaved signed 16-bit PCM min/max pairs (`[-32768, 32767]`, e.g. BBC audiowaveform)
   * - `'int8-pairs'`: interleaved signed 8-bit min/max pairs (`[-128, 127]`)
   * @default 'amplitudes'
   */
  format?: 'amplitudes' | 'signed-pairs' | 'int16-pairs' | 'int8-pairs';
  /** Minimum mipmap level size. @default 128 */
  minLevelResolution?: number;
}

function buildMipLevels(base: PeakLevel, minLevelResolution: number): readonly PeakLevel[] {
  const levels: PeakLevel[] = [base];
  let prev = base;
  const safeMin = Math.max(16, minLevelResolution);

  while (prev.length > safeMin) {
    const nextLength = Math.ceil(prev.length / 2);
    const nextData = new Float32Array(nextLength * 2);
    for (let i = 0; i < nextLength; i++) {
      const aIdx = i * 4;
      const bIdx = aIdx + 2;
      let minVal = prev.data[aIdx];
      let maxVal = prev.data[aIdx + 1];
      if (bIdx + 1 < prev.data.length) {
        if (prev.data[bIdx] < minVal) minVal = prev.data[bIdx];
        if (prev.data[bIdx + 1] > maxVal) maxVal = prev.data[bIdx + 1];
      }
      nextData[i * 2] = minVal;
      nextData[i * 2 + 1] = maxVal;
    }
    const nextLevel: PeakLevel = { length: nextLength, data: nextData };
    levels.push(nextLevel);
    prev = nextLevel;
  }

  return levels;
}

function applyNormalization(data: Float32Array): void {
  let peak = 0;
  for (let i = 0; i < data.length; i++) {
    const abs = Math.abs(data[i]);
    if (abs > peak) peak = abs;
  }
  if (peak <= 0 || peak >= 1) return;
  const scale = 1 / peak;
  for (let i = 0; i < data.length; i++) {
    data[i] *= scale;
  }
}

function extractFromChannels(
  channels: readonly Float32Array[],
  duration: number | undefined,
  options: ExtractPeaksOptions = {},
): PeakPyramid {
  const { baseResolution = 4096, minLevelResolution = 128, normalize = false } = options;

  if (channels.length === 0 || channels[0].length === 0) {
    return {
      duration,
      channels: channels.length || 1,
      levels: [{ length: 0, data: new Float32Array(0) }],
    };
  }

  const totalSamples = channels[0].length;
  const safeBaseResolution =
    Number.isFinite(baseResolution) && baseResolution > 0 ? Math.floor(baseResolution) : 4096;
  const bucketCount = Math.max(1, Math.min(totalSamples, safeBaseResolution));
  const data = new Float32Array(bucketCount * 2);
  const samplesPerBucket = totalSamples / bucketCount;
  const channelCount = channels.length;

  for (let b = 0; b < bucketCount; b++) {
    const startSample = Math.floor(b * samplesPerBucket);
    const endSample = Math.min(
      totalSamples,
      Math.max(startSample + 1, Math.floor((b + 1) * samplesPerBucket)),
    );

    let minVal = 1;
    let maxVal = -1;

    for (let s = startSample; s < endSample; s++) {
      let sample = 0;
      let validChannels = 0;
      for (let c = 0; c < channelCount; c++) {
        const val = s < channels[c].length ? channels[c][s] : 0;
        if (Number.isFinite(val)) {
          sample += val;
          validChannels += 1;
        }
      }
      if (validChannels > 0) {
        sample /= validChannels;
      }
      if (sample < minVal) minVal = sample;
      if (sample > maxVal) maxVal = sample;
    }

    data[b * 2] = Math.max(-1, Math.min(1, minVal));
    data[b * 2 + 1] = Math.max(-1, Math.min(1, maxVal));
  }

  if (normalize) {
    applyNormalization(data);
  }

  const baseLevel: PeakLevel = { length: bucketCount, data };
  return {
    duration,
    channels: channelCount,
    levels: buildMipLevels(baseLevel, minLevelResolution),
  };
}

/**
 * Computes a multi-resolution `PeakPyramid` from a decoded `AudioBuffer`, a single
 * `Float32Array` channel, or an array of channel `Float32Array`s.
 */
export function extractPeaks(
  source: AudioBuffer | Float32Array | readonly Float32Array[],
  options: ExtractPeaksOptions = {},
): PeakPyramid {
  if (source instanceof Float32Array) {
    return extractFromChannels([source], undefined, options);
  }
  if ('numberOfChannels' in source) {
    const channels: Float32Array[] = [];
    for (let c = 0; c < source.numberOfChannels; c++) {
      channels.push(source.getChannelData(c));
    }
    return extractFromChannels(channels, source.duration, options);
  }
  return extractFromChannels(source, undefined, options);
}

/**
 * Decodes an encoded audio `ArrayBuffer` (MP3, WAV, FLAC, OGG, AAC) via Web Audio API
 * and extracts a multi-resolution `PeakPyramid`.
 */
export async function extractPeaksFromArrayBuffer(
  buffer: ArrayBuffer,
  options: ExtractPeaksOptions = {},
): Promise<{ peaks: PeakPyramid; duration: number; sampleRate: number }> {
  const ctx = new AudioContext();
  try {
    const decoded = await ctx.decodeAudioData(buffer.slice(0));
    const peaks = extractPeaks(decoded, options);
    return { peaks, duration: decoded.duration, sampleRate: decoded.sampleRate };
  } finally {
    await ctx.close();
  }
}

/**
 * Converts precomputed server/API waveform data (ideal for HLS streams where downloading
 * the full audio file client-side is undesirable) into a `PeakPyramid`.
 */
export function normalizePeaks(
  input: readonly number[] | Float32Array | Int16Array | Int8Array,
  options: NormalizePeaksOptions = {},
): PeakPyramid {
  const { duration, format = 'amplitudes', minLevelResolution = 128 } = options;

  if (input.length === 0) {
    return {
      duration,
      channels: 1,
      levels: [{ length: 0, data: new Float32Array(0) }],
    };
  }

  let baseData: Float32Array;
  let bucketCount: number;

  if (format === 'amplitudes') {
    bucketCount = input.length;
    baseData = new Float32Array(bucketCount * 2);
    for (let i = 0; i < bucketCount; i++) {
      const amp = Math.max(0, Math.min(1, Math.abs(input[i])));
      baseData[i * 2] = -amp;
      baseData[i * 2 + 1] = amp;
    }
  } else {
    const divisor = format === 'int16-pairs' ? 32768 : format === 'int8-pairs' ? 128 : 1;
    bucketCount = Math.floor(input.length / 2);
    baseData = new Float32Array(bucketCount * 2);
    for (let i = 0; i < bucketCount; i++) {
      const a = Math.max(-1, Math.min(1, input[i * 2] / divisor));
      const b = Math.max(-1, Math.min(1, input[i * 2 + 1] / divisor));
      baseData[i * 2] = Math.min(a, b);
      baseData[i * 2 + 1] = Math.max(a, b);
    }
  }

  const baseLevel: PeakLevel = { length: bucketCount, data: baseData };
  return {
    duration,
    channels: 1,
    levels: buildMipLevels(baseLevel, minLevelResolution),
  };
}

/**
 * Selects the optimal mipmap level from a `PeakPyramid` for a given visible fraction
 * of the track and target bar/pixel count.
 */
export function selectPeakLevel(
  pyramid: PeakPyramid,
  visibleFraction: number,
  targetColumns: number,
): PeakLevel {
  const levels = pyramid.levels;
  if (levels.length === 0) {
    return { length: 0, data: new Float32Array(0) };
  }
  const safeFraction = Math.max(1e-4, Math.min(1, visibleFraction));
  const safeCols = Math.max(1, targetColumns);

  // Pick the coarsest level that still has at least `safeCols` buckets in the visible window
  let chosen = levels[0];
  for (let i = 1; i < levels.length; i++) {
    const level = levels[i];
    if (level.length * safeFraction >= safeCols) {
      chosen = level;
    } else {
      break;
    }
  }
  return chosen;
}

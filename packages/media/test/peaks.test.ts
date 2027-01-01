import { describe, expect, it } from 'vitest';

import { extractPeaks, normalizePeaks, selectPeakLevel } from '../src/waveform/peaks.js';

describe('extractPeaks', () => {
  it('computes accurate min/max peaks and mipmap levels from PCM samples', () => {
    const samples = new Float32Array(2048);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = Math.sin((i / samples.length) * Math.PI * 16) * 0.5;
    }

    const pyramid = extractPeaks(samples, {
      baseResolution: 512,
      minLevelResolution: 128,
    });

    expect(pyramid.channels).toBe(1);
    expect(pyramid.levels.map((l) => l.length)).toEqual([512, 256, 128]);
    // Every value is bounded in [-0.5, 0.5]
    for (const val of pyramid.levels[0].data) {
      expect(Math.abs(val)).toBeLessThanOrEqual(0.5001);
    }

    const normalized = extractPeaks(samples, {
      baseResolution: 512,
      normalize: true,
    });
    let maxAbs = 0;
    for (const val of normalized.levels[0].data) {
      if (Math.abs(val) > maxAbs) maxAbs = Math.abs(val);
    }
    expect(maxAbs).toBeCloseTo(1, 2);
  });
});

describe('normalizePeaks', () => {
  it('supports amplitudes and int16-pairs precomputed server formats', () => {
    const ampPyramid = normalizePeaks([0.2, 0.8, 0.4], { format: 'amplitudes', duration: 30 });
    expect(ampPyramid.duration).toBe(30);
    expect(ampPyramid.levels[0].length).toBe(3);
    expect(ampPyramid.levels[0].data[0]).toBeCloseTo(-0.2);
    expect(ampPyramid.levels[0].data[1]).toBeCloseTo(0.2);
    expect(ampPyramid.levels[0].data[2]).toBeCloseTo(-0.8);
    expect(ampPyramid.levels[0].data[3]).toBeCloseTo(0.8);

    const int16Pyramid = normalizePeaks(new Int16Array([-16384, 16384, -32768, 32767]), {
      format: 'int16-pairs',
    });
    expect(int16Pyramid.levels[0].length).toBe(2);
    expect(int16Pyramid.levels[0].data[0]).toBeCloseTo(-0.5);
    expect(int16Pyramid.levels[0].data[1]).toBeCloseTo(0.5);
    expect(int16Pyramid.levels[0].data[2]).toBeCloseTo(-1);
    expect(int16Pyramid.levels[0].data[3]).toBeCloseTo(1, 3);
  });
});

describe('selectPeakLevel', () => {
  it('picks coarser mip levels when zoomed out and finest level when zoomed in', () => {
    const samples = new Float32Array(4096);
    const pyramid = extractPeaks(samples, { baseResolution: 1024, minLevelResolution: 128 });

    // Full view (visibleFraction=1), 100 columns => 128-bucket level is plenty
    expect(selectPeakLevel(pyramid, 1, 100).length).toBe(128);
    // Zoomed in 10x (visibleFraction=0.1), 100 columns => needs base 1024-bucket level
    expect(selectPeakLevel(pyramid, 0.1, 100).length).toBe(1024);
  });
});

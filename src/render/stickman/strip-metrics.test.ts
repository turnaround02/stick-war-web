import { describe, expect, it } from 'vitest';
import { frameMetrics } from './strip-metrics';

describe('frameMetrics', () => {
  it('computes per-frame content heights and the scale that equalizes them', () => {
    // 12px-wide strip, 2 frames of 6px, 8px tall.
    // Frame 0: full 8px column (x=0..5, y=0..7) → height 8.
    // Frame 1: bottom 4px only (x=6..11, y=4..7) → height 4.
    const width = 12, height = 8, frames = 2;
    const alpha = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width / 2; x++) alpha[y * width + x] = 255;
    }
    for (let y = height / 2; y < height; y++) {
      for (let x = width / 2; x < width; x++) alpha[y * width + x] = 255;
    }
    const m = frameMetrics(width, height, alpha, frames);
    expect(m.heights).toEqual([8, 4]);
    expect(m.maxHeight).toBe(8);
    expect(m.scales[0]).toBe(1);
    expect(m.scales[1]).toBeCloseTo(2); // short frame scales up 2x to match
  });

  it('keeps scale at 1 when every frame is the same height', () => {
    const width = 12, height = 8, frames = 2;
    const alpha = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) alpha[y * width + x] = 255;
    const m = frameMetrics(width, height, alpha, frames);
    expect(m.heights).toEqual([8, 8]);
    expect(m.scales).toEqual([1, 1]);
  });

  it('handles an empty frame without crashing and reports scale 1', () => {
    const width = 12, height = 8, frames = 2;
    const alpha = new Uint8Array(width * height); // all transparent
    const m = frameMetrics(width, height, alpha, frames);
    expect(m.heights).toEqual([0, 0]);
    expect(m.maxHeight).toBe(0);
    expect(m.scales).toEqual([1, 1]); // no scaling for empty frames
  });
});

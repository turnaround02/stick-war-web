import { describe, it, expect } from 'vitest';
import { assembleStrip, FRAMES_PER_STRIP } from './strip-layout';

/**
 * M15b — the strip layout contract (regression for the scrambled-sheet bug).
 *
 * The sheet pipeline builds one raw RGBA buffer per frame and has to lay them
 * out SIDE BY SIDE. `Buffer.concat(frames)` appends whole buffers, which
 * produces a VERTICAL stack (frameWidth × frameHeight×N); declaring that buffer
 * as a horizontal strip (frameWidth×N × frameHeight) gives the pixels a row
 * stride that is N× too wide, so every output row mixes rows from N different
 * frames. The result is a scrambled grid that no longer contains a character —
 * the shipped sprites looked like "horizontal bars" on screen.
 *
 * This test pins the ROW INTERLEAVING, which is the thing that was wrong.
 */
describe('assembleStrip', () => {
  /** A 2x2 raw RGBA frame filled with one colour. */
  function frame2x2(r: number, g: number, b: number): Uint8Array {
    return Uint8Array.from([
      r, g, b, 255, r, g, b, 255,
      r, g, b, 255, r, g, b, 255,
    ]);
  }

  it('lays frames side by side, not stacked', () => {
    const a = frame2x2(10, 0, 0);
    const b = frame2x2(20, 0, 0);
    const out = assembleStrip([a, b], 2, 2);

    // 2 frames of 2x2 RGBA = 2*2 wide, 2 tall.
    expect(out.length).toBe(2 * 2 * 2 * 4);

    // Row 0 must be [frame A row 0 | frame B row 0] — the horizontal
    // neighbours. Each row is 2 frames x 2 px x 4 bytes = 16 bytes.
    expect([...out.subarray(0, 16)]).toEqual([
      10, 0, 0, 255, 10, 0, 0, 255, // A row 0
      20, 0, 0, 255, 20, 0, 0, 255, // B row 0
    ]);
    // Row 1 likewise.
    expect([...out.subarray(16, 32)]).toEqual([
      10, 0, 0, 255, 10, 0, 0, 255, // A row 1
      20, 0, 0, 255, 20, 0, 0, 255, // B row 1
    ]);
  });

  it('rejects a frame whose byte length does not match the frame size', () => {
    // A silent mismatch would scramble the strip again — this is the same
    // failure mode as the bug, so it must fail loudly instead.
    expect(() => assembleStrip([frame2x2(1, 2, 3), new Uint8Array(7)], 2, 2)).toThrow();
  });

  it('returns an empty buffer for no frames', () => {
    expect(assembleStrip([], 2, 2).length).toBe(0);
  });
});

describe('FRAMES_PER_STRIP', () => {
  it('is the single frame count the pipeline and the runtime agree on', () => {
    // M15b: the count was written three times (pipeline jobs, anim.ts,
    // BootScene) and could drift. It now lives here and is imported by all three.
    expect(FRAMES_PER_STRIP).toBe(6);
  });
});

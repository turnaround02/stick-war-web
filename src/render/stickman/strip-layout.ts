/**
 * The strip layout contract (M15b) — shared by the offline pipeline and the
 * runtime.
 *
 * A "strip" is one horizontal row of N frames, shipped as a single PNG and
 * cut into frames by the runtime (BootScene cuts it with `load.image` +
 * `texture.add`, because the frame width is a pipeline output, not a constant
 * a loader could know upfront).
 *
 * Two things live here because BOTH sides of the pipeline need the same
 * numbers, and M15 learned the expensive way that duplicated constants drift:
 *
 *  - `FRAMES_PER_STRIP`: how many frames a strip holds. The pipeline cuts
 *    exactly this many; the runtime slices exactly this many. It used to be
 *    written in three places (pipeline jobs, anim.ts, BootScene) with only a
 *    comment promising they would match.
 *  - `assembleStrip`: how per-frame buffers become one horizontal strip.
 *    This is where the M15 sprites were destroyed: the frames were appended
 *    with `Buffer.concat`, which stacks them VERTICALLY, while the raw
 *    buffer was declared as a horizontal strip. The row stride was N× too
 *    wide, so every output row mixed rows from all N frames and the shipped
 *    art was a scrambled grid — on screen, "horizontal bars" instead of units.
 *
 * Phaser-free and environment-agnostic: it works on `Uint8Array`, never on
 * Node's `Buffer`, so the same module runs in the browser bundle and in the
 * offline tsx pipeline. (`Buffer` is a `Uint8Array` subclass, so the pipeline
 * can pass its buffers straight in; sharp accepts `Uint8Array` too.) Using
 * `Buffer` here would break the production build — it does not exist in the
 * browser, and the project's tsconfig deliberately has no node types.
 */

/** Frames per strip. The pipeline writes exactly this many; the runtime slices exactly this many. */
export const FRAMES_PER_STRIP = 6;

/** Bytes per pixel in the raw RGBA buffers the pipeline works with. */
const CHANNELS = 4;

/**
 * Lays raw RGBA frames side by side into one horizontal strip.
 *
 * Each frame must be `frameWidth × frameHeight` raw RGBA. The result is a raw
 * RGBA buffer of `frameWidth × frames.length` by `frameHeight`, where frame
 * `i` occupies columns `[i * frameWidth, (i + 1) * frameWidth)`.
 *
 * @throws if a frame's byte length does not match `frameWidth * frameHeight * 4`
 *         — a silent mismatch would scramble the strip again, which is exactly
 *         the bug this function exists to make impossible.
 */
export function assembleStrip(
  frames: readonly Uint8Array[],
  frameWidth: number,
  frameHeight: number,
): Uint8Array {
  if (frames.length === 0) return new Uint8Array(0);
  const frameBytes = frameWidth * frameHeight * CHANNELS;
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i]!;
    if (f.length !== frameBytes) {
      throw new Error(
        `strip frame ${i} is ${f.length} bytes, expected ${frameBytes} ` +
          `(${frameWidth}x${frameHeight} RGBA)`,
      );
    }
  }

  const out = new Uint8Array(frameBytes * frames.length);
  const rowBytes = frameWidth * CHANNELS;
  for (let i = 0; i < frames.length; i++) {
    const src = frames[i]!;
    for (let y = 0; y < frameHeight; y++) {
      const dst = (y * frames.length * frameWidth + i * frameWidth) * CHANNELS;
      out.set(src.subarray(y * rowBytes, (y + 1) * rowBytes), dst);
    }
  }
  return out;
}

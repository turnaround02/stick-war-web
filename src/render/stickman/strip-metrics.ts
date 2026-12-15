/**
 * Per-frame content-height metrics for the animated sprite strips.
 *
 * M15d: the AI attack sheets may draw some follow-through frames shorter than
 * the walking strip even though both strips share one target height. A Phaser
 * sprite anchored by the strip cell's bottom edge therefore looks shorter the
 * moment the state switches to attack. This module computes the per-frame alpha
 * bounding boxes and the display scale needed to bring each frame's content
 * height back to the strip's own maximum content height.
 *
 * The function is Phaser-free and runs on a raw pixel buffer, so it can be
 * unit-asserted. BootScene feeds it the loaded strip pixels and registers the
 * result on the scene registry; sprite.ts consumes it to set `scaleY` per
 * frame while keeping the feet anchored.
 */

export interface FrameMetrics {
  /** Content height for frame i, in the strip's pixel height. */
  heights: number[];
  /** Maximum content height across all frames. */
  maxHeight: number;
  /**
   * Scale factor to apply to frame i so that its content height equals
   * maxHeight. Frames already at max scale 1.0; shorter frames scale up.
   * The X scale is applied with the same factor to preserve aspect ratio.
   */
  scales: number[];
}

/**
 * Computes per-frame content-height metrics for a horizontal strip.
 *
 * @param width     The strip's pixel width.
 * @param height    The strip's pixel height.
 * @param alpha     Per-pixel alpha (0..255), row-major.
 * @param frames    Number of frames in the strip.
 */
export function frameMetrics(width: number, height: number, alpha: Uint8Array, frames: number): FrameMetrics {
  const fw = width / frames;
  const heights: number[] = [];
  for (let f = 0; f < frames; f++) {
    const x0 = f * fw;
    const x1 = x0 + fw;
    let minY = height;
    let maxY = -1;
    for (let y = 0; y < height; y++) {
      for (let x = x0; x < x1; x++) {
        if (alpha[y * width + x]! > 0) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    heights.push(maxY >= 0 ? maxY - minY + 1 : 0);
  }
  const maxHeight = Math.max(...heights);
  const scales = heights.map((h) => (h > 0 && maxHeight > h ? maxHeight / h : 1));
  return { heights, maxHeight, scales };
}

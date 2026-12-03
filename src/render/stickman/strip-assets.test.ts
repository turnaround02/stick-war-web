/// <reference types="node" />
// M15b: this is the only test that touches the filesystem (it judges the
// shipped PNGs). The node types are referenced HERE, not added to tsconfig's
// global `types`, so browser code that reaches for Buffer/node APIs still
// fails typecheck — that guard caught the Buffer-in-strip-layout mistake.
import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { UNITS, type UnitTypeId } from '../../data/units';
import { FRAMES_PER_STRIP } from './strip-layout';

/**
 * M15b — the SHIPPED ARTIFACT gate.
 *
 * The M15 sheets shipped as a scrambled grid: every frame was a mix of rows
 * from all six source frames, so the on-screen units looked like "horizontal
 * bars" instead of characters. Nothing caught it: the pipeline's own tests
 * cover the frame-index arithmetic, not the pixels, and the build gate only
 * checks that the PNG files EXIST.
 *
 * So this gate judges the artifacts themselves. A healthy cell holds ONE
 * connected silhouette that fills most of the frame; a scrambled cell holds
 * scattered fragments. The difference is objective and measurable.
 */
const SHEET_DIR = fileURLToPath(new URL('../../../public/sprites-sheets/', import.meta.url));

/** Every type walks; every type that can fight also attacks. */
const EXPECTED_SHEETS: ReadonlyArray<string> = (Object.keys(UNITS) as UnitTypeId[]).flatMap((id) =>
  UNITS[id].attackType === 'none'
    ? [`${id}-walk.png`]
    : [`${id}-walk.png`, `${id}-attack.png`],
);

interface Cell {
  /** Opaque pixels in the cell. */
  pixels: number;
  /** Opaque pixels in the cell's largest 4-connected component. */
  largestComponent: number;
}

/**
 * Measures one cell of a strip: connected components, not just pixel counts.
 *
 * The connected-component SHARE is the one invariant that actually separates
 * a character from scrambled rows. Measured over the shipped art:
 *
 *   healthy strips   every cell: 0.884 .. 1.000 (one silhouette)
 *   scrambled strips every cell: 0.176 .. 0.498 (rows mixed across frames)
 *
 * The threshold sits at 0.6, with margin on both sides.
 *
 * Two other candidate invariants were measured and REJECTED, because they do
 * not discriminate: the component's bbox height (a lunging attack pose is
 * legitimately only 33% of the frame tall, while a scrambled fragment can be
 * 50%), and the distance from the bbox bottom to the frame bottom (every
 * frame of a scrambled strip still contains feet pixels). A gate that passes
 * broken art is worse than no gate — it teaches people to trust it.
 */
function measureCell(alpha: Uint8Array, width: number, cellW: number, cellIndex: number): Cell {
  const x0 = cellIndex * cellW;
  const height = alpha.length / width;
  const seen = new Uint8Array(alpha.length);
  let pixels = 0;
  let largest = 0;

  const at = (x: number, y: number) => alpha[y * width + x]!;

  for (let y = 0; y < height; y++) {
    for (let x = x0; x < x0 + cellW; x++) {
      if (!at(x, y)) continue;
      pixels++;
      const p = y * width + x;
      if (seen[p]) continue;
      // Flood the 4-connected component.
      const stack = [p];
      seen[p] = 1;
      let size = 0;
      while (stack.length) {
        const q = stack.pop()!;
        size++;
        const qx = q % width;
        const qy = (q / width) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = qx + dx;
          const ny = qy + dy;
          if (nx < x0 || nx >= x0 + cellW || ny < 0 || ny >= height) continue;
          const n = ny * width + nx;
          if (at(nx, ny) && !seen[n]) {
            seen[n] = 1;
            stack.push(n);
          }
        }
      }
      if (size > largest) largest = size;
    }
  }
  return { pixels, largestComponent: largest };
}

/** A cell's opaque pixels must be ONE silhouette, not scattered fragments. */
const MIN_CONNECTED_SHARE = 0.6;

describe('shipped sprite strips (M15b)', () => {
  it('ships exactly the strips the runtime loads', async () => {
    // Derived from the unit table: walk for every type, attack for every type
    // that can fight. No hand-maintained list to drift.
    expect(EXPECTED_SHEETS.length).toBe(11);
    for (const name of EXPECTED_SHEETS) {
      const buf = await readFile(`${SHEET_DIR}${name}`);
      expect(buf.length, `${name} must exist`).toBeGreaterThan(0);
    }
  });

  for (const name of EXPECTED_SHEETS) {
    it(`${name}: every frame holds one connected character`, async () => {
      const { data, info } = await sharp(`${SHEET_DIR}${name}`)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const { width, height, channels } = info;
      expect(width % FRAMES_PER_STRIP, `${name} width must divide into ${FRAMES_PER_STRIP} frames`).toBe(0);

      const alpha = new Uint8Array(width * height);
      for (let i = 0; i < width * height; i++) alpha[i] = data[i * channels + 3]!;

      const cellW = width / FRAMES_PER_STRIP;
      for (let f = 0; f < FRAMES_PER_STRIP; f++) {
        const cell = measureCell(alpha, width, cellW, f);
        const label = `${name} frame ${f}`;

        // A frame must contain art at all.
        expect(cell.pixels, `${label} is empty`).toBeGreaterThan(0);

        // ONE dominant silhouette: the character is a single connected body.
        // Scrambled rows scatter the pixels into fragments, so the largest
        // component collapses to a small fraction of the frame.
        expect(
          cell.largestComponent / cell.pixels,
          `${label}: the frame is not one connected character ` +
            `(largest ${cell.largestComponent} of ${cell.pixels} px)`,
        ).toBeGreaterThanOrEqual(MIN_CONNECTED_SHARE);
      }
    });
  }
});

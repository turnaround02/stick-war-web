import Phaser from 'phaser';
import { createStickman, stickmanHipHeight, type Stickman } from './stickman/skeleton';
import type { UnitTypeId } from '../data/units';

/** How long the death animation plays, in ms. Shared by the sprite twin. */
export const GHOST_LIFETIME_MS = 400;

/** How far the ghost sinks while fading, in px. Shared by the sprite twin. */
export const GHOST_SINK_PX = 6;

/**
 * A death animation that lives entirely in the render layer.
 *
 * The sim removes a dead unit on the same tick it dies (spec §6.6), so the
 * renderer cannot animate the real unit. Instead syncStickmen notices the
 * disappearance and spawns one of these at the last known position, using the
 * palette it was already rendering with.
 *
 * Keeping this out of the sim is deliberate: a death animation is pure
 * presentation, and giving the sim a `dying` state would make the harness's
 * "how long did the fight last" measurement ambiguous.
 */
export function spawnGhost(
  scene: Phaser.Scene,
  x: number,
  groundY: number,
  typeId: UnitTypeId,
  facing: 1 | -1,
): void {
  const stickman: Stickman = createStickman(scene, typeId);
  stickman.setFacing(facing);
  stickman.container.setPosition(x, groundY - stickmanHipHeight(typeId));
  stickman.container.setDepth(-1);
  stickman.apply('dead', 0);

  scene.tweens.add({
    targets: stickman.container,
    alpha: 0,
    y: stickman.container.y + GHOST_SINK_PX,
    duration: GHOST_LIFETIME_MS,
    ease: 'Quad.easeOut',
    onComplete: () => stickman.destroy(),
  });
}

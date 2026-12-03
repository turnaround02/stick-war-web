import { describe, it, expect } from 'vitest';
import { shouldUseSprite, resolveRepresentation } from './switch';

/**
 * The renderer switch is the ONLY rule deciding sprite vs skeleton (iron rule
 * #7: it lives in a Phaser-free module precisely so it can be asserted here).
 *
 * M15 step-2 made the contract trivially simple — sprite pref = sprite, always
 * — because the strip pipeline now covers every state: walk frames for
 * move/gather, attack frames for attack, a static frame for idle/stunned, and
 * a sprite-frame ghost for death. These tests pin the simplification: the
 * state must NOT be able to sneak back into the decision.
 */
describe('shouldUseSprite', () => {
  it('sprite preference always uses sprites', () => {
    expect(shouldUseSprite('sprite')).toBe(true);
  });

  it('skeleton preference never uses sprites', () => {
    expect(shouldUseSprite('skeleton')).toBe(false);
  });
});

describe('resolveRepresentation (M15b — the missing-asset fallback)', () => {
  it('uses the sprite when preferred and available', () => {
    expect(resolveRepresentation('sprite', true)).toBe('sprite');
  });

  it('falls back to the skeleton when the sprite is missing', () => {
    // M14 promised "the game must never show a blank unit" but the renderer
    // destroyed the skeleton before creating the sprite, so a missing walk
    // strip left the unit INVISIBLE. This is the rule that must hold instead.
    expect(resolveRepresentation('sprite', false)).toBe('skeleton');
  });

  it('never uses a sprite under the skeleton preference', () => {
    expect(resolveRepresentation('skeleton', true)).toBe('skeleton');
    expect(resolveRepresentation('skeleton', false)).toBe('skeleton');
  });

  it('always yields a drawable representation (no invisible units)', () => {
    // The table is total: every preference x availability pair has an answer.
    for (const pref of ['sprite', 'skeleton'] as const) {
      for (const available of [true, false]) {
        expect(['sprite', 'skeleton']).toContain(resolveRepresentation(pref, available));
      }
    }
  });
});

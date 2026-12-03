import { describe, it, expect } from 'vitest';
import { statePhase, STATE_CYCLE_TICKS } from './state-phase';
import { CONTACT_PHASE } from './poses';

const SWORDSMAN = { windupTicks: 8, cooldownTicks: 30 };

describe('statePhase (M15b)', () => {
  it('stunned holds a static frame instead of marching in place', () => {
    // M15 cycled stunned units through the walk strip, so a stunned unit read
    // as "still acting normally". A stun must look like a stun.
    expect(statePhase('stunned', 0)).toBe(0);
    expect(statePhase('stunned', 7)).toBe(0);
    expect(statePhase('stunned', 29)).toBe(0);
  });

  it('idle cycles slowly (a breathing sway, not a static hold)', () => {
    // Deliberate idle animation. The old comment claimed idle held frame 0;
    // the behaviour is a 60-tick loop, and that is the intended feel.
    const cycle = STATE_CYCLE_TICKS.idle!;
    expect(statePhase('idle', 0)).toBe(0);
    expect(statePhase('idle', cycle / 2)).toBeCloseTo(0.5);
    expect(statePhase('idle', cycle)).toBeCloseTo(0);
  });

  it('move cycles over the walk cycle', () => {
    const cycle = STATE_CYCLE_TICKS.move!;
    expect(statePhase('move', 0)).toBe(0);
    expect(statePhase('move', cycle - 1)).toBeCloseTo((cycle - 1) / cycle);
  });

  it('attack delegates to attackPhase so the contact frame lands on the damage tick', () => {
    // windupTicksLeft = 0 on the damage tick → phase CONTACT_PHASE.
    const phase = statePhase('attack', 0, {
      windupTicksLeft: 0,
      cooldownTicksLeft: SWORDSMAN.cooldownTicks,
      ...SWORDSMAN,
    });
    expect(phase).toBe(CONTACT_PHASE);
  });

  it('attack without tick counters degrades to a held frame', () => {
    expect(statePhase('attack', 5)).toBe(0);
  });

  it('wraps the phase into [0, 1) even for large tick counts', () => {
    for (const t of [0, 1, 30, 61, 1000, 123456]) {
      const p = statePhase('move', t);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThan(1);
    }
  });
});

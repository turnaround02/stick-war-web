/**
 * Per-state animation phase (M15b), Phaser-free so it is unit-testable.
 *
 * This used to be a private method on BattleScene, which made "which states
 * hold a static frame and which cycle" an untestable rule — and the M15
 * comment ("idle/stunned hold the rest frame") disagreed with the behaviour
 * (both states were cycling the walk strip, so stunned units marched in
 * place). A rule that can only be checked by reading a Phaser scene is a rule
 * that drifts; it lives here now.
 *
 * The phase is 0..1 within the state's cycle. `attack` is special: its phase
 * spans the WHOLE attack cycle (windup + cooldown), which is what puts the
 * contact frame on the same tick the damage lands — see `attackPhase`.
 */

import type { UnitState } from '../../sim/types';
import { attackPhase } from './poses';

/** Loop length per state, in ticks, for the states that cycle. */
export const STATE_CYCLE_TICKS: Partial<Record<UnitState, number>> = {
  idle: 60,
  move: 24,
  gather: 30,
};

/** The default cycle for a cycling state not listed above. */
const DEFAULT_CYCLE_TICKS = 30;

export interface AttackTicks {
  windupTicksLeft: number;
  cooldownTicksLeft: number;
  windupTicks: number;
  cooldownTicks: number;
}

/**
 * Phase for a unit, 0..1.
 *
 * @param state        The sim state.
 * @param ticksInState Ticks since the state was entered (world.tick - stateEnteredTick).
 * @param attack       Required for the attack state: the raw tick counters and
 *                     the type's windup/cooldown totals, so the contact frame
 *                     lands on the damage tick.
 *
 * Static states return 0 (a held frame): `stunned` must NOT march in place —
 * a stunned unit that keeps walking reads as "still acting normally", which
 * is the opposite of what the stun is meant to communicate. `idle` DOES cycle
 * (a slow breathing sway), which is a deliberate idle-animation choice, not
 * the static hold the old comment claimed.
 */
export function statePhase(state: UnitState, ticksInState: number, attack?: AttackTicks): number {
  if (state === 'attack') {
    if (!attack) return 0;
    return attackPhase(attack.windupTicksLeft, attack.cooldownTicksLeft, attack.windupTicks, attack.cooldownTicks);
  }
  if (state === 'stunned' || state === 'dead') return 0;
  const cycle = STATE_CYCLE_TICKS[state] ?? DEFAULT_CYCLE_TICKS;
  return ((ticksInState % cycle) + cycle) % cycle / cycle;
}

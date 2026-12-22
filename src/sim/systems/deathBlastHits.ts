/** The hit of a death explosion whose warning is over. Spec: combat-fairness. */
import { ACT2_AFFIX_DEFS } from '../enemies/act2FoundryRoster';
import { Body, Position } from '../traits';
import { applyAilmentBuildup } from './ailments';
import { hurtPlayer } from './combat';
import { DEATH_BLAST_WARN_STEPS, takeDueDeathBlasts } from './deathBlasts';
import { emit, type SimInternal } from './internal';

/** Death explosions whose warning is over. */
export function stepDeathBlasts(sim: SimInternal): void {
  for (const b of takeDueDeathBlasts(sim)) {
    const { x, z, radius } = b;
    const archetype = b.archetype ? { archetype: b.archetype } : {};
    emit(sim, { type: 'affix', affix: 'volatile', ...archetype, x, z });
    emit(sim, { type: 'explosion', x, z, radius });
    const at = sim.player?.get(Position);
    if (!at || Math.hypot(at.x - x, at.z - z) > radius + (sim.player?.get(Body)?.radius ?? 0.4)) continue;
    const cause = { kind: 'explosion', source: b.source } as const;
    const opts = { attackerLevel: b.level, warnSteps: DEATH_BLAST_WARN_STEPS, cause };
    if (!hurtPlayer(sim, b.damage, x, z, 1.5, null, opts)) continue;
    const ailment = ACT2_AFFIX_DEFS.volatile.ailment;
    if (ailment) applyAilmentBuildup(sim, 'burn', ailment.hitBuildup, 'volatile', b.source);
  }
}

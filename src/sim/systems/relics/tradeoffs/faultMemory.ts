/** Second Blast Badge: a detonation goes off a second time at the same place, for half its damage. */
import { round2 } from '../../../math/rounding';
import { COMBO_DETONATION_DEFS } from '../../ailmentCombos';
import { applyElementalDamage, enemiesInRadiusSorted } from '../../ailmentCombos/damage';
import { limitHealthCombo } from '../../bossAilmentLimits';
import { emit, type SimInternal } from '../../internal';
import { tickOf } from '../runtime';
import { type FaultEcho, tradeoffRuntime } from './runtime';
import { TRADEOFF_RULES } from './tuning.data';

const { share } = TRADEOFF_RULES.memory;

/** Plain elemental damage: it consumes and applies no ailment, so no detonation can follow from it. */
function goOff(sim: SimInternal, echo: FaultEcho): void {
  const def = COMBO_DETONATION_DEFS[echo.combo];
  emit(sim, { type: 'relic', effect: 'fault_memory', x: echo.x, z: echo.z, radius: def.aoeRadius });
  for (const e of enemiesInRadiusSorted(sim, echo.x, echo.z, def.aoeRadius)) {
    // Slag has no splash but a cloud. Its echo leaves no second cloud, so the burst reaches everybody.
    const reach = e === echo.host ? 1 : def.secondaryShare || 1;
    const full = limitHealthCombo(e, echo.damage * reach, def, reach, echo.hitDamage);
    applyElementalDamage(sim, e, round2(full * share));
  }
}

/** After all damage of the step. */
export function faultMemoryStep(sim: SimInternal): void {
  const rt = tradeoffRuntime(sim);
  if (rt.echoes.length === 0) return;
  if (!sim.p.effects.has('fault_memory')) {
    rt.echoes = [];
    return;
  }
  const tick = tickOf(sim);
  const due = rt.echoes.filter((e) => e.at <= tick);
  if (due.length === 0) return;
  rt.echoes = rt.echoes.filter((e) => e.at > tick);
  for (const echo of due) goOff(sim, echo);
}

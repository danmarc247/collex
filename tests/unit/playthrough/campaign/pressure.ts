/** Damage during a fight, as fractions of maximum player health. */
import type { DamageCause } from '../../../../src/sim/systems/damageCause';
import { finaleRuntime } from '../../../../src/sim/systems/finaleRuntime';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { getPassiveSkillsState } from '../../../../src/sim/systems/survivalPassives';

export function startPressure(sim: SimInternal, maxHp: number) {
  const state = getPassiveSkillsState(sim);
  return {
    maxHp,
    armor: sim.p.stats.armor ?? 0,
    startShield: state.overShield + state.capacitorShield,
    hits: 0,
    hp: 0,
    shield: 0,
    otherHp: 0,
    otherShield: 0,
    largest: 0,
    dodges: 0,
    attacks: 0,
    telegraphs: 0,
    rings: 0,
    lasers: 0,
    specialHits: 0,
    lastSpecial: 0,
    lastStruck: 0,
  };
}

export type Pressure = ReturnType<typeof startPressure>;

export function noteLoss(p: Pressure, cause: DamageCause, hp: number, shield: number) {
  if (cause.source.rank === 'boss' || cause.by?.rank === 'boss') {
    p.hits++;
    p.hp += hp;
    p.shield += shield;
    p.largest = Math.max(p.largest, hp);
  } else {
    p.otherHp += hp;
    p.otherShield += shield;
  }
}

export function observePressure(sim: SimInternal, p: Pressure) {
  for (const event of sim.events) {
    if (event.type === 'dodge') p.dodges++;
    if (event.type !== 'boss') continue;
    if (event.action === 'attack') p.attacks++;
    if (event.action === 'telegraph') p.telegraphs++;
  }
  const attacks = finaleRuntime(sim)?.attacks;
  if (!attacks?.special) return;
  if (attacks.specials !== p.lastSpecial) {
    p.lastSpecial = attacks.specials;
    if (attacks.special.kind === 'ring') p.rings++;
    else p.lasers++;
  }
  if (attacks.special.struck && p.lastStruck !== attacks.specials) {
    p.lastStruck = attacks.specials;
    p.specialHits++;
  }
}

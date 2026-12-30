/** Contagious Decoy Coat: a dodge leaves a decoy that wears the ailments of the player. */
import { type Entity, getStore } from 'koota';
import { AILMENT_BIT } from '../../../../shared/ailments';
import { Q_ENEMY_POS_BODY } from '../../../world/queries';
import { Body, Decoy, Position } from '../../../world/traits';
import { getEnemyAilmentState } from '../../ailmentCombos';
import { AILMENT_IDS, getAilmentState } from '../../ailments';
import { applyCombatAilmentToEnemy } from '../../combat';
import { emit, must, type SimInternal } from '../../internal';
import { tickOf } from '../runtime';
import { tradeoffRuntime, type WornAilment } from './runtime';
import { TRADEOFF_RULES } from './tuning.data';

/** Build-up that reaches the threshold of every ailment at once. */
const FULL_BUILDUP = 100;

const maskOf = (list: readonly WornAilment[]): number => list.reduce((sum, a) => sum + AILMENT_BIT[a.id], 0);

function wornNow(sim: SimInternal): WornAilment[] {
  const state = getAilmentState(sim);
  const tick = tickOf(sim);
  return AILMENT_IDS.filter((id) => state[id].active && state[id].remainingSteps > 0).map((id) => ({
    id,
    until: tick + Math.ceil(state[id].remainingSteps),
  }));
}

/** At the end of a step: what a dodge in the next one leaves behind. */
export function noteWorn(sim: SimInternal): void {
  const rt = tradeoffRuntime(sim);
  if (sim.p.effects.has('borrowed_skin')) rt.worn = wornNow(sim);
  else if (rt.worn.length > 0) rt.worn = [];
}

function leaveSkin(sim: SimInternal): void {
  const dodge = sim.events.find((ev) => ev.type === 'dodge');
  if (dodge?.type !== 'dodge') return;
  const rt = tradeoffRuntime(sim);
  const tick = tickOf(sim);
  const now = wornNow(sim);
  const carried = [...rt.worn, ...now.filter((a) => !rt.worn.some((b) => b.id === a.id))].filter(
    (a) => a.until > tick,
  );
  if (carried.length === 0) return;
  if (rt.skin && sim.world.has(rt.skin.decoy)) rt.skin.decoy.destroy();
  const steps = Math.max(...carried.map((a) => a.until)) - tick;
  const at = { x: dodge.x, z: dodge.z };
  const decoy = sim.world.spawn(Decoy({ steps, ailments: maskOf(carried) }), Position(at));
  rt.skin = { decoy, carried, caught: new Set() };
  emit(sim, { type: 'relic', effect: 'borrowed_skin', ...at, radius: TRADEOFF_RULES.skin.reach });
}

/** Every enemy catches each ailment of one decoy once. */
function infect(sim: SimInternal): void {
  const rt = tradeoffRuntime(sim);
  const { skin } = rt;
  if (!skin) return;
  if (!sim.world.has(skin.decoy)) {
    rt.skin = null;
    return;
  }
  const tick = tickOf(sim);
  if (skin.carried.some((a) => a.until <= tick)) {
    skin.carried = skin.carried.filter((a) => a.until > tick);
    skin.decoy.set(Decoy, { ...must(skin.decoy.get(Decoy)), ailments: maskOf(skin.carried) });
  }
  const at = must(skin.decoy.get(Position));
  const position = getStore(sim.world, Position);
  const body = getStore(sim.world, Body);
  for (const e of [...sim.world.query(Q_ENEMY_POS_BODY)] as Entity[]) {
    const row = (e as number) & 0xfffff;
    const reach = TRADEOFF_RULES.skin.reach + (body.radius[row] as number);
    const x = position.x[row] as number;
    const z = position.z[row] as number;
    if (Math.hypot(x - at.x, z - at.z) > reach) continue;
    let caught = false;
    for (const { id, until } of skin.carried) {
      const key = `${e as number}:${id}`;
      if (skin.caught.has(key)) continue;
      skin.caught.add(key);
      const wasActive = getEnemyAilmentState(sim, e).slots[id].active;
      const { activated } = applyCombatAilmentToEnemy(sim, e, id, FULL_BUILDUP, { secondary: true });
      if (!activated) continue;
      caught = true;
      const slot = getEnemyAilmentState(sim, e).slots[id];
      if (!wasActive) slot.remainingSteps = Math.min(slot.remainingSteps, until - tick);
    }
    if (caught)
      emit(sim, { type: 'relic', effect: 'borrowed_skin', x: at.x, z: at.z, radius: 0.6, line: { x, z } });
  }
}

/** After the player moved, before the enemies act. */
export function borrowedSkinStep(sim: SimInternal): void {
  if (sim.p.effects.has('borrowed_skin')) leaveSkin(sim);
  infect(sim);
}

/** Packs the four trade-off relics with calibrated peers and spreads ailments, for the review jumps. */
import { createRng } from './core';
import {
  addItem,
  BASE_BY_ID,
  type EffectId,
  equip,
  generateItem,
  type ItemSlot,
  payAffixes,
  SIGNATURE_RELICS,
  SIGNATURE_TIER,
} from './items';
import { applyAilmentBuildup, ENEMY_AILMENT_IDS, getAilmentState, getEnemyAilmentState } from './systems';
import type { Sim } from './world/sim';
import { Enemy, Inventory } from './world/traits';

export const TRADEOFF_RELICS = [
  'dead_channel',
  'borrowed_skin',
  'negative_space',
  'fault_memory',
] as const satisfies readonly EffectId[];

const PEER_CALIBRATION = 5;
const FIVE_MINUTES = 5 * 60 * 60;

/** Relic and peer have the same base, tier and level. The peer keeps the effect of its own name. */
export function packTradeoffRelics(sim: Sim, seed: number, level: number, worn: readonly EffectId[]): void {
  const inv = sim.world.get(Inventory);
  if (!inv) throw Error('Missing review inventory');
  const rng = createRng(seed);
  for (const effect of TRADEOFF_RELICS) {
    const relic = SIGNATURE_RELICS.find((r) => r.effect === effect);
    const kind = relic && (BASE_BY_ID.get(relic.base)?.kind as ItemSlot | undefined);
    if (!relic || !kind) throw Error(effect);
    const item = generateItem(rng, inv, { kind, tier: SIGNATURE_TIER, level, relic });
    payAffixes(item, relic);
    addItem(inv, item);
    if (worn.includes(effect)) equip(inv, item.id);
    const peer = generateItem(rng, inv, { kind, tier: SIGNATURE_TIER, level, base: relic.base });
    peer.calibration = PEER_CALIBRATION;
    addItem(inv, peer);
  }
}

/** Every enemy carries one ailment for five minutes, so that any other one sets off a combo. */
export function ailEnemies(sim: Sim): void {
  [...sim.world.query(Enemy)].forEach((enemy, i) => {
    const id = ENEMY_AILMENT_IDS[i % ENEMY_AILMENT_IDS.length];
    if (!id) return;
    const slot = getEnemyAilmentState(sim, enemy).slots[id];
    slot.active = true;
    slot.stacks = 1;
    slot.remainingSteps = FIVE_MINUTES;
  });
}

/** The player burns and is poisoned for five minutes. */
export function ailPlayer(sim: Sim): void {
  for (const id of ['burn', 'poison'] as const) {
    applyAilmentBuildup(sim, id, 1000, 'review');
    getAilmentState(sim)[id].remainingSteps = FIVE_MINUTES;
  }
}

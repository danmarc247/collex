/** Spec signature-tradeoffs: damage caps, cooldowns that carry over, and items that outlive a save. */
import { afterEach, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { BASE_BY_ID, generateItem, type Item, type ItemSlot, payAffixes } from '../../../src/sim/items';
import { SIGNATURE_RELICS } from '../../../src/sim/items/signatureRelics.data';
import type { EffectId } from '../../../src/sim/items/types';
import { parseSave, toSave } from '../../../src/sim/save';
import { COMBO_DETONATION_DEFS } from '../../../src/sim/systems/ailmentCombos/definitions.data';
import { BOSS_AILMENT_LIMITS } from '../../../src/sim/systems/bossAilmentLimits';
import { refreshStats } from '../../../src/sim/systems/flow';
import { noteDetonation } from '../../../src/sim/systems/relics/tradeoffs/detonationNote';
import { TRADEOFF_RULES as RULES } from '../../../src/sim/systems/relics/tradeoffs/tuning.data';
import { getSkillLoadout } from '../../../src/sim/systems/skills';
import { Decoy, Enemy, Health, Player, Projectile } from '../../../src/sim/world/traits';
import { actions, inv, type Logged, must, playerRec, refSim, run, spawn } from './helpers';

const FOUR = ['dead_channel', 'borrowed_skin', 'negative_space', 'fault_memory'] as const;
const sims: SimInternal[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});

function made(effect: EffectId, sim: SimInternal): Item {
  const relic = must(SIGNATURE_RELICS.find((r) => r.effect === effect));
  const kind = must(BASE_BY_ID.get(relic.base)).kind as ItemSlot;
  const item = generateItem(createRng(5), inv(sim), { kind, tier: 4, level: 24, relic });
  payAffixes(item, relic);
  return item;
}
function wear(sim: SimInternal, item: Item | null, slot: ItemSlot): void {
  inv(sim).equipped[slot] = item;
  refreshStats(sim);
}
const relicEvents = (log: Logged[], effect: EffectId) =>
  log.filter(({ ev }) => ev.type === 'relic' && ev.effect === effect);

test('damage cap: the echo of a combo that scales with health stays below half the limit for bosses', () => {
  const sim = refSim();
  sims.push(sim);
  const boss = spawn(sim, 'understudy', 16, 12, { pack: 300, awake: true });
  boss.set(Health, { hp: 1e5, max: 1e5 });
  boss.set(Enemy, { ...must(boss.get(Enemy)), attackCooldown: 1e6 });
  sim.p.effects.add('fault_memory');
  const combo = must(
    Object.values(COMBO_DETONATION_DEFS).find((def) => def.healthScalePct > 0),
    'health combo',
  );
  const hitDamage = 80;
  noteDetonation(sim, boss, { combo: combo.id, x: 16, z: 12 } as never, 1e5, hitDamage);
  const log = run(sim, actions(), RULES.memory.delaySteps + 5);
  const [echo] = log.flatMap(({ ev }) =>
    ev.type === 'hit' && ev.target === (boss as number) ? [ev.amount] : [],
  );
  expect(echo).toBeGreaterThan(0);
  expect(echo).toBeLessThanOrEqual(hitDamage * BOSS_AILMENT_LIMITS.comboPerHit * RULES.memory.share);
});

test('cooldown carryover: putting a relic on and off readies no skill and gives no energy', () => {
  const sim = refSim();
  sims.push(sim);
  const pe = must(sim.player);
  const slot = getSkillLoadout(sim).slots[0];
  pe.set(Player, { ...playerRec(sim), energy: 100 });
  run(sim, actions({ skill1: true }), 1);
  const cooling = slot.rechargeSteps;
  expect(cooling).toBeGreaterThan(60);
  const energy = playerRec(sim).energy;
  for (const effect of ['dead_channel', 'borrowed_skin', 'fault_memory'] as const) {
    const item = made(effect, sim);
    wear(sim, item, item.kind as ItemSlot);
    wear(sim, null, item.kind as ItemSlot);
  }
  expect(slot.rechargeSteps).toBe(cooling);
  expect(playerRec(sim).energy).toBe(energy);
});

test('a repeat that is pending when Second Blast Badge comes off never goes off', () => {
  const sim = refSim();
  sims.push(sim);
  const item = made('fault_memory', sim);
  wear(sim, item, 'lanyard');
  const host = spawn(sim, 'standin', 16, 12, { pack: 301, awake: true });
  noteDetonation(sim, host, { combo: 'overload', x: 16, z: 12 } as never, 50);
  run(sim, actions(), 10);
  wear(sim, null, 'lanyard');
  run(sim, actions(), 5);
  wear(sim, item, 'lanyard');
  expect(relicEvents(run(sim, actions(), 90), 'fault_memory')).toEqual([]);
});

test('item persistence: all four survive a save, and nothing pending does', () => {
  const sim = createSim({ seed: 7, scene: 'hub' }) as SimInternal;
  sims.push(sim);
  const items = FOUR.map((effect) => made(effect, sim));
  for (const item of items) wear(sim, item, item.kind as ItemSlot);
  const host = spawn(sim, 'standin', 4, 4, { pack: 302 });
  noteDetonation(sim, host, { combo: 'overload', x: 4, z: 4 } as never, 50);
  sim.world.spawn(Decoy({ steps: 200, ailments: 1 }));
  const text = JSON.stringify(toSave(sim));
  expect(text).not.toMatch(/echoes|"decoy|strikes/);

  const again = createSim({ seed: 7, scene: 'hub', save: must(parseSave(JSON.parse(text))) }) as SimInternal;
  sims.push(again);
  for (const item of items) expect(inv(again).equipped[item.kind as ItemSlot]).toEqual(item);
  refreshStats(again);
  for (const effect of FOUR) expect(again.p.effects.has(effect), effect).toBe(true);
  expect(again.world.query(Decoy).length).toBe(0);
  expect(relicEvents(run(again, actions(), 90), 'fault_memory')).toEqual([]);
});

// Scenario: A Returning Shot Visor from an older save
test('an old save: a Returning Shot Visor from before the change keeps its rolls and returns shots', () => {
  const sim = createSim({ seed: 7, scene: 'hub' }) as SimInternal;
  sims.push(sim);
  // As version 130 wrote it: the same id, four affixes and the old flavour text.
  const old = { ...made('dead_channel', sim), flavor: 'Old text.' };
  wear(sim, old, 'head');
  const save = must(parseSave(JSON.parse(JSON.stringify(toSave(sim)))));
  const again = createSim({ seed: 7, scene: 'reference', save }) as SimInternal;
  sims.push(again);
  expect(inv(again).equipped.head).toEqual(old);
  refreshStats(again);
  inv(again).equipped.weapon = generateItem(createRng(3), inv(again), {
    kind: 'weapon',
    base: 'telephoto_rifle',
    tier: 2,
    level: 10,
  });
  refreshStats(again);
  const at = { aimX: 12, aimZ: 30 };
  const log = [...run(again, actions({ attack: true, ...at }), 1), ...run(again, actions(at), 120)];
  expect(relicEvents(log, 'dead_channel')).toHaveLength(1);
  expect(again.world.query(Projectile).length).toBe(0);
});

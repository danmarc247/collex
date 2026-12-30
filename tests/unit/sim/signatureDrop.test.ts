/** Specs boss-signature-relics ("Known source") and sector-signature-relics: drops in the running game. */
import { afterEach, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { SIGNATURE_RELICS } from '../../../src/sim/items/signatureRelics.data';
import { parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { killEnemy, spawnEnemy } from '../../../src/sim/systems/combat';
import { deploySector2Zone } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { rarityPacingOf } from '../../../src/sim/systems/rarityProgress';
import { noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';
import { Drop, Enemy, Run } from '../../../src/sim/world/traits';
import { deployZone, descend, descentOf, killAll, summonBoss } from '../fixtures/campaignRun';
import { must } from './helpers';

const OWN = new Map<string, string>(SIGNATURE_RELICS.map((r) => [r.effect, r.zone]));
const TROPHIES: Readonly<Record<string, string>> = {
  splintered_web: 'Splintered Weaver\u2019s Badge',
  astrolabe_abyss: 'Celestial Parallax Visor',
  synaptic_cortex: 'Cortex Node Zero Coat',
};
const sims: Sim[] = [];
afterEach(() => {
  for (const s of sims.splice(0)) destroySim(s);
});

const hub = (save?: ReturnType<typeof parseSave>) => {
  const sim = createSim({ seed: 7, scene: 'hub', ...(save ? { save } : {}) }) as SimInternal;
  sims.push(sim);
  return sim;
};
const setLevel = (sim: SimInternal, level: number) =>
  sim.world.set(Run, { ...must(sim.world.get(Run)), level, xp: 0 });

const relicsOnFloor = (sim: SimInternal) =>
  [...sim.world.query(Drop)].flatMap((e) => {
    const item = e.get(Drop)?.item;
    return item?.effects.some((x) => OWN.has(x)) ? [item] : [];
  });

/** Clears a Zone with a character of `level`; returns the signature relics and the boss's level. */
function beatBoss(sim: SimInternal, level: number, zone = 'corroded_noir') {
  if (zone === 'ferrofluid_forge' || zone === 'amber_dew')
    deploySector2Zone(sim, zone, { ignoreZoneLocks: true });
  else deployZone(sim, zone);
  for (;;) {
    killAll(sim);
    const d = must(descentOf(sim));
    if (d.currentFloor >= d.totalFloors) break;
    step(sim, noActions());
    descend(sim);
  }
  const boss = summonBoss(sim);
  const bossLevel = must(boss.get(Enemy)).level;
  expect(relicsOnFloor(sim)).toEqual([]);
  setLevel(sim, level);
  killAll(sim, [boss]);
  return { relics: relicsOnFloor(sim), bossLevel };
}

test('Below level 12: the kill only counts; at level 12 a full chance pays, at the level of the boss', () => {
  const low = hub();
  expect(beatBoss(low, 7).relics).toEqual([]);
  expect(rarityPacingOf(low).signatures).toEqual({ corroded_noir: { kills: 1, misses: 1, found: [] } });

  const high = hub();
  high.rarityPacing = {
    ...rarityPacingOf(high),
    signatures: { corroded_noir: { kills: 10, misses: 10, found: [] } },
  };
  const { relics, bossLevel } = beatBoss(high, 12);
  expect(relics).toHaveLength(1);
  const relic = must(relics[0]);
  expect(relic).toMatchObject({ tier: 4, level: bossLevel });
  expect(OWN.get(must(relic.effects[0]))).toBe('corroded_noir');
  const record = must(rarityPacingOf(high).signatures.corroded_noir);
  expect(record).toMatchObject({ kills: 11, misses: 0 });
  expect(record.found).toHaveLength(1);

  const saved = must(parseSave(JSON.parse(JSON.stringify(toSave(high)))));
  expect(rarityPacingOf(hub(saved)).signatures.corroded_noir).toEqual(record);
});

// Scenario: Trophy and relic
test.each(SIGNATURE_RELICS.slice(6).map((r) => [r.zone, r] as const))(
  'the boss of %s pays its own relic at a full chance',
  (zone, own) => {
    const sim = hub();
    sim.rarityPacing = {
      ...rarityPacingOf(sim),
      signatures: { [zone]: { kills: 10, misses: 10, found: [] } },
    };
    const { relics } = beatBoss(sim, 30, zone);
    expect(relics).toHaveLength(1);
    expect(relics[0]).toMatchObject({ tier: 4, name: own.name, effects: [own.effect] });
    // The trophy of a Sector V boss drops beside it.
    const names = [...sim.world.query(Drop)].map((e) => e.get(Drop)?.item?.name);
    const trophy = TROPHIES[zone];
    if (trophy) expect(names).toContain(trophy);
    expect(rarityPacingOf(sim).signatures[zone]).toEqual({ kills: 11, misses: 0, found: [own.id] });
  },
);

test('an older save without the counters loads with none', () => {
  const sim = hub();
  beatBoss(sim, 7);
  const save = JSON.parse(JSON.stringify(toSave(sim)));
  delete save.rarityPacing.signatures;
  expect(rarityPacingOf(hub(must(parseSave(save)))).signatures).toEqual({});
});

test('Only this boss: elites and bosses outside the last floor drop none and do not count', () => {
  const sim = hub();
  deployZone(sim, 'corroded_noir');
  setLevel(sim, 30);
  const { x, z } = sim.level.start;
  for (let i = 0; i < 300; i++) {
    const kind = i % 3 === 0 ? 'understudy' : 'enforcer';
    killEnemy(sim, spawnEnemy(sim, kind, x + 2, z, { pack: 900 + i, elite: true, level: 30 }), false);
  }
  expect(relicsOnFloor(sim)).toEqual([]);
  expect(rarityPacingOf(sim).signatures).toEqual({});
});

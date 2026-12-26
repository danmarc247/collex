import { afterEach, describe, expect, test } from 'vitest';
import { listSectorModules } from '../../../src/sim/content/registry';
import { createSim, destroySim } from '../../../src/sim/create';
import { parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import {
  CAMPAIGN_ZONES,
  type PaidEnemies,
  paidEnemiesToSave,
  payCampaignKill,
  zoneXpBudget,
} from '../../../src/sim/systems/campaignXp';
import { getEnemyLiveState, killEnemy, spawnEnemy, wakePack } from '../../../src/sim/systems/combat';
import { authorizeSector3Outpost3, extractSector1Zone } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { grantXp, xpForLevel } from '../../../src/sim/systems/rating';
import { noActions } from '../../../src/sim/world/actions';
import { cellAt, fillField, UNREACHABLE } from '../../../src/sim/world/nav';
import { Enemy, Position, Run } from '../../../src/sim/world/traits';
import { clearZone, deployZone, descend, enemiesOf, killAll, summonBoss } from '../fixtures/campaignRun';

const sims: SimInternal[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});

function start(level = 1, save?: ReturnType<typeof toSave>): SimInternal {
  const sim = createSim({ seed: 7, scene: 'hub', save }) as SimInternal;
  sims.push(sim);
  if (!save) setLevel(sim, level);
  return sim;
}

function setLevel(sim: SimInternal, level: number): void {
  const r = sim.world.get(Run);
  if (r) sim.world.set(Run, { ...r, level, xp: 0, xpNext: xpForLevel(level) });
}

const xpOf = (sim: SimInternal) => {
  const r = sim.world.get(Run);
  if (!r) throw new Error('no run');
  let total = r.xp;
  for (let l = 1; l < r.level; l++) total += xpForLevel(l);
  return total;
};

const levels = (sim: SimInternal, elite: boolean) =>
  enemiesOf(sim)
    .filter((e) => e.get(Enemy)?.elite === elite && e.get(Enemy)?.kind !== 'understudy')
    .map((e) => getEnemyLiveState(sim.world, e)?.spawnLevel ?? Number.NaN);

/** All Zones done, as the save of a character that reached the end shows it. */
const finished = (sim: SimInternal) => Object.assign(sim, { finaleBossDefeated: true });

describe('level table', () => {
  test('the planned levels and the levels in the Sector modules are the same numbers', () => {
    start();
    const targets = new Map(listSectorModules().flatMap((m) => m.zones.map((z) => [z.id, z.targetLevel])));
    expect(CAMPAIGN_ZONES).toHaveLength(15);
    for (const zone of CAMPAIGN_ZONES) expect([zone.id, targets.get(zone.id)]).toEqual([zone.id, zone.level]);
    expect(CAMPAIGN_ZONES.at(-1)?.exitLevel).toBe(27);
  });

  test('budgets are 1.15 times the XP between entry and exit level, and 20,500 for repeat runs', () => {
    const spans = { corroded_noir: 222, subdeck_media: 331, cyanotype_vault: 492, amber_dew: 1621 };
    for (const [id, span] of Object.entries(spans))
      expect(zoneXpBudget(id, false)).toBeCloseTo(span * 1.15, 6);
    expect(zoneXpBudget('corroded_noir', true)).toBe(20_500);
  });
});

describe('XP on a campaign floor', () => {
  test('Shares by rank', () => {
    const sim = start();
    deployZone(sim, 'corroded_noir');
    const [normal, elite] = [false, true].map((want) =>
      enemiesOf(sim).find((e) => e.get(Enemy)?.elite === want),
    );
    if (!normal || !elite) throw new Error('floor without a normal or an elite');
    const one = payCampaignKill(sim, normal, 'standin', false) ?? 0;
    expect(one).toBeGreaterThan(0);
    expect((payCampaignKill(sim, elite, 'enforcer', true) ?? 0) / one).toBeCloseTo(2.5, 9);
    // The whole floor adds up to one third of the Zone.
    let sum = one * 3.5;
    for (const e of enemiesOf(sim)) {
      const E = e.get(Enemy);
      if (E) sum += payCampaignKill(sim, e, E.kind, E.elite) ?? 0;
    }
    expect(sum).toBeCloseTo((222 * 1.15) / 3, 6);
  });

  test('Shares by rank: the boss counts 8 on the last floor', () => {
    const sim = start();
    reachFloorAfter(sim, 2);
    const normal = enemiesOf(sim).find((e) => !e.get(Enemy)?.elite);
    if (!normal) throw new Error('no normal enemy');
    const one = payCampaignKill(sim, normal, 'standin', false) ?? 0;
    const boss = summonBoss(sim);
    expect((payCampaignKill(sim, boss, 'understudy', false) ?? 0) / one).toBeCloseTo(8, 9);
  });

  test('Summons pay nothing', () => {
    const sim = start();
    deployZone(sim, 'corroded_noir');
    const { x, z } = sim.level.start;
    const helper = spawnEnemy(sim, 'standin', x, z, { pack: 9999, elite: false, level: 1, awake: true });
    step(sim, noActions());
    const before = xpOf(sim);
    killEnemy(sim, helper, false);
    expect(xpOf(sim)).toBe(before);
  });

  test('Small shares add up', () => {
    const sim = start();
    for (let i = 0; i < 100; i++) grantXp(sim, 0.15);
    expect(xpOf(sim)).toBeCloseTo(15, 6);
    const save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
    expect(save?.run.xp).toBeCloseTo(15, 6);
    grantXp(sim, 0.4);
    expect(parseSave(toSave(sim))?.run.xp).toBeCloseTo(15.4, 6);
  });
});

/** Clears floors of `corroded_noir` until `floors` are done. */
function reachFloorAfter(sim: SimInternal, floors: number): void {
  deployZone(sim, 'corroded_noir');
  for (let i = 0; i < floors; i++) {
    killAll(sim);
    step(sim, noActions());
    descend(sim);
  }
}

describe('repeated floors', () => {
  test('Floor started again', () => {
    const sim = start();
    deployZone(sim, 'corroded_noir');
    const placed = enemiesOf(sim).length;
    killAll(sim, enemiesOf(sim).slice(0, 10));
    const paid = xpOf(sim);
    expect(paid).toBeGreaterThan(0);
    extractSector1Zone(sim);

    const save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
    if (!save) throw new Error('save refused');
    const again = start(1, save);
    deployZone(again, 'corroded_noir');
    expect(enemiesOf(again)).toHaveLength(placed);
    expect(xpOf(again)).toBeCloseTo(paid, 9);
    killAll(again, enemiesOf(again).slice(0, 10));
    expect(xpOf(again)).toBeCloseTo(paid, 9);
    killAll(again, enemiesOf(again).slice(0, 1));
    expect(xpOf(again)).toBeGreaterThan(paid);
  });

  test('New run after the boss', () => {
    const sim = start();
    clearZone(sim, 'corroded_noir');
    expect(toSave(sim)).not.toHaveProperty('paidEnemies');
    extractSector1Zone(sim);
    const before = xpOf(sim);
    deployZone(sim, 'corroded_noir');
    killAll(sim, enemiesOf(sim).slice(0, 10));
    expect(xpOf(sim)).toBeGreaterThan(before);
  });

  test('a damaged record does not cost the save', () => {
    const save = { ...toSave(start(4)), paidEnemies: { corroded_noir: 'x' } };
    expect(parseSave(save)?.run.level).toBe(4);
  });
});

describe('enemy levels', () => {
  test('First pass keeps the Zone level', () => {
    const sim = start(9);
    deployZone(sim, 'corroded_noir');
    expect(Math.min(...levels(sim, false))).toBeGreaterThanOrEqual(1);
    expect(Math.max(...levels(sim, false))).toBeLessThanOrEqual(3);
    expect(Math.min(...levels(sim, true))).toBeGreaterThanOrEqual(2);
    expect(Math.max(...levels(sim, true))).toBeLessThanOrEqual(3);
  });

  test.each(['corroded_noir', 'sodium_lightbox', 'bloom_gallery'])(
    'Repeat runs follow the player: %s',
    (zone) => {
      const sim = finished(start(28));
      authorizeSector3Outpost3(sim);
      deployZone(sim, zone);
      expect(Math.min(...levels(sim, false))).toBeGreaterThanOrEqual(26);
      expect(Math.max(...levels(sim, false))).toBeLessThanOrEqual(29);
      for (const level of levels(sim, true)) expect([29, 30]).toContain(level);
    },
  );
});

describe('kills outside campaign zones', () => {
  test.each([
    ['standin', 1, false, 26],
    ['enforcer', 3, true, 105],
    ['understudy', 3, true, 336],
    ['standin', 8, false, 82],
    ['standin', 14, false, 130],
  ] as const)(
    '%s level %i elite %s awards %i XP at matching player level',
    (kind, level, elite, expected) => {
      const sim = start(level);
      const { x, z } = sim.level.start;
      const enemy = spawnEnemy(sim, kind, x, z, { pack: 9999, elite, level, awake: true });
      // Kill at the specified level before the dynamic scaling system adjusts it.
      expect(enemy.get(Enemy)?.level).toBe(level);
      const before = xpOf(sim);
      killEnemy(sim, enemy, false);
      expect(xpOf(sim) - before).toBe(expected);
    },
  );
});

test('Last fight far from the original gate', () => {
  const sim = start();
  deployZone(sim, 'corroded_noir');
  const p = sim.player?.get(Position);
  if (!p) throw Error('missing player');
  killAll(sim);
  step(sim, noActions());
  const gate = sim.level.stations.find((s) => s.kind === 'exit');
  expect(gate).toMatchObject(sim.level.exit);
  expect(Math.hypot(sim.level.exit.x - p.x, sim.level.exit.z - p.z)).toBeLessThan(6.6);
  expect(sim.events.find((e) => e.type === 'exitOpen')).toMatchObject(sim.level.exit);
});

test('Density rises after levels 5 and 10', () => {
  const floors = [5, 6, 10, 11].map((level) => {
    const sim = start(level);
    deployZone(sim, 'corroded_noir');
    return sim.level;
  });
  const [early, mid, ten, high] = floors;
  if (!early || !mid || !ten || !high) throw Error('Missing floor');
  expect(early.spawns.length).toBeGreaterThanOrEqual(150);
  expect(mid.spawns.length).toBeGreaterThan(early.spawns.length);
  expect(ten.spawns).toEqual(mid.spawns);
  expect(high.spawns.length).toBeGreaterThan(mid.spawns.length);
  expect(high.spawns.length).toBeLessThanOrEqual(198);
  for (const floor of [early, mid]) {
    expect(floor.tiles).toEqual(high.tiles);
    expect(floor.spawns).toEqual(high.spawns.slice(0, floor.spawns.length));
    expect(new Set(floor.spawns.map((s) => s.room))).toEqual(new Set(high.spawns.map((s) => s.room)));
    const packs = new Set(floor.spawns.map((s) => s.pack));
    expect(high.spawns.filter((s) => packs.has(s.pack))).toEqual(floor.spawns);
  }
});

test('Last five pursue without waiving the full clear', () => {
  const sim = start();
  deployZone(sim, 'corroded_noir');
  const idle = enemiesOf(sim)
    .filter((e) => !e.get(Enemy)?.awake)
    .slice(-5);
  expect(idle).toHaveLength(5);
  killAll(
    sim,
    enemiesOf(sim).filter((e) => !idle.includes(e)),
  );
  step(sim, noActions());
  expect(idle.every((e) => e.get(Enemy)?.awake)).toBe(true);
  expect(sim.world.get(Run)?.exitOpen).toBe(false);
  for (const e of idle) {
    const p = e.get(Position);
    if (!p) throw Error('missing survivor');
    expect(sim.nav.pursuit?.dist[cellAt(sim.nav, p.x, p.z)]).toBeLessThan(65535);
  }
});

test('First pack can be reached by a player-sized body', () => {
  const sim = start();
  deployZone(sim, 'corroded_noir');
  const { nav, level } = sim;
  const field = new Uint16Array(nav.walk.length);
  fillField(nav, cellAt(nav, level.start.x, level.start.z), field, UNREACHABLE - 1, true);
  expect(level.spawns.filter((p) => field[cellAt(nav, p.x, p.z)] === UNREACHABLE)).toEqual([]);
});

test('An active pack loses the short route', () => {
  const sim = start();
  deployZone(sim, 'corroded_noir');
  step(sim, noActions());
  const { nav } = sim;
  const full = new Uint16Array(nav.walk.length);
  fillField(nav, nav.target, full, UNREACHABLE - 1);
  const cell = (e: ReturnType<typeof enemiesOf>[number]) => {
    const p = e.get(Position);
    if (!p) throw Error('missing position');
    return cellAt(nav, p.x, p.z);
  };
  const far = enemiesOf(sim).find((e) => {
    const d = full[cell(e)] ?? UNREACHABLE;
    return e.get(Enemy)?.kind === 'standin' && d > 130 && d < UNREACHABLE;
  });
  if (!far) throw Error('missing distant pack');
  const before = cell(far);
  const pack = far.get(Enemy)?.pack;
  const cost = full[before];
  if (pack === undefined || cost === undefined) throw Error('missing pack route');
  wakePack(sim, pack);
  for (let i = 0; i < 150; i++) step(sim, noActions());
  expect(nav.dist[before]).toBe(UNREACHABLE);
  expect(full[cell(far)]).toBeLessThan(cost - 2);
  expect(enemiesOf(sim).filter((e) => !e.get(Enemy)?.awake).length).toBeGreaterThan(5);
});

test('A pack pays into one floor record and never changes an earlier save', () => {
  const sim = start();
  deployZone(sim, 'corroded_noir');
  const pack = enemiesOf(sim).slice(0, 20);
  killAll(sim, pack.slice(0, 1));
  const saved = paidEnemiesToSave(sim);
  const record = () =>
    Object.values((sim as SimInternal & { paidEnemies: PaidEnemies }).paidEnemies.corroded_noir ?? {})[0];
  const first = record();
  expect(first).toHaveLength(1);
  killAll(sim, pack.slice(1));
  expect(first === record()).toBe(true);
  expect(first).toHaveLength(20);
  expect(Object.values(saved?.corroded_noir ?? {})[0]).toHaveLength(1);
});

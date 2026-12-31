import { afterEach, describe, expect, test } from 'vitest';
import { createRng } from '../../../../src/sim/core';
import { createSim, destroySim } from '../../../../src/sim/create';
import {
  AFFIX_BY_ID,
  affixPool,
  type DropRoll,
  generateItem,
  ITEM_SLOTS,
  tierWeights,
} from '../../../../src/sim/items';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { rarityPacingOf } from '../../../../src/sim/systems/rarityProgress';
import { type ContractId, finishedReplays } from '../../../../src/sim/systems/replayContracts';
import { materialShare, targetRewards } from '../../../../src/sim/systems/replayContracts/rewards';
import { addSignatureRelic } from '../../../../src/sim/systems/signatureDrop';
import { Clock, Drop, Inventory, Run } from '../../../../src/sim/world/traits';
import { saveAt } from '../../fixtures/campaignRoute';
import { clearZone, deployZone, enemiesOf } from '../../fixtures/campaignRun';
import { setRunContractsForTests } from './kit';

const sims: SimInternal[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});
function start(zoneId: string, contracts: ContractId[], seed = 7, level = 27): SimInternal {
  const save = saveAt(4, { cleared: 3, level });
  save.seed = seed;
  const sim = createSim({ seed, scene: 'hub', save }) as SimInternal;
  sims.push(sim);
  setRunContractsForTests(sim, zoneId, contracts);
  return sim;
}
const doubled = (p: number) => (2 * p) / (1 + p);

/** `n` kills with one ordinary item each, settled for the contract. Each uses another roll stream. */
function settle(contract: ContractId, tier: 3 | 4 | 5, n: number) {
  const sim = start('white_void', [contract]);
  deployZone(sim, 'white_void');
  const entity = enemiesOf(sim)[0];
  if (!entity) throw new Error('no enemy');
  const seed = sim.level.seed;
  const rng = createRng(5);
  const before: DropRoll[] = [];
  const after: DropRoll[] = [];
  for (let i = 0; i < n; i++) {
    const item = generateItem(rng, { nextId: i }, { level: 27, tier });
    before.push({ what: 'item', amount: 1, tier, item: structuredClone(item) });
    const rolls: DropRoll[] = [{ what: 'item', amount: 1, tier, item }];
    sim.level.seed = seed + i;
    targetRewards(sim, { entity, kind: 'standin', level: 27, elite: false, zoneBoss: false }, rolls);
    expect(rolls).toHaveLength(1);
    after.push(...rolls);
  }
  sim.level.seed = seed;
  return { before, after };
}

describe('twice the weight, then normalised', () => {
  test('the same seed drops the same in every world, however many worlds were opened before', () => {
    // An entity number holds the number of its world, so the raw number differs between sessions.
    const outcome = () => settle('hierarchy', 4, 60).after.map((r) => r.item?.affixes);
    const first = outcome();
    expect(outcome()).toEqual(first);
  });

  test('Hierarchy: conditional and refund affixes, only where slot, class and rarity allow them', () => {
    const { before, after } = settle('hierarchy', 4, 4000);
    const rare = (id: string) => ['conditional', 'refund'].includes(AFFIX_BY_ID.get(id)?.group ?? '');
    const share = (rolls: DropRoll[]) => {
      const ids = rolls
        .flatMap((r) => r.item?.affixes ?? [])
        .filter((a) => !AFFIX_BY_ID.get(a.id)?.ownStream);
      return ids.filter((a) => rare(a.id)).length / ids.length;
    };
    const p = share(before);
    // Without replacement a slot runs out of rare affixes, so the share may end a little below.
    expect(share(after)).toBeGreaterThan(doubled(p) - 0.05);
    expect(share(after)).toBeLessThan(doubled(p) + 0.02);
    after.forEach(({ item }, i) => {
      expect(item?.affixes).toHaveLength(before[i]?.item?.affixes.length ?? -1);
      expect(new Set(item?.affixes.map((a) => a.id)).size).toBe(item?.affixes.length);
      const legal = affixPool(item?.kind as 'weapon', item?.weaponClass ?? null, 4).map((d) => d.id);
      for (const a of item?.affixes ?? []) if (rare(a.id)) expect(legal).toContain(a.id);
    });
  });

  test('Corruption: Artifacts, and none below their level', () => {
    const { after } = settle('corruption', 3, 20000);
    const w = tierWeights({ level: 27, elite: false, friction: 0, campaignEliteSource: 'campaign_elite' });
    const got = after.filter((r) => r.item?.tier === 6).length / after.length;
    // Every roll here was no Artifact, so only the exchanged part shows: p / (1 + p).
    expect(got).toBeCloseTo(w[6] / (1 + w[6]), 2);
    expect(got).toBeGreaterThan(0);
    const sim = start('white_void', ['corruption'], 7, 20);
    deployZone(sim, 'white_void');
    const [entity] = enemiesOf(sim);
    for (let i = 0; i < 500; i++) {
      const item = generateItem(createRng(i), { nextId: i }, { level: 20, tier: 3 });
      const rolls: DropRoll[] = [{ what: 'item', amount: 1, tier: 3, item }];
      sim.level.seed = i;
      if (entity)
        targetRewards(sim, { entity, kind: 'standin', level: 20, elite: false, zoneBoss: true }, rolls);
      expect(rolls[0]?.item?.tier).toBe(3);
    }
  });

  test('Blackout: Lenses and Cues take the place of Rare or lower gear, never of relics', () => {
    const gem = (r: DropRoll) => r.item?.kind === 'lens' || r.item?.kind === 'cue';
    const { after } = settle('blackout', 3, 6000);
    expect(after.filter(gem).length / after.length).toBeCloseTo(doubled(6 / 106), 1);
    expect(settle('blackout', 5, 500).after.some(gem)).toBe(false);
  });

  // Scenario: Recursion contract
  test('Recursion: a signature relic falls on a third of first kills instead of a fifth, never one item more', () => {
    const kills = 3000;
    const killsUnder = (contracts: ContractId[]) => {
      const sim = start('white_void', contracts);
      deployZone(sim, 'white_void');
      const clock = sim.world.get(Clock);
      if (!clock) throw new Error('no clock');
      const pacing = rarityPacingOf(sim);
      const got: { relic: boolean; items: number }[] = [];
      for (let seed = 0; seed < kills; seed++) {
        sim.world.set(Clock, { ...clock, seed });
        sim.rarityPacing = { ...pacing, signatures: {} };
        const item = generateItem(createRng(seed), { nextId: 1 }, { level: 27, tier: 2 });
        const rolls: DropRoll[] = [{ what: 'item', amount: 1, tier: 2, item }];
        addSignatureRelic(sim, rolls, 'white_void', 27);
        expect(rarityPacingOf(sim).signatures.white_void?.kills).toBe(1);
        got.push({ relic: rolls.some((r) => r.item !== item && r.item !== null), items: rolls.length });
      }
      return got;
    };
    const [plain, recursed] = [killsUnder([]), killsUnder(['recursion'])];
    const share = (list: typeof plain) => list.filter((k) => k.relic).length / kills;
    expect(share(plain)).toBeCloseTo(0.2, 1);
    expect(Math.abs(share(plain) - 0.2)).toBeLessThan(0.03);
    expect(Math.abs(share(recursed) - doubled(0.2))).toBeLessThan(0.03);
    recursed.forEach((kill, i) => {
      expect(kill.items).toBe(plain[i]?.items);
      if (plain[i]?.relic) expect(kill.relic).toBe(true);
    });
  });

  test('Overpopulation: materials against Scrip at the same total worth', () => {
    const sim = start('white_void', ['overpopulation']);
    deployZone(sim, 'white_void');
    const [entity] = enemiesOf(sim);
    if (!entity) throw new Error('no enemy');
    const source = { entity, kind: 'standin' as const, level: 27, elite: false, zoneBoss: false };
    const p = materialShare(source, 0, false);
    expect(p).toBeGreaterThan(0.1);
    expect(p).toBeLessThan(0.6);
    const sum = { scrip: 0, tape: 0 };
    for (let i = 0; i < 4000; i++) {
      sim.level.seed = i;
      // One kill of average worth: 1000 in total.
      const rolls: DropRoll[] = [
        { what: 'scrip', amount: Math.round(1000 * (1 - p)), tier: 0, item: null },
        { what: 'tape', amount: Math.round(100 * p), tier: 0, item: null },
      ];
      targetRewards(sim, source, rolls);
      sum.scrip += rolls[0]?.amount ?? 0;
      sum.tape += (rolls[1]?.amount ?? 0) * 10;
    }
    const total = sum.scrip + sum.tape;
    expect(sum.tape / total).toBeCloseTo(doubled(p), 1);
    expect(total / 4000 / 1000).toBeCloseTo(1, 1);
  });
});

interface Pay {
  items: number;
  gems: number;
  scrip: number;
  tape: number;
  xp: number;
}
/** Kills a whole Zone and adds up everything that lay on its floors. */
function payOf(zoneId: string, contracts: ContractId[], seed: number): Pay {
  const sim = start(zoneId, contracts, seed);
  const pay: Pay = { items: 0, gems: 0, scrip: 0, tape: 0, xp: 0 };
  clearZone(sim, zoneId, () => {
    for (const e of [...sim.world.query(Drop)]) {
      const d = e.get(Drop);
      if (d?.what === 'item') {
        pay.items++;
        if (!(ITEM_SLOTS as readonly string[]).includes(d.item?.kind ?? '')) pay.gems++;
      } else if (d?.what === 'scrip' || d?.what === 'tape') pay[d.what] += d.amount;
      e.destroy();
    }
  });
  const inv = sim.world.get(Inventory);
  expect(inv?.items.length).toBe(0);
  const r = sim.world.get(Run);
  pay.xp = (r?.level ?? 0) * 1e6 + (r?.xp ?? 0);
  expect(finishedReplays(sim)).toBe(1);
  // Only sixteen worlds may exist at once.
  destroySim(sims.pop() as SimInternal);
  return pay;
}
const sum = (list: Pay[], key: keyof Pay) => list.reduce((n, p) => n + p[key], 0);

describe('Targeted farming', () => {
  // Scenario: Targeted farming in play
  test('a completed contracted zone pays as many items and as much XP as an ordinary replay', () => {
    const runs = (contracts: ContractId[]) =>
      ['corroded_noir', 'sodium_lightbox', 'white_void'].flatMap((zone) =>
        [3, 4, 5].map((seed) => payOf(zone, contracts, seed)),
      );
    const plain = runs([]);
    for (const id of ['overpopulation', 'blackout', 'hierarchy', 'recursion', 'corruption'] as const) {
      const got = runs([id]);
      const ratio = sum(got, 'items') / sum(plain, 'items');
      expect(ratio, `${id} items`).toBeGreaterThan(0.88);
      expect(ratio, `${id} items`).toBeLessThan(1.12);
      got.forEach((pay, i) => {
        expect(Math.floor(pay.xp / 1e6), `${id} level`).toBe(Math.floor((plain[i]?.xp ?? 0) / 1e6));
        expect((pay.xp % 1e6) / ((plain[i]?.xp ?? 1) % 1e6), `${id} xp`).toBeCloseTo(1, 1);
      });
      if (id === 'blackout') expect(sum(got, 'gems')).toBeGreaterThan(0);
      else expect(sum(got, 'gems')).toBe(0);
      if (id === 'overpopulation') {
        expect(sum(got, 'tape')).toBeGreaterThan(sum(plain, 'tape') * 1.2);
        expect(sum(got, 'scrip')).toBeLessThan(sum(plain, 'scrip'));
      }
    }
  });
});

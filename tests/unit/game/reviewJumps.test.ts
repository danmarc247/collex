import { expect, test, vi } from 'vitest';
import { onInspectionPad } from '../../../src/game/contracts/inspectionPad';
import { buildTelemetryWallSnapshot } from '../../../src/game/contracts/outpostSnapshots';
import { type Review, resolveReview, reviews } from '../../../src/game/contracts/reviews';
import { clearedSector1Zones, nearTelemetryWall } from '../../../src/game/contracts/telemetryWall';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState as createBaseStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { createShownFrom } from '../../../src/game/view/level/shownFrom';
import { resolveTileset } from '../../../src/game/view/level/tilesets';
import { hexToWorld } from '../../../src/sim/core';
import { destroySim } from '../../../src/sim/create';
import { TRADEOFF_RELICS } from '../../../src/sim/debugTradeoffRelics';
import { BASES, describeItem, type Item, peakRollOf } from '../../../src/sim/items';
import { SIGNATURE_RELICS } from '../../../src/sim/items/signatureRelics.data';
import { observeWorld } from '../../../src/sim/observations';
import { step } from '../../../src/sim/step';
import { getAilmentState } from '../../../src/sim/systems/ailments';
import { getPlayerArmorShredSteps } from '../../../src/sim/systems/combat';
import { finaleRuntime, finaleSilence } from '../../../src/sim/systems/finaleRuntime';
import { inventory, run, type SimInternal } from '../../../src/sim/systems/internal';
import { LATE_HAZARDS, readLateZoneHazards } from '../../../src/sim/systems/lateZoneHazards';
import { outpostServices } from '../../../src/sim/systems/outpostCommands';
import { getSkillLoadout } from '../../../src/sim/systems/skills';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Health, Player, Position } from '../../../src/sim/world/traits';

const createStartState = (opts: GameOptions) => createBaseStartState(opts, prepareReview);

const SECTOR_ONE = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'];

function expectedTheme(review: Review) {
  if ('look' in review && review.look === 'wet_room_finale') return 'stacks';
  if ('look' in review) return SECTOR_ONE.includes(review.look) ? 'tenement' : 'foundry';
  if ('hazard' in review) return 'foundry';
  return 'zone' in review ? 'tenement' : review.scene;
}

test('review links require debug access, never test mode or unknown names', () => {
  expect(resolveReview('?review=walk')?.id).toBe('walk');
  expect(resolveReview('?review=walk&test=1')).toBeUndefined();
  expect(resolveReview('?review=unknown')).toBeUndefined();
  expect(resolveReview('?debug=1&review=walk')?.id).toBe('walk');
});
test('all jumps load a distinct, reproducible live preset without a character', () => {
  expect(new Set(reviews.map((r) => r.id)).size).toBe(reviews.length);
  expect(reviews.flatMap((r) => ('hazard' in r ? [r.hazard] : [])).sort()).toEqual(
    Object.keys(LATE_HAZARDS).sort(),
  );
  for (const review of reviews) {
    const opts = {
      review,
      settings: DEFAULT_SETTINGS,
      seed: 61,
      scene: 'stacks',
      testMode: false,
      useSaves: true,
      get rawSave() {
        throw Error('read a save');
      },
    } as unknown as GameOptions;
    const { sim, seed, save, useSaves } = createStartState(opts);
    try {
      if ('hazard' in review) {
        expect(sim.level.tilesetId).toBe(review.hazard);
        const hazard = readLateZoneHazards(sim)?.hazards[0];
        expect(hazard).toBeDefined();
        expect(sim.world.queryFirst(Player, Position)?.get(Position)).toMatchObject({
          x: hazard?.x,
          z: hazard?.z,
        });
        expect(sim.world.query(Enemy).length).toBe(0);
        const actions = noActions();
        let warned = false;
        for (let i = 0; i < 420; i++) {
          step(sim, actions);
          warned ||= hazard?.phase === 'warning';
        }
        expect(warned, review.id).toBe(true);
        expect(hazard?.cycle, review.id).toBeGreaterThan(0);
      } else expect(readLateZoneHazards(sim)).toBeUndefined();
      expect([seed, save, useSaves, sim.level.theme, run(sim.world).level], review.id).toEqual([
        review.seed,
        null,
        false,
        expectedTheme(review),
        review.level,
      ]);
      if ('look' in review) expect(sim.level.tilesetId).toBe(review.look);
      if ('point' in review) {
        const point = observeWorld(sim).point;
        expect(point).toMatchObject({ kind: review.point, used: false, near: false });
        const at = sim.world.queryFirst(Player, Position)?.get(Position);
        expect(Math.hypot((at?.x ?? 99) - (point?.x ?? 0), (at?.z ?? 99) - (point?.z ?? 0))).toBeLessThan(27);
        if (point?.kind === 'store') {
          // The arrows are what the review asks about, so most guards must be in the picture at the start.
          const shown = createShownFrom()({ x: at?.x ?? 0, z: at?.z ?? 0 }, point.guards);
          expect(shown.length).toBeGreaterThan(point.guards.length / 2);
        }
      }
      if (review.id === 'idle-wander') {
        const places = () => sim.world.query(Enemy, Position).map((e) => ({ ...e.get(Position) }));
        const before = places();
        for (let i = 0; i < 1200; i++) step(sim, noActions());
        const hero = sim.world.queryFirst(Player, Position)?.get(Position);
        const near = before.flatMap((p, i) =>
          Math.hypot((p.x ?? 0) - (hero?.x ?? 0), (p.z ?? 0) - (hero?.z ?? 0)) < 16.5 ? [i] : [],
        );
        const after = places();
        expect(near.length).toBeGreaterThan(1);
        expect(observeWorld(sim).enemies.length).toBe(before.length);
        expect(sim.world.query(Enemy).some((e) => e.get(Enemy)?.awake)).toBe(false);
        expect(near.some((i) => before[i]?.x !== after[i]?.x)).toBe(true);
      }
      if (review.id === 'dialogue-room') {
        expect(resolveTileset(sim.level).id).toBe('corroded_noir');
        expect(sim.world.query(Enemy).length).toBe(0);
        expect(sim.level.rooms).toHaveLength(1);
      }
      if (review.id === 'grade-sodium') expect(resolveTileset(sim.level).id).toBe('sodium_lightbox');
      if (review.id === 'light-collapse') expect(resolveTileset(sim.level).id).toBe('hub_collapse');
      if (review.id === 'action-gear') {
        expect(getSkillLoadout(sim).slots.map((slot) => slot.skillId)).toEqual([
          'rebar_sweep',
          'telemetry_ping',
          'arc_discharge',
          'hydraulic_surge',
        ]);
        expect(inventory(sim.world).items).toHaveLength(20);
      }
      if (review.id === 'skill') {
        const arc = getSkillLoadout(sim).slots.find((slot) => slot.skillId === 'arc_discharge');
        expect(arc?.sourceItemId).toBe(inventory(sim.world).equipped.weapon?.id);
      }
      if (review.id === 'combo-effects') {
        const seen = observeWorld(sim).enemies.map((e) => e.ailments);
        expect(seen.sort((a, b) => a - b)).toEqual([1, 1, 2, 2, 4, 4, 8, 8]);
        const skills = getSkillLoadout(sim).slots.map((slot) => slot.skillId);
        expect(skills).toEqual(['sodium_flare', 'rebar_sweep', 'arc_discharge', 'cryo_vent']);
      }
      if (review.id === 'loot-filter') {
        const tiers = observeWorld(sim).drops.flatMap(({ drop }) => (drop.item ? [drop.item.tier] : []));
        expect(tiers.sort()).toEqual([1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 6]);
        const owned = new Set(inventory(sim.world).items.map((item) => item.base));
        expect(BASES.filter((base) => !owned.has(base.id))).toEqual([]);
      }
      if (review.id === 'sector-relics') {
        const own = SIGNATURE_RELICS.slice(6, 15).map((r) => r.effect);
        const { items, equipped } = inventory(sim.world);
        const worn = Object.values(equipped).flatMap((item) => item?.effects ?? []);
        expect([...items.flatMap((item) => item.effects), ...worn].sort()).toEqual([...own].sort());
        expect(worn).toHaveLength(5);
        expect(sim.world.query(Enemy).length).toBe(17);
      }
      if (review.id === 'relics-return' || review.id === 'relics-pull') {
        const { items, equipped } = inventory(sim.world);
        const worn = Object.values(equipped).flatMap((item) => item?.effects ?? []);
        const held = [...items.flatMap((item) => item.effects), ...worn];
        for (const effect of TRADEOFF_RELICS) expect(held).toContain(effect);
        const two = review.id === 'relics-return' ? [0, 3] : [1, 2];
        expect(worn.filter((e) => (TRADEOFF_RELICS as readonly string[]).includes(e)).sort()).toEqual(
          two.map((i) => TRADEOFF_RELICS[i]).sort(),
        );
        expect(items.filter((item) => item.calibration === 5)).toHaveLength(4);
        expect(sim.world.query(Enemy).length).toBe(12);
        const { burn } = getAilmentState(sim);
        expect(burn.active).toBe(review.id === 'relics-pull');
        const ailing = observeWorld(sim).enemies.filter((e) => e.ailments > 0);
        expect(ailing).toHaveLength(review.id === 'relics-return' ? 12 : 0);
      }
      if (review.id === 'burst') expect(sim.world.query(Enemy).length).toBe(30);
      if (review.id === 'health') {
        const hero = sim.world.queryFirst(Player, Health);
        const h = hero?.get(Health);
        if (!hero || !h) throw Error('Missing health');
        expect(h.hp / h.max).toBeCloseTo(0.25, 1);
        step(sim, { ...noActions(), commands: [{ type: 'useStim' }] });
        expect((hero.get(Health)?.hp ?? 0) / h.max).toBeGreaterThan(0.3);
      }
      if ('room' in review)
        expect(sim.world.queryFirst(Player, Position)?.get(Position)).toMatchObject(hexToWorld(51, 51));
      if ('zone' in review) {
        expect(sim.level.zoneId).toBe(review.zone);
        expect(inventory(sim.world).stims, review.id).toBe(0);
        expect(sim.world.query(Enemy).length).toBe(3);
        expect(sim.prologue?.prologueCompleted).toBe(false);
      }
      expect(inventory(sim.world).equipped.weapon?.weaponClass ?? null).toBe(review.weapon);
      if (review.scene === 'foundry') expect(sim.world.query(Enemy).length).toBeGreaterThan(0);
    } finally {
      destroySim(sim);
    }
  }
});
test('review storage never touches real browser data', async () => {
  vi.resetModules();
  const access = vi.fn();
  vi.stubGlobal('location', { search: '?review=walk' });
  vi.stubGlobal('localStorage', { getItem: access, setItem: access, removeItem: access });
  vi.stubGlobal('indexedDB', { open: access });
  try {
    const storage = await import('../../../src/game/storage');
    const roster = await import('../../../src/game/contracts/rosterStorage');
    roster.saveRoster(roster.loadRoster());
    await storage.storeSettings(await storage.loadSettings());
    await storage.loadRawSave();
    await storage.listStorageKeys();
    expect(access).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    vi.resetModules();
  }
});
test('the item text jump packs four paradox items and all three resistances', () => {
  const review = reviews.find((r) => r.id === 'item-texts');
  const opts = { review, settings: DEFAULT_SETTINGS, seed: 61, scene: 'stacks', testMode: false };
  const { sim } = createStartState(opts as unknown as GameOptions);
  try {
    const lines = inventory(sim.world).items.flatMap((item) => describeItem(item).lines);
    for (const name of ['Burn', 'Poison', 'Shock'])
      expect(
        lines.some((line) => line.endsWith(`% ${name} Resistance`)),
        name,
      ).toBe(true);
    expect(inventory(sim.world).items.filter((item) => item.tier === 6)).toHaveLength(4);
  } finally {
    destroySim(sim);
  }
});
test('the rarity jump wears an Epic and packs one chest piece of each rarity, a peak roll among them', () => {
  const review = reviews.find((r) => r.id === 'tier-roles');
  const { sim } = createStartState({ review, settings: DEFAULT_SETTINGS } as unknown as GameOptions);
  try {
    const { equipped, items } = inventory(sim.world);
    expect(equipped.chest?.tier).toBe(4);
    const packed = items.filter((item) => item.kind === 'chest' && item.id !== equipped.chest?.id);
    expect(packed.map((item) => item.tier)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(peakRollOf(packed[1] as Item)).toBeDefined();
  } finally {
    destroySim(sim);
  }
});
test('the menu jump packs one item of each rarity, so that the bag has something to compare', () => {
  const review = reviews.find((r) => r.id === 'menu-motion');
  const { sim } = createStartState({ review, settings: DEFAULT_SETTINGS } as unknown as GameOptions);
  try {
    expect(new Set(inventory(sim.world).items.map((item) => item.tier)).size).toBe(6);
  } finally {
    destroySim(sim);
  }
});
test('the workshop jump stands at the terminal with something for every order', () => {
  const review = reviews.find((r) => r.id === 'workshop-bench');
  const { sim } = createStartState({ review, settings: DEFAULT_SETTINGS } as unknown as GameOptions);
  try {
    step(sim, noActions());
    expect(run(sim.world).nearStation).toBe('dubbing');
    const { equipped, items, currencies } = inventory(sim.world);
    expect(equipped.boots?.workshop?.rerolls?.[0]?.rejected).toBe(4);
    expect(items.filter((item) => item.kind === 'boots').map((item) => item.tier)).toEqual([2, 1, 2]);
    expect(currencies.redactions).toBeGreaterThan(0);
  } finally {
    destroySim(sim);
  }
});
test('the skill jump lays the four lasting skills on keys 1 to 4', () => {
  const review = reviews.find((r) => r.id === 'skill-kinds');
  const { sim } = createStartState({ review, settings: DEFAULT_SETTINGS } as unknown as GameOptions);
  try {
    expect(getSkillLoadout(sim).slots.map((s) => s.skillId)).toEqual([
      'rail_lock',
      'return_policy',
      'slurry_trench',
      'capacitor_overdrive',
    ]);
    step(sim, { ...noActions(), skill2: true });
    expect(getSkillLoadout(sim).activeSlot).toBe(1);
    expect(sim.world.query(Enemy).length).toBeGreaterThan(8);
  } finally {
    destroySim(sim);
  }
});

test('the supply jump uses up cleats and then a vial, and the bench jump stands on the pad', () => {
  const start = (id: Review['id']) => {
    const review = reviews.find((r) => r.id === id);
    return createStartState({ review, settings: DEFAULT_SETTINGS } as unknown as GameOptions)
      .sim as SimInternal;
  };
  const field = start('field-supplies');
  try {
    const kinds: string[] = [];
    for (let i = 0; i < 300; i++) {
      step(field, noActions());
      for (const e of field.events) if (e.type === 'hazard') kinds.push(e.kind);
    }
    expect(kinds).toEqual(expect.arrayContaining(['cleats_on', 'coolant_used']));
    expect(kinds).not.toContain('thermal_overheat');
    expect(field.act2Hazards?.hub.heatShield.active).toBe(true);
  } finally {
    destroySim(field);
  }
  const bench = start('gear-bench');
  try {
    const at = bench.world.queryFirst(Player, Position)?.get(Position);
    expect(at && onInspectionPad(run(bench.world), at)).toBe(true);
    expect(inventory(bench.world).currencies.tape).toBeGreaterThan(100);
  } finally {
    destroySim(bench);
  }
});

test('the heat jump warns within ten seconds, well before the rig overheats', () => {
  const review = reviews.find((r) => r.id === 'heat-warning');
  const sim = createStartState({ review, settings: DEFAULT_SETTINGS } as unknown as GameOptions)
    .sim as SimInternal;
  try {
    const kinds: string[] = [];
    for (let i = 0; i < 600; i++) {
      step(sim, noActions());
      for (const e of sim.events) if (e.type === 'hazard') kinds.push(e.kind);
    }
    expect(kinds.filter((k) => k.startsWith('thermal'))).toEqual(['thermal_warning']);
  } finally {
    destroySim(sim);
  }
});

test('the outpost jumps bring what the wall and the benches need', () => {
  const start = (id: Review['id']) => {
    const review = reviews.find((r) => r.id === id);
    const opts = { review, settings: DEFAULT_SETTINGS, seed: 61, scene: 'stacks', testMode: false };
    return createStartState(opts as unknown as GameOptions).sim as SimInternal;
  };
  const wall = start('telemetry-wall');
  try {
    expect(clearedSector1Zones(wall)).toHaveLength(3);
    expect(buildTelemetryWallSnapshot(wall).wall).toMatchObject({
      raresNeutralized: 27,
      fastestExtractionTicks: 48_330,
    });
    const at = wall.world.queryFirst(Player, Position)?.get(Position);
    expect(at && nearTelemetryWall(run(wall.world), at)).toBe(true);
  } finally {
    destroySim(wall);
  }
  for (const [id, hubId, friction] of [
    ['outpost-iii', 'hub_gallery', 0],
    ['outpost-v-closed', 'hub_collapse', 0],
    ['outpost-v', 'hub_collapse', 40],
  ] as const) {
    const sim = start(id);
    try {
      expect(outpostServices(sim), id).toMatchObject({ hubId, standingTier: 3 });
      expect(run(sim.world).friction, id).toBe(friction);
      const bag = inventory(sim.world).items.map((i) => `${i.kind}${i.tier}`);
      expect(bag, id).toEqual(expect.arrayContaining(['chest5', 'chest6', 'lens3', 'cue3']));
    } finally {
      destroySim(sim);
    }
  }
});

test('the Slag Brute of its jump lowers the armor within four seconds, and the build keeps its value', () => {
  const review = reviews.find((r) => r.id === 'armor-loss');
  const sim = createStartState({ review, settings: DEFAULT_SETTINGS } as unknown as GameOptions)
    .sim as SimInternal;
  try {
    const armor = sim.p.stats.armor;
    let lowered = 0;
    for (let i = 0; i < 480; i++) {
      step(sim, noActions());
      if (getPlayerArmorShredSteps(sim.world) > 0) lowered++;
      if (i === 240) expect(lowered).toBeGreaterThan(0);
    }
    expect(lowered).toBeGreaterThan(200);
    expect(sim.p.stats.armor).toBe(armor);
    expect(sim.world.queryFirst(Player, Health)?.get(Health)?.hp).toBeGreaterThan(0);
  } finally {
    destroySim(sim);
  }
});

test('the boss of its jump becomes immune soon after the first hits', () => {
  const review = reviews.find((r) => r.id === 'immune-boss');
  const sim = createStartState({ review, settings: DEFAULT_SETTINGS } as unknown as GameOptions).sim;
  try {
    let immune = 0;
    for (let i = 0; i < 600; i++) {
      const [boss] = sim.world.query(Enemy, Position);
      const at = boss?.get(Position);
      const hero = sim.world.queryFirst(Player, Position)?.get(Position);
      if (!at || !hero) throw Error('Missing review boss');
      if (observeWorld(sim).enemies.some((enemy) => enemy.invulnerable > 0)) immune++;
      step(sim, { ...noActions(), aimX: at.x - hero.x, aimZ: at.z - hero.z, attack: true });
    }
    expect(immune).toBeGreaterThan(40);
    expect(sim.world.queryFirst(Player, Health)?.get(Health)?.hp).toBeGreaterThan(0);
  } finally {
    destroySim(sim);
  }
});

test('finale-silence boots in wet_room_finale ensemble with refusal allowed and emits all four Silence beats', () => {
  const review = reviews.find((r) => r.id === 'finale-silence');
  expect(review).toBeDefined();
  const sim = createStartState({ review, settings: DEFAULT_SETTINGS } as unknown as GameOptions)
    .sim as SimInternal;
  try {
    expect(sim.level.zoneId).toBe('wet_room_finale');
    expect(run(sim.world).level).toBe(30);
    expect(run(sim.world).friction).toBe(40);
    expect(sim.god).toBe(true);
    const rt = finaleRuntime(sim);
    expect(rt).not.toBeNull();
    expect(rt?.finale.phase).toBe('ensemble');
    expect(rt?.refusalAllowed).toBe(true);
    expect(finaleSilence(sim)).toEqual({
      active: false,
      emitterOn: false,
      emitterOff: false,
      waterStill: false,
      step: 0,
    });

    let silenceStartStep: number | null = null;
    const beats: { step: number; beat: string }[] = [];
    for (let i = 1; i <= 620; i++) {
      step(sim, noActions());
      if (silenceStartStep === null && rt?.finale.phase === 'silence') silenceStartStep = i;
      for (const ev of sim.events) {
        if (ev.type === 'finaleBeat') {
          beats.push({ step: i - (silenceStartStep ?? i), beat: ev.beat });
        }
      }
    }

    expect(silenceStartStep).toBe(120);
    expect(beats).toEqual([
      { step: 0, beat: 'chimes_stutter' },
      { step: 240, beat: 'radio_ping' },
      { step: 360, beat: 'emitter_off' },
      { step: 480, beat: 'water_still' },
    ]);
    expect(finaleSilence(sim)?.waterStill).toBe(true);
  } finally {
    destroySim(sim);
  }
});

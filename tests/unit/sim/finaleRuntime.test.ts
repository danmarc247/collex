import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { isPointInBossAttack } from '../../../src/sim/enemies/bossChoreography';
import { generateItem, INVENTORY_CAPACITY } from '../../../src/sim/items';
import { RECOVERY_CAPACITY } from '../../../src/sim/items/types';
import { FINALE_CHAIR } from '../../../src/sim/level/wetRoomFinale';
import { parseSave, toSave } from '../../../src/sim/save';
import { enemyAilmentStep } from '../../../src/sim/systems/ailmentCombos';
import { getActiveLiveBossTelegraphs } from '../../../src/sim/systems/bossChoreography';
import { applyCombatAilmentToEnemy, damageEnemy, spawnEnemy } from '../../../src/sim/systems/combat';
import { readDamageHistory } from '../../../src/sim/systems/damageHistory';
import { setSplatScale } from '../../../src/sim/systems/finaleHold';
import { enterFinale, finaleRuntime, finaleSilence } from '../../../src/sim/systems/finaleRuntime';
import { offeredResume, resumeFloor } from '../../../src/sim/systems/flow';
import { isPostFinaleFreeroam, refreshStats } from '../../../src/sim/systems/flowState';
import { inventory } from '../../../src/sim/systems/internal';
import { ENEMY_STATS } from '../../../src/sim/tuning';
import type { Actions } from '../../../src/sim/world/actions';
import { Corpse, Enemy, Health, Position, Run } from '../../../src/sim/world/traits';
import {
  actions,
  hpOf,
  type Logged,
  makeSim,
  must,
  placePlayer,
  player,
  playerRec,
  run,
  runState,
} from './helpers';

const FRESH = { freeRoam: false, chapterTold: false, sovereignRisen: false };

function finaleSim(v: Partial<typeof FRESH> = {}, friction = 40): SimInternal {
  const sim = makeSim({ scene: 'reference' });
  sim.god = true;
  const r = runState(sim);
  r.level = 30;
  r.friction = friction;
  sim.world.set(Run, r);
  refreshStats(sim);
  const h = must(player(sim).get(Health));
  player(sim).set(Health, { hp: h.max, max: h.max });
  enterFinale(sim, { ...FRESH, ...v });
  return sim;
}
const rt = (sim: SimInternal) => must(finaleRuntime(sim));
const phase = (sim: SimInternal) => rt(sim).finale.phase;
const cues = (log: Logged[]) => log.flatMap(({ ev }) => (ev.type === 'finale' ? [ev.cue] : []));
const say = (what: string): Actions =>
  actions({ commands: [{ type: 'finale', say: what } as Actions['commands'][number]] });
const enemies = (sim: SimInternal) => [...sim.world.query(Enemy)];
const HIT = { crit: false, dirX: 0, dirZ: 1, knockback: 0, stagger: 0, leech: false };
const slay = (sim: SimInternal, e: Entity) => damageEnemy(sim, e, 1e6, HIT);
const hurtBossTo = (sim: SimInternal, share: number) => {
  const boss = must(rt(sim).boss);
  boss.set(Health, { hp: must(boss.get(Health)).max * share, max: must(boss.get(Health)).max });
};
const ATTACK = actions({ attack: true });

function toEnsemble(sim: SimInternal): void {
  run(sim, actions(), 300);
  run(sim, say('address_done'), 1);
  run(sim, say('raise'), 1);
}
/** Opens the core of a sim in the Sovereign phase, without an attack action. */
function openCore(sim: SimInternal): Logged[] {
  slay(sim, must(rt(sim).boss));
  return run(sim, actions(), 1);
}

describe('finale in the running simulation', () => {
  test('No attack in Address: no swing starts and no operative is awake', () => {
    const sim = finaleSim();
    expect(sim.level.zoneId).toBe('wet_room_finale');
    expect(runState(sim).exitOpen).toBe(false);
    expect(cues(run(sim, ATTACK, 300))).toEqual(['address']);
    const log = run(sim, ATTACK, 200);
    expect(log.some(({ ev }) => ev.type === 'swing' || ev.type === 'shot')).toBe(false);
    expect(playerRec(sim).state).not.toBe('attack');
    expect(enemies(sim)).toHaveLength(12);
    expect(enemies(sim).every((e) => !must(e.get(Enemy)).awake)).toBe(true);
  });

  test('All wake', () => {
    const sim = finaleSim({}, 100);
    toEnsemble(sim);
    expect(phase(sim)).toBe('ensemble');
    run(sim, ATTACK, 1);
    const all = enemies(sim).map((e) => must(e.get(Enemy)));
    expect(all).toHaveLength(12);
    expect(all.every((E) => E.awake && !E.elite)).toBe(true);
  });

  test('Faster recovery: a stand-in recovers in half the steps', () => {
    const sim = finaleSim({ chapterTold: true });
    const e = must(enemies(sim).find((x) => must(x.get(Enemy)).kind === 'standin'));
    const E = must(e.get(Enemy));
    E.awake = true;
    E.state = 'recover';
    E.stateSteps = 1; // the step that starts the phase already counts double
    e.set(Enemy, E);
    let steps = 0;
    while (must(e.get(Enemy)).state === 'recover' && steps < 100) {
      run(sim, ATTACK, 1);
      steps++;
    }
    // It counts double, so the phase takes half its steps (rounded up).
    expect(steps).toBe(Math.ceil(ENEMY_STATS.standin.recover / 2));
  });

  test('larger splats while the ensemble fights', () => {
    const radius = (sim: SimInternal) => {
      const e = must(enemies(sim)[0]);
      sim.events.length = 0;
      slay(sim, e);
      return Math.max(...sim.events.flatMap((ev) => (ev.type === 'splat' ? [ev.radius] : [])));
    };
    const during = finaleSim({ chapterTold: true });
    run(during, ATTACK, 1);
    const plain = finaleSim({ chapterTold: true });
    run(plain, ATTACK, 1);
    setSplatScale(plain.level, 1);
    expect(radius(during) / radius(plain)).toBeCloseTo(1.5, 5);
  });

  test('Lie flat, then the Sovereign rises', () => {
    const sim = finaleSim();
    toEnsemble(sim);
    const [first, ...rest] = enemies(sim) as [Entity, ...Entity[]];
    slay(sim, first);
    const at = { ...must(first.get(Position)) };
    run(sim, ATTACK, 900);
    expect(sim.world.has(first) && first.has(Corpse)).toBe(true);
    expect(must(first.get(Position))).toEqual(at);
    expect(phase(sim)).toBe('ensemble');
    for (const e of rest) if (e.has(Enemy)) slay(sim, e);
    expect(cues(run(sim, ATTACK, 2))).toEqual(['sovereign_rises']);
    expect(phase(sim)).toBe('sovereign');
    const boss = must(rt(sim).boss);
    expect(must(boss.get(Enemy)).awake).toBe(true);
  });

  test('the seated arbitrator is neither an attacker nor a damage target during the Sovereign fight', () => {
    const sim = finaleSim({ sovereignRisen: true });
    run(sim, ATTACK, 1);
    const boss = must(rt(sim).boss);
    const chair = must(sim.level.props.find((prop) => prop.kind === 'office_chair'));
    expect(chair.breakable).toBe(false);
    placePlayer(sim, FINALE_CHAIR.x, FINALE_CHAIR.z + 1.8);
    const swing = actions({ attack: true, aimX: FINALE_CHAIR.x, aimZ: FINALE_CHAIR.z });
    for (let tick = 0; tick < 120; tick++) {
      run(sim, swing, 1);
      expect(phase(sim)).toBe('sovereign');
      expect(enemies(sim)).toEqual([boss]);
      expect(new Set(sim.world.query(Health))).toEqual(new Set([player(sim), boss]));
    }
    expect(sim.level.props).toContain(chair);
  });

  test('the core stays open at 0 health, and nobody attacks while it asks', () => {
    const sim = finaleSim({ sovereignRisen: true });
    expect(cues(run(sim, ATTACK, 1))).toEqual(['sovereign_after_death']);
    expect(cues(openCore(sim))).toEqual(['sovereign_core']);
    const boss = must(rt(sim).boss);
    placePlayer(sim, must(boss.get(Position)).x, must(boss.get(Position)).z + 2);
    const log = run(sim, actions(), 298);
    expect(log.filter(({ ev }) => ev.type === 'hit' && ev.player)).toEqual([]);
    expect(boss.has(Enemy)).toBe(true);
    expect(hpOf(boss)).toBeGreaterThan(0);
  });

  test('burning to 0 health opens the core too', () => {
    const sim = finaleSim({ sovereignRisen: true });
    run(sim, ATTACK, 1);
    const boss = must(rt(sim).boss);
    boss.set(Health, { hp: 0.5, max: must(boss.get(Health)).max });
    applyCombatAilmentToEnemy(sim, boss, 'burn', 1000);
    // Driven by hand: the running game does not step enemy ailments yet (Collex-3ntw).
    for (let i = 0; i < 60; i++) enemyAilmentStep(sim);
    expect(boss.has(Enemy)).toBe(true);
    expect(cues(run(sim, actions(), 1))).toEqual(['sovereign_core']);
  });

  test('Boss defeated', () => {
    const sim = finaleSim({ sovereignRisen: true });
    run(sim, ATTACK, 1);
    openCore(sim);
    run(sim, actions(), 60);
    const log = run(sim, ATTACK, 1);
    expect(cues(log)).toEqual(['sovereign_down']);
    expect(rt(sim).finale.ending).toBe('renewal');
    expect(must(rt(sim).boss).has(Enemy)).toBe(false);
    expect(log.some(({ ev }) => ev.type === 'drop' || ev.type === 'death')).toBe(true);
    expect(isPostFinaleFreeroam(sim)).toBe(true);
  });

  test('a free-roam Sovereign defeat opens a usable exit back to Outpost V without another ending', () => {
    const sim = finaleSim({ freeRoam: true });
    expect(cues(run(sim, ATTACK, 1))).toEqual(['sovereign_again']);
    expect(runState(sim).exitOpen).toBe(false);
    const gate = must(sim.level.stations.find((s) => s.kind === 'exit'));
    placePlayer(sim, gate.x, gate.z);
    run(sim, actions(), 1);
    run(sim, actions({ interact: true }), 1);
    expect(runState(sim).scene).not.toBe('hub');
    openCore(sim);
    const victory = run(sim, actions(), 300);
    expect(rt(sim).finale).toMatchObject({ defeated: true, ending: '' });
    expect(cues(victory)).not.toContain('sovereign_down');
    expect(runState(sim).exitOpen).toBe(true);
    expect(victory.filter(({ ev }) => ev.type === 'exitOpen')).toHaveLength(1);
    const exit = must(sim.level.stations.find((s) => s.kind === 'exit'));
    placePlayer(sim, exit.x, exit.z);
    run(sim, actions(), 1);
    run(sim, actions({ interact: true }), 1);
    expect(runState(sim)).toMatchObject({ scene: 'hub', depth: 4, outpost: 4 });
    expect(isPostFinaleFreeroam(sim)).toBe(true);
  });

  test('Refusal is not a boss kill', () => {
    const sim = finaleSim({ sovereignRisen: true });
    run(sim, ATTACK, 1);
    openCore(sim);
    expect(cues(run(sim, actions(), 300 + 480))).toEqual(['last_words_sovereign']);
    run(sim, say('quiet'), 1);
    expect(rt(sim).finale.ending).toBe('quiet');
    expect(must(rt(sim).boss).has(Enemy)).toBe(true);
    expect(isPostFinaleFreeroam(sim)).toBe(false);
  });

  test.each([
    { friction: 14, allowed: false },
    { friction: 15, allowed: true },
  ])(
    'Silence at Friction $friction starts only on the 480th idle step when allowed',
    ({ friction, allowed }) => {
      for (const sovereignRisen of [false, true]) {
        const sim = finaleSim({ chapterTold: true, sovereignRisen }, friction);
        const combat = sovereignRisen ? 'sovereign' : 'ensemble';
        run(sim, actions(), 479);
        expect(phase(sim)).toBe(combat);
        run(sim, actions(), 1);
        expect(phase(sim)).toBe(allowed ? 'silence' : combat);
      }
    },
  );

  // Scenario: The finale holds the enemies
  test('Silence holds the enemies, an attack lets them go on', () => {
    const sim = finaleSim({ chapterTold: true });
    run(sim, actions(), 481);
    expect(phase(sim)).toBe('silence');
    const before = enemies(sim).map((e) => ({ ...must(e.get(Position)) }));
    const log = run(sim, actions(), 200);
    expect(enemies(sim).map((e) => must(e.get(Position)))).toEqual(before);
    expect(log.some(({ ev }) => ev.type === 'hit')).toBe(false);
    run(sim, ATTACK, 60);
    expect(phase(sim)).toBe('ensemble');
    expect(enemies(sim).map((e) => must(e.get(Position)))).not.toEqual(before);
  });

  test.each([
    [0.74, 'shockwave'],
    [0.39, 'laser'],
  ] as const)('reports the Sovereign at %s health as a %s hit in damage history', (health, kind) => {
    const sim = finaleSim({ sovereignRisen: true });
    sim.god = false;
    run(sim, ATTACK, 1);
    hurtBossTo(sim, health);
    run(sim, actions(), 240, () => {
      player(sim).set(Health, { hp: 10000, max: 10000 });
      placePlayer(sim, FINALE_CHAIR.x, FINALE_CHAIR.z + 10);
    });
    expect(readDamageHistory(sim)).toContainEqual(
      expect.objectContaining({
        kind,
        source: expect.objectContaining({ id: 'pale_sovereign', rank: 'boss' }),
      }),
    );
  });

  test('below 75 percent the shockwave runs out, can be dodged, and is shown', () => {
    /** The steps with a hit on the player, who stands in the ring's way and dodges at step `dodgeAt`. */
    const rings = (dodgeAt: number): number[] => {
      const sim = finaleSim({ sovereignRisen: true });
      sim.god = false;
      run(sim, ATTACK, 1);
      hurtBossTo(sim, 0.74);
      const hits: number[] = [];
      let shown = 0;
      let said = false;
      for (let i = 0; i < 260; i++) {
        const log = run(sim, i === dodgeAt ? actions({ dodge: true }) : actions(), 1);
        if (log.some(({ ev }) => ev.type === 'hit' && ev.player)) hits.push(i);
        said ||= cues(log).includes('sovereign_floor_rings');
        const p = must(player(sim).get(Health));
        player(sim).set(Health, { hp: p.max, max: p.max });
        placePlayer(sim, FINALE_CHAIR.x, FINALE_CHAIR.z + 12);
        if (getActiveLiveBossTelegraphs(sim.world).some((t) => t.attack.shape === 'halo_ring')) shown++;
      }
      expect(said).toBe(true);
      expect(shown).toBeGreaterThan(40);
      return hits;
    };
    const standing = rings(-1);
    const first = must(standing[0]);
    expect(rings(first - 3)).not.toContain(first);
    expect(rings(first - 3).filter((at) => at < first + 20)).toEqual([]);
  });

  test('at 40 percent the lasers sweep, and are shown', () => {
    const sim = finaleSim({ sovereignRisen: true });
    run(sim, ATTACK, 1);
    hurtBossTo(sim, 0.39);
    let beams = 0;
    const log = run(sim, ATTACK, 400, () => {
      const beam = getActiveLiveBossTelegraphs(sim.world).find((t) => t.attack.shape === 'beam');
      if (!beam) return;
      beams++;
      const laser = must(rt(sim).attacks.special?.laser);
      const dx = Math.cos(laser.angleRad);
      const dz = Math.sin(laser.angleRad);
      for (const side of [-1, 1]) {
        const end = side * laser.rangeMeters;
        expect(isPointInBossAttack(beam.attack, laser.originX + dx * end, laser.originY + dz * end, 0)).toBe(
          true,
        );
        expect(
          isPointInBossAttack(
            beam.attack,
            laser.originX + dx * (end + side),
            laser.originY + dz * (end + side),
            0,
          ),
        ).toBe(false);
      }
      const outside = laser.beamWidthMeters / 2 + 0.01;
      expect(
        isPointInBossAttack(beam.attack, laser.originX - dz * outside, laser.originY + dx * outside, 0),
      ).toBe(false);
    });
    expect(cues(log)).toContain('sovereign_folds_room');
    expect(beams).toBeGreaterThan(60);
  });

  test('below 75 percent a ground fissure is shown for 30 steps or more and strikes only where it was shown', () => {
    /** Steps with a hit by the first fissure on a player at `dist` in front of it, or beside every crack. */
    const fissure = (inside: boolean) => {
      const sim = finaleSim({ sovereignRisen: true });
      sim.god = false;
      run(sim, ATTACK, 1);
      hurtBossTo(sim, 0.74);
      let shown = 0;
      let hit = 0;
      let warned = 0;
      const segments = new Set<string>();
      for (let i = 0; i < 1000; i++) {
        const mark = getActiveLiveBossTelegraphs(sim.world).find((t) => t.attack.shape === 'fissure')?.attack;
        const boss = must(must(rt(sim).boss).get(Position));
        const crack = must(
          mark?.segments[0] ?? { startX: boss.x, startZ: boss.z, endX: boss.x, endZ: boss.z },
        );
        const spot = inside
          ? { x: (crack.startX + crack.endX) / 2, z: (crack.startZ + crack.endZ) / 2 }
          : { x: 2 * boss.x - crack.endX, z: 2 * boss.z - crack.endZ };
        if (mark) placePlayer(sim, spot.x, spot.z);
        const log = run(sim, ATTACK, 1);
        const p = must(player(sim).get(Health));
        player(sim).set(Health, { hp: p.max, max: p.max });
        if (!mark) {
          if (shown > 0) break;
          continue;
        }
        shown++;
        segments.add(JSON.stringify(mark.segments));
        const struck = readDamageHistory(sim).at(-1);
        if (log.some(({ ev }) => ev.type === 'hit' && ev.player) && struck?.kind === 'hazard') {
          hit++;
          warned ||= shown;
        }
      }
      return { shown, hit, warned, places: segments.size };
    };
    const inside = fissure(true);
    expect(inside.shown).toBeGreaterThan(30);
    expect(inside.places).toBe(1);
    expect(inside.hit).toBe(1);
    expect(inside.warned).toBeGreaterThanOrEqual(30);
    const beside = fissure(false);
    expect(beside.shown).toBeGreaterThan(30);
    expect(beside.hit).toBe(0);
  });

  test('leaving the arena ends it', () => {
    const sim = finaleSim({ chapterTold: true });
    run(sim, ATTACK, 5);
    enterFinale(sim, { ...FRESH, freeRoam: true });
    expect(cues(run(sim, ATTACK, 1))).toEqual(['sovereign_again']);
    sim.level = { ...sim.level, zoneId: 'hub' };
    expect(finaleRuntime(sim)).toBeNull();
    expect(cues(run(sim, actions(), 1000))).toEqual([]);
  });

  test('No exit: the gate stays shut until the Pale Sovereign is down, then it leads to Outpost V', () => {
    const sim = finaleSim({ chapterTold: true });
    const leave = () => {
      placePlayer(sim, sim.level.exit.x, sim.level.exit.z);
      run(sim, actions(), 1);
      return run(sim, actions({ interact: true }), 1);
    };
    const opened = (log: Logged[]) => log.filter(({ ev }) => ev.type === 'exitOpen').length;
    run(sim, ATTACK, 1);
    for (const e of rt(sim).operatives) slay(sim, e);
    // The last operative would open the exit of any other level.
    expect(opened(run(sim, ATTACK, 1))).toBe(0);
    expect(phase(sim)).toBe('sovereign');
    leave();
    expect(phase(sim)).toBe('sovereign');
    expect(runState(sim).exitOpen).toBe(false);

    openCore(sim);
    run(sim, actions(), 61);
    expect(opened(run(sim, ATTACK, 1))).toBe(1);
    expect(runState(sim).exitOpen).toBe(true);
    const before = runState(sim).sectorsCleared;
    leave();
    expect(runState(sim)).toMatchObject({ scene: 'hub', depth: 4, sectorsCleared: before });
  });

  test('what the Pale Sovereign called falls with it, and nobody else speaks in its fight', () => {
    const sim = finaleSim({ chapterTold: true, sovereignRisen: true });
    const boss = must(rt(sim).boss);
    spawnEnemy(sim, 'standin', 2, 2, {
      pack: must(boss.get(Enemy)).pack,
      elite: false,
      level: 30,
      awake: true,
      angle: 0,
    });
    const h = must(boss.get(Health));
    boss.set(Health, { ...h, hp: h.max * 0.5 });
    placePlayer(sim, must(boss.get(Position)).x, must(boss.get(Position)).z + 2);
    sim.god = true;
    const log = run(sim, ATTACK, 400);
    expect(log.filter(({ ev }) => ev.type === 'bark' && ev.speaker === 'understudy')).toEqual([]);
    openCore(sim);
    run(sim, actions(), 61);
    run(sim, ATTACK, 1);
    expect(rt(sim).finale.defeated).toBe(true);
    expect([...sim.world.query(Enemy)]).toHaveLength(0);
  });

  test('a refusal opens no gate: the Collapse follows', () => {
    const sim = finaleSim();
    run(sim, actions(), 300);
    run(sim, say('address_done'), 1);
    run(sim, say('refuse'), 1);
    run(sim, say('quiet'), 10);
    expect(rt(sim).finale.ending).toBe('quiet');
    expect(runState(sim).exitOpen).toBe(false);
  });

  test('Same hash twice', () => {
    const play = () => {
      const sim = finaleSim();
      toEnsemble(sim);
      const log = run(sim, actions({ attack: true, moveZ: -1 }), 900);
      // Entity numbers hold the id of their world, so they differ between two sims.
      const ids = (key: string, value: unknown) => (key === 'entity' || key === 'target' ? 0 : value);
      return JSON.stringify([log, rt(sim).finale, enemies(sim).map((e) => e.get(Position))], ids);
    };
    expect(play()).toBe(play());
  });
});
test.each(['renewal', 'quiet', 'courtesy', 'audit'])('No resume into the finale after %s', (ending) => {
  const sim = finaleSim({ sovereignRisen: true });
  run(sim, ATTACK, 1);
  openCore(sim);
  if (ending === 'renewal') {
    run(sim, actions(), 60);
    run(sim, ATTACK, 1);
  } else {
    run(sim, actions(), 780);
    run(sim, say(ending), 1);
  }
  expect(rt(sim).finale.ending).toBe(ending);
  const save = must(parseSave(JSON.parse(JSON.stringify(toSave(sim)))));
  expect(save.resume).toBeUndefined();
  const loaded = makeSim({ scene: 'hub', save });
  expect(runState(loaded).scene).toBe('hub');
  expect(runState(loaded).level).toBe(30);
  expect(offeredResume(loaded)).toBeUndefined();
  expect(inventory(loaded.world).items.length).toBe(
    ending === 'renewal' ? inventory(sim.world).items.length : 0,
  );
  expect(inventory(loaded.world).sovereignCatalysts).toBe(ending === 'renewal' ? 'friction' : undefined);
  if (ending === 'quiet') {
    loaded.god = true;
    enterFinale(loaded, { ...FRESH, freeRoam: true });
    run(loaded, ATTACK, 1);
    openCore(loaded);
    run(loaded, actions(), 300);
    expect(inventory(loaded.world).items).toHaveLength(0);
    expect(isPostFinaleFreeroam(loaded)).toBe(true);
    expect(rt(loaded).finale.ending).toBe('');
    expect(runState(loaded).exitOpen).toBe(true);
  }
  expect(resumeFloor(loaded)).toBe(false);
});

test.each([0, 40])('first Sovereign payout at %d Friction survives reload and a repeat fight', (friction) => {
  const sim = finaleSim({ sovereignRisen: true }, friction);
  const bag = inventory(sim.world);
  const before = { ...sim.p.stats };
  const n = bag.items.length;
  const previous = { ...bag.currencies };
  run(sim, ATTACK, 1);
  openCore(sim);
  run(sim, actions(), 60);
  expect(bag.items).toHaveLength(n);
  const victory = run(sim, ATTACK, 1);
  const tiers = victory.flatMap(({ ev }) => (ev.type === 'drop' && ev.what === 'item' ? [ev.tier] : []));
  expect(tiers.length).toBeGreaterThanOrEqual(3);
  expect(bag.items).toHaveLength(n);
  expect(tiers.slice(0, 2)).toEqual([6, 5]);
  expect(tiers.filter((t) => t === 5).length).toBeGreaterThanOrEqual(2);
  expect(bag.currencies.scrip - previous.scrip).toBeGreaterThanOrEqual(600);
  expect(bag.currencies.tape - previous.tape).toBeGreaterThanOrEqual(45);
  expect(bag.currencies.redactions - previous.redactions).toBeGreaterThanOrEqual(2);
  function checkBonuses(s: SimInternal) {
    refreshStats(s);
    expect(s.p.stats.retention).toBe((before.retention ?? 0) + 35);
    expect(s.p.stats.damagePct).toBe((before.damagePct ?? 0) + 10);
    expect(s.p.stats.critDamagePct ?? 0).toBe((before.critDamagePct ?? 0) + (friction ? 25 : 0));
  }
  checkBonuses(sim);
  const save = must(parseSave(JSON.parse(JSON.stringify(toSave(sim)))));
  const loaded = makeSim({ scene: 'hub', save });
  loaded.god = true;
  checkBonuses(loaded);
  expect(
    inventory(loaded.world)
      .recovery?.map((it) => it.tier)
      .sort(),
  ).toEqual([...tiers].sort());
  expect(inventory(loaded.world).items.map((it) => it.id)).toEqual(bag.items.map((it) => it.id));
  enterFinale(loaded, { ...FRESH, freeRoam: true });
  run(loaded, ATTACK, 1);
  openCore(loaded);
  const again = run(loaded, actions(), 300);
  expect(again.some(({ ev }) => ev.type === 'drop' && ev.what === 'item' && ev.tier === 5)).toBe(true);
  expect(inventory(loaded.world).items.length).toBe(bag.items.length);
  expect(rt(loaded).refusalAllowed).toBe(false);
  expect(again.filter(({ ev }) => ev.type === 'drop' && ev.what === 'item').length).toBeLessThan(3);
  checkBonuses(loaded);
});

test.each([0, RECOVERY_CAPACITY])(
  'a full bag keeps its gear and directs rewards to available shelf space (%d occupied)',
  (occupied) => {
    const sim = finaleSim({ sovereignRisen: true });
    const bag = inventory(sim.world);
    const gear = () => generateItem(sim.rng.loot, bag, { tier: 5, level: 30 });
    bag.items = Array.from({ length: INVENTORY_CAPACITY }, gear);
    bag.recovery = Array.from({ length: occupied }, gear);
    const firstId = bag.nextId;
    run(sim, ATTACK, 1);
    openCore(sim);
    run(sim, actions(), 60);
    const log = run(sim, ATTACK, 1);
    expect(bag.items.every((i) => i.id < firstId)).toBe(true);
    expect(bag.items).toHaveLength(INVENTORY_CAPACITY);
    const drops = log.filter(({ ev }) => ev.type === 'drop' && ev.what === 'item');
    expect(drops.length).toBeGreaterThanOrEqual(3);
    const shelf = toSave(sim).inventory.recovery;
    expect(shelf).toHaveLength(occupied || drops.length);
    expect(shelf?.some((i) => i.tier === 6 && i.id >= firstId)).toBe(true);
    expect(new Set(shelf?.map((i) => i.id)).size).toBe(shelf?.length);
    expect(parseSave(JSON.parse(JSON.stringify(toSave(sim))))).toBeTruthy();
  },
);

test('finaleRuntime emits finaleBeat events at Silence steps 0, 240, 360 and 480 and reports finaleSilence', () => {
  const outside = makeSim({ scene: 'hub' });
  expect(finaleSilence(outside)).toBeNull();

  const sim = finaleSim({ chapterTold: true }, 40);
  expect(finaleSilence(sim)).toEqual({
    active: false,
    emitterOn: false,
    emitterOff: false,
    waterStill: false,
    step: 0,
  });

  const beatsOf = (log: Logged[]) =>
    log.flatMap(({ tick, ev }) => (ev.type === 'finaleBeat' ? [{ tick, beat: ev.beat }] : []));

  const pre = run(sim, actions(), 479);
  expect(beatsOf(pre)).toEqual([]);

  const startLog = run(sim, actions(), 1);
  const startTick = must(beatsOf(startLog)[0]).tick;
  expect(beatsOf(startLog)).toEqual([{ tick: startTick, beat: 'chimes_stutter' }]);
  expect(finaleSilence(sim)).toEqual({
    active: true,
    emitterOn: true,
    emitterOff: false,
    waterStill: false,
    step: 0,
  });

  const restLog = run(sim, actions(), 480);
  expect(beatsOf(restLog).map(({ tick, beat }) => ({ delta: tick - startTick, beat }))).toEqual([
    { delta: 240, beat: 'radio_ping' },
    { delta: 360, beat: 'emitter_off' },
    { delta: 480, beat: 'water_still' },
  ]);
  expect(finaleSilence(sim)).toEqual({
    active: true,
    emitterOn: false,
    emitterOff: true,
    waterStill: true,
    step: 480,
  });

  run(sim, say('quiet'), 1);
  expect(finaleSilence(sim)).toEqual({
    active: false,
    emitterOn: false,
    emitterOff: true,
    waterStill: true,
    step: 480,
  });
});

test('breaking combat Silence in finaleRuntime emits no finaleBeat and resets finaleSilence', () => {
  const sim = finaleSim({ chapterTold: true }, 40);
  run(sim, actions(), 480);
  run(sim, actions(), 359);
  const broken = run(sim, ATTACK, 1);
  expect(broken.filter(({ ev }) => ev.type === 'finaleBeat')).toEqual([]);
  expect(phase(sim)).toBe('ensemble');
  expect(finaleSilence(sim)).toEqual({
    active: false,
    emitterOn: false,
    emitterOff: false,
    waterStill: false,
    step: 0,
  });
});

test('pivot refusal Silence emits all four finaleBeat events in finaleRuntime', () => {
  const sim = finaleSim({}, 40);
  run(sim, actions(), 300);
  run(sim, say('address_done'), 1);
  const startLog = run(sim, say('refuse'), 1);
  const beatsOf = (log: Logged[]) =>
    log.flatMap(({ tick, ev }) => (ev.type === 'finaleBeat' ? [{ tick, beat: ev.beat }] : []));
  const startTick = must(beatsOf(startLog)[0]).tick;
  expect(beatsOf(startLog)).toEqual([{ tick: startTick, beat: 'chimes_stutter' }]);
  const restLog = run(sim, ATTACK, 480);
  expect(beatsOf(restLog).map(({ tick, beat }) => ({ delta: tick - startTick, beat }))).toEqual([
    { delta: 240, beat: 'radio_ping' },
    { delta: 360, beat: 'emitter_off' },
    { delta: 480, beat: 'water_still' },
  ]);
  expect(phase(sim)).toBe('silence');
});

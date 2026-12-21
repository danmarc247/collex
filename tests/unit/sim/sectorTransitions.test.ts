/**
 * Every transition of the campaign: Outpost-04 -> Sector I -> Outpost II -> ... -> Sector V ->
 * wet_room_finale -> free roam. One table (`ROUTE`), one group of tests per outpost.
 *
 * A transition that does not work yet runs as `test.fails` with its bead, so it turns red as soon as
 * the behaviour works. Remove its line from `OPEN` then.
 */
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createHubInteractionRouter } from '../../../src/game/hud/hubInteractionRouter';
import type { Command } from '../../../src/sim/actions';
import { listSectorModules } from '../../../src/sim/content/registry';
import type { SimInternal } from '../../../src/sim/create';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import { hashLevel } from '../../../src/sim/level';
import { type ExtendedSaveData, parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { campaignEnemyLevel, zoneXpBudget } from '../../../src/sim/systems/campaignXp';
import { hurtPlayer, killEnemy } from '../../../src/sim/systems/combat';
import { finaleGateMissing } from '../../../src/sim/systems/finale';
import {
  deploySector3Zone,
  getSector1FloorDescent,
  getSector2FloorDescent,
  getSector3FloorDescent,
} from '../../../src/sim/systems/flow';
import { xpForLevel } from '../../../src/sim/systems/rating';
import type { Sector3ZoneId } from '../../../src/sim/systems/sector3Progress';
import { Enemy, Health, Position } from '../../../src/sim/traits';
import { readGalleryRuntime } from '../../../src/sim/zones/galleryRuntime';
import { FINALE_ZONE, ROUTE, type RouteStop, type RouteZone, saveAt } from '../fixtures/campaignRoute';
import { actions, inv, invulnerable, makeSim, must, placePlayer, run, runState } from './helpers';

/** Checks that fail today: the bead that will make them pass, the check, the outposts by hub depth. */
const OPEN: readonly (readonly [bead: string, check: string, depths: readonly number[]])[] = [
  ['Collex-tcmc', 'restarts without playing keep the progress of every Sector', [0, 1, 2, 3, 4]],
  ['Collex-tcmc', 'level, XP, gear, Scrip and outpost survive a Zone, and a restart after it', [1, 2]],
  ['Collex-tcmc', 'state survives the way to the next outpost, a restart there, and the way back', [0, 1]],
  ['Collex-1s5i.7', 'a game closed on floor 2 starts that floor again', [0, 1, 2]],
  ['Collex-z7e0', 'plays from the gate through every floor', [1]],
  ['Collex-ioes', 'a Zone starts only from the gate of its own outpost', [1]],
  ['Collex-h1q3', 'opens with the sign-off', [1]],
  ['Collex-h1q3', 'the sign-off survives a restart', [1]],
  ['Collex-2thy', 'the gate starts the Zone that the player chose', [2]],
  ['Collex-x2f6', 'opens with the sign-off', [2]],
  ['Collex-x2f6', 'the sign-off survives a restart', [2]],
  ['Collex-x2f6', 'state survives the way to the next outpost', [2]],
  ['Collex-dfz0', 'plays from the gate through every floor', [3, 4]],
  ['Collex-dfz0', 'the gate starts the Zone that the player chose', [3, 4]],
  ['Collex-dfz0', 'later Zones are locked', [3, 4]],
  ['Collex-dfz0', 'a Zone starts only from the gate of its own outpost', [3, 4]],
  ['Collex-dfz0', 'level, XP, gear, Scrip and outpost survive a Zone', [3, 4]],
  ['Collex-dfz0', 'a game closed on floor 2 starts that floor again', [3, 4]],
  ['Collex-dfz0', 'dying and replaying a Zone', [3, 4]],
  ['Collex-dfz0', 'the same seed and inputs give the same snapshot', [3, 4]],
  ['Collex-dfz0', 'opens with the sign-off', [3]],
  ['Collex-dfz0', 'the sign-off survives a restart', [3]],
  ['Collex-dfz0', 'state survives the way to the next outpost', [3]],
  ['Collex-dfz0', 'the gate opens when every condition is met', [4]],
  ['Collex-dfz0', 'free roam', [4]],
];

/** A test that is expected to fail while its bead is open. */
function check(name: string, stop: RouteStop, body: () => void, timeout = 60_000): void {
  const bead = OPEN.find(([, part, depths]) => name.includes(part) && depths.includes(stop.depth))?.[0];
  if (bead) test.fails(`${name} [open: ${bead}]`, body, timeout);
  else test(name, body, timeout);
}

const send = (sim: SimInternal, ...commands: Command[]) => step(sim, actions({ commands }));

const load = (save: ExtendedSaveData) => makeSim({ scene: 'hub', save });

/** What a restart of the game does with this character. */
const reload = (sim: SimInternal) => load(must(parseSave(JSON.parse(JSON.stringify(toSave(sim))))));

const at = (sim: SimInternal) => {
  const r = runState(sim);
  return { scene: r.scene, depth: r.depth, outpost: r.outpost };
};

const deployCommand = (stop: RouteStop, zoneId: string) =>
  ({
    type: stop.depth === 0 ? 'deploy_sector1_zone' : stop.depth === 1 ? 'deploy_sector2_zone' : 'deploy_zone',
    zoneId,
  }) as unknown as Command;

const travelNext = (sim: SimInternal, stop: RouteStop) =>
  send(sim, { type: 'travel_hub', hubId: stop.next } as unknown as Command);

const descentOf = (sim: SimInternal) =>
  getSector1FloorDescent(sim) ?? getSector2FloorDescent(sim) ?? getSector3FloorDescent(sim);

function toGate(sim: SimInternal): void {
  const gate = must(sim.level.stations.find((s) => s.kind === 'gate'));
  placePlayer(sim, gate.x, gate.z);
  step(sim, actions());
}

/** Starts a Zone from its outpost and proves that it is the chosen one. */
function deploy(sim: SimInternal, stop: RouteStop, zone: RouteZone): void {
  toGate(sim);
  // Sector III has no command yet (Collex-2thy); its Zones are covered below the gate until then.
  if (stop.depth === 2) deploySector3Zone(sim, zone.id as Sector3ZoneId);
  else send(sim, deployCommand(stop, zone.id));
  expect(descentOf(sim)?.zoneId).toBe(zone.id);
}

/** Talks to the operator who signs the way onward until nothing new is said. */
function signOff(sim: SimInternal, stop: RouteStop): void {
  const seenBeatIds = new Set<string>();
  const hud = new Proxy({}, { get: () => () => undefined });
  const router = createHubInteractionRouter({
    sim,
    hud: hud as Parameters<typeof createHubInteractionRouter>[0]['hud'],
    openStationPanel: vi.fn(),
    greetOperator: vi.fn(),
    hasActiveConversation: () => false,
    seenBeatIds,
  });
  for (let i = 0; i < 8; i++) router.openHubStation(stop.signsAt, false);
}

function killAll(sim: SimInternal): void {
  for (const e of [...sim.world.query(Enemy, Health)]) e.destroy();
}

/** Kills by the game's own death path, so that the kills pay XP. */
function slayAll(sim: SimInternal): void {
  for (const e of [...sim.world.query(Enemy, Health)]) killEnemy(sim, e, false);
  sim.pendingExplosions.length = 0;
}

/** XP since level 1. */
function totalXp(sim: SimInternal): number {
  const { level, xp } = runState(sim);
  let total = xp;
  for (let l = 1; l < level; l++) total += xpForLevel(l);
  return total;
}

/** Opens the light wall of triptych_monolith like a player: stand by each monolith and interact. */
function alignMonoliths(sim: SimInternal): void {
  const triptych = readGalleryRuntime(sim)?.triptych;
  for (const id of triptych?.requiredSequence ?? []) {
    const m = must(triptych?.monoliths.find((x) => x.id === id));
    must(sim.player).set(Position, { x: m.x, z: m.z });
    step(sim, actions({ interact: true }));
    step(sim, actions());
  }
}

function useExit(sim: SimInternal): void {
  placePlayer(sim, sim.level.exit.x, sim.level.exit.z);
  step(sim, actions());
  step(sim, actions({ interact: true }));
}

/** Clears the current floor; on the last one waits for the boss and kills it too. */
function clearFloor(sim: SimInternal, kill = killAll): void {
  invulnerable(sim);
  const d = must(descentOf(sim));
  kill(sim);
  step(sim, actions());
  if (d.currentFloor < d.totalFloors) {
    alignMonoliths(sim);
    return;
  }
  run(sim, actions(), 130);
  const bosses = [...sim.world.query(Enemy)].filter((e) => must(e.get(Enemy)).kind === 'understudy');
  expect(bosses).toHaveLength(1);
  kill(sim);
  step(sim, actions());
}

function toFloor(sim: SimInternal, floor: number): void {
  while (must(descentOf(sim)).currentFloor < floor) {
    clearFloor(sim);
    useExit(sim);
  }
}

/** From the open gate through every floor and the boss, back out to the outpost. */
function playZone(sim: SimInternal, stop: RouteStop, zone: RouteZone): void {
  deploy(sim, stop, zone);
  toFloor(sim, zone.floors);
  clearFloor(sim);
  useExit(sim);
}

function die(sim: SimInternal): void {
  for (let i = 0; i < 5 && runState(sim).flow !== 'dead'; i++) {
    invulnerable(sim, 0);
    hurtPlayer(sim, 1e9, 0, 0, 0, null);
    step(sim, actions());
  }
  expect(runState(sim).flow).toBe('dead');
  send(sim, { type: 'respawn' });
}

/** What a player owns and has reached. */
function owned(sim: SimInternal) {
  const { level, xp, outpost, deaths } = runState(sim);
  const { items, equipped, currencies, stims } = inv(sim);
  return structuredClone({ level, xp, outpost, deaths, items, equipped, currencies, stims });
}

/** Zones the game counts as clear, over all Sectors. */
const clearedZones = (sim: SimInternal) =>
  listSectorModules().flatMap((m) => [...m.getHudSummary(sim).clearedZones]);

afterEach(() => vi.restoreAllMocks());

describe.each(ROUTE)('$name', (stop) => {
  const here = { scene: 'hub', depth: stop.depth, outpost: stop.depth };

  for (const zone of stop.zones) {
    check(
      `${zone.id} plays from the gate through every floor and its boss, back to the outpost`,
      stop,
      () => {
        const index = stop.zones.indexOf(zone);
        const sim = load(saveAt(stop.depth, { cleared: index }));
        deploy(sim, stop, zone);
        const roster = must(TILESET_ECOLOGIES[zone.id]);
        const ids = new Set(
          [...roster.swarm, ...roster.core, ...roster.heavy, ...roster.elite, roster.boss].map((s) => s.id),
        );
        const seen: number[] = [];
        const xp = totalXp(sim);
        for (;;) {
          const d = must(descentOf(sim));
          seen.push(d.currentFloor);
          expect([d.zoneId, d.totalFloors, sim.level.tilesetId]).toEqual([zone.id, zone.floors, zone.id]);
          expect(campaignEnemyLevel(sim)).toEqual({ level: zone.level, followsPlayer: false });
          expect(sim.level.spawns.length).toBeGreaterThan(0);
          expect(sim.level.spawns.filter((s) => !ids.has(s.species ?? ''))).toEqual([]);
          clearFloor(sim, slayAll);
          if (d.currentFloor === d.totalFloors) break;
          useExit(sim);
        }
        const paid = (totalXp(sim) - xp) / zoneXpBudget(zone.id, false);
        expect(paid).toBeGreaterThan(0.8);
        expect(paid).toBeLessThan(1.25);
        expect(seen).toEqual(Array.from({ length: zone.floors }, (_, i) => i + 1));
        useExit(sim);
        expect(at(sim)).toEqual(here);
        expect(clearedZones(sim)).toContain(zone.id);
      },
    );
  }

  check('the gate starts the Zone that the player chose', stop, () => {
    const save = saveAt(stop.depth, { cleared: 3 });
    for (const zone of stop.zones) {
      const sim = load(save);
      toGate(sim);
      send(sim, deployCommand(stop, zone.id));
      expect([runState(sim).scene === 'hub', sim.level.tilesetId]).toEqual([false, zone.id]);
    }
  });

  check('restarts without playing keep the progress of every Sector', stop, () => {
    const sim = load(saveAt(stop.depth, { cleared: 2, signed: false }));
    const before = clearedZones(sim);
    expect(before).toHaveLength(stop.depth * 3 + 2);
    const again = reload(reload(sim));
    expect(clearedZones(again)).toEqual(before);
    expect(owned(again)).toEqual(owned(sim));
    expect(at(again)).toEqual(here);
  });

  check('later Zones are locked until the one before is clear', stop, () => {
    const sim = load(saveAt(stop.depth));
    toGate(sim);
    for (const zone of stop.zones.slice(1)) {
      send(sim, deployCommand(stop, zone.id));
      expect(at(sim)).toEqual(here);
    }
    playZone(sim, stop, stop.zones[0]);
    toGate(sim);
    send(sim, deployCommand(stop, stop.zones[2].id));
    expect(at(sim)).toEqual(here);
    deploy(sim, stop, stop.zones[1]);
  });

  check('a Zone starts only from the gate of its own outpost', stop, () => {
    const sim = load(saveAt(stop.depth, { cleared: 3 }));
    deploy(sim, stop, stop.zones[0]);
    const inZone = sim.level;
    send(sim, deployCommand(stop, stop.zones[1].id));
    expect(sim.level === inZone).toBe(true);
  });

  check('level, XP, gear, Scrip and outpost survive a Zone, and a restart after it', stop, () => {
    const sim = load(saveAt(stop.depth));
    const before = owned(sim);
    deploy(sim, stop, stop.zones[0]);
    expect(owned(sim)).toEqual(before);
    toFloor(sim, 2);
    expect(owned(sim)).toEqual(before);
    toFloor(sim, stop.zones[0].floors);
    clearFloor(sim);
    const paid = owned(sim);
    expect(paid.currencies.scrip).toBeGreaterThan(before.currencies.scrip);
    useExit(sim);
    expect(owned(sim)).toEqual(paid);
    const again = reload(sim);
    expect(at(again)).toEqual(here);
    expect(owned(again)).toEqual(paid);
    expect(clearedZones(again)).toEqual(clearedZones(sim));
  });

  check('a game closed on floor 2 starts that floor again', stop, () => {
    const sim = load(saveAt(stop.depth));
    deploy(sim, stop, stop.zones[0]);
    toFloor(sim, 2);
    const again = reload(sim);
    if (!descentOf(again)) deploy(again, stop, stop.zones[0]);
    expect(must(descentOf(again)).currentFloor).toBe(2);
    expect(owned(again)).toEqual(owned(sim));
  });

  check('dying and replaying a Zone neither skips nor closes an outpost', stop, () => {
    const sim = load(saveAt(stop.depth, { cleared: 1 }));
    deploy(sim, stop, stop.zones[1]);
    toFloor(sim, 2);
    die(sim);
    expect(at(sim)).toEqual(here);
    deploy(sim, stop, stop.zones[1]);
    expect(must(descentOf(sim)).currentFloor).toBe(1);
    die(sim);
    for (let i = 0; i < 2; i++) playZone(sim, stop, stop.zones[0]);
    expect(at(sim)).toEqual(here);
    toGate(sim);
    if (stop.next) travelNext(sim, stop);
    send(sim, deployCommand(stop, stop.zones[2].id));
    expect(at(sim)).toEqual(here);
    expect(at(reload(sim))).toEqual(here);
  });

  check('the same seed and inputs give the same snapshot', stop, () => {
    const play = () => {
      const sim = load(saveAt(stop.depth));
      const log: unknown[] = [];
      deploy(sim, stop, stop.zones[0]);
      for (let floor = 1; floor <= stop.zones[0].floors; floor++) {
        run(sim, actions({ moveX: 1 }), 30);
        log.push(summarize(sim), hashLevel(sim.level));
        clearFloor(sim);
        useExit(sim);
      }
      log.push(summarize(sim), toSave(sim));
      return log;
    };
    expect(play()).toEqual(play());
  });

  if (!stop.next) return;
  const next = { scene: 'hub', depth: stop.depth + 1, outpost: stop.depth + 1 };

  check('the way onward is closed until all three Zones are clear', stop, () => {
    for (const cleared of [0, 1, 2]) {
      const sim = load(saveAt(stop.depth, { cleared }));
      signOff(sim, stop);
      toGate(sim);
      travelNext(sim, stop);
      expect(at(sim)).toEqual(here);
    }
  });

  check('with all Zones clear the way onward opens with the sign-off, not before', stop, () => {
    const sim = load(saveAt(stop.depth, { cleared: 2 }));
    playZone(sim, stop, stop.zones[2]);
    toGate(sim);
    travelNext(sim, stop);
    expect(at(sim)).toEqual(here);
    signOff(sim, stop);
    travelNext(sim, stop);
    expect(at(sim)).toEqual(next);
  });

  check('the sign-off survives a restart', stop, () => {
    const sim = load(saveAt(stop.depth, { cleared: 3 }));
    signOff(sim, stop);
    const again = reload(sim);
    expect(at(again)).toEqual(here);
    toGate(again);
    travelNext(again, stop);
    expect(at(again)).toEqual(next);
  });

  check('state survives the way to the next outpost, a restart there, and the way back', stop, () => {
    const sim = load(saveAt(stop.depth, { cleared: 3, signed: true }));
    const before = owned(sim);
    const done = clearedZones(sim);
    toGate(sim);
    travelNext(sim, stop);
    expect(at(sim)).toEqual(next);
    expect(owned(sim)).toEqual({ ...before, outpost: next.outpost });
    const again = reload(sim);
    expect(at(again)).toEqual(next);
    expect(owned(again)).toEqual(owned(sim));
    expect(clearedZones(again)).toEqual(done);
    send(again, { type: 'travel_hub', hubId: stop.hub } as unknown as Command);
    expect(at(again)).toEqual({ ...here, outpost: next.outpost });
    toGate(again);
    travelNext(again, stop);
    expect(at(again)).toEqual(next);
  });
});

describe('Outpost V to the finale, and free roam', () => {
  const v = must(ROUTE[4]);
  const due = { chapter15Told: true, knowledge: 90 };
  const enterFinale = (sim: SimInternal, story = due) =>
    send(sim, { type: 'deploy_finale', ...story } as unknown as Command);
  const inFinale = (sim: SimInternal) => runState(sim).scene !== 'hub' && sim.level.tilesetId === FINALE_ZONE;
  const hub = { scene: 'hub', depth: 4, outpost: 4 };

  test.each([
    ['synaptic_cortex', { cleared: 2, level: 30 }, due],
    ['level', { cleared: 3, level: 29 }, due],
    ['chapter15', { cleared: 3, level: 30 }, { ...due, chapter15Told: false }],
    ['knowledge', { cleared: 3, level: 30 }, { ...due, knowledge: 89 }],
  ] as const)('the gate stays closed and names what is missing: %s', (missing, at4, story) => {
    const sim = load(saveAt(4, at4));
    toGate(sim);
    enterFinale(sim, story);
    expect(at(sim)).toEqual(hub);
    const { level } = runState(sim);
    expect(finaleGateMissing({ freeRoam: false, level, zonesCleared: clearedZones(sim), ...story })).toEqual([
      missing,
    ]);
  });

  check('the gate opens when every condition is met, and a death or restart leads back to it', v, () => {
    const sim = load(saveAt(4, { cleared: 3, level: 30 }));
    const before = owned(sim);
    toGate(sim);
    enterFinale(sim);
    expect(inFinale(sim)).toBe(true);
    expect(owned(sim)).toEqual(before);
    const again = reload(sim);
    expect(at(again)).toEqual(hub);
    expect(owned(again)).toEqual(before);
    die(sim);
    expect(at(sim)).toEqual(hub);
    toGate(sim);
    enterFinale(sim);
    expect(inFinale(sim)).toBe(true);
  });

  check('free roam: every outpost, its Zones at the level of the player, and the finale again', v, () => {
    const save = saveAt(4, { cleared: 3, level: 30, finaleBossDefeated: true });
    for (const stop of ROUTE) {
      const sim = load(save);
      if (stop !== v) send(sim, { type: 'travel_hub', hubId: stop.hub } as unknown as Command);
      expect(at(sim)).toEqual({ ...hub, depth: stop.depth });
      deploy(sim, stop, stop.zones[1]);
      expect(campaignEnemyLevel(sim)).toEqual({ level: 30, followsPlayer: true });
    }
    const sim = reload(load(save));
    toGate(sim);
    enterFinale(sim, { chapter15Told: false, knowledge: 0 });
    expect(inFinale(sim)).toBe(true);
  });
});

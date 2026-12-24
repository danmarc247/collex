/**
 * Sector III through the real deploy path (not a hand-set tileset): the level, species,
 * hazards and mechanics a player actually gets.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { OUT_FILE } from '../../../scripts/story-build.mjs';
import { createNarrator } from '../../../src/game/story/narrator';
import { createSim } from '../../../src/sim/create';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import { step } from '../../../src/sim/step';
import { getAilmentState } from '../../../src/sim/systems/ailments';
import {
  authorizeSector3Outpost3,
  deploySector3Zone,
  descendSector3Floor,
  getSector3FloorDescent,
} from '../../../src/sim/systems/flow';
import { readGalleryRuntime } from '../../../src/sim/systems/zones/galleryRuntime';
import { getHubGallerySnapshot } from '../../../src/sim/systems/zones/hubGallery';
import { noActions } from '../../../src/sim/world/actions';
import { cellAt, fillField, UNREACHABLE, walkable } from '../../../src/sim/world/nav';
import type { Sim } from '../../../src/sim/world/sim';
import { Enemy, Health, IsPlayer, Player, Position, PrevPosition } from '../../../src/sim/world/traits';

const ZONES = ['bloom_gallery', 'triptych_monolith', 'polarized_prism'] as const;
type Zone = (typeof ZONES)[number];

/** Koota allows 16 live worlds. */
const sims: Sim[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) sim.world.destroy();
});

function make(opts: Parameters<typeof createSim>[0]): Sim {
  const sim = createSim(opts);
  sims.push(sim);
  return sim;
}

function deployed(zone: Zone, seed = 7): Sim {
  const sim = make({ seed, scene: 'hub' });
  authorizeSector3Outpost3(sim);
  const res = deploySector3Zone(sim, zone, { ignoreZoneLocks: true });
  expect(res.ok).toBe(true);
  return sim;
}

function player(sim: Sim) {
  const pe = sim.world.queryFirst(IsPlayer, Position, Health);
  if (!pe) throw new Error('no player');
  return pe;
}

function place(sim: Sim, x: number, z: number): void {
  player(sim).set(Position, { x, z });
  player(sim).set(PrevPosition, { x, z });
}

function openDescentGate(sim: Sim): void {
  const descent = getSector3FloorDescent(sim) as unknown as { descentGateOpen: boolean };
  descent.descentGateOpen = true;
}

function reachableFromStart(sim: Sim, x: number, z: number): boolean {
  const field = new Uint16Array(sim.nav.w * sim.nav.h);
  fillField(sim.nav, cellAt(sim.nav, sim.level.start.x, sim.level.start.z), field, UNREACHABLE - 1);
  const c = cellAt(sim.nav, x, z);
  return c >= 0 && field[c] !== UNREACHABLE;
}

describe('Sector III deployment builds the requested zone', () => {
  test.each(ZONES)('%s: level, runtime and species all belong to the zone', (zone) => {
    const sim = deployed(zone);
    step(sim, noActions());
    expect(sim.level.tilesetId).toBe(zone);
    expect(sim.level.zoneId).toBe(zone);
    expect(readGalleryRuntime(sim)?.activeZoneId).toBe(zone);

    const eco = TILESET_ECOLOGIES[zone];
    const roster = new Set(
      eco ? [...eco.swarm, ...eco.core, ...eco.heavy, ...eco.elite, eco.boss].map((s) => s.id) : [],
    );
    const species = sim.level.spawns.flatMap((s) => (s.species ? [s.species] : []));
    expect(species.length).toBeGreaterThan(0);
    expect(species.filter((id) => !roster.has(id))).toEqual([]);
  });

  test.each(ZONES)('%s: Sector II foundry hazards stay inactive', (zone) => {
    const sim = deployed(zone);
    for (let i = 0; i < 5; i++) step(sim, noActions());
    expect(sim.act2Hazards?.zoneId).toBe('hub_foundry');
  });

  test('descending keeps the zone', () => {
    const sim = deployed('bloom_gallery');
    step(sim, noActions());
    openDescentGate(sim);
    expect(descendSector3Floor(sim).ok).toBe(true);
    expect(sim.level.tilesetId).toBe('bloom_gallery');
    expect(sim.level.zoneId).toBe('bloom_gallery');
  });

  test('the Outpost III hub runs the hub_gallery runtime', () => {
    const sim = make({ seed: 7, scene: 'hub', depth: 2 });
    step(sim, noActions());
    expect(sim.level.tilesetId).toBe('hub_gallery');
    const hub = readGalleryRuntime(sim)?.hubGallery;
    if (!hub) throw new Error('no hub state');
    expect(getHubGallerySnapshot(hub)).toMatchObject({
      currentZone: 'hub_gallery',
      enemySpawnDirectorActive: false,
    });
    expect(getHubGallerySnapshot(hub).activeTerminalIds.length).toBeGreaterThan(0);
    expect(sim.world.query(Enemy)).toHaveLength(0);
  });
});

describe('Sector III mechanics act on the generated level', () => {
  test.each([1, 7, 42, 108])(
    'bloom_gallery seed %i: flora blocks cells and the exit stays reachable',
    (seed) => {
      const sim = deployed('bloom_gallery', seed);
      step(sim, noActions());
      const flora = readGalleryRuntime(sim)?.bloomLayout?.floraNodes.filter((n) => n.blocksMovement) ?? [];
      expect(flora.length).toBeGreaterThan(0);
      for (const node of flora) expect(walkable(sim.nav, node.x, node.z)).toBe(false);
      expect(reachableFromStart(sim, sim.level.exit.x, sim.level.exit.z)).toBe(true);
    },
  );

  test('polarized_prism: standing in a beam costs HP and builds up burn, a dodge avoids both', () => {
    let burn = 0;
    const hpAfterBeamStep = (iframes: number): number => {
      const sim = deployed('polarized_prism');
      step(sim, noActions());
      const beam = readGalleryRuntime(sim)?.laserPrism?.beams[0];
      if (!beam) throw new Error('no beam');
      const x = (beam.start.x + beam.end.x) / 2;
      const z = (beam.start.z + beam.end.z) / 2;
      expect(walkable(sim.nav, x, z)).toBe(true);
      place(sim, x, z);
      const p = player(sim).get(Player);
      if (p) player(sim).set(Player, { ...p, iframes });
      step(sim, noActions());
      burn = getAilmentState(sim).burn.buildup;
      return player(sim).get(Health)?.hp ?? 0;
    };
    const dodged = hpAfterBeamStep(30);
    expect(burn).toBe(0);
    expect(hpAfterBeamStep(0)).toBeLessThan(dodged);
    expect(burn).toBeGreaterThan(0);
  });

  test.each([1, 7, 42, 108])('triptych seed %i: monoliths are reachable', (seed) => {
    const sim = deployed('triptych_monolith', seed);
    step(sim, noActions());
    for (const m of readGalleryRuntime(sim)?.triptych?.monoliths ?? []) {
      expect(reachableFromStart(sim, m.x, m.z)).toBe(true);
    }
  });

  test('triptych: the light wall holds the descent until the monoliths are aligned in order', () => {
    const sim = deployed('triptych_monolith');
    step(sim, noActions());
    openDescentGate(sim);
    expect(descendSector3Floor(sim)).toMatchObject({ ok: false, reason: 'light_wall_closed' });

    const order = readGalleryRuntime(sim)?.triptych?.requiredSequence ?? [];
    for (const id of order) {
      const m = readGalleryRuntime(sim)?.triptych?.monoliths.find((item) => item.id === id);
      if (!m) throw new Error(`no monolith ${id}`);
      place(sim, m.x, m.z);
      step(sim, { ...noActions(), interact: true });
      step(sim, noActions());
    }
    expect(readGalleryRuntime(sim)?.triptych?.gate.blocksPath).toBe(false);
    openDescentGate(sim);
    expect(descendSector3Floor(sim).ok).toBe(true);
  });

  test('same seed gives the same zone state', () => {
    const run = (): string => {
      const sim = deployed('polarized_prism', 9);
      for (let i = 0; i < 20; i++) step(sim, noActions());
      return JSON.stringify(readGalleryRuntime(sim));
    };
    expect(run()).toBe(run());
  });
});

describe('Sector III narration', () => {
  // Every line of the Foundry entry bark, read from the story source.
  const [, fromKnot = ''] = readFileSync(resolve('story/telescreens.ink'), 'utf8').split(
    '=== bark_scene_foundry',
  );
  const [knot = ''] = fromKnot.split('\n===');
  const foundryBarks = knot
    .split('\n')
    .filter((l) => l.startsWith('- ') && l.includes('#line:bark_scene_foundry_'))
    .map((l) => l.slice(2, l.indexOf(' #')));

  function entryLines(sim: Sim): string[] {
    const narrator = createNarrator(readFileSync(resolve(OUT_FILE), 'utf8'), 7, null);
    step(sim, noActions());
    return narrator.update(sim, [{ type: 'level', scene: 'foundry', depth: 1 }]).map((l) => l.line);
  }

  test('the Foundry itself still plays its entry bark', () => {
    expect(foundryBarks.length).toBeGreaterThanOrEqual(12);
    const lines = entryLines(make({ seed: 7, scene: 'foundry' }));
    expect(lines.some((l) => foundryBarks.includes(l))).toBe(true);
  });

  test.each(ZONES)('%s entry plays no Foundry bark', (zone) => {
    expect(entryLines(deployed(zone)).filter((l) => foundryBarks.includes(l))).toEqual([]);
  });
});

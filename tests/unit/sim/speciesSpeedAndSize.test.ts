/** openspec: species-speed-and-size. Speed and size of a species count in the simulation. */
import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import type { SpeciesSpec } from '../../../src/sim/enemies/ecology';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import { ELITE_SIZE, KIND_SIZE, speciesBody } from '../../../src/sim/enemies/speciesBody';
import { speciesById } from '../../../src/sim/enemies/tilesets';
import { observeWorld } from '../../../src/sim/observations';
import { step } from '../../../src/sim/step';
import { killEnemy, spawnEnemy, wakePack } from '../../../src/sim/systems/combat';
import { enemyStatsOf, setSpecies, speciesSize } from '../../../src/sim/systems/enemies/species';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { ENEMY, ENEMY_STATS, PLAYER } from '../../../src/sim/tuning';
import { noActions } from '../../../src/sim/world/actions';
import type { SimEvent } from '../../../src/sim/world/events';
import { Body, Enemy, Position, Run, Velocity } from '../../../src/sim/world/traits';

const everySpecies: SpeciesSpec[] = Object.values(TILESET_ECOLOGIES).flatMap((e) => [
  ...e.swarm,
  ...e.core,
  ...e.heavy,
  ...e.elite,
  e.boss,
]);
const must = <T>(v: T | null | undefined): T => {
  if (v === null || v === undefined) throw new Error('missing');
  return v;
};
const reference = () => createSim({ seed: 7, scene: 'reference' }) as SimInternal;

function put(sim: SimInternal, id: string, x: number, z: number, elite = false): Entity {
  const { baseKind } = must(speciesById(id));
  const e = spawnEnemy(sim, baseKind, x, z, { pack: 900, elite, level: 1, awake: true });
  setSpecies(sim, e, id);
  return e;
}
const statsOf = (sim: SimInternal, e: Entity) => enemyStatsOf(sim, e, must(e.get(Enemy)), undefined);

describe('Size of a species', () => {
  test('every ordinary and elite species is drawn at its registry scale', () => {
    for (const s of everySpecies) {
      if (s.tier === 'boss') continue;
      const grown = s.tier === 'elite' ? ELITE_SIZE : 1;
      expect(KIND_SIZE[s.baseKind] * grown * speciesBody(s).size).toBeCloseTo(s.scale, 9);
    }
  });

  test('bosses keep their body and their speed', () => {
    for (const s of everySpecies) {
      if (s.tier === 'boss') expect(speciesBody(s)).toEqual({ size: 1, speed: 1 });
    }
  });

  test('no body grows to the width that needs the wide path of a guard', () => {
    for (const s of everySpecies) {
      if (s.tier === 'boss') continue;
      const radius = ENEMY_STATS[s.baseKind].radius * ENEMY.eliteRadius * speciesBody(s).size;
      expect(radius).toBeLessThan(1);
      expect(radius).toBeGreaterThan(0.1);
    }
  });
});

describe('A sector gives its enemies the body of their species', () => {
  test.each([7, 11])('radius and speed of every spawn, seed %i', (seed) => {
    const sim = createSim({ seed, scene: 'tenement' }) as SimInternal;
    const enemies = [...sim.world.query(Enemy, Position, Body)];
    let small = 0;
    for (const s of sim.level.spawns) {
      if (s.kind === 'understudy') continue;
      const e = must(
        enemies.find((x) => {
          const p = must(x.get(Position));
          return p.x === s.x && p.z === s.z;
        }),
      );
      const species = must(speciesById(must(s.species)));
      const { size } = speciesBody(species);
      const elite = s.elite ? ENEMY.eliteRadius : 1;
      expect(must(e.get(Body)).radius).toBeCloseTo(ENEMY_STATS[s.kind].radius * elite * size, 9);
      expect(statsOf(sim, e).speed).toBeCloseTo(ENEMY_STATS[s.kind].speed * species.speedMult, 9);
      const seen = must(observeWorld(sim).enemies.find((o) => o.id === Number(e)));
      expect(seen.size).toBeCloseTo(size, 9);
      if (species.tier === 'swarm') small++;
    }
    expect(small).toBeGreaterThan(0);
    destroySim(sim);
  });

  test('an enemy without a species is the plain kind', () => {
    const sim = reference();
    const e = spawnEnemy(sim, 'runner', 5, 5, { pack: 1, elite: false, level: 1 });
    expect(statsOf(sim, e)).toBe(ENEMY_STATS.runner);
    expect(speciesSize(sim.world, e)).toBe(1);
    destroySim(sim);
  });

  test('an enemy that becomes an elite on waking keeps the size of its species', () => {
    const sim = reference();
    sim.world.set(Run, { ...must(sim.world.get(Run)), friction: 5000 });
    for (let i = 0; i < 40; i++) {
      const e = spawnEnemy(sim, 'runner', 5, 5, { pack: 700 + i, elite: false, level: 1 });
      setSpecies(sim, e, 'Noir_mite');
      const before = must(e.get(Body)).radius;
      sim.fragileNext = false;
      wakePack(sim, 700 + i);
      const grown = must(e.get(Enemy)).elite ? ENEMY.eliteRadius : 1;
      expect(must(e.get(Body)).radius).toBeCloseTo(before * grown, 9);
    }
    destroySim(sim);
  });
});

describe('Reach fits the visible size', () => {
  test('melee reach grows and shrinks with the body, shots keep their range', () => {
    const sim = reference();
    const mite = put(sim, 'Noir_mite', 5, 5);
    const size = speciesBody(speciesById('Noir_mite')).size;
    expect(statsOf(sim, mite).reach).toBeCloseTo(ENEMY_STATS.runner.reach * size, 9);
    expect(statsOf(sim, mite).engage).toBeCloseTo(ENEMY_STATS.runner.engage * size, 9);
    const polyp = put(sim, 'Noir_polyp', 6, 6);
    expect(statsOf(sim, polyp).reach).toBe(ENEMY_STATS.drone.reach);
    expect(statsOf(sim, polyp).engage).toBe(ENEMY_STATS.drone.engage);
    destroySim(sim);
  });

  test('the numbers of one enemy are made once', () => {
    const sim = reference();
    const mite = put(sim, 'Noir_mite', 5, 5);
    expect(statsOf(sim, mite)).toBe(statsOf(sim, mite));
    destroySim(sim);
  });

  test('a dead enemy leaves no record', () => {
    const sim = reference();
    const mite = put(sim, 'Noir_mite', 5, 5);
    killEnemy(sim, mite, false);
    expect(mite.has(Enemy)).toBe(false);
    expect(speciesSize(sim.world, mite)).toBe(1);
    destroySim(sim);
  });

  test.each(['Noir_mite', 'Noir_juggernaut'])('the attack of a %s hits inside its marker only', (id) => {
    const hitAt = (share: number) => {
      const sim = createSim({ seed: 7, scene: 'reference' }) as SimInternal;
      const player = must(sim.player);
      const e = put(sim, id, 8, 8);
      const size = speciesSize(sim.world, e);
      player.set(Position, { x: 8 + size, z: 8 });
      let mark: SimEvent | undefined;
      let hit = false;
      for (let i = 0; i < 240 && !hit; i++) {
        step(sim, noActions());
        mark ??= sim.events.find((ev) => ev.type === 'telegraph');
        if (mark?.type === 'telegraph') {
          // Stand on the axis of the marker, at a share of its length.
          const far = mark.range * share + (share > 1 ? PLAYER.radius + 0.1 : 0);
          player.set(Position, {
            x: mark.x + Math.sin(mark.angle) * far,
            z: mark.z + Math.cos(mark.angle) * far,
          });
          player.set(Velocity, { x: 0, z: 0 });
        }
        hit = sim.events.some((ev) => ev.type === 'hit' && ev.player);
        if (mark && must(e.get(Enemy)).state === 'recover') break;
      }
      const range = mark?.type === 'telegraph' ? mark.range : 0;
      destroySim(sim);
      return { hit, range, size };
    };
    const inside = hitAt(0.6);
    const kind = must(speciesById(id)).baseKind;
    expect(inside.range).toBeCloseTo(ENEMY_STATS[kind].reach * inside.size, 6);
    expect(inside.hit).toBe(true);
    expect(hitAt(1).range).toBeCloseTo(inside.range, 6);
    expect(hitAt(1.05).hit).toBe(false);
  });
});

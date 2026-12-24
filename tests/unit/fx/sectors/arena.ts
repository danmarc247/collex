/** A running zone of Sector III, IV or V and the effects layer that draws it, without a renderer. */
import type { Entity } from 'koota';
import { DECAL, DecalBatch } from '../../../../src/game/view/fx/decals';
import { SectorFx } from '../../../../src/game/view/fx/sectors';
import { createSim } from '../../../../src/sim/create';
import type { EnemyKind } from '../../../../src/sim/level';
import { step } from '../../../../src/sim/step';
import { spawnEnemy } from '../../../../src/sim/systems/combat';
import { authorizeSector3Outpost3, deploySector3Zone } from '../../../../src/sim/systems/flow';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { noActions } from '../../../../src/sim/world/actions';
import { cellAt, lineOfSight, walkable } from '../../../../src/sim/world/nav';
import type { Sim } from '../../../../src/sim/world/sim';
import { Enemy, Facing, Health, Position, PrevPosition } from '../../../../src/sim/world/traits';
import { refSim } from '../../sim/helpers';

export type GalleryZone = 'bloom_gallery' | 'triptych_monolith' | 'polarized_prism';

/** A deployed gallery zone with its own enemies removed and the player in the open. */
export function galleryArena(zone: GalleryZone = 'bloom_gallery'): SimInternal {
  const sim = createSim({ seed: 7, scene: 'hub' }) as SimInternal;
  authorizeSector3Outpost3(sim);
  if (!deploySector3Zone(sim, zone, { ignoreZoneLocks: true }).ok) throw new Error(`${zone} not deployed`);
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  openSpot(sim);
  return sim;
}

/** The flat reference level as a zone of Sector IV or V, without enemies of its own. */
export function lateArena(zone: string): SimInternal {
  const sim = refSim(7) as SimInternal;
  sim.level.tilesetId = zone;
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  return sim;
}

/** Moves the player to a cell with the most walkable cells within 6 m. */
export function openSpot(sim: SimInternal): void {
  let best = { n: -1, x: 0, z: 0 };
  const { start } = sim.level;
  for (let dx = -40; dx <= 40; dx += 2) {
    for (let dz = -40; dz <= 40; dz += 2) {
      let n = 0;
      for (let a = -6; a <= 6; a++)
        for (let b = -6; b <= 6; b++) {
          const c = cellAt(sim.nav, start.x + dx + a, start.z + dz + b);
          if (c >= 0 && sim.nav.walk[c] === 1) n++;
        }
      if (n > best.n) best = { n, x: start.x + dx, z: start.z + dz };
    }
  }
  sim.player?.set(Position, { x: best.x, z: best.z });
  sim.player?.set(PrevPosition, { x: best.x, z: best.z });
}

export const playerPos = (sim: Sim) => (sim as SimInternal).player?.get(Position) as { x: number; z: number };

/** An awake enemy `dist` metres along +x from the player, facing the player. */
export function foe(sim: SimInternal, kind: EnemyKind, dist: number, elite = false): Entity {
  const p = playerPos(sim);
  return spawnEnemy(sim, kind, p.x + dist, p.z, {
    pack: 500,
    elite,
    level: 15,
    awake: true,
    angle: -Math.PI / 2,
  });
}

/** An awake enemy `dist` metres away on open floor, in sight of the player. */
export function foeInSight(sim: SimInternal, kind: EnemyKind, dist: number, elite = false): Entity {
  const p = playerPos(sim);
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 24) {
    const x = p.x + Math.sin(a) * dist;
    const z = p.z + Math.cos(a) * dist;
    if (!walkable(sim.nav, x, z) || !lineOfSight(sim.nav, sim.level, x, z, p.x, p.z)) continue;
    return spawnEnemy(sim, kind, x, z, { pack: 500, elite, level: 15, awake: true, angle: a + Math.PI });
  }
  throw new Error(`no open floor ${dist} m from the player`);
}

/** Turns an enemy and holds it there. */
export function hold(e: Entity, angle: number): void {
  e.set(Facing, { angle, prev: angle });
  const E = e.get(Enemy);
  if (E) e.set(Enemy, { ...E, state: 'frozen', stateSteps: 0 });
}

/** Steps with a player that cannot die. */
export function run(sim: SimInternal, n: number): void {
  for (let i = 0; i < n; i++) {
    sim.player?.set(Health, { hp: 9000, max: 9000 });
    step(sim, noActions());
  }
}

export interface Mark {
  shape: number;
  x: number;
  z: number;
  angle: number;
  /** Half extents in metres. */
  sx: number;
  sz: number;
  fill: number;
  /** Opening of a sector, in radians. */
  arc: number;
  /** Strength of the strike's flash, 0 to 1. */
  flash: number;
  /** The striped marker of an attack. */
  striped: boolean;
}

export interface DrawnFrame {
  readonly fx: SectorFx;
  readonly decals: DecalBatch;
  /** Draws the simulation as it is now and returns the floor marks of this frame. */
  draw(sim: Sim): Mark[];
  dispose(): void;
}

export function drawer(): DrawnFrame {
  const decals = new DecalBatch(64, false, 'test');
  const fx = new SectorFx(decals);
  let time = 0;
  return {
    fx,
    decals,
    draw(sim) {
      time += 1 / 60;
      decals.begin();
      fx.update(sim, 1, time);
      decals.end();
      const m = decals.mesh.instanceMatrix.array;
      const raw = decals as unknown as Record<'aAttr' | 'bAttr', { array: Float32Array }>;
      const a = raw.aAttr.array;
      const b = raw.bAttr.array;
      return Array.from({ length: decals.count }, (_, i) => {
        const at = (k: number) => m[i * 16 + k] ?? 0;
        return {
          shape: a[i * 4] ?? 0,
          fill: a[i * 4 + 1] ?? 0,
          arc: a[i * 4 + 2] ?? 0,
          flash: a[i * 4 + 3] ?? 0,
          striped: (b[i * 4 + 3] ?? 0) > 0,
          x: at(12),
          z: at(14),
          angle: Math.atan2(at(8), at(10)),
          sx: Math.hypot(at(0), at(2)),
          sz: Math.hypot(at(8), at(10)),
        };
      });
    },
    dispose() {
      fx.dispose();
      decals.dispose();
    },
  };
}

/** True when a floor mark covers the point. */
export function covers(mark: Mark, x: number, z: number): boolean {
  const dx = x - mark.x;
  const dz = z - mark.z;
  if (mark.shape === DECAL.disk) return Math.hypot(dx, dz) <= mark.sx;
  const ahead = dx * Math.sin(mark.angle) + dz * Math.cos(mark.angle);
  const beside = dx * Math.cos(mark.angle) - dz * Math.sin(mark.angle);
  return Math.abs(ahead) <= mark.sz && Math.abs(beside) <= mark.sx;
}

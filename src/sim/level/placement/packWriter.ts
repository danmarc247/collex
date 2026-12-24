import type { SpeciesSpec, TilesetEcology } from '../../enemies/ecology';
import { hexToWorld } from '../../hex';
import { round2 } from '../../math/rounding';
import type { Rng } from '../../rng';
import type { LevelBuilder } from '../builder';
import { type PackRole, TEMPLATES, type TemplateId } from '../placementTuning';
import { blockWorldSeed, stampHalo } from './grid';
import { createPackCellSelector } from './packCells';
import { packRadius, roleSpecies, swarmCap } from './packs';

/** Order in which roles take cells: lowest walk distance from the start first. */
const ROLE_ORDER: Record<PackRole, number> = { front: 0, heavy: 1, swarm: 2, runner: 3, ranged: 4, elite: 5 };

export interface Member {
  role: PackRole;
  species: SpeciesSpec;
  elite: boolean;
}

function orderMembers(a: Member, b: Member): number {
  if (a.elite !== b.elite) return a.elite ? -1 : 1;
  return a.elite ? 0 : ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
}

interface PackPlacement {
  b: LevelBuilder;
  eco: TilesetEcology;
  rng: Rng;
  step: number;
  reach: Int32Array;
  taken: Uint8Array;
  halo: Int32Array;
  seedBlocked: Uint8Array;
  packsIn: Int32Array;
  firstPack?: number;
  /** Area supplementation enforces the grid-space spacing rule as well as world-space spacing. */
  blockGridSeed?: (mask: Uint8Array, w: number, h: number, x: number, z: number) => void;
}

export function createPackWriter({
  b,
  eco,
  rng,
  step,
  reach,
  taken,
  halo,
  seedBlocked,
  packsIn,
  firstPack = 0,
  blockGridSeed,
}: PackPlacement) {
  const { w, h } = b;
  const sw = { x: 0, z: 0 };
  const select = createPackCellSelector();
  let pack = firstPack;
  /** Puts a pack around a seed cell: elite on the seed, front toward the start, ranged behind. */
  const put = (
    roomId: number,
    cells: [number, number][],
    members: Member[],
    seed: [number, number],
    radius = packRadius(members.length),
  ) => {
    const [cx, cy] = seed;
    const near = select(cells, cx, cy, radius, members.length);
    if (!members.length || near.length < members.length) return 0;
    // Stable ordering keeps authored elite order and breaks role ties by template order.
    const final = members.slice().sort(orderMembers);
    let elites = 0;
    while (final[elites]?.elite) elites++;
    const slots = near.slice(0, elites);
    slots.push(
      ...near
        .slice(elites)
        .sort((a, b) => (reach[a[1] * w + a[0]] as number) - (reach[b[1] * w + b[0]] as number)),
    );
    const tag = pack + 1;
    for (let j = 0; j < final.length; j++) {
      const m = final[j] as Member;
      const [x, y] = slots[j] as [number, number];
      taken[y * w + x] = 1;
      b.spawns.push({
        kind: m.species.baseKind,
        species: m.species.id,
        x: round2(x + 0.5 + rng.range(-0.2, 0.2)),
        z: round2(y + 0.5 + rng.range(-0.2, 0.2)),
        pack,
        room: roomId,
        elite: m.elite,
      });
      stampHalo(halo, w, h, x, y, tag);
    }
    hexToWorld(cx, cy, sw);
    blockWorldSeed(seedBlocked, w, h, cx, cy, sw.x, sw.z);
    if (roomId >= 0 && roomId < packsIn.length) packsIn[roomId] = (packsIn[roomId] as number) + 1;
    blockGridSeed?.(seedBlocked, w, h, cx + 0.5, cy + 0.5);
    pack++;
    return final.length;
  };

  const compose = (id: TemplateId, extra: number, capSize?: number): Member[] => {
    const out: Member[] = [];
    const tmpl = TEMPLATES[id];
    const first = tmpl.findIndex(([role]) => role !== 'elite');
    for (let k = 0; k < tmpl.length; k++) {
      const [role, min, max] = tmpl[k] as readonly [PackRole, number, number];
      const pool = roleSpecies(eco, role);
      if (pool.length === 0) continue;
      const species = rng.pick(pool);
      let count: number;
      if (role === 'swarm') {
        const hi = Math.min(swarmCap(step), capSize ?? swarmCap(step));
        count =
          capSize !== undefined
            ? Math.max(1, Math.min(hi, capSize))
            : Math.min(hi, rng.int(species.packMin, species.packMax));
      } else {
        count = rng.int(min, max) + (k === first ? extra : 0);
      }
      for (let j = 0; j < count; j++) out.push({ role, species, elite: role === 'elite' });
    }
    return out;
  };

  return {
    put,
    compose,
    get nextTag() {
      return pack + 1;
    },
  };
}

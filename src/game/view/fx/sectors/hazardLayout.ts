/**
 * Where the hardware of a floor hazard stands. Worked out once per level from the floor plan, because
 * a circle may reach into a wall: nothing is placed where nobody can walk.
 */
import { lineOfSight, walkable } from '../../../../sim/nav';
import type { Sim } from '../../../../sim/sim';
import type { SimInternal } from '../../../../sim/systems/internal';
import {
  LATE_HAZARD_TUNING,
  type LateHazard,
  type LateZoneHazards,
} from '../../../../sim/systems/lateZoneHazards';

export interface Spot {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}
export interface Ray {
  readonly yaw: number;
  readonly length: number;
}
export interface HazardLayout {
  /** Housings on the edge, in the order their lamps light up. */
  readonly rim: readonly Spot[];
  /** Plates of 1 m inside the circle; only a drafting grid has them. */
  readonly plates: readonly Spot[];
  /** How far the light of the centre reaches; only a glare lamp has them. */
  readonly rays: readonly Ray[];
}

const RAYS = 24;
const RAY_STEP = 0.25;

/** Reads the layout of every hazard, again only when the level or its hazards change. */
export class HazardLayouts {
  private readonly known = new WeakMap<Sim['level'], Map<string, HazardLayout>>();

  constructor(private readonly lamps: number) {}

  of(sim: Sim, zone: Pick<LateZoneHazards, 'spec'>, h: LateHazard): HazardLayout {
    // A new snapshot can replace the hazard every tick. Its position and footprint stay fixed.
    let cache = this.known.get(sim.level);
    if (!cache) {
      cache = new Map();
      this.known.set(sim.level, cache);
    }
    const key = `${zone.spec.kind}:${zone.spec.radius}:${h.x}:${h.z}`;
    const known = cache.get(key);
    if (known) return known;
    const { spec } = zone;
    const { nav } = sim as SimInternal;
    const free = (x: number, z: number) => walkable(nav, x, z);
    const layout: HazardLayout = {
      rim: Array.from({ length: this.lamps }, (_, i) => {
        const yaw = Math.PI - (i * Math.PI * 2) / this.lamps;
        return { x: h.x + Math.sin(yaw) * spec.radius, z: h.z + Math.cos(yaw) * spec.radius, yaw };
      }).filter((s) => free(s.x, s.z)),
      plates: spec.kind === 'drafting_grid' ? plates(h, spec.radius).filter((s) => free(s.x, s.z)) : [],
      rays: spec.kind === 'glare_flash' ? rays(sim, h, spec.radius) : [],
    };
    cache.set(key, layout);
    return layout;
  }
}

/** Four plates per square of the grid, so the edge of the circle is followed closely. */
function plates(h: LateHazard, radius: number): Spot[] {
  const side = LATE_HAZARD_TUNING.gridSquare / 2;
  const n = Math.ceil(radius / side);
  const list: Spot[] = [];
  for (let i = -n; i < n; i++)
    for (let j = -n; j < n; j++) {
      const x = (i + 0.5) * side;
      const z = (j + 0.5) * side;
      if (Math.hypot(x, z) <= radius) list.push({ x: h.x + x, z: h.z + z, yaw: 0 });
    }
  return list;
}

function rays(sim: Sim, h: LateHazard, radius: number): Ray[] {
  const { nav, level } = sim as SimInternal;
  return Array.from({ length: RAYS }, (_, i) => {
    const yaw = (i * Math.PI * 2) / RAYS;
    let length = 0;
    while (length + RAY_STEP <= radius) {
      const next = length + RAY_STEP;
      if (!lineOfSight(nav, level, h.x, h.z, h.x + Math.sin(yaw) * next, h.z + Math.cos(yaw) * next)) break;
      length = next;
    }
    return { yaw, length };
  }).filter((r) => r.length > 0.9);
}

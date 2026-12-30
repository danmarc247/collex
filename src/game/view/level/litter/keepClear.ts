/** Everything on a floor the player uses or must avoid. Litter stays `CLEARANCE` metres outside these discs. */

import { PROLOGUE_ZONE_ID, prologueDropPoint } from '../../../../sim/level';
import { observeWorld } from '../../../../sim/observations';
import {
  buildWorldFloorHazardsState,
  createPrismStateForLevel,
  isGalleryZoneId,
  LATE_HAZARDS,
  levelHasFloorHazards,
  placeLateHazards,
  resolveLevelTilesetId,
  triptychPositionsForLevel,
} from '../../../../sim/systems';
import type { Sim } from '../../../../sim/world/sim';
import type { Disc, Spot } from './ground';

/** Half the size of what stands there, in metres. */
const GATE = 1.4;
const STATION = 0.7;
const DROP = 0.5;
const JET = 0.5;
const WIRE = 0.25;
const CONTAINER = 0.4;
const EMITTER = 0.5;

function line(from: Spot, to: Spot, radius: number): Disc[] {
  const n = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.5));
  return Array.from({ length: n + 1 }, (_, i) => ({
    x: from.x + ((to.x - from.x) * i) / n,
    z: from.z + ((to.z - from.z) * i) / n,
    radius,
  }));
}

/** Jets, tripwires, canisters and coolant of Sector II and later. They depend on level and seed only. */
function floorHazards(sim: Sim, scene: string): Disc[] {
  const tileset = resolveLevelTilesetId(scene, sim.level);
  if (!tileset || !levelHasFloorHazards(sim.level, scene, tileset)) return [];
  const traps = buildWorldFloorHazardsState(sim.level, scene, tileset);
  return [
    ...traps.pressureVents.flatMap((v) =>
      line(v, { x: v.x + v.dirX * v.range, z: v.z + v.dirZ * v.range }, JET),
    ),
    ...traps.arcPylons.flatMap((p) => line({ x: p.ax, z: p.az }, { x: p.bx, z: p.bz }, WIRE)),
    ...traps.slagCanisters.map(({ x, z }) => ({ x, z, radius: CONTAINER })),
    ...traps.coolantConduits.map(({ x, z }) => ({ x, z, radius: CONTAINER })),
  ];
}

/** Pools and vents of the Foundry, circles of the late Zones, monoliths and prisms of the gallery. */
function zoneHazards(sim: Sim): Disc[] {
  const { level } = sim;
  const out: Disc[] = [];
  if (sim.act2Hazards && level.theme === 'foundry') {
    const { pools, vents, landmarks } = sim.act2Hazards;
    for (const p of pools) out.push({ x: p.x, z: p.z, radius: p.baseRadius });
    for (const { spec } of vents) out.push({ x: spec.x, z: spec.z, radius: spec.radius });
    for (const m of landmarks) out.push({ x: m.x, z: m.z, radius: STATION });
  }
  const late = LATE_HAZARDS[level.tilesetId ?? ''];
  if (late)
    for (const { x, z } of placeLateHazards(sim, late.radius)) out.push({ x, z, radius: late.radius });
  if (isGalleryZoneId(level.tilesetId)) {
    if (level.tilesetId === 'triptych_monolith')
      for (const [x, z] of Object.values(triptychPositionsForLevel(level)))
        out.push({ x, z, radius: STATION });
    if (level.tilesetId === 'polarized_prism') {
      const { emitters, prisms } = createPrismStateForLevel(level);
      for (const e of emitters) out.push({ x: e.origin.x, z: e.origin.z, radius: EMITTER });
      for (const p of prisms) out.push({ x: p.position.x, z: p.position.z, radius: p.radius });
    }
  }
  return out;
}

export function keepClear(sim: Sim): Disc[] {
  const { level } = sim;
  const scene = observeWorld(sim).run?.scene ?? level.theme;
  return [
    { ...level.start, radius: DROP },
    { ...level.exit, radius: GATE },
    ...level.stations.map(({ kind, x, z }) => ({ x, z, radius: kind === 'exit' ? GATE : STATION })),
    ...(level.obstacles ?? []),
    // A store, an offer or a side room pays out where it stands.
    ...(level.point ? [{ x: level.point.x, z: level.point.z, radius: DROP }] : []),
    ...(level.zoneId === PROLOGUE_ZONE_ID ? [{ ...prologueDropPoint(), radius: DROP }] : []),
    ...floorHazards(sim, scene),
    ...zoneHazards(sim),
  ];
}

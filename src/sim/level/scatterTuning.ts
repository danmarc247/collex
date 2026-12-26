import type { Prop, Room } from './schema';

// Decoration stream order: cameras, then wall banks, screens, islands and loose spots
// per room in id order, then red barrels. Planning and trimming consume no draws.
export const SCATTER = {
  corroded_noir: { wallDensity: 0.34, islandCells: 40, looseChance: 0.55, solidShareCap: 0.25 },
  subdeck_media: { wallDensity: 0.3, islandCells: 45, looseChance: 0.45, solidShareCap: 0.24 },
  cyanotype_vault: { wallDensity: 0.2, islandCells: 55, looseChance: 0.3, solidShareCap: 0.2 },
  sodium_lightbox: { wallDensity: 0.24, islandCells: 50, looseChance: 0.3, solidShareCap: 0.22 },
  ferrofluid_forge: { wallDensity: 0.36, islandCells: 38, looseChance: 0.5, solidShareCap: 0.26 },
  amber_dew: { wallDensity: 0.26, islandCells: 48, looseChance: 0.35, solidShareCap: 0.22 },
  bloom_gallery: { wallDensity: 0.12, islandCells: 80, looseChance: 0.1, solidShareCap: 0.12 },
  triptych_monolith: { wallDensity: 0.08, islandCells: 90, looseChance: 0.05, solidShareCap: 0.1 },
  polarized_prism: { wallDensity: 0.14, islandCells: 70, looseChance: 0.15, solidShareCap: 0.14 },
  white_void: { wallDensity: 0.05, islandCells: 180, looseChance: 0.04, solidShareCap: 0.1 },
  schematic_vellum: { wallDensity: 0.14, islandCells: 75, looseChance: 0.1, solidShareCap: 0.12 },
  frost_monolith: { wallDensity: 0.14, islandCells: 70, looseChance: 0.12, solidShareCap: 0.14 },
  splintered_web: { wallDensity: 0.12, islandCells: 80, looseChance: 0.1, solidShareCap: 0.12 },
  astrolabe_abyss: { wallDensity: 0.1, islandCells: 85, looseChance: 0.08, solidShareCap: 0.1 },
  synaptic_cortex: { wallDensity: 0.16, islandCells: 65, looseChance: 0.18, solidShareCap: 0.16 },
  wet_room_finale: { wallDensity: 0.06, islandCells: 95, looseChance: 0.04, solidShareCap: 0.08 },
} as const;
const WALL_SCALE: Record<Room['kind'], number> = {
  start: 0.25,
  corridor: 0.15,
  combat: 1,
  elite: 0.5,
  boss: 0.35,
  exit: 0.4,
  vendor: 0.7,
  anchor: 0,
};

/** Count eligible floor and wall cells before placing anything in a generated room. */
export function roomTargets(
  row: (typeof SCATTER)[keyof typeof SCATTER],
  kind: Room['kind'],
  floor: number,
  wall: number,
) {
  return {
    walls: Math.round(wall * row.wallDensity * WALL_SCALE[kind]),
    islands: floor < 80 ? 0 : Math.floor(floor / row.islandCells),
    looseSpots: Math.floor(floor / 30),
    looseChance: row.looseChance,
    solidLimit: Math.floor(floor * row.solidShareCap),
  };
}

export function propLimit(floor: number) {
  return Math.min(1200, Math.floor((floor * 12) / 100));
}

export interface Candidate {
  group: 'loose' | 'island' | 'wall';
  prop: Prop;
}

/** Select by priority, retaining the original order of surviving prop indices. */
export function trimProps(candidates: readonly Candidate[], floor: number): Prop[] {
  const limit = propLimit(floor);
  const ranks = { wall: 1, island: 2, loose: 3 };
  const priority = candidates.map(({ group, prop }) =>
    ['camera_post', 'telescreen', 'barrel_red'].includes(prop.kind) ? 0 : ranks[group],
  );
  const keep = new Set<number>();
  for (let rank = 0; rank <= 3 && keep.size < limit; rank++) {
    for (let i = 0; i < priority.length && keep.size < limit; i++) if (priority[i] === rank) keep.add(i);
  }
  return candidates.filter((_, i) => keep.has(i)).map((c) => c.prop);
}

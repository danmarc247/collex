/**
 * Which boss model belongs to which Sector and Zone, and how large it is drawn. Plain data without
 * the model loader, so the HUD may use it too.
 */
import { SECTORS, type SectorIndex, type TilesetId } from '../level/tilesets';
import { BOSS_SIZE } from './tuning';

export type BossArchetypeId =
  | 'boss_01_ochre_sovereign'
  | 'boss_02_cobalt_leviathan'
  | 'boss_03_chrome_dreadnought'
  | 'boss_04_ink_colossus'
  | 'boss_05_masked_wraith'
  | 'boss_06_pale_sovereign';

export interface BossModelSpec {
  readonly id: BossArchetypeId;
  /** Exact repository-relative GLB path (`public/assets/bosses/*.glb`). */
  readonly glbPath: `public/assets/bosses/${BossArchetypeId}.glb`;
  /** Display title (100% hard sci-fi). */
  readonly title: string;
  /** Target vertical height in metres (`2.65–3.2`). */
  readonly targetHeight: number;
  /** Accent color hex integer from `DESIGN.md` (`colors.accent`). */
  readonly accentColor: number;
  /** Brightness of the light along its outline (./bossShading.ts). Weak on white floors. */
  readonly edge: number;
  /** What it stands on. On white floors a dark metal body is easier to see. */
  readonly floor: 'dark' | 'white';
  /** It has maps of its own in `public/assets/bosses/maps/` (./skin/maps.ts). */
  readonly textured?: true;
  /** Its whole paint is in maps (./bossMaps.ts), the corners carry none. */
  readonly painted?: true;
}

const ARCHETYPE_SPECS: Record<BossArchetypeId, BossModelSpec> = {
  boss_01_ochre_sovereign: {
    id: 'boss_01_ochre_sovereign',
    glbPath: 'public/assets/bosses/boss_01_ochre_sovereign.glb',
    title: 'OCHRE SOVEREIGN',
    targetHeight: 2.75,
    accentColor: 0xc8a258,
    edge: 1,
    floor: 'dark',
    textured: true,
  },
  boss_02_cobalt_leviathan: {
    id: 'boss_02_cobalt_leviathan',
    glbPath: 'public/assets/bosses/boss_02_cobalt_leviathan.glb',
    title: 'COBALT LEVIATHAN',
    targetHeight: 2.85,
    accentColor: 0x18e0d0,
    edge: 1,
    floor: 'dark',
    textured: true,
  },
  boss_03_chrome_dreadnought: {
    id: 'boss_03_chrome_dreadnought',
    glbPath: 'public/assets/bosses/boss_03_chrome_dreadnought.glb',
    title: 'CHROME DREADNOUGHT',
    targetHeight: 3.05,
    accentColor: 0xff2442,
    edge: 1,
    floor: 'dark',
    textured: true,
  },
  boss_04_ink_colossus: {
    id: 'boss_04_ink_colossus',
    glbPath: 'public/assets/bosses/boss_04_ink_colossus.glb',
    title: 'INK COLOSSUS',
    targetHeight: 2.95,
    accentColor: 0xb088ff,
    edge: 0.35,
    floor: 'white',
    painted: true,
  },
  boss_05_masked_wraith: {
    id: 'boss_05_masked_wraith',
    glbPath: 'public/assets/bosses/boss_05_masked_wraith.glb',
    title: 'MASKED WRAITH',
    targetHeight: 2.8,
    accentColor: 0xffb347,
    edge: 1,
    floor: 'dark',
    painted: true,
  },
  boss_06_pale_sovereign: {
    id: 'boss_06_pale_sovereign',
    glbPath: 'public/assets/bosses/boss_06_pale_sovereign.glb',
    title: 'PALE SOVEREIGN',
    targetHeight: 3.2,
    accentColor: 0xd4f4ff,
    edge: 1,
    floor: 'dark',
  },
};

const BY_SECTOR: Record<SectorIndex, BossModelSpec> = {
  0: ARCHETYPE_SPECS.boss_01_ochre_sovereign,
  1: ARCHETYPE_SPECS.boss_01_ochre_sovereign,
  2: ARCHETYPE_SPECS.boss_02_cobalt_leviathan,
  3: ARCHETYPE_SPECS.boss_03_chrome_dreadnought,
  4: ARCHETYPE_SPECS.boss_04_ink_colossus,
  5: ARCHETYPE_SPECS.boss_05_masked_wraith,
};

function buildTilesetBossMap(): Record<TilesetId, BossModelSpec> {
  const map = {} as Record<TilesetId, BossModelSpec>;
  for (const group of SECTORS) {
    const spec = BY_SECTOR[group.sector];
    map[group.hub] = spec;
    for (const zone of group.zones) {
      map[zone] = spec;
    }
    if (group.finale) {
      map[group.finale] = ARCHETYPE_SPECS.boss_06_pale_sovereign;
    }
  }
  return map;
}

/**
 * Registry mapping every `SectorIndex` (`0..5`) and all 21 `TilesetId`s
 * (including `wet_room_finale` -> `boss_06_pale_sovereign`) to its boss GLB spec.
 */
export const BOSS_MODELS: Readonly<Record<SectorIndex | TilesetId, BossModelSpec>> = {
  ...BY_SECTOR,
  ...buildTilesetBossMap(),
};

/** Pure selector returning the boss GLB spec for any regional tileset. */
export function bossSpecForTileset(tilesetId: TilesetId): BossModelSpec {
  return BOSS_MODELS[tilesetId] ?? BY_SECTOR[1];
}

/** Pure selector returning the boss GLB spec for a sector index. */
export function bossSpecForSector(sector: SectorIndex): BossModelSpec {
  return BY_SECTOR[sector] ?? BY_SECTOR[1];
}

/** Height in metres at which a boss is drawn. The guard of a floor is an elite, the boss of a Zone is not. */
export function drawnBossHeight(spec: BossModelSpec, elite: boolean): number {
  return spec.targetHeight * (elite ? BOSS_SIZE.floor : BOSS_SIZE.zone);
}

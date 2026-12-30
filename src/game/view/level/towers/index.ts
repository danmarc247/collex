/** Towers around a Zone and bars of light to its gate, from one table (openspec: monolith-scale). */
import type * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import type { LevelLight } from '../../../../shared/worldVocab';
import type { Sim } from '../../../../sim/world/sim';
import { ZONE_PALETTES } from '../harmony/zonePalettes';
import { keepClear } from '../litter/keepClear';
import type { TilesetId } from '../tilesets';
import type { LevelUniforms } from '../uniforms';
import { createBars } from './barsView';
import { barLamps, placeBars } from './lightBars';
import { createTowers, loadTowerParts, type TowersPart } from './towersView';
import { TOWER_ROWS } from './towerTable';

export interface Monoliths {
  /** The bars as lamps: for glow pools and reflections, not for real lights. */
  readonly lamps: readonly LevelLight[];
  /** Loads the parts and adds the towers. `maps` is the concrete of the walls. */
  prepare(maps: Pick<SurfaceMaps, 'color' | 'tile'>): Promise<void>;
  update(eye: THREE.Vector3, focus: { readonly x: number; readonly z: number }): void;
  dispose(): void;
}

/** `detail` is off on the two lowest picture levels: they have neither towers nor bars. */
export function createMonoliths(
  group: THREE.Group,
  sim: Sim,
  tileset: TilesetId,
  uniforms: Pick<LevelUniforms, 'focus'>,
  detail: boolean,
): Monoliths {
  const row = detail ? TOWER_ROWS[tileset] : undefined;
  const palette = ZONE_PALETTES[tileset];
  const places = row ? placeBars(sim.level, row, keepClear(sim)) : [];
  const bars = row?.bars ? createBars(places, row.bars, palette) : null;
  if (bars) group.add(bars.mesh);
  let towers: TowersPart | null = null;
  let disposed = false;
  return {
    lamps: row ? barLamps(places, row, palette) : [],
    async prepare(maps) {
      if (!row) return;
      // Towers are scenery: a Zone whose file cannot be loaded starts without them.
      const parts = await loadTowerParts().catch((error: unknown) => {
        console.warn(`Towers are unavailable: ${String(error)}`);
        return null;
      });
      if (disposed || !parts) return;
      towers = createTowers(sim.level, tileset, parts, uniforms, maps);
      if (towers) group.add(towers.mesh);
    },
    update: (eye, focus) => towers?.update(eye, focus),
    dispose() {
      disposed = true;
      bars?.dispose();
      towers?.dispose();
    },
  };
}

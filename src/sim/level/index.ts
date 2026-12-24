import type { SceneId } from '../actions';
import { deriveSeed, hashString } from '../rng';
import { generateSector, LevelGenError } from './generate';
import { buildHub } from './hub';
import { buildReference } from './reference';
import type { Level } from './schema';
import { Tile } from './schema';
import type { SectorTheme } from './tuning';
import { MAX_ATTEMPTS } from './tuning';
import { validateLevel } from './validate';

export { createSimplexNoise2D, generateSector, LevelGenError } from './generate';
export { HUB_DEFS, hubDefForDepth } from './hubs';
export { placeName } from './place';
export { openingHostiles } from './pointsOfInterest';
export { roomAt, roomInMetres } from './rooms';
export { levelRoute } from './route';
export * from './schema';
export { PLACE_NAMES } from './tuning';
export { validateLevel } from './validate';

/**
 * Builds the level of a scene. Hub and reference are hand-built (seed kept, layout fixed).
 * Sectors are generated; an attempt that fails validation is replaced by one with a derived
 * seed (stored in `level.seed`), and after 20 failed attempts this throws.
 */
export function buildLevel(scene: SceneId, seed: number, depth: number, ecologyId?: string): Level {
  if (scene === 'hub') return buildHub(seed, depth);
  if (scene === 'reference') return buildReference(seed);
  if (!ecologyId) return buildSector(scene, seed, depth);
  return buildSector(scene, seed, depth, (t, s, d) => generateSector(t, s, d, undefined, ecologyId));
}

/** Sector with retries; `attempt` is exposed for tests (a generator that always fails). */
export function buildSector(
  theme: SectorTheme,
  seed: number,
  depth: number,
  attempt: (theme: SectorTheme, seed: number, depth: number) => Level = generateSector,
): Level {
  const problems: string[] = [];
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const s = i === 0 ? seed | 0 : deriveSeed(seed, `retry:${i}`);
    try {
      const level = attempt(theme, s, depth);
      const v = validateLevel(level);
      if (v.ok) return level;
      problems.push(`#${i}: ${v.errors[0] ?? 'invalid'}`);
    } catch (e) {
      if (!(e instanceof LevelGenError)) throw e;
      problems.push(`#${i}: ${e.message}`);
    }
  }
  throw new Error(
    `level generation failed after ${MAX_ATTEMPTS} attempts (${theme}, seed ${seed}, depth ${depth}): ${problems.slice(-3).join('; ')}`,
  );
}

/** FNV-1a of the level JSON, 8 hex digits. */
export function hashLevel(level: Level): string {
  return hashString(JSON.stringify(level)).toString(16).padStart(8, '0');
}

export function isFloor(level: Level, cx: number, cy: number): boolean {
  if (cx < 0 || cy < 0 || cx >= level.w || cy >= level.h) return false;
  return level.tiles[cy * level.w + cx] === Tile.FLOOR;
}

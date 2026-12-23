/** The first stretch of the game: no heavy enemy and no elite before the character has found any gear. */

import { TILESET_ECOLOGIES } from '../enemies/ecology';
import { speciesById } from '../enemies/tilesets';
import { CALM_OPENING } from '../tuning';
import type { Level, Spawn } from './schema';

const ordinary = TILESET_ECOLOGIES[CALM_OPENING.zoneId]?.core.find((s) => s.baseKind === 'standin');

function calm(spawn: Spawn): Spawn {
  const kind = spawn.species ? speciesById(spawn.species)?.baseKind : spawn.kind;
  if (!spawn.elite && kind !== 'enforcer') return spawn;
  return { ...spawn, kind: 'standin', species: ordinary?.id, elite: false };
}

/** Swaps the kind only: every enemy keeps its place and its pack. */
export function calmOpening(level: Level, zoneId: string, floor: number): Level {
  if (zoneId !== CALM_OPENING.zoneId || floor !== CALM_OPENING.floor) return level;
  const { x, z } = level.start;
  const isNear = (s: Spawn) => Math.hypot(s.x - x, s.z - z) < CALM_OPENING.radius;
  return { ...level, spawns: level.spawns.map((s) => (isNear(s) ? calm(s) : s)) };
}

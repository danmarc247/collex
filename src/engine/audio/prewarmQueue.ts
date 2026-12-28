import type { Theme } from '../../shared/worldVocab';
import { SECTOR1_BOSS_SOUNDS } from './sector1BossSounds';
import { SECTOR1_ENEMY_SOUNDS } from './sector1EnemySounds';
import { SECTOR2_SOUNDS } from './sector2SoundSets';
import { SECTOR3_SOUNDS } from './sector3SoundSets';
import { SECTOR4_SOUNDS } from './sector4SoundSets';
import { SECTOR5_SOUNDS } from './sector5SoundSets';
import * as S from './sounds';
import { FINALE_SILENCE_SOUNDS } from './sounds/finaleSilence';

const SOUND_SECTOR = new Map<string, number>();
for (const [sec, tables] of [
  [1, [SECTOR1_ENEMY_SOUNDS, SECTOR1_BOSS_SOUNDS]],
  [2, [SECTOR2_SOUNDS]],
  [3, [SECTOR3_SOUNDS]],
  [4, [SECTOR4_SOUNDS]],
  [5, [SECTOR5_SOUNDS, FINALE_SILENCE_SOUNDS]],
] as const) {
  for (const tbl of tables) for (const k of Object.keys(tbl)) SOUND_SECTOR.set(k, sec);
}

const SECTOR_PLACES: readonly (readonly string[])[] = [
  ['projection_sanctuary', 'corroded_noir', 'subdeck_media', 'cyanotype_vault'],
  ['hub_foundry', 'sodium_lightbox', 'ferrofluid_forge', 'amber_dew'],
  ['hub_gallery', 'bloom_gallery', 'triptych_monolith', 'polarized_prism'],
  ['hub_bleach', 'white_void', 'schematic_vellum', 'frost_monolith'],
  ['hub_collapse', 'splintered_web', 'astrolabe_abyss', 'synaptic_cortex', 'wet_room_finale'],
];

const FIRST_COMBAT_PRIORITY = new Set([
  'swing',
  'hit',
  'hit_crit',
  'splat',
  'explosion',
  'death_standin',
  'death_runner',
  'death_drone',
  'death_enforcer',
  'death_heretic',
  'death_boss',
  'drop_low',
  'drop_high',
  'pickup_scrip',
  'pickup_item',
  'dodge',
  'hurt',
  'stim',
]);

export function sectorFor(theme: Theme, depth: number, place?: string): number {
  const idx = place ? SECTOR_PLACES.findIndex((p) => p.includes(place)) : -1;
  if (idx >= 0) return idx + 1;
  return theme === 'hub' ? Math.min(5, Math.max(1, depth + 1)) : theme === 'foundry' ? 2 : 1;
}

/**
 * Builds the lazy synthesis prewarm queue for a sector. `warmBuffers()` pops from the tail,
 * so placing core first-combat cues at the end ensures they synthesize before ambient or rare cues.
 */
export function buildPrewarmQueue(sector: number, cached?: ReadonlyMap<string, AudioBuffer>): string[] {
  const rest: string[] = [];
  const priority: string[] = [];
  for (const name of Object.keys(S.SOUNDS)) {
    if (cached?.has(name)) continue;
    const s = SOUND_SECTOR.get(name) ?? (name[0] === 's' && name[2] === '_' ? Number(name[1]) : undefined);
    if (s === undefined || Number.isNaN(s) || s === sector) {
      if (FIRST_COMBAT_PRIORITY.has(name)) priority.push(name);
      else rest.push(name);
    }
  }
  for (let i = priority.length - 1; i >= 0; i--) rest.push(priority[i] as string);
  return rest;
}

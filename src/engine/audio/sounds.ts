/**
 * One-shot sound table: pure data and pure functions, importable in Node tests.
 * Each sound is rendered once into a buffer (zzfx layers plus filtered-noise layers), peak
 * normalized, and played at `gain` relative to the reference sound `hit` (gain 1).
 */

import type { SectorSoundDef as SoundDef, ZzfxSpecPart as ZzfxSpec } from './soundSetKit';
import { SET_EVENT_SOUNDS, SET_SOUNDS } from './soundSets';
import { COMBAT_SOUNDS } from './sounds/combat';
import { ENTRANCE_SOUNDS } from './sounds/entrances';
import { FINALE_SILENCE_EVENT_SOUNDS, FINALE_SILENCE_SOUNDS } from './sounds/finaleSilence';
import { LANDING_SOUNDS } from './sounds/landing';
import { LOOT_SOUNDS } from './sounds/loot';
import { MOVEMENT_SOUNDS } from './sounds/movement';
import { type AudioRoutingEvent, eventKeys } from './sounds/routing';
import { SERVICES_SOUNDS } from './sounds/services';
import { SIGNAL_SOUNDS } from './sounds/signal';
import { STORY_SFX_SOUNDS } from './sounds/storySfx';
import { WORLD_SOUNDS } from './sounds/world';
import { UI_SOUND_DEFS } from './uiSounds';

export type {
  NoiseSpecPart as NoiseSpec,
  SectorSoundDef as SoundDef,
  SoundLayerPart as SoundLayer,
  ZzfxSpecPart as ZzfxSpec,
} from './soundSetKit';
export { LIGHT_HUMS, type LightHum, lightIsHeard } from './sounds/lights';
export {
  type AudioRoutingEvent,
  eventKeys,
  eventPosition,
  type FurnitureMaterial,
  furnitureMaterial,
  pitchFor,
  propMaterial,
  TENSION_SOUNDS,
  type TensionCue,
  tensionCueForTransition,
  throwFor,
  weaponClassOf,
} from './sounds/routing';
export { STORY_SFX, type StoryMood } from './sounds/storySfx';

/** zzfx 1.4.0 parameter order. Randomness is always 0: pitch variation is applied at playback. */
export function zzfxArray(s: ZzfxSpec): number[] {
  return [
    s.volume ?? 1,
    0,
    s.freq ?? 220,
    s.attack ?? 0,
    s.sustain ?? 0,
    s.release ?? 0.1,
    s.shape ?? 0,
    s.shapeCurve ?? 1,
    s.slide ?? 0,
    s.deltaSlide ?? 0,
    s.pitchJump ?? 0,
    s.pitchJumpTime ?? 0,
    s.repeatTime ?? 0,
    s.noise ?? 0,
    s.modulation ?? 0,
    s.bitCrush ?? 0,
    s.delay ?? 0,
    s.sustainVolume ?? 1,
    s.decay ?? 0,
    s.tremolo ?? 0,
    s.filter ?? 0,
  ];
}

export const SOUNDS: Record<string, SoundDef> = {
  ...COMBAT_SOUNDS,
  swing_megaphone: COMBAT_SOUNDS.swing_proptool,
  swing_floodlight: COMBAT_SOUNDS.swing_proptool,
  stagger: COMBAT_SOUNDS.hit,
  ...Object.fromEntries(
    ['armour', 'shield', 'flesh'].flatMap((surface) =>
      ['light', 'heavy', 'crit'].map((weight) => [
        `hit_${surface}_${weight}`,
        weight === 'crit' ? COMBAT_SOUNDS.hit_crit : COMBAT_SOUNDS.hit,
      ]),
    ),
  ),
  ...MOVEMENT_SOUNDS,
  ...LANDING_SOUNDS,
  ...LOOT_SOUNDS,
  ...Object.fromEntries(
    ([1, 2, 3, 4, 5, 6] as const).flatMap((tier) =>
      (tier === 6 ? ['artifact'] : ['weapon', 'armor']).map((kind) => [
        `drop_${kind}_${tier}`,
        LOOT_SOUNDS[`drop_t${tier}`],
      ]),
    ),
  ),
  ...SERVICES_SOUNDS,
  ...WORLD_SOUNDS,
  ...FINALE_SILENCE_SOUNDS,
  ...ENTRANCE_SOUNDS,
  ...SIGNAL_SOUNDS,
  ...STORY_SFX_SOUNDS,
  ...UI_SOUND_DEFS,
  ...SET_SOUNDS,
};

/**
 * SimEvent type (optionally with a variant suffix) to sound name. An array lists alternatives;
 * one is chosen per play. `eventKeys` gives the lookup order, most specific first.
 */
export const EVENT_SOUNDS: Record<string, string | string[]> = {
  level: 'level',
  swing: 'swing',
  'swing:halberd': 'swing_halberd',
  'swing:baton': 'swing_baton',
  'swing:proptool': 'swing_proptool',
  shot: 'shot',
  'shot:shotgun': 'shot_shotgun',
  'shot:rifle': 'shot_rifle',
  telegraph: 'telegraph',
  'telegraph:standin': 'telegraph_standin',
  'telegraph:drone': 'telegraph_drone',
  'telegraph:enforcer': 'telegraph_enforcer',
  'telegraph:heretic': 'telegraph_heretic',
  'telegraph:runner': 'telegraph_runner',
  'telegraph:understudy': 'telegraph_understudy',
  hit: 'hit',
  'hit:crit': 'hit_crit',
  'hit:player': 'hit_player',
  death: 'death',
  'death:standin': 'death_standin',
  'death:drone': 'death_drone',
  'death:enforcer': 'death_enforcer',
  'death:heretic': 'death_heretic',
  'death:runner': 'death_runner',
  'death:understudy': 'death_understudy',
  playerDeath: 'playerDeath',
  dodge: 'dodge',
  step: 'step_concrete',
  'step:asphalt': 'step_asphalt',
  'step:asphalt:wet': 'step_wet',
  'step:concrete': 'step_concrete',
  'step:concrete:wet': 'step_wet',
  'step:grate': 'step_grate',
  'step:linoleum': 'step_linoleum',
  'step:flooded': 'step_flooded',
  'step:plywood': 'step_plywood',
  splat: 'splat',
  foam: 'foam',
  wake: 'wake',
  drop: 'drop_t1',
  'drop:t1': 'drop_t1',
  'drop:t2': 'drop_t2',
  'drop:t3': 'drop_t3',
  'drop:t4': 'drop_t4',
  'drop:t5': 'drop_t5',
  'drop:t6': 'drop_t6',
  'drop:scrip': 'drop_scrip',
  'drop:stim': 'drop_stim',
  'drop:tape': 'drop_tape',
  'drop:redaction': 'drop_redaction',
  'drop:augment': 'drop_augment',
  pickup: 'pickup_item',
  'pickup:scrip': 'pickup_scrip',
  'pickup:item': 'pickup_item',
  'pickup:prop': 'pickup_prop',
  'pickup:stim': 'pickup_stim',
  'pickup:tape': 'pickup_tape',
  'pickup:redaction': 'pickup_redaction',
  propBreak: 'propBreak_wood',
  'propBreak:wood': 'propBreak_wood',
  'propBreak:metal': 'propBreak_barrel',
  'propBreak:electronic': 'propBreak_electronic',
  'propBreak:glass': 'furniture_break_glass',
  'propBreak:concrete': 'furniture_break_concrete',
  furniture_break: 'furniture_break_wood',
  'furniture_break:wood': 'furniture_break_wood',
  'furniture_break:metal': 'furniture_break_metal',
  'furniture_break:electronic': 'furniture_break_electronic',
  'furniture_break:glass': 'furniture_break_glass',
  'furniture_break:concrete': 'furniture_break_concrete',
  coverDestroyed: 'furniture_break_concrete',
  'coverDestroyed:wood': 'furniture_break_wood',
  'coverDestroyed:metal': 'furniture_break_metal',
  'coverDestroyed:electronic': 'furniture_break_electronic',
  'coverDestroyed:glass': 'furniture_break_glass',
  'coverDestroyed:concrete': 'furniture_break_concrete',
  propBroken: 'furniture_break_wood',
  'propBroken:wood': 'furniture_break_wood',
  'propBroken:metal': 'furniture_break_metal',
  'propBroken:electronic': 'furniture_break_electronic',
  'propBroken:glass': 'furniture_break_glass',
  'propBroken:concrete': 'furniture_break_concrete',
  explosion: 'explosion',
  static: 'static',
  stim: 'stim',
  equip: 'equip',
  'equip:weapon': 'equip_weapon',
  vendor: 'vendor_buy',
  'vendor:buy': 'vendor_buy',
  'vendor:sell': 'vendor_sell',
  'vendor:gamble': 'vendor_gamble',
  'vendor:scrap': 'vendor_scrap',
  'vendor:calibrate': 'vendor_calibrate',
  'vendor:reroll': 'vendor_reroll',
  'vendor:socket': 'vendor_socket',
  'vendor:denied': 'vendor_denied',
  compliance: 'compliance',
  'compliance:down': 'compliance_down',
  friction: 'friction',
  bark: 'bark',
  exitOpen: 'exitOpen',
  ...FINALE_SILENCE_EVENT_SOUNDS,
  ...SET_EVENT_SOUNDS,
  // Live ECS boss (`understudy`) aliases for Sector 1 Ochre Sovereign cues
  'attack:understudy': 'attack_ochre_sovereign',
  'phase:understudy': 'phase_ochre_sovereign',
  'boss:telegraph:understudy': 'telegraph_ochre_sovereign',
  'boss:attack:understudy': 'attack_ochre_sovereign',
  'boss:phase:understudy': 'phase_ochre_sovereign',
  'boss:death:understudy': 'death_ochre_sovereign',
  // Live campaign enemy affix ID aliases -> Sector 1 rare affix sound cues
  'affix:arc_capacitor': 'affix_arc_conductor',
  'affix:coolant_leak': 'affix_corrosive_leak',
  'affix:reactive_plating': 'affix_armored_bulwark',
  'affix:shield_projector': 'affix_armored_bulwark',
  'affix:overclocked_servos': 'affix_pack_commander',
  'affix:kinetic_suppressor': 'affix_armored_bulwark',
  'affix:split_volley': 'affix_pack_commander',
  'affix:signal_jammer': 'affix_pack_commander',
  'affix:vampiric_siphon': 'affix_corrosive_leak',
  'affix:phase_flicker': 'affix_arc_conductor',
  'affix:volatile_core': 'affix_volatile_sump',
};

export { UI_SOUNDS } from './sounds/uiAndCues';

/**
 * Resolves the first matching sound id in `SOUNDS` for an event via `eventKeys` and `EVENT_SOUNDS`.
 * Returns `undefined` when the event is silent or unmapped.
 */
export function resolveSound(e: AudioRoutingEvent): string | undefined {
  for (const key of eventKeys(e)) {
    const entry = EVENT_SOUNDS[key];
    if (typeof entry === 'string') return SOUNDS[entry] ? entry : undefined;
    if (Array.isArray(entry)) {
      const first = entry.find((name) => Boolean(SOUNDS[name]));
      if (first) return first;
    }
  }
  return undefined;
}

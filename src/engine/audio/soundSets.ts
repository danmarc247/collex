/** All sound sets that live in modules of their own, in the order in which they are merged. */
import { COMBO_EVENT_SOUNDS, COMBO_SOUNDS } from './comboSounds';
import { HAZARD_EVENT_SOUNDS, HAZARD_SOUNDS } from './hazardSounds';
import { HERO_EFFECT_EVENT_SOUNDS } from './heroEffectSounds';
import { LEVEL_UP_EVENT_SOUNDS, LEVEL_UP_SOUNDS } from './levelUpSound';
import { PASSIVE_EVENT_SOUNDS, PASSIVE_SOUNDS } from './passiveSounds';
import { RARITY_EVENT_SOUNDS, RARITY_SOUNDS } from './raritySounds';
import { SECTOR1_BOSS_EVENT_SOUNDS, SECTOR1_BOSS_SOUNDS } from './sector1BossSounds';
import { SECTOR1_ENEMY_EVENT_SOUNDS, SECTOR1_ENEMY_SOUNDS } from './sector1EnemySounds';
import { SECTOR2_EVENT_SOUNDS, SECTOR2_SOUNDS } from './sector2SoundSets';
import { SECTOR3_EVENT_SOUNDS, SECTOR3_SOUNDS } from './sector3SoundSets';
import { SECTOR4_EVENT_SOUNDS, SECTOR4_SOUNDS } from './sector4SoundSets';
import { SECTOR5_EVENT_SOUNDS, SECTOR5_SOUNDS } from './sector5SoundSets';
import { SUPPORT_EVENT_SOUNDS, SUPPORT_SOUNDS } from './supportSounds';

export const SET_SOUNDS = {
  ...COMBO_SOUNDS,
  ...HAZARD_SOUNDS,
  ...LEVEL_UP_SOUNDS,
  ...PASSIVE_SOUNDS,
  ...RARITY_SOUNDS,
  ...SECTOR1_ENEMY_SOUNDS,
  ...SECTOR1_BOSS_SOUNDS,
  ...SECTOR2_SOUNDS,
  ...SECTOR3_SOUNDS,
  ...SECTOR4_SOUNDS,
  ...SECTOR5_SOUNDS,
  ...SUPPORT_SOUNDS,
};

export const SET_EVENT_SOUNDS = {
  ...COMBO_EVENT_SOUNDS,
  ...HAZARD_EVENT_SOUNDS,
  ...HERO_EFFECT_EVENT_SOUNDS,
  ...LEVEL_UP_EVENT_SOUNDS,
  ...PASSIVE_EVENT_SOUNDS,
  ...RARITY_EVENT_SOUNDS,
  ...SECTOR1_ENEMY_EVENT_SOUNDS,
  ...SECTOR1_BOSS_EVENT_SOUNDS,
  ...SECTOR2_EVENT_SOUNDS,
  ...SECTOR3_EVENT_SOUNDS,
  ...SECTOR4_EVENT_SOUNDS,
  ...SECTOR5_EVENT_SOUNDS,
  ...SUPPORT_EVENT_SOUNDS,
};

/** Name, line, pose, view and sound of every boss. Pure data; a new boss needs a row here. */
import { bossDisplayName, NAMED_BOSS_ARCHETYPES } from '../../contracts/bossName';
import { BOSS_MODELS, type BossModelSpec } from '../../view/actors/bossSpecs';
import type { TilesetId } from '../../view/level/tilesets';
import type { Pose, PoseKey } from './pose';
import type { Shot } from './view';

export interface BossEntrance {
  readonly name: string;
  /** One short line below the name. */
  readonly line: string;
  /** Key of `SOUNDS` and of the recording. */
  readonly sound: string;
  readonly pose: Pose;
  readonly shot: Shot;
  readonly body: BossModelSpec;
}
type Clip = PoseKey['clip'];
type Row = Omit<BossEntrance, 'name' | 'body'>;

/** One clip through several places: [seconds, share]. One of them is the hit at 1.15 s. */
const through = (clip: Clip, ...places: readonly (readonly [number, number])[]): Pose =>
  places.map(([at, share]) => ({ at, clip, share }));
/** Upper body and legs from places of their own: [seconds, clip, share, clip of the legs, share]. */
const posed = (...keys: readonly (readonly [number, Clip, number, Clip, number])[]): Pose =>
  keys.map(([at, clip, share, legs, stand]) => ({ at, clip, share, legs: { clip: legs, share: stand } }));
const shot = (side: number, pitch: number, fill: number): Shot => ({ side, pitch, fill });

/** Keyed by Zone, or by the body for a boss that is not the one of its Zone. */
const ROWS: Readonly<Record<string, Row>> = {
  // Sector I: ochre plates over a frame
  corroded_noir: {
    line: 'Here about your numbers.',
    sound: 'entrance_auditor',
    // Winds up behind its head, then both arms and all spines come round to the front.
    pose: through('Attack', [0, 0], [0.8, 0.42], [1.15, 0.62], [1.5, 0.57], [3.2, 0.6]),
    shot: shot(0.42, 0.06, 0.66),
  },
  subdeck_media: {
    line: 'Owns this deck. Has the paperwork.',
    sound: 'entrance_deck',
    // Heaves the slab arm back, then plants it in front of the claw.
    pose: posed(
      [0, 'Hit_A', 0.02, 'Walk', 0.4],
      [0.84, 'Hit_A', 0.3, 'Run', 0.12],
      [1.15, 'Attack', 0.66, 'Walk', 0.04],
      [1.55, 'Attack', 0.6, 'Walk', 0],
      [3.2, 'Attack', 0.63, 'Walk', 0.02],
    ),
    shot: shot(-0.5, 0.05, 0.64),
  },
  cyanotype_vault: {
    line: 'Drew this building. You are not on the plan.',
    sound: 'entrance_architect',
    // Throws its arms open, then rises over you with every plate on end.
    pose: posed(
      [0, 'Death_A', 0.9, 'Death_A', 0.5],
      [0.82, 'Hit_A', 0.34, 'Death_A', 0.3],
      [1.15, 'Death_A', 0.2, 'Run', 0.32],
      [1.6, 'Death_A', 0.28, 'Run', 0.27],
      [3.2, 'Death_A', 0.25, 'Run', 0.29],
    ),
    shot: shot(0.55, 0.04, 0.66),
  },
  // Sector II: cobalt press
  sodium_lightbox: {
    line: 'Has already ruled against you.',
    sound: 'entrance_arbiter',
    // Knee and sickle up, then a step that is meant for the whole floor.
    pose: posed(
      [0, 'Attack', 0, 'Run', 0.1],
      [0.82, 'Attack', 0.42, 'Run', 0.3],
      [1.15, 'Attack', 0.63, 'Walk', 0.5],
      [1.55, 'Attack', 0.58, 'Walk', 0.45],
      [3.2, 'Attack', 0.6, 'Walk', 0.47],
    ),
    shot: shot(0.5, 0.05, 0.66),
  },
  ferrofluid_forge: {
    line: 'Rust, promoted.',
    sound: 'entrance_copper',
    // Hangs its head, then tears one sickle out to the side.
    pose: posed(
      [0, 'Death_A', 0.1, 'Walk', 0],
      [0.82, 'Death_A', 0.52, 'Walk', 0.02],
      [1.15, 'Hit_A', 0.26, 'Run', 0.52],
      [1.6, 'Hit_A', 0.36, 'Run', 0.47],
      [3.2, 'Hit_A', 0.32, 'Run', 0.5],
    ),
    shot: shot(-0.5, 0.05, 0.64),
  },
  amber_dew: {
    line: 'Slow to pour. Quick to set.',
    sound: 'entrance_amber',
    // Stands tall, then pours down until the arms lie wide.
    pose: posed(
      [0, 'Death_A', 0.12, 'Death_A', 0.1],
      [0.86, 'Death_A', 0.2, 'Death_A', 0.14],
      [1.15, 'Death_A', 0.77, 'Death_A', 0.64],
      [1.7, 'Death_A', 0.7, 'Death_A', 0.56],
      [3.2, 'Death_A', 0.74, 'Death_A', 0.6],
    ),
    shot: shot(0.5, 0.08, 0.6),
  },
  cobalt_leviathan: {
    line: 'Runs the foundry. Weighs about as much.',
    sound: 'entrance_cobalt',
    // One leg up like a press, then the whole weight comes down on it.
    pose: posed(
      [0, 'Attack', 0.36, 'Run', 0.1],
      [0.98, 'Attack', 0.43, 'Run', 0.3],
      [1.15, 'Attack', 0.76, 'Run', 0.98],
      [1.5, 'Attack', 0.7, 'Run', 0.9],
      [3.2, 'Attack', 0.72, 'Run', 0.94],
    ),
    shot: shot(-0.42, 0.04, 0.68),
  },
  // Sector III: chrome
  bloom_gallery: {
    line: 'Keeps the light at a harmful level.',
    sound: 'entrance_regulator',
    // Rears back on one leg and comes down in a long stride, claw first.
    pose: posed(
      [0, 'Hit_A', 0.02, 'Run', 0.1],
      [0.84, 'Hit_A', 0.3, 'Run', 0.28],
      [1.15, 'Attack', 0.63, 'Run', 0.52],
      [1.6, 'Attack', 0.58, 'Run', 0.47],
      [3.2, 'Attack', 0.6, 'Run', 0.49],
    ),
    shot: shot(0.42, 0.03, 0.68),
  },
  triptych_monolith: {
    line: 'Watches the left, the right and you.',
    sound: 'entrance_warden',
    // Looks away, then opens both arms and steps out of line.
    pose: posed(
      [0, 'Walk', 0.45, 'Walk', 0.1],
      [0.82, 'Attack', 0.82, 'Walk', 0.2],
      [1.15, 'Hit_A', 0.36, 'Walk', 0.06],
      [1.6, 'Hit_A', 0.46, 'Walk', 0],
      [3.2, 'Hit_A', 0.42, 'Walk', 0.02],
    ),
    shot: shot(-0.45, 0.04, 0.67),
  },
  polarized_prism: {
    line: 'Outranks everyone who is still standing.',
    sound: 'entrance_ruby',
    // Draws the claw behind its back and brings it round in one stroke.
    pose: posed(
      [0, 'Hit_A', 0.04, 'Run', 0.1],
      [0.88, 'Hit_A', 0.32, 'Run', 0.12],
      [1.15, 'Attack', 0.67, 'Walk', 0.05],
      [1.5, 'Attack', 0.6, 'Walk', 0],
      [3.2, 'Attack', 0.63, 'Walk', 0.02],
    ),
    shot: shot(-0.5, 0.04, 0.64),
  },
  // Sector IV: ink on white
  white_void: {
    line: 'Grows on whatever stops moving.',
    sound: 'entrance_coral',
    // Leans back with open arms, then lurches into a stride and lets them hang.
    pose: posed(
      [0, 'Hit_A', 0.02, 'Death_A', 0.02],
      [0.86, 'Hit_A', 0.32, 'Death_A', 0.3],
      [1.15, 'Death_A', 0.6, 'Run', 0.5],
      [1.75, 'Death_A', 0.5, 'Run', 0.46],
      [3.2, 'Death_A', 0.54, 'Run', 0.48],
    ),
    shot: shot(0.36, 0.06, 0.64),
  },
  schematic_vellum: {
    line: 'Every line here ends at you.',
    sound: 'entrance_compass',
    // Draws one arm back like a needle, then strikes a line with it; the face follows the blade.
    pose: posed(
      [0, 'Attack', 0.08, 'Walk', 0],
      [0.84, 'Attack', 0.34, 'Walk', 0.02],
      [1.15, 'Attack', 0.64, 'Run', 0.54],
      [1.55, 'Attack', 0.58, 'Run', 0.48],
      [3.2, 'Attack', 0.6, 'Run', 0.5],
    ),
    shot: shot(0.5, 0.05, 0.62),
  },
  frost_monolith: {
    line: 'Cracked once. Billed for it.',
    sound: 'entrance_gold',
    // Stands like the block it was, then breaks at the knee and catches itself.
    pose: posed(
      [0, 'Death_A', 0.02, 'Death_A', 0.02],
      [1.0, 'Death_A', 0.08, 'Death_A', 0.04],
      [1.15, 'Death_A', 0.56, 'Death_A', 0.62],
      [1.38, 'Death_A', 0.42, 'Death_A', 0.5],
      [3.2, 'Death_A', 0.46, 'Death_A', 0.54],
    ),
    shot: shot(0.5, 0.07, 0.6),
  },
  // Sector V: torn coat over a frame
  splintered_web: {
    line: 'Mends the net. You tore it.',
    sound: 'entrance_weaver',
    // Folded over its own arms, then all four of them open.
    pose: posed(
      [0, 'Death_A', 0.2, 'Death_A', 0.2],
      [0.8, 'Death_A', 0.7, 'Death_A', 0.68],
      [1.15, 'Attack', 0.64, 'Run', 0.98],
      [1.7, 'Attack', 0.57, 'Run', 0.92],
      [3.2, 'Attack', 0.6, 'Run', 0.94],
    ),
    shot: shot(0.62, 0.05, 0.64),
  },
  astrolabe_abyss: {
    line: 'Never quite where it stands.',
    sound: 'entrance_parallax',
    // Steps to one side, and leans out of the other.
    pose: posed(
      [0, 'Hit_A', 0.02, 'Run', 0.1],
      [0.84, 'Attack', 0.6, 'Run', 0.3],
      [1.15, 'Death_A', 0.79, 'Death_A', 0.64],
      [1.65, 'Death_A', 0.7, 'Death_A', 0.56],
      [3.2, 'Death_A', 0.74, 'Death_A', 0.6],
    ),
    shot: shot(-0.5, 0.05, 0.62),
  },
  synaptic_cortex: {
    line: 'Had this thought before you did.',
    sound: 'entrance_cortex',
    // The blow runs backwards, until the claw is where it began.
    pose: posed(
      [0, 'Attack', 0.85, 'Run', 0.1],
      [0.8, 'Attack', 0.7, 'Run', 0.12],
      [1.15, 'Hit_A', 0.26, 'Run', 0.54],
      [1.6, 'Hit_A', 0.36, 'Run', 0.47],
      [3.2, 'Hit_A', 0.31, 'Run', 0.5],
    ),
    shot: shot(0.5, 0.05, 0.64),
  },
  wet_room_finale: {
    line: 'Delighted that you could make it.',
    sound: 'entrance_pale',
    // A bow that ends abruptly, blade up.
    pose: posed(
      [0, 'Death_A', 0, 'Death_A', 0],
      [0.72, 'Death_A', 0.6, 'Death_A', 0.6],
      [0.94, 'Death_A', 0.62, 'Death_A', 0.62],
      [1.15, 'Attack', 0.43, 'Walk', 0.55],
      [1.6, 'Attack', 0.37, 'Walk', 0.48],
      [3.2, 'Attack', 0.4, 'Walk', 0.5],
    ),
    shot: { ...shot(-0.5, 0.05, 0.66), lamps: 0.4 },
  },
};

const entries = Object.entries(ROWS).map(([key, row]): [string, BossEntrance] => {
  const ownBody = NAMED_BOSS_ARCHETYPES.includes(key);
  const zone = (ownBody ? 'amber_dew' : key) as TilesetId;
  return [
    key,
    { ...row, name: bossDisplayName(ownBody ? key : undefined, zone, key), body: BOSS_MODELS[zone] },
  ];
});
const BY_KEY = new Map(entries);
const BY_NAME = new Map(entries.map(([, e]) => [e.name, e]));

export const bossEntrances: readonly BossEntrance[] = [...BY_KEY.values()];

/** The entrance of a boss by the name the boss bar shows, or null outside the campaign. */
export const entranceOf = (archetypeId: string | undefined, tilesetId: string | undefined) =>
  BY_NAME.get(bossDisplayName(archetypeId, tilesetId, '')) ?? null;

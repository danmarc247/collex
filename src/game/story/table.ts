/**
 * The one table that maps the game to the story. Everything the director needs to know about
 * ink knot names, chapter kinds, venues, bark priorities and rate limits lives here, so another
 * story (or a rewritten one) can be swapped in by editing this file and the ink sources only.
 * Unlock RULES are not here: they live in story/globals.ink (`chapter_ready`) and are queried.
 */
import type { StationKind } from '../../sim/level/schema';

/** How a chapter reaches the player. */
export type ChapterKind =
  /** K-03's recording: a title card, then one line per bark window inside a sector. */
  | 'take'
  /** A telescreen broadcast: card and every line at once, shown as chyron subtitles. */
  | 'broadcast'
  /** A staged scene: card and every line at once. */
  | 'scene'
  /** A conversation with choices, started when the station panel opens. */
  | 'talk'
  /** The last chapter: a conversation started on entering the scene. */
  | 'finale'
  /** Reached only from the end of the finale. Never due on its own. */
  | 'epilogue';

export interface ChapterDef {
  /** Told order, 1-based. Also the ink LIST value. */
  n: number;
  knot: string;
  kind: ChapterKind;
  act: 1 | 2 | 3 | 4;
  /** Station where a `talk` chapter is held. */
  station?: StationKind;
  /** Position in true chronological order (must match ink story_index). */
  storyIndex: number;
  /** Short title, for logs, tests and the docs table. The player-facing card is in the ink file. */
  title: string;
}

const c = (
  n: number,
  kind: ChapterKind,
  act: 1 | 2 | 3 | 4,
  storyIndex: number,
  title: string,
  station?: StationKind,
): ChapterDef => ({
  n,
  knot: `chapter_${String(n).padStart(2, '0')}`,
  kind,
  act,
  storyIndex,
  title,
  ...(station ? { station } : {}),
});

export const CHAPTERS: readonly ChapterDef[] = [
  c(1, 'take', 1, 5, 'Take Forty-One'),
  c(2, 'talk', 1, 7, 'The Fourth Coffee', 'merchant'),
  c(3, 'broadcast', 1, 8, 'Approved Uprising'),
  c(4, 'take', 1, 3, 'Residential Unit 4-K'),
  c(5, 'broadcast', 2, 1, 'Umbrella Margins'),
  c(6, 'talk', 2, 2, 'Casting Call', 'supervisor'),
  c(7, 'talk', 2, 9, 'The Correct Way to Fall Down', 'gaffer'),
  c(8, 'scene', 2, 10, 'Blueprints of a Bedroom'),
  c(9, 'take', 3, 4, 'Four Oh Four'),
  c(10, 'scene', 3, 12, 'Good Take'),
  c(11, 'talk', 3, 6, 'Returned to Inventory', 'proptable'),
  c(12, 'talk', 3, 11, 'Retention', 'dubbing'),
  c(13, 'scene', 3, 13, 'Stage Marks'),
  c(14, 'talk', 3, 14, 'The Pages Rewrite Themselves', 'supervisor'),
  c(15, 'talk', 4, 15, 'Twelve Clipboards', 'gate'),
  c(16, 'finale', 4, 16, 'Turn Off the Rain'),
  c(17, 'epilogue', 4, 17, 'Renewed for Another Season'),
];

/** Stations that have a `greet_<station>` knot. */
export const GREETING_STATIONS: readonly StationKind[] = [
  'merchant',
  'gaffer',
  'supervisor',
  'vending',
  'proptable',
  'dubbing',
  'gate',
];

/** Tuning for the reactive barks. Steps are 1/60 s. */
export const BARK_TUNING = {
  /** At most one bark per this many steps, unless the candidate priority reaches `bypassPriority`. */
  windowSteps: 360,
  bypassPriority: 90,
  /** A kill streak is this many kills inside `streakWindowSteps`. */
  streakKills: 5,
  streakWindowSteps: 180,
  /** A streak bark does not repeat sooner than this. */
  streakCooldownSteps: 600,
  /** Steps without input before the standing-still bark. */
  stillSteps: 600,
  /** K-04's own one-liner: chance per eligible event, and minimum spacing (one minute of play). */
  k04Chance: 0.08,
  k04SpacingSteps: 3600,
  /** Chance that a scene entry in a sector plays one of K-03's ambient scraps instead. */
  scrapChance: 0.2,
  /** Steps between two chapters shown from due() (finale excluded). */
  chapterGapSteps: 1200,
  /** A finished conversation whose reader never closed it is dropped after this many steps. */
  closedConversationSteps: 1800,
} as const;

/** Priorities: the highest wins, ties are broken with the seeded Rng. */
export const PRIORITY = {
  k04: 95,
  playerDeath: 90,
  vendBrick: 85,
  exitOpen: 80,
  tierFirst: 75,
  camera: 70,
  streak: 60,
  takeQueue: 55,
  scene: 50,
  still: 50,
  vendOther: 45,
  wake: 40,
  scrap: 30,
} as const;

/** Ink knot per scene entry. */
export const SCENE_KNOTS: Record<string, string> = {
  hub: 'bark_scene_hub',
  tenement: 'bark_scene_tenement',
  foundry: 'bark_scene_foundry',
  stacks: 'bark_scene_stacks',
  reference: 'bark_scene_reference',
};

/** Every bark knot the director may visit. The tests check that each exists. */
export const BARK_KNOTS = [
  'bark_wake',
  'bark_streak',
  'bark_player_death',
  'bark_camera',
  'bark_still',
  'bark_scene_hub',
  'bark_scene_tenement',
  'bark_scene_foundry',
  'bark_scene_stacks',
  'bark_scene_reference',
  'bark_exit',
  'bark_vend_brick',
  'bark_vend_win',
  'bark_vend_denied',
  'bark_tier_1',
  'bark_tier_2',
  'bark_tier_3',
  'bark_tier_4',
  'bark_tier_5',
  'bark_tier_6',
  'bark_k04',
  'bark_scrap',
  'bark_collapse',
] as const;

/**
 * Collapse echo lines: the player's own world speaks while the Collapse runs. One line per beat,
 * beats count from `startS` (seconds of Collapse time) every `everyS`, at most `count` of them
 * (the ink chorus has six lines per ending).
 */
export const ECHO_TUNING = { startS: 12, everyS: 6, count: 6 } as const;

/** Index of the echo beat at Collapse time `t` seconds: -1 before the first, then 0 .. count-1. */
export function echoBeat(t: number): number {
  if (!(t >= ECHO_TUNING.startS)) return -1;
  return Math.min(ECHO_TUNING.count - 1, Math.floor((t - ECHO_TUNING.startS) / ECHO_TUNING.everyS));
}

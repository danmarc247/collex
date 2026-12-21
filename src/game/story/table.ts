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
  c(1, 'take', 1, 5, 'Cycle Forty-One'),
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

/**
 * Outpost-04 (Act I / hubDepth 0) default greeting knot overrides so Dr. Maren Solis
 * and Vesper Kroll route to their Act I greeting knots (`greet_solis`, `greet_kroll`)
 * while preserving `greet_gaffer` and `greet_supervisor` for deeper hubs.
 */
export const OUTPOST04_GREETING_KNOTS: Readonly<Partial<Record<StationKind, string>>> = Object.freeze({
  gaffer: 'greet_solis',
  supervisor: 'greet_kroll',
});

/**
 * Outpost II (`hub_foundry`, `hubDepth === 1`) station greeting knots for the Foundry cast:
 * Pell Hargreave (`merchant`), Marguerite Okonkwo-Bell (`gaffer`), Philippa Marrow (`supervisor`),
 * Sunil Abernathy-Kowal (`vending`), Odalys Frame (`proptable`), Teddy Vasquez-Moll (`dubbing`),
 * and Ludo Fennimore (`gate`).
 */
export const OUTPOST02_GREETING_KNOTS: Readonly<Record<StationKind, string | null>> = Object.freeze({
  merchant: 'greet_foundry_merchant',
  gaffer: 'greet_foundry_gaffer',
  supervisor: 'greet_foundry_supervisor',
  vending: 'greet_foundry_vending',
  proptable: 'greet_foundry_proptable',
  dubbing: 'greet_foundry_dubbing',
  gate: 'greet_foundry_gate',
  exit: null,
});

/**
 * Resolves the default greeting knot for `station` at `hubDepth`:
 * - Outpost-04 (`hubDepth <= 0`): `greet_solis` / `greet_kroll` for `gaffer` / `supervisor`, else `greet_<station>`.
 * - Outpost II (`hubDepth === 1`): `greet_foundry_<station>`.
 * - Outpost III+ (`hubDepth >= 2`): `greet_<station>`.
 */
export function resolveGreetingKnot(station: StationKind, hubDepth = 0): string | null {
  if (!GREETING_STATIONS.includes(station)) return null;
  if (hubDepth <= 0) {
    const outpost04Knot = OUTPOST04_GREETING_KNOTS[station];
    if (outpost04Knot) return outpost04Knot;
  }
  if (hubDepth === 1) {
    return OUTPOST02_GREETING_KNOTS[station] ?? `greet_foundry_${station}`;
  }
  return `greet_${station}`;
}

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

/** Act II field intercom dispatch keys (`story/telescreens.ink`). */
export type Sector2IntercomTrigger =
  'sodium_lightbox' | 'ferrofluid_forge' | 'amber_dew' | 'cobalt_leviathan';

export const SECTOR2_INTERCOM_KNOTS: Readonly<Record<Sector2IntercomTrigger, string>> = Object.freeze({
  sodium_lightbox: 'intercom_sector2_sodium',
  ferrofluid_forge: 'intercom_sector2_ferrofluid',
  amber_dew: 'intercom_sector2_amber',
  cobalt_leviathan: 'intercom_sector2_leviathan',
});

export function resolveSector2IntercomKnot(trigger: string | null | undefined): string | null {
  if (!trigger) return null;
  if (Object.hasOwn(SECTOR2_INTERCOM_KNOTS, trigger)) {
    return SECTOR2_INTERCOM_KNOTS[trigger as Sector2IntercomTrigger];
  }
  return null;
}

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
  'intercom_sector2_sodium',
  'intercom_sector2_ferrofluid',
  'intercom_sector2_amber',
  'intercom_sector2_leviathan',
] as const;

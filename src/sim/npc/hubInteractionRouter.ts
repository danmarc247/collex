/**
 * Pure headless Outpost-04 Hub NPC Interaction Router (`src/sim/npc/hubInteractionRouter.ts`).
 *
 * Renderer-agnostic, DOM-free, 100% deterministic with zero randomness or wall-clock reads:
 *  - Maps each Act I Outpost-04 operator (`merchant`, `gaffer`, `supervisor`) to their
 *    primary station activity (`shop_merchant`, `bench_calibration`, `board_bounties`).
 *  - Evaluates reactive dialogue beats from `(seenBeatIds, clearedZones, deaths)` so
 *    overhead `!` beacons light up after Zone clears and deaths, and extinguish once
 *    eligible beats are exhausted.
 *  - Routes operator interaction either to the highest-priority unread Ink beat or
 *    seamlessly into the operator's station activity with optional dialogue revisit.
 */

export const HUB_OPERATOR_IDS = ['merchant', 'gaffer', 'supervisor'] as const;

export type HubOperatorId = (typeof HUB_OPERATOR_IDS)[number];

export const OUTPOST2_NPC_IDS = [
  'hub2_pell',
  'hub2_marguerite',
  'hub2_philippa',
  'hub2_sunil',
  'hub2_odalys',
  'hub2_teddy',
  'hub2_ludo',
  'vending',
  'proptable',
  'dubbing',
  'gate',
  'supply_quartermaster',
  'furnace_calibrator',
  'armor_smith',
] as const;

export type Outpost2NpcId = (typeof OUTPOST2_NPC_IDS)[number];

export const HUB_STATION_ACTIVITIES = ['shop_merchant', 'bench_calibration', 'board_bounties'] as const;

export type HubStationActivity = (typeof HUB_STATION_ACTIVITIES)[number];

export type ExtendedHubStationActivity =
  | HubStationActivity
  | 'stash_locker'
  | 'proving_target_console'
  | 'warp_gate'
  | 'armor_repair'
  | 'station_service';

export const OPERATOR_TO_ACTIVITY: Readonly<Record<HubOperatorId, HubStationActivity>> = Object.freeze({
  merchant: 'shop_merchant',
  gaffer: 'bench_calibration',
  supervisor: 'board_bounties',
});

export const HUB_NPC_TO_ACTIVITY: Readonly<Record<string, ExtendedHubStationActivity>> = Object.freeze({
  merchant: 'shop_merchant',
  gaffer: 'bench_calibration',
  supervisor: 'board_bounties',
  quartermaster: 'shop_merchant',
  optics_tech: 'bench_calibration',
  telemetry_archivist: 'board_bounties',
  hub2_pell: 'shop_merchant',
  hub2_marguerite: 'bench_calibration',
  hub2_philippa: 'board_bounties',
  hub2_sunil: 'stash_locker',
  hub2_odalys: 'stash_locker',
  hub2_teddy: 'proving_target_console',
  hub2_ludo: 'warp_gate',
  vending: 'stash_locker',
  proptable: 'stash_locker',
  dubbing: 'proving_target_console',
  gate: 'warp_gate',
  supply_quartermaster: 'shop_merchant',
  furnace_calibrator: 'bench_calibration',
  armor_smith: 'armor_repair',
});

export const POST_STORY_BEAT_PRIORITY = 1000;

export interface OperatorDialogueBeat {
  readonly id: string;
  readonly operatorId: HubOperatorId;
  readonly inkKnot: string;
  readonly requiredClearedZones?: readonly string[];
  readonly minDeaths?: number;
  readonly priority: number;
  readonly isPostStory?: boolean;
}

export interface HubNpcDialogueBeat {
  readonly id: string;
  readonly npcId?: string;
  readonly operatorId: string;
  readonly inkKnot: string;
  readonly requiredClearedZones?: readonly string[];
  readonly minDeaths?: number;
  readonly priority: number;
  readonly isPostStory?: boolean;
}

export interface PostStoryDialogueBeat extends HubNpcDialogueBeat {
  readonly npcId: string;
  readonly isPostStory: true;
}

export interface HubDialogueProgress {
  readonly seenBeatIds: ReadonlySet<string> | readonly string[];
  readonly clearedZones: ReadonlySet<string> | readonly string[];
  readonly deaths: number;
  readonly finaleBossDefeated?: boolean;
}

export interface PostFinaleNpcContext {
  readonly seenBeatIds: ReadonlySet<string> | readonly string[];
  readonly finaleBossDefeated?: boolean;
}

export interface OperatorDialogueInteraction {
  readonly mode: 'dialogue';
  readonly operatorId: HubOperatorId;
  readonly beat: OperatorDialogueBeat;
  readonly fallbackActivity: HubStationActivity;
  readonly isPostStory?: true;
  readonly beatId?: string;
  readonly knot?: string;
}

export interface OperatorActivityInteraction {
  readonly mode: 'activity';
  readonly operatorId: HubOperatorId;
  readonly activity: HubStationActivity;
  readonly allowRevisitDialogue: boolean;
  readonly purelyFunctional?: boolean;
  readonly beatId?: null;
  readonly knot?: null;
}

export type OperatorInteractionResolution = OperatorDialogueInteraction | OperatorActivityInteraction;

export interface HubNpcDialogueInteraction {
  readonly mode: 'dialogue';
  readonly operatorId: string;
  readonly beat: HubNpcDialogueBeat;
  readonly fallbackActivity: ExtendedHubStationActivity;
  readonly isPostStory?: true;
  readonly beatId?: string;
  readonly knot?: string;
}

export interface HubNpcActivityInteraction {
  readonly mode: 'activity';
  readonly operatorId: string;
  readonly activity: ExtendedHubStationActivity;
  readonly allowRevisitDialogue: boolean;
  readonly purelyFunctional?: boolean;
  readonly beatId?: null;
  readonly knot?: null;
}

export type HubNpcInteractionResolution = HubNpcDialogueInteraction | HubNpcActivityInteraction;

export interface OperatorBeaconState {
  readonly hasUnread: boolean;
  readonly unreadCount: number;
  readonly nextBeatId: string | null;
}

export type OperatorBeaconStates = Record<HubOperatorId, OperatorBeaconState>;

/**
 * Ordered Act I reactive dialogue beats for Outpost-04 operators:
 *  - `'merchant'` (Pell Hargreave)
 *  - `'gaffer'` (Dr. Maren Solis)
 *  - `'supervisor'` (Vesper Kroll)
 */
export const ACT1_OPERATOR_BEATS: readonly OperatorDialogueBeat[] = Object.freeze([
  // Merchant (Pell Hargreave)
  Object.freeze({
    id: 'merchant_arrival',
    operatorId: 'merchant',
    inkKnot: 'hub_pell_arrival',
    priority: 10,
  }),
  Object.freeze({
    id: 'merchant_post_first_death',
    operatorId: 'merchant',
    inkKnot: 'hub_pell_first_death',
    minDeaths: 1,
    priority: 20,
  }),
  Object.freeze({
    id: 'merchant_post_corroded_noir',
    operatorId: 'merchant',
    inkKnot: 'hub_pell_corroded_clear',
    requiredClearedZones: Object.freeze(['corroded_noir']),
    priority: 30,
  }),
  Object.freeze({
    id: 'merchant_post_subdeck_media',
    operatorId: 'merchant',
    inkKnot: 'hub_pell_subdeck_clear',
    requiredClearedZones: Object.freeze(['subdeck_media']),
    priority: 40,
  }),
  Object.freeze({
    id: 'merchant_post_cyanotype_vault',
    operatorId: 'merchant',
    inkKnot: 'hub_pell_cyanotype_clear',
    requiredClearedZones: Object.freeze(['cyanotype_vault']),
    priority: 50,
  }),

  // Gaffer (Dr. Maren Solis)
  Object.freeze({
    id: 'gaffer_rig_calibration',
    operatorId: 'gaffer',
    inkKnot: 'hub_maren_arrival',
    priority: 10,
  }),
  Object.freeze({
    id: 'gaffer_pauldron_calibration',
    operatorId: 'gaffer',
    inkKnot: 'ch02b_solis_calibration',
    requiredClearedZones: Object.freeze(['corroded_noir']),
    priority: 25,
  }),
  Object.freeze({
    id: 'gaffer_post_corroded_noir',
    operatorId: 'gaffer',
    inkKnot: 'hub_maren_corroded_clear',
    requiredClearedZones: Object.freeze(['corroded_noir']),
    priority: 20,
  }),
  Object.freeze({
    id: 'gaffer_post_subdeck_media',
    operatorId: 'gaffer',
    inkKnot: 'hub_maren_subdeck_clear',
    requiredClearedZones: Object.freeze(['subdeck_media']),
    priority: 30,
  }),
  Object.freeze({
    id: 'gaffer_post_cyanotype_vault',
    operatorId: 'gaffer',
    inkKnot: 'hub_maren_cyanotype_clear',
    requiredClearedZones: Object.freeze(['cyanotype_vault']),
    priority: 40,
  }),

  // Supervisor (Vesper Kroll)
  Object.freeze({
    id: 'supervisor_sector01_briefing',
    operatorId: 'supervisor',
    inkKnot: 'ch01_kroll_briefing',
    priority: 10,
  }),
  Object.freeze({
    id: 'supervisor_post_corroded_noir',
    operatorId: 'supervisor',
    inkKnot: 'hub_kroll_corroded_clear',
    requiredClearedZones: Object.freeze(['corroded_noir']),
    priority: 20,
  }),
  Object.freeze({
    id: 'supervisor_post_subdeck_media',
    operatorId: 'supervisor',
    inkKnot: 'hub_kroll_subdeck_clear',
    requiredClearedZones: Object.freeze(['subdeck_media']),
    priority: 30,
  }),
  Object.freeze({
    id: 'supervisor_outpost2_authorization',
    operatorId: 'supervisor',
    inkKnot: 'hub_kroll_all_zones_clear',
    requiredClearedZones: Object.freeze(['corroded_noir', 'subdeck_media', 'cyanotype_vault']),
    priority: 50,
  }),
  Object.freeze({
    id: 'supervisor_outpost2_telemetry_seal',
    operatorId: 'supervisor',
    inkKnot: 'hub_outpost2_telemetry_seal',
    requiredClearedZones: Object.freeze(['corroded_noir', 'subdeck_media', 'cyanotype_vault']),
    priority: 45,
  }),
]);

const KNOWN_POST_STORY_NPC_IDS: readonly string[] = Object.freeze([
  ...HUB_OPERATOR_IDS,
  'quartermaster',
  'optics_tech',
  'telemetry_archivist',
  ...OUTPOST2_NPC_IDS,
]);

function normalizeNpcId(npcId: string): string {
  const cleaned = npcId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.length > 0 ? cleaned : 'npc';
}

function makePostStoryBeat(npcId: string): PostStoryDialogueBeat {
  const normalized = normalizeNpcId(npcId);
  const beatId = `post_story_${normalized}`;
  return Object.freeze({
    id: beatId,
    npcId: normalized,
    operatorId: normalized,
    inkKnot: beatId,
    priority: POST_STORY_BEAT_PRIORITY,
    isPostStory: true,
  });
}

/**
 * Deterministic post-story conversation beats for all known Outpost-04 triad,
 * Outpost-04 sim roles, and Outpost II Foundry cast NPCs.
 */
export const POST_STORY_BEATS: Readonly<Record<string, PostStoryDialogueBeat>> = Object.freeze(
  Object.fromEntries(KNOWN_POST_STORY_NPC_IDS.map((id) => [id, makePostStoryBeat(id)])),
);

/**
 * Returns the deterministic post-story beat for any hub NPC ID (Outpost-04 triad,
 * Outpost II cast, or a deterministic `post_story_<npcId>` fallback for any hub NPC).
 */
export function getPostStoryBeatForNpc(npcId: string): PostStoryDialogueBeat {
  const normalized = normalizeNpcId(npcId);
  return POST_STORY_BEATS[normalized] ?? makePostStoryBeat(normalized);
}

function isHubOperatorId(npcId: string): npcId is HubOperatorId {
  return npcId === 'merchant' || npcId === 'gaffer' || npcId === 'supervisor';
}

function getActivityForHubNpc(npcId: string): ExtendedHubStationActivity {
  const normalized = normalizeNpcId(npcId);
  return HUB_NPC_TO_ACTIVITY[normalized] ?? 'station_service';
}

function toReadonlySet(values: ReadonlySet<string> | readonly string[]): ReadonlySet<string> {
  return Array.isArray(values) ? new Set<string>(values) : (values as ReadonlySet<string>);
}

function normalizeDeaths(deaths: number): number {
  return Number.isFinite(deaths) ? Math.max(0, Math.floor(deaths)) : 0;
}

/**
 * Returns `true` when the Sector V Finale Boss has been defeated AND `npcId`'s
 * post-story conversation beat has already been exhausted in `ctx.seenBeatIds`,
 * placing that NPC into purely functional (zero-lore) station mode.
 */
export function isNpcPurelyFunctional(npcId: string, ctx: PostFinaleNpcContext): boolean {
  if (ctx.finaleBossDefeated !== true) return false;
  const seenSet = toReadonlySet(ctx.seenBeatIds);
  const postStoryBeat = getPostStoryBeatForNpc(npcId);
  return seenSet.has(postStoryBeat.id);
}

function isBeatEligible(
  beat: OperatorDialogueBeat,
  seenSet: ReadonlySet<string>,
  clearedSet: ReadonlySet<string>,
  deaths: number,
): boolean {
  if (seenSet.has(beat.id)) return false;
  if (beat.minDeaths !== undefined && deaths < beat.minDeaths) return false;
  if (beat.requiredClearedZones !== undefined) {
    for (const zoneId of beat.requiredClearedZones) {
      if (!clearedSet.has(zoneId)) return false;
    }
  }
  return true;
}

function getEligibleUnreadBeatsForOperator(
  operatorId: HubOperatorId,
  seenSet: ReadonlySet<string>,
  clearedSet: ReadonlySet<string>,
  deaths: number,
): OperatorDialogueBeat[] {
  const indexed: { beat: OperatorDialogueBeat; order: number }[] = [];
  for (const [order, beat] of ACT1_OPERATOR_BEATS.entries()) {
    if (beat.operatorId !== operatorId) continue;
    if (!isBeatEligible(beat, seenSet, clearedSet, deaths)) continue;
    indexed.push({ beat, order });
  }
  indexed.sort((a, b) => b.beat.priority - a.beat.priority || a.order - b.order);
  return indexed.map((entry) => entry.beat);
}

/**
 * Returns the highest-priority eligible dialogue beat for `operatorId` that has not
 * yet been recorded in `progress.seenBeatIds`, or `null` when all currently available dialogue
 * is exhausted.
 *
 * When `progress.finaleBossDefeated === true`, returns the NPC's deterministic post-story beat
 * if unseen, or `null` (zero lore) once exhausted.
 */
export function getNextUnreadBeat(
  operatorId: HubOperatorId,
  progress: HubDialogueProgress,
): OperatorDialogueBeat | null;
export function getNextUnreadBeat(npcId: string, progress: HubDialogueProgress): HubNpcDialogueBeat | null;
export function getNextUnreadBeat(npcId: string, progress: HubDialogueProgress): HubNpcDialogueBeat | null {
  const seenSet = toReadonlySet(progress.seenBeatIds);
  if (progress.finaleBossDefeated === true) {
    const postStoryBeat = getPostStoryBeatForNpc(npcId);
    return seenSet.has(postStoryBeat.id) ? null : postStoryBeat;
  }

  if (!isHubOperatorId(npcId)) return null;
  const clearedSet = toReadonlySet(progress.clearedZones);
  const deaths = normalizeDeaths(progress.deaths);
  const eligible = getEligibleUnreadBeatsForOperator(npcId, seenSet, clearedSet, deaths);
  const next = eligible[0];
  return next ? { ...next, npcId: next.operatorId } : null;
}

/**
 * Routes an interaction with a Hub NPC (Outpost-04 triad, Outpost II cast, or any hub NPC):
 *  - Pre-finale (`finaleBossDefeated !== true`):
 *    - When an unread eligible beat exists, opens the Ink dialogue for that beat with `fallbackActivity`.
 *    - When dialogue is exhausted, hands off directly to the station activity while
 *      allowing the player to revisit prior dialogue (`allowRevisitDialogue: true`).
 *  - Post-finale (`finaleBossDefeated === true`):
 *    - If the NPC's post-story beat is unseen, opens that post-story beat (`isPostStory: true`).
 *    - Once the NPC's post-story beat is in `seenBeatIds`, switches to purely functional mode
 *      (`mode: 'activity'`, `allowRevisitDialogue: false`, `purelyFunctional: true`, `beatId: null`, `knot: null`).
 */
export function resolveOperatorInteraction(
  operatorId: HubOperatorId,
  progress: HubDialogueProgress,
): OperatorInteractionResolution;
export function resolveOperatorInteraction(
  npcId: string,
  progress: HubDialogueProgress,
): HubNpcInteractionResolution;
export function resolveOperatorInteraction(
  npcId: string,
  progress: HubDialogueProgress,
): HubNpcInteractionResolution {
  const activity = getActivityForHubNpc(npcId);

  if (progress.finaleBossDefeated === true) {
    const seenSet = toReadonlySet(progress.seenBeatIds);
    const postStoryBeat = getPostStoryBeatForNpc(npcId);
    if (!seenSet.has(postStoryBeat.id)) {
      return {
        mode: 'dialogue',
        operatorId: npcId,
        beat: postStoryBeat,
        beatId: postStoryBeat.id,
        knot: postStoryBeat.inkKnot,
        fallbackActivity: activity,
        isPostStory: true,
      };
    }
    return {
      mode: 'activity',
      operatorId: npcId,
      activity,
      allowRevisitDialogue: false,
      purelyFunctional: true,
      beatId: null,
      knot: null,
    };
  }

  if (isHubOperatorId(npcId)) {
    const seenSet = toReadonlySet(progress.seenBeatIds);
    const clearedSet = toReadonlySet(progress.clearedZones);
    const deaths = normalizeDeaths(progress.deaths);
    const nextBeat = getEligibleUnreadBeatsForOperator(npcId, seenSet, clearedSet, deaths)[0] ?? null;
    if (nextBeat !== null) {
      return {
        mode: 'dialogue',
        operatorId: npcId,
        beat: { ...nextBeat, npcId: nextBeat.operatorId },
        fallbackActivity: OPERATOR_TO_ACTIVITY[npcId],
      };
    }
    return {
      mode: 'activity',
      operatorId: npcId,
      activity: OPERATOR_TO_ACTIVITY[npcId],
      allowRevisitDialogue: true,
    };
  }

  return {
    mode: 'activity',
    operatorId: npcId,
    activity,
    allowRevisitDialogue: true,
  };
}

/**
 * Computes overhead `!` beacon states across all Outpost-04 operators from current progress.
 */
export function getOperatorBeaconStates(progress: HubDialogueProgress): OperatorBeaconStates {
  const seenSet = toReadonlySet(progress.seenBeatIds);

  if (progress.finaleBossDefeated === true) {
    const result = {} as OperatorBeaconStates;
    for (const operatorId of HUB_OPERATOR_IDS) {
      const postStoryBeat = getPostStoryBeatForNpc(operatorId);
      const unread = !seenSet.has(postStoryBeat.id);
      result[operatorId] = {
        hasUnread: unread,
        unreadCount: unread ? 1 : 0,
        nextBeatId: unread ? postStoryBeat.id : null,
      };
    }
    return result;
  }

  const clearedSet = toReadonlySet(progress.clearedZones);
  const deaths = normalizeDeaths(progress.deaths);

  const result = {} as OperatorBeaconStates;
  for (const operatorId of HUB_OPERATOR_IDS) {
    const eligible = getEligibleUnreadBeatsForOperator(operatorId, seenSet, clearedSet, deaths);
    const nextBeat = eligible[0] ?? null;
    result[operatorId] = {
      hasUnread: eligible.length > 0,
      unreadCount: eligible.length,
      nextBeatId: nextBeat ? nextBeat.id : null,
    };
  }
  return result;
}

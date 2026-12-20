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

export const HUB_STATION_ACTIVITIES = ['shop_merchant', 'bench_calibration', 'board_bounties'] as const;

export type HubStationActivity = (typeof HUB_STATION_ACTIVITIES)[number];

export const OPERATOR_TO_ACTIVITY: Readonly<Record<HubOperatorId, HubStationActivity>> = Object.freeze({
  merchant: 'shop_merchant',
  gaffer: 'bench_calibration',
  supervisor: 'board_bounties',
});

export interface OperatorDialogueBeat {
  readonly id: string;
  readonly operatorId: HubOperatorId;
  readonly inkKnot: string;
  readonly requiredClearedZones?: readonly string[];
  readonly minDeaths?: number;
  readonly priority: number;
}

export interface HubDialogueProgress {
  readonly seenBeatIds: ReadonlySet<string> | readonly string[];
  readonly clearedZones: ReadonlySet<string> | readonly string[];
  readonly deaths: number;
}

export interface OperatorDialogueInteraction {
  readonly mode: 'dialogue';
  readonly operatorId: HubOperatorId;
  readonly beat: OperatorDialogueBeat;
  readonly fallbackActivity: HubStationActivity;
}

export interface OperatorActivityInteraction {
  readonly mode: 'activity';
  readonly operatorId: HubOperatorId;
  readonly activity: HubStationActivity;
  readonly allowRevisitDialogue: true;
}

export type OperatorInteractionResolution = OperatorDialogueInteraction | OperatorActivityInteraction;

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

function toReadonlySet(values: ReadonlySet<string> | readonly string[]): ReadonlySet<string> {
  return Array.isArray(values) ? new Set<string>(values) : (values as ReadonlySet<string>);
}

function normalizeDeaths(deaths: number): number {
  return Number.isFinite(deaths) ? Math.max(0, Math.floor(deaths)) : 0;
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
 * Returns the highest-priority eligible `OperatorDialogueBeat` for `operatorId` that has not
 * yet been recorded in `progress.seenBeatIds`, or `null` when all currently available dialogue
 * is exhausted.
 */
export function getNextUnreadBeat(
  operatorId: HubOperatorId,
  progress: HubDialogueProgress,
): OperatorDialogueBeat | null {
  const seenSet = toReadonlySet(progress.seenBeatIds);
  const clearedSet = toReadonlySet(progress.clearedZones);
  const deaths = normalizeDeaths(progress.deaths);
  const eligible = getEligibleUnreadBeatsForOperator(operatorId, seenSet, clearedSet, deaths);
  return eligible[0] ?? null;
}

/**
 * Routes an interaction with an Outpost-04 operator:
 *  - When an unread eligible beat exists, opens the Ink dialogue for that beat with `fallbackActivity`.
 *  - When dialogue is exhausted, hands off directly to the operator's station activity while
 *    allowing the player to revisit prior dialogue (`allowRevisitDialogue: true`).
 */
export function resolveOperatorInteraction(
  operatorId: HubOperatorId,
  progress: HubDialogueProgress,
): OperatorInteractionResolution {
  const activity = OPERATOR_TO_ACTIVITY[operatorId];
  const nextBeat = getNextUnreadBeat(operatorId, progress);
  if (nextBeat !== null) {
    return {
      mode: 'dialogue',
      operatorId,
      beat: nextBeat,
      fallbackActivity: activity,
    };
  }
  return {
    mode: 'activity',
    operatorId,
    activity,
    allowRevisitDialogue: true,
  };
}

/**
 * Computes overhead `!` beacon states across all Outpost-04 operators from current progress.
 */
export function getOperatorBeaconStates(progress: HubDialogueProgress): OperatorBeaconStates {
  const seenSet = toReadonlySet(progress.seenBeatIds);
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

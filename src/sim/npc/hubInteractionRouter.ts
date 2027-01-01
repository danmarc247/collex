/**
 * Pure headless Outpost-04 Hub NPC Interaction Router (`src/sim/npc/hubInteractionRouter.ts`).
 *
 * Renderer-agnostic, DOM-free, 100% deterministic with zero randomness or wall-clock reads:
 *  - Maps each Sector I Outpost-04 operator (`merchant`, `gaffer`, `supervisor`) to their
 *    primary station activity (`shop_merchant`, `bench_calibration`, `board_bounties`).
 *  - Evaluates reactive dialogue beats from `(seenBeatIds, clearedZones, deaths)` so
 *    overhead `!` beacons light up after Zone clears and deaths, and extinguish once
 *    eligible beats are exhausted.
 *  - Routes operator interaction either to the highest-priority unread Ink beat or
 *    seamlessly into the operator's station activity with optional dialogue revisit.
 */

import {
  ACT1_OPERATOR_BEATS,
  ACT2_OPERATOR_BEATS,
  ACT2_OPERATOR_TO_ACTIVITY,
  type Act2OperatorId,
  type ExtendedHubStationActivity,
  HUB_NPC_TO_ACTIVITY,
  HUB_OPERATOR_IDS,
  type HubDialogueProgress,
  type HubNpcDialogueBeat,
  type HubNpcInteractionResolution,
  type HubOperatorId,
  OPERATOR_TO_ACTIVITY,
  type OperatorDialogueBeat,
  type OperatorInteractionResolution,
  OUTPOST2_NPC_IDS,
  POST_STORY_BEAT_PRIORITY,
  type PostFinaleNpcContext,
  type PostStoryDialogueBeat,
} from './hubDialogueBeats';
import { isStoryOver, postStoryNpcId } from './postStoryCast';

export {
  ACT1_OPERATOR_BEATS,
  ACT2_OPERATOR_BEATS,
  ACT2_OPERATOR_IDS,
  ACT2_OPERATOR_TO_ACTIVITY,
  type Act2OperatorId,
  type ExtendedHubStationActivity,
  HUB_NPC_TO_ACTIVITY,
  HUB_OPERATOR_IDS,
  HUB_STATION_ACTIVITIES,
  type HubDialogueProgress,
  type HubNpcActivityInteraction,
  type HubNpcDialogueBeat,
  type HubNpcDialogueInteraction,
  type HubNpcInteractionResolution,
  type HubOperatorId,
  type HubStationActivity,
  OPERATOR_TO_ACTIVITY,
  type OperatorActivityInteraction,
  type OperatorDialogueBeat,
  type OperatorDialogueInteraction,
  type OperatorInteractionResolution,
  OUTPOST2_NPC_IDS,
  POST_STORY_BEAT_PRIORITY,
  type PostFinaleNpcContext,
  type PostStoryDialogueBeat,
} from './hubDialogueBeats';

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

function resolvePostStoryBeat(npcId: string, hubDepth = 0): PostStoryDialogueBeat {
  return getPostStoryBeatForNpc(postStoryNpcId(normalizeNpcId(npcId), hubDepth));
}

function isHubOperatorId(npcId: string): npcId is HubOperatorId {
  return npcId === 'merchant' || npcId === 'gaffer' || npcId === 'supervisor';
}

function isAct2OperatorId(npcId: string): npcId is Act2OperatorId {
  return (
    npcId === 'merchant' ||
    npcId === 'gaffer' ||
    npcId === 'supervisor' ||
    npcId === 'proptable' ||
    npcId === 'dubbing' ||
    npcId === 'gate'
  );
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
 * Returns `true` when an ending has been reached AND `npcId`'s
 * post-story conversation beat has already been exhausted in `ctx.seenBeatIds`,
 * placing that NPC into purely functional (zero-lore) station mode.
 */
export function isNpcPurelyFunctional(npcId: string, ctx: PostFinaleNpcContext): boolean {
  if (!isStoryOver(ctx.ending)) return false;
  const seenSet = toReadonlySet(ctx.seenBeatIds);
  return seenSet.has(resolvePostStoryBeat(npcId, ctx.hubDepth).id);
}

function isBeatEligible(
  beat: HubNpcDialogueBeat,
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

function getEligibleUnreadAct2BeatsForNpc(
  npcId: string,
  seenSet: ReadonlySet<string>,
  clearedSet: ReadonlySet<string>,
  deaths: number,
): HubNpcDialogueBeat[] {
  const indexed: { beat: HubNpcDialogueBeat; order: number }[] = [];
  for (const [order, beat] of ACT2_OPERATOR_BEATS.entries()) {
    if (beat.operatorId !== npcId && beat.npcId !== npcId) continue;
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
 * When `progress.ending` is set, returns the NPC's deterministic post-story beat
 * if unseen, or `null` (zero lore) once exhausted.
 */
export function getNextUnreadBeat(
  operatorId: HubOperatorId,
  progress: HubDialogueProgress,
): OperatorDialogueBeat | null;
export function getNextUnreadBeat(npcId: string, progress: HubDialogueProgress): HubNpcDialogueBeat | null;
export function getNextUnreadBeat(npcId: string, progress: HubDialogueProgress): HubNpcDialogueBeat | null {
  const hubDepth = progress.hubDepth ?? 0;
  const seenSet = toReadonlySet(progress.seenBeatIds);
  if (isStoryOver(progress.ending)) {
    const postStoryBeat = resolvePostStoryBeat(npcId, hubDepth);
    return seenSet.has(postStoryBeat.id) ? null : postStoryBeat;
  }

  const clearedSet = toReadonlySet(progress.clearedZones);
  const deaths = normalizeDeaths(progress.deaths);
  if (hubDepth === 1) {
    return getEligibleUnreadAct2BeatsForNpc(npcId, seenSet, clearedSet, deaths)[0] ?? null;
  }
  if (hubDepth > 1 || !isHubOperatorId(npcId)) return null;
  const eligible = getEligibleUnreadBeatsForOperator(npcId, seenSet, clearedSet, deaths);
  const next = eligible[0];
  return next ? { ...next, npcId: next.operatorId } : null;
}

/**
 * Routes an interaction with a Hub NPC (Outpost-04 triad, Outpost II cast, or any hub NPC):
 *  - Pre-finale (no `ending`):
 *    - When an unread eligible beat exists, opens the Ink dialogue for that beat with `fallbackActivity`.
 *    - When dialogue is exhausted, hands off directly to the station activity while
 *      allowing the player to revisit prior dialogue (`allowRevisitDialogue: true`).
 *  - Post-finale (`ending` is set):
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
  const hubDepth = progress.hubDepth ?? 0;
  const activity = getActivityForHubNpc(npcId);
  const resolvedActivity =
    hubDepth === 1 && isAct2OperatorId(npcId) ? ACT2_OPERATOR_TO_ACTIVITY[npcId] : activity;

  if (isStoryOver(progress.ending)) {
    const seenSet = toReadonlySet(progress.seenBeatIds);
    const postStoryBeat = resolvePostStoryBeat(npcId, hubDepth);
    if (!seenSet.has(postStoryBeat.id)) {
      return {
        mode: 'dialogue',
        operatorId: npcId,
        beat: postStoryBeat,
        beatId: postStoryBeat.id,
        knot: postStoryBeat.inkKnot,
        fallbackActivity: resolvedActivity,
        isPostStory: true,
      };
    }
    return {
      mode: 'activity',
      operatorId: npcId,
      activity: resolvedActivity,
      allowRevisitDialogue: false,
      purelyFunctional: true,
      beatId: null,
      knot: null,
    };
  }

  if (hubDepth === 1) {
    const seenSet = toReadonlySet(progress.seenBeatIds);
    const clearedSet = toReadonlySet(progress.clearedZones);
    const deaths = normalizeDeaths(progress.deaths);
    const nextBeat = getEligibleUnreadAct2BeatsForNpc(npcId, seenSet, clearedSet, deaths)[0] ?? null;
    const act2Activity = isAct2OperatorId(npcId) ? ACT2_OPERATOR_TO_ACTIVITY[npcId] : activity;
    if (nextBeat !== null) {
      return {
        mode: 'dialogue',
        operatorId: npcId,
        beat: nextBeat,
        fallbackActivity: act2Activity,
      };
    }
    return {
      mode: 'activity',
      operatorId: npcId,
      activity: act2Activity,
      allowRevisitDialogue: true,
    };
  }

  if (hubDepth <= 0 && isHubOperatorId(npcId)) {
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

/**
 * Which operator stays on the line, and how many replays each has finished with the character.
 * Nothing here changes a run: it only decides whose calls `partnerStep` looks for.
 */
import { z } from 'zod';
import type { Sim } from '../../world/sim';
import { Run } from '../../world/traits';
import { isCampaignCleared, isCampaignZone } from '../campaignXp';
import { activeReplay, onReplayFinished } from '../replayContracts';
import { PARTNER } from './tuning';
import { isPartnerId, PARTNER_IDS, type PartnerId } from './types';

export interface RelayPartnersSave {
  /** Finished replays with each operator. */
  training: Partial<Record<PartnerId, number>>;
  /** The operator on the line. `zoneId` is null until the first replay begins. */
  partner?: { operator: PartnerId; zoneId: string | null } | undefined;
}

const TrainedSchema = z.number().int().min(1).max(99_999).optional().catch(undefined);
const NoPartner = { training: {} };

/** Every part stands alone: a damaged one falls back and the rest is kept. */
export const RelayPartnersSchema = z.object({
  training: z
    .object({ kroll: TrainedSchema, solis: TrainedSchema, pell: TrainedSchema })
    .catch({} as Record<PartnerId, undefined>),
  partner: z
    .object({
      operator: z.enum(PARTNER_IDS),
      zoneId: z.string().refine(isCampaignZone, { error: 'unknown zone' }).nullable().catch(null),
    })
    .optional()
    .catch(undefined),
});

type SimWithPartners = Sim & { relayPartners?: RelayPartnersSave | undefined };

const stateOf = (sim: Sim): RelayPartnersSave | undefined => (sim as SimWithPartners).relayPartners;

/** Takes the operator for the next replay, or nobody. False outside an outpost and before 15 clears. */
export function choosePartner(sim: Sim, operator: PartnerId | null): boolean {
  const at = sim.world.get(Run);
  if (at?.scene !== 'hub' || at.flow !== 'playing' || !isCampaignCleared(sim)) return false;
  if (operator !== null && !isPartnerId(operator)) return false;
  const s = sim as SimWithPartners;
  s.relayPartners ??= structuredClone(NoPartner);
  s.relayPartners.partner = operator ? { operator, zoneId: null } : undefined;
  return true;
}

/** The choice at the gate: who, and for which Zone once a run has begun. */
export const chosenPartner = (sim: Sim): Readonly<{ operator: PartnerId; zoneId: string | null }> | null =>
  stateOf(sim)?.partner ?? null;

export const partnerTraining = (sim: Sim, operator: PartnerId): number =>
  stateOf(sim)?.training[operator] ?? 0;

export const partnerRank = (sim: Sim, operator: PartnerId): number =>
  Math.min(PARTNER.maxRank, partnerTraining(sim, operator));

/** Who speaks in the replay being played. The first replay after the choice becomes the partner's run. */
export function partnerOnDuty(sim: Sim): PartnerId | null {
  const partner = stateOf(sim)?.partner;
  if (!partner) return null;
  const replay = activeReplay(sim);
  if (!replay) return null;
  partner.zoneId ??= replay.zoneId;
  return partner.zoneId === replay.zoneId ? partner.operator : null;
}

onReplayFinished((sim, { zoneId }) => {
  const st = stateOf(sim);
  if (!st?.partner || st.partner.zoneId !== zoneId) return;
  const { operator } = st.partner;
  st.training[operator] = (st.training[operator] ?? 0) + 1;
  st.partner = undefined;
});

export function relayPartnersToSave(sim: Sim): RelayPartnersSave | undefined {
  const st = stateOf(sim);
  if (!st || (!st.partner && Object.values(st.training).every((n) => !n))) return undefined;
  return { training: { ...st.training }, ...(st.partner ? { partner: { ...st.partner } } : {}) };
}

export function applyRelayPartners(sim: Sim, save: RelayPartnersSave | undefined): void {
  (sim as SimWithPartners).relayPartners = save ? structuredClone(save) : undefined;
}

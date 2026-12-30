/** The operator on the line for the HUD: the offer at the gates and the call being made. */
import {
  chosenPartner,
  isCampaignCleared,
  PARTNER,
  PARTNER_IDS,
  type PartnerCall,
  partnerRank,
  partnerTraining,
  readPartnerCall,
} from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import type { PartnerCallView, PartnerDesk, PartnerHudState } from '../contracts/partner';
import { zoneLabel } from '../deployZone';

/** Direction from the hero to `at` on the screen, in eighths of a turn clockwise from the right. */
export function screenSide(
  at: { x: number; z: number },
  hero: { x: number; z: number },
  azimuth: number,
): number {
  const dx = at.x - hero.x;
  const dz = at.z - hero.z;
  const c = Math.cos(azimuth);
  const s = Math.sin(azimuth);
  const eighths = Math.round(Math.atan2(dx * s + dz * c, dx * c - dz * s) / (Math.PI / 4));
  return (eighths + 8) % 8;
}

export function createPartnerFeed() {
  let shown: PartnerHudState | null = null;
  let deskKey = '';

  function deskOf(sim: Sim): PartnerDesk {
    const partner = chosenPartner(sim);
    return Object.freeze({
      rows: PARTNER_IDS.map((id) => ({ id, runs: partnerTraining(sim, id), rank: partnerRank(sim, id) })),
      highestRank: PARTNER.maxRank,
      chosen: partner?.operator ?? null,
      boundTo: partner?.zoneId ? zoneLabel(partner.zoneId) : null,
    });
  }

  const keyOf = (sim: Sim): string => {
    const partner = chosenPartner(sim);
    return `${partner?.operator}|${partner?.zoneId}|${PARTNER_IDS.map((id) => partnerTraining(sim, id))}`;
  };

  const viewOf = (call: PartnerCall, hero: { x: number; z: number }, azimuth: number): PartnerCallView => ({
    id: call.id,
    operator: call.operator,
    kind: call.kind,
    side: call.kind === 'cast' ? 0 : screenSide(call, hero, azimuth),
    count: call.kind === 'cast' ? 0 : call.count,
    cast: call.kind === 'cast' ? call.cast : null,
  });

  const same = (a: PartnerCallView | null, b: PartnerCallView | null): boolean =>
    a === b || (a !== null && b !== null && a.id === b.id && a.side === b.side && a.count === b.count);

  return {
    reset(): void {
      shown = null;
      deskKey = '';
    },
    /** Keeps the object while nothing changed, so the HUD does no work. */
    read(
      sim: Sim,
      hero: { x: number; z: number },
      azimuth: number,
      inOutpost: boolean,
    ): PartnerHudState | null {
      const now = inOutpost ? null : readPartnerCall(sim);
      const offered = inOutpost && isCampaignCleared(sim);
      if (!now && !offered) {
        shown = null;
        return shown;
      }
      const key = offered ? keyOf(sim) : '';
      const call = now ? viewOf(now, hero, azimuth) : null;
      if (shown && key === deskKey && same(shown.call, call)) return shown;
      deskKey = key;
      shown = Object.freeze({ desk: offered ? deskOf(sim) : null, call });
      return shown;
    },
  };
}

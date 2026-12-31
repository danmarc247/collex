/** Earning a repair with a finished replay, and using it with the interact key at a broken site. */
import { hubDefForDepth } from '../../level';
import { REPAIR_EARNED } from '../../npc/repairLines.data';
import type { Sim } from '../../world/sim';
import { Player, Position, Run } from '../../world/traits';
import { isCampaignCleared } from '../campaignXp';
import { emit, must, type SimInternal } from '../internal';
import { onReplayFinished } from '../replayContracts/state';
import { REPAIR_REACH, REPAIR_SITES, type RepairSite, type RepairSiteId } from './sites';
import { earnRepair, isRepaired, spendRepair, unspentRepairs } from './state';

export interface ObservedRepair {
  readonly site: RepairSiteId;
  readonly x: number;
  readonly z: number;
  readonly repaired: boolean;
  /** The player stands close enough, and no station takes the key. */
  readonly near: boolean;
  /** Interact restores the site now. */
  readonly ready: boolean;
  /** The site is still broken and replays exist for this character, so a repair can be earned. */
  readonly earnable: boolean;
}

// An ordinary replay and a contract count the same.
onReplayFinished((sim) => {
  if (earnRepair(sim)) emit(sim, { type: 'bark', ...REPAIR_EARNED });
});

/** The site of the outpost the player is in. */
function siteHere(sim: Sim): RepairSite | null {
  const r = sim.world.get(Run);
  if (r?.scene !== 'hub' || sim.level.zoneId) return null;
  const { id } = hubDefForDepth(r.depth);
  return REPAIR_SITES.find((site) => site.id === id) ?? null;
}

/** Let the closest usable target take F when an operator walks past a broken site. */
export function repairDistance(sim: Sim, at: { x: number; z: number }): number {
  if (!unspentRepairs(sim)) return Infinity;
  const site = siteHere(sim);
  if (!site || isRepaired(sim, site.id)) return Infinity;
  const distance = Math.hypot(at.x - site.x, at.z - site.z);
  return distance <= REPAIR_REACH ? distance : Infinity;
}

function inReach(sim: Sim, site: RepairSite): boolean {
  const pe = (sim as SimInternal).player;
  const r = must(sim.world.get(Run));
  if (!pe || r.flow !== 'playing' || r.nearStation !== '' || pe.get(Player)?.state === 'dead') return false;
  const at = must(pe.get(Position));
  return Math.hypot(at.x - site.x, at.z - site.z) <= REPAIR_REACH;
}

/** Once per step. True when the interact key was meant for the site. */
export function repairStep(sim: SimInternal, interactPressed: boolean): boolean {
  if (!interactPressed) return false;
  const site = siteHere(sim);
  if (!site || !inReach(sim, site) || !spendRepair(sim, site.id)) return false;
  emit(sim, { type: 'outpost_repair', site: site.id, x: site.x, z: site.z });
  emit(sim, { type: 'bark', speaker: site.speaker, line: site.line });
  return true;
}

export function readRepair(sim: Sim): ObservedRepair | null {
  const site = siteHere(sim);
  if (!site) return null;
  const repaired = isRepaired(sim, site.id);
  const near = inReach(sim, site);
  return {
    site: site.id,
    x: site.x,
    z: site.z,
    repaired,
    near,
    ready: near && !repaired && unspentRepairs(sim) > 0,
    earnable: near && !repaired && isCampaignCleared(sim),
  };
}

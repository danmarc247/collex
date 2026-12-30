/** What a character keeps about repairs: how many are still unused and which sites are restored. */
import { z } from 'zod';
import type { Sim } from '../../world/sim';
import { isRepairSiteId, REPAIR_SITES, type RepairSiteId } from './sites';

export interface OutpostRepairs {
  /** Earned and not used yet. They wait without limit. */
  unspent: number;
  /** Restored sites, in the order they were chosen. */
  done: RepairSiteId[];
}

type SimWithRepairs = Sim & { outpostRepairs?: OutpostRepairs };

/** Damaged parts fall back on their own: a bad count must not undo a repaired site. */
export const OutpostRepairsSchema = z
  .object({
    unspent: z.number().int().min(0).catch(0),
    done: z
      .array(z.unknown())
      .catch([])
      .transform((ids) => [...new Set(ids.filter(isRepairSiteId))]),
  })
  .transform(({ unspent, done }) => ({
    unspent: Math.min(unspent, REPAIR_SITES.length - done.length),
    done,
  }));

export const isRepaired = (sim: Sim, id: RepairSiteId): boolean =>
  (sim as SimWithRepairs).outpostRepairs?.done.includes(id) ?? false;

export const unspentRepairs = (sim: Sim): number => (sim as SimWithRepairs).outpostRepairs?.unspent ?? 0;

/** Adds one repair. False when every open site already has one waiting. */
export function earnRepair(sim: Sim): boolean {
  const s = sim as SimWithRepairs;
  s.outpostRepairs ??= { unspent: 0, done: [] };
  const state = s.outpostRepairs;
  if (state.unspent >= REPAIR_SITES.length - state.done.length) return false;
  state.unspent++;
  return true;
}

/** Uses one repair on a site. False when there is none or the site is already restored. */
export function spendRepair(sim: Sim, id: RepairSiteId): boolean {
  const state = (sim as SimWithRepairs).outpostRepairs;
  if (!state || state.unspent < 1 || state.done.includes(id)) return false;
  state.unspent--;
  state.done.push(id);
  return true;
}

export function repairsToSave(sim: Sim): OutpostRepairs | undefined {
  const state = (sim as SimWithRepairs).outpostRepairs;
  return state && (state.unspent > 0 || state.done.length > 0) ? structuredClone(state) : undefined;
}

export function applyRepairs(sim: Sim, save: OutpostRepairs | undefined): void {
  (sim as SimWithRepairs).outpostRepairs = save ? structuredClone(save) : undefined;
}

/**
 * The one broken detail of each outpost. It stands at a landmark that is already there, so the sites add
 * nothing to the level: walkable cells and layout stay as they are.
 */
import { hexToWorld } from '../../core';
import { REPAIR_LINES, type RepairLine } from '../../npc/repairLines.data';

export type RepairSiteId = keyof typeof REPAIR_LINES;

export interface RepairSite extends RepairLine {
  /** The outpost it belongs to; each outpost has exactly one. */
  readonly id: RepairSiteId;
  readonly x: number;
  readonly z: number;
}

/** Map cell (column, row) of the landmark; `design.md` of `outpost-restoration` describes each. */
const CELLS: Readonly<Record<RepairSiteId, readonly [col: number, row: number]>> = {
  projection_sanctuary: [8, 19],
  hub_foundry: [3, 11],
  hub_gallery: [5, 22],
  hub_bleach: [10, 10],
  hub_collapse: [25, 28],
};

export const REPAIR_SITES: readonly RepairSite[] = (Object.keys(CELLS) as RepairSiteId[]).map((id) => ({
  id,
  ...hexToWorld(...CELLS[id]),
  ...REPAIR_LINES[id],
}));

export const isRepairSiteId = (id: unknown): id is RepairSiteId =>
  typeof id === 'string' && Object.hasOwn(CELLS, id);

/** How close the player has to stand to restore a site. */
export const REPAIR_REACH = 2.2;

/** Words at the broken detail of each outpost. */
import type { RepairSiteId } from '../../sim/systems';

const SITE_NAMES: Readonly<Record<RepairSiteId, string>> = {
  projection_sanctuary: 'relay post',
  hub_foundry: 'coolant pipe',
  hub_gallery: 'reading lamp',
  hub_bleach: 'service panel',
  hub_collapse: 'cable line',
};

export const repairText = {
  repair: (site: RepairSiteId): string => `F  Repair the ${SITE_NAMES[site]}`,
  earnFirst: (site: RepairSiteId): string =>
    `The ${SITE_NAMES[site]} is broken. Finish a replay to earn a repair.`,
} as const;

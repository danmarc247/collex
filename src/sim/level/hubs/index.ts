import { HUB_BLEACH } from './hub_bleach';
import { HUB_COLLAPSE } from './hub_collapse';
import { HUB_FOUNDRY } from './hub_foundry';
import { HUB_GALLERY } from './hub_gallery';
import { PROJECTION_SANCTUARY } from './projection_sanctuary';
import type { HubDef } from './types';

export type { HubDef, HubFloorRegion, HubFloorSpec, HubId, HubLightSpec, HubStationKind } from './types';
export { HUB_BLEACH, HUB_COLLAPSE, HUB_FOUNDRY, HUB_GALLERY, PROJECTION_SANCTUARY };

/** All five fixed Outpost hub definitions in installment order (I..V). */
export const HUB_DEFS: readonly HubDef[] = [
  PROJECTION_SANCTUARY,
  HUB_FOUNDRY,
  HUB_GALLERY,
  HUB_BLEACH,
  HUB_COLLAPSE,
];

/** Selects a hub definition by installment index `|depth| mod 5`. */
export function hubDefForDepth(depth: number): HubDef {
  const idx = Math.abs(depth | 0) % HUB_DEFS.length;
  return HUB_DEFS[idx] ?? PROJECTION_SANCTUARY;
}

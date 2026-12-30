/** Which weapon of the two highest tiers looks like what. Knows nothing of drawing, so the HUD can ask as well. */
import type { Item, WeaponClass } from '../../sim/items';

type Pair = readonly [string, string];

/** Two Legendary (5) and two Artifact (6) models for each class. The order is part of saved games: never change it. */
export const IMPOSSIBLE: Readonly<Record<WeaponClass, Readonly<Record<5 | 6, Pair>>>> = {
  halberd: { 5: ['halberd_countersigned', 'halberd_undertow'], 6: ['halberd_quarry', 'halberd_orrery'] },
  baton: { 5: ['baton_collars', 'baton_shadow'], 6: ['baton_helix', 'baton_cage'] },
  shotgun: { 5: ['shotgun_elsewhere', 'shotgun_gape'], 6: ['shotgun_absence', 'shotgun_crown'] },
  rifle: { 5: ['rifle_tripwire', 'rifle_slab'], 6: ['rifle_arch', 'rifle_parallax'] },
  proptool: { 5: ['lamp_eclipse', 'lamp_inward'], 6: ['lamp_bent_light', 'lamp_frames'] },
};

/** Models that are built. An item whose own one is missing looks like its class. */
export const READY: ReadonlySet<string> = new Set([
  'halberd_undertow',
  'halberd_quarry',
  'shotgun_absence',
  'rifle_tripwire',
  'rifle_arch',
  'baton_shadow',
  'lamp_inward',
  'lamp_bent_light',
  'baton_cage',
  'shotgun_gape',
  'rifle_slab',
  'halberd_countersigned',
  'halberd_orrery',
  'baton_collars',
  'shotgun_elsewhere',
  'baton_helix',
  'shotgun_crown',
  'rifle_parallax',
  'lamp_eclipse',
  'lamp_frames',
]);

/** The model of an item, or null if it looks like its class. Depends on nothing that changes in the item's life. */
export function impossibleOf(item: Item | null | undefined): string | null {
  if (item?.kind !== 'weapon' || !item.weaponClass || (item.tier !== 5 && item.tier !== 6)) return null;
  const id = IMPOSSIBLE[item.weaponClass][item.tier][item.id & 1] as string;
  return READY.has(id) ? id : null;
}

export const impossibleFile = (id: string, kind: 'glb' | 'webp'): string =>
  `${import.meta.env?.BASE_URL ?? '/'}assets/arsenal/${id}.${kind}`;

import type { PropKind } from '../../../../sim/level';

/** Keep the matching silhouettes at every tier. These also share the level's batched material. */
export const fieldFurniture = new Set<PropKind>([
  'chair',
  'office_chair',
  'table',
  'locker',
  'cart',
  'crate',
  'terminal',
  'vending',
  'dumpster',
]);

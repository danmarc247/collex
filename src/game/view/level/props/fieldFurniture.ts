import type { PropKind } from '../../../../sim/level';

/** Kinds without a model per Zone: the shared kit draws them at every tier, in one batch. */
export const fieldFurniture = new Set<PropKind>([
  'chair',
  'office_chair',
  'table',
  'locker',
  'cart',
  'vending',
]);

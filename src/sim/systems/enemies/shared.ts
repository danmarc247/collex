import type { TraitRecord } from 'koota';
import type { Enemy } from '../../traits';

export { STEP as STEP_S } from '../../sim';
export const TAU = Math.PI * 2;
export const ID_MASK = 0xfffff;
export type EnemyRec = TraitRecord<typeof Enemy>;

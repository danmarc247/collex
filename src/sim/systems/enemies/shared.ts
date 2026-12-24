import type { TraitRecord } from 'koota';
import type { Enemy } from '../../traits';

export { TAU } from '../../math/angles';
export { STEP as STEP_S } from '../../sim';
export const ID_MASK = 0xfffff;
export type EnemyRec = TraitRecord<typeof Enemy>;

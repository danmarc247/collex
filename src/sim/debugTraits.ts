/** Gives a summoned enemy a trait the way a campaign floor does, for the debug console. */
import type { Entity } from 'koota';
import type { SimInternal } from './systems/internal';

/**
 * A volatile foundry brute: burn aura while it lives, marked blast when it dies. Must run before the
 * enemy's first step, which reads this record and builds health, damage and traits from it.
 */
export function makeVolatile(sim: SimInternal, entity: Entity, level: number): void {
  sim.sector2EntityMeta ??= {};
  sim.sector2EntityMeta[entity as number] = {
    entity: entity as number,
    zoneId: 'amber_dew',
    archetypeId: 'slag_brute',
    isBoss: false,
    isCapstone: false,
    affixes: ['volatile_core'],
    act2Affixes: ['volatile'],
    spawnLevel: level,
  };
}

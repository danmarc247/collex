/** Summons a foundry brute the way a campaign floor does, for the debug console and a review jump. */
import type { Entity } from 'koota';
import { moveCircle, type SimInternal, spawnEnemy } from './systems';
import type { Sim } from './world/sim';
import { Player, Position } from './world/traits';

/**
 * Makes a summoned enemy a Slag Brute. Must run before the enemy's first step, which reads this record
 * and builds health, damage and traits from it.
 */
function makeSlagBrute(sim: SimInternal, entity: Entity, level: number, volatile: boolean): void {
  sim.sector2EntityMeta ??= {};
  sim.sector2EntityMeta[entity as number] = {
    entity: entity as number,
    zoneId: 'amber_dew',
    archetypeId: 'slag_brute',
    isBoss: false,
    isCapstone: false,
    affixes: volatile ? ['volatile_core'] : [],
    act2Affixes: volatile ? ['volatile'] : [],
    spawnLevel: level,
  };
}

/** Burn aura while it lives, marked blast when it dies. */
export function makeVolatile(sim: SimInternal, entity: Entity, level: number): void {
  makeSlagBrute(sim, entity, level, true);
}

/** A plain Slag Brute, awake, beside the hero. */
export function placeSlagBrute(simIn: Sim, level: number): void {
  const sim = simIn as SimInternal;
  const hero = sim.world.queryFirst(Player, Position)?.get(Position);
  if (!hero) throw Error('Missing review hero');
  const at = { x: hero.x, z: hero.z };
  for (let i = 0; i < 8 && Math.hypot(at.x - hero.x, at.z - hero.z) < 1.8; i++) {
    Object.assign(at, { x: hero.x, z: hero.z });
    const angle = (i / 8) * Math.PI * 2;
    moveCircle(sim.nav, at, Math.sin(angle) * 2.2, Math.cos(angle) * 2.2, 0.8);
  }
  const angle = Math.atan2(hero.x - at.x, hero.z - at.z);
  const brute = spawnEnemy(sim, 'enforcer', at.x, at.z, {
    pack: 700,
    elite: false,
    level,
    awake: true,
    angle,
  });
  makeSlagBrute(sim, brute, level, false);
}

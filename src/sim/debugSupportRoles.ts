import { SUPPORT_KIND, SUPPORT_ROLES } from './enemies/supportRoles';
import { lineOfSight } from './nav';
import type { Sim } from './sim';
import { moveCircle } from './systems/collide';
import { spawnEnemy } from './systems/combat';
import type { SimInternal } from './systems/internal';
import { setSupportRole } from './systems/supportRoles';
import { Enemy, Health, Player, Position } from './traits';

const RING = { distance: 7, ally: 1.5, places: 32 } as const;

/** One of each support enemy round the hero, asleep, each with a stand-in at half health behind it. */
export function placeSupportReview(simIn: Sim): void {
  const sim = simIn as SimInternal;
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  const hero = sim.world.queryFirst(Player, Position)?.get(Position);
  if (!hero) throw Error('Missing review hero');
  // From each direction, as far as the hero sees; the farthest places come first.
  const places = Array.from({ length: RING.places }, (_, i) => {
    const angle = (i / RING.places) * Math.PI * 2;
    const at = { ...hero };
    moveCircle(sim.nav, at, Math.sin(angle) * RING.distance, Math.cos(angle) * RING.distance, 0.5);
    return { ...at, distance: Math.hypot(at.x - hero.x, at.z - hero.z) };
  })
    .filter((p) => lineOfSight(sim.nav, sim.level, hero.x, hero.z, p.x, p.z))
    .sort((a, b) => b.distance - a.distance);
  const taken: { x: number; z: number }[] = [];
  SUPPORT_ROLES.forEach((role, i) => {
    const free = (gap: number) =>
      places.find((p) => taken.every((t) => Math.hypot(t.x - p.x, t.z - p.z) >= gap));
    const at = free(5) ?? free(3) ?? free(1.5);
    if (!at) throw Error('Missing review place');
    taken.push(at);
    const angle = Math.atan2(hero.x - at.x, hero.z - at.z);
    const own = { pack: 700 + i, elite: false, level: 5, awake: false, angle };
    setSupportRole(sim, spawnEnemy(sim, SUPPORT_KIND, at.x, at.z, own), role);
    const behind = { x: at.x, z: at.z };
    moveCircle(sim.nav, behind, -Math.sin(angle) * RING.ally, -Math.cos(angle) * RING.ally, 0.5);
    const ally = spawnEnemy(sim, SUPPORT_KIND, behind.x, behind.z, own);
    const health = ally.get(Health);
    if (health) ally.set(Health, { hp: health.max / 2, max: health.max });
  });
}

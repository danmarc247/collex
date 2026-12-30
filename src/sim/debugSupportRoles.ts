import { SUPPORT_KIND, SUPPORT_ROLES } from './enemies';
import { moveCircle, type SimInternal, setSupportRole, spawnEnemy } from './systems';
import { lineOfSight } from './world/nav';
import type { Sim } from './world/sim';
import { Enemy, Health, Player, Position } from './world/traits';

const RING = { distance: 7, ally: 1.5, places: 32 } as const;

/** Where the four stand from the hero, in metres: a row on the side away from the camera. */
const ROW = [
  [-4.2, 1.6],
  [-3.8, -1.4],
  [0.8, -3.4],
  [1.8, -6],
] as const;
/** They hold their pose for half an hour. */
const STILL = -30 * 60 * 60;

/** The four support enemies alone in a row beside the hero. Nobody moves, so that only the outlines count. */
export function lineUpSupport(simIn: Sim): void {
  const sim = simIn as SimInternal;
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  const hero = sim.world.queryFirst(Player, Position)?.get(Position);
  if (!hero) throw Error('Missing review hero');
  SUPPORT_ROLES.forEach((role, i) => {
    const [x, z] = ROW[i] as (typeof ROW)[number];
    // Half turned to the camera, which looks from +x and +z.
    const own = { pack: 700 + i, elite: false, level: 5, awake: true, angle: Math.PI / 4 };
    const e = spawnEnemy(sim, SUPPORT_KIND, hero.x + x, hero.z + z, own);
    setSupportRole(sim, e, role);
    const enemy = e.get(Enemy);
    if (enemy) e.set(Enemy, { ...enemy, state: 'frozen', stateSteps: STILL });
  });
}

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

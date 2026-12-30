/** Debug → REVIEW: a scaled replay with an operator on the line and the one situation they call. */
import { choosePartner, isPartnerId, moveCircle, type SimInternal, spawnEnemy } from './systems';
import type { Sim } from './world/sim';
import { Enemy, Facing, Player, Position, Run } from './world/traits';

const STAGE = { level: 27, behind: 13, group: 4, boss: 5, left: 8, places: 16 } as const;

const operatorOf = (reviewId: string) => {
  const id = reviewId.replace('partner-', '');
  if (!isPartnerId(id)) throw Error(`Missing review operator ${id}`);
  return id;
};

/** Still in the outpost: the campaign counts as cleared, so the next Zone is a scaled replay. */
export function askReviewPartner(sim: Sim, reviewId: string): void {
  (sim as Sim & { finaleBossDefeated?: boolean }).finaleBossDefeated = true;
  // Before the Zone is loaded, so that its enemies have the level of a replay.
  const run = sim.world.get(Run);
  if (run) sim.world.set(Run, { ...run, level: STAGE.level });
  if (!choosePartner(sim, operatorOf(reviewId))) throw Error('Missing review partner');
}

/** In the Zone: a group behind the hero, a boss in front of them, or the last eight of the floor. */
export function stagePartnerReview(simIn: Sim, reviewId: string): void {
  const sim = simIn as SimInternal;
  const pe = sim.world.queryFirst(Player, Position, Facing);
  const hero = pe?.get(Position);
  if (!pe || !hero) throw Error('Missing review hero');
  const enemies = [...sim.world.query(Enemy, Position)];
  const operator = operatorOf(reviewId);
  if (operator === 'pell') {
    const far = enemies
      .map((e) => ({ e, at: e.get(Position) ?? hero }))
      .sort(
        (a, b) => Math.hypot(b.at.x - hero.x, b.at.z - hero.z) - Math.hypot(a.at.x - hero.x, a.at.z - hero.z),
      );
    for (const { e } of far.slice(STAGE.left)) e.destroy();
    // The call belongs to the end of a floor, which has kills behind it.
    sim.levelKills = far.length - STAGE.left;
    return;
  }
  const reach = operator === 'kroll' ? STAGE.behind : STAGE.boss;
  // The direction with the longest free way, so that everybody stands on open floor.
  let best = { x: hero.x, z: hero.z, distance: 0, angle: 0 };
  for (let i = 0; i < STAGE.places; i++) {
    const angle = (i / STAGE.places) * Math.PI * 2;
    const at = { ...hero };
    moveCircle(sim.nav, at, Math.sin(angle) * reach, Math.cos(angle) * reach, 0.6);
    const distance = Math.hypot(at.x - hero.x, at.z - hero.z);
    if (distance > best.distance + 0.01) best = { ...at, distance, angle };
  }
  const own = { elite: false, level: STAGE.level, awake: true, angle: best.angle + Math.PI };
  if (operator === 'solis') {
    spawnEnemy(sim, 'understudy', best.x, best.z, { ...own, pack: 800 });
    return;
  }
  const away = best.angle + Math.PI;
  pe.set(Facing, { angle: away, prev: away });
  for (let i = 0; i < STAGE.group; i++) {
    const at = { x: best.x, z: best.z };
    const turn = (i / STAGE.group) * Math.PI * 2;
    moveCircle(sim.nav, at, Math.sin(turn), Math.cos(turn), 0.5);
    spawnEnemy(sim, 'standin', at.x, at.z, { ...own, pack: 800 });
  }
}

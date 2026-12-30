/**
 * Floor marks of the rogue inspector: a double ring that tells them from other elites, and the lanes of the
 * barrage. The volley and the leap have the marker that every attack has.
 */
import { ACT5_ENEMY_ROSTER } from '../../../../sim/enemies';
import { BARRAGE_LENGTH, barrageAngle, readInspector } from '../../../../sim/systems';
import { enemyPose, type SectorFrame } from './frame';
import { progressOf } from './marks';

const ARBITER = ACT5_ENEMY_ROSTER.astrolabe_arbiter;
const BOLTS = ARBITER.mechanic.kind === 'astrolabe_aegis' ? ARBITER.mechanic.barrageProjectileCount : 0;
/** Pale on dark floors, ink on the white ones of Sector IV. */
const RING = { pale: 0xffe2c8, ink: 0x3a1a0c, alpha: 0.85, width: 0.07, gap: 0.2 } as const;

export function inspectorMarks(f: SectorFrame, whiteFloor: boolean): void {
  const rival = readInspector(f.sim);
  if (!rival || rival.phase === 'ahead' || rival.phase === 'beaten') return;
  if (rival.barrage) {
    const { aim, left, warnSteps } = rival.barrage;
    const p = progressOf(left - f.alpha, warnSteps);
    for (let i = 0; i < BOLTS; i++)
      f.marks.attackLane(aim.x, aim.z, barrageAngle(aim, i), BARRAGE_LENGTH, ARBITER.projectileRadius * 2, p);
  }
  const pose = enemyPose(f, rival.id);
  if (!pose) return;
  const color = whiteFloor ? RING.ink : RING.pale;
  for (const r of [pose.radius + 0.35, pose.radius + 0.35 + RING.gap])
    f.marks.ring(pose.x, pose.z, r, color, RING.alpha, RING.width);
}

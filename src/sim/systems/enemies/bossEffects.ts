import type { Entity } from 'koota';
import { isPointInBossAttack } from '../../ai/bossChoreography';
import type { Act2EnemyKind } from '../../enemies/act2FoundryRoster';
import type { EnemyKind } from '../../level';
import { Enemy, Position } from '../../traits';
import { applyAilmentBuildup } from '../ailments';
import type { Target } from '../attackTurns';
import { drainPendingBossAddSpawns, drainPendingBossAttackEffects } from '../bossChoreography';
import { moveCircle } from '../collide';
import { hurtPlayer, spawnEnemy } from '../combat';
import { must, type SimInternal } from '../internal';
import { initializeLiveEnemies } from './initialize';
import { TAU } from './shared';

export function applyBossEffects(
  sim: SimInternal,
  player: Target | null,
  pe: Entity | null,
  pp: { x: number; z: number } | null,
): void {
  const world = sim.world;
  // Spawn any Sector 2 boss phase-transition adds queued by bossChoreography.
  const addSpawns = drainPendingBossAddSpawns(world);
  if (addSpawns.length > 0) {
    const baseKindMap: Record<Act2EnemyKind, Exclude<EnemyKind, 'understudy'>> = {
      foundry_smelter: 'heretic',
      ferrofluid_hound: 'runner',
      sodium_arc_drone: 'drone',
      slag_brute: 'enforcer',
    };
    const currentEnemyCount = world.query(Enemy).length;
    if (currentEnemyCount < 60) {
      for (const req of addSpawns) {
        const baseKind = baseKindMap[req.addKind];
        for (let k = 0; k < req.count; k++) {
          const angle = (k / Math.max(1, req.count)) * TAU;
          const p = { x: req.originX, z: req.originZ };
          moveCircle(sim.nav, p, Math.sin(angle) * 2.6, Math.cos(angle) * 2.6, 0.45);
          const addEntity = spawnEnemy(sim, baseKind, p.x, p.z, {
            pack: 9999,
            elite: false,
            level: req.level,
            awake: true,
            angle,
          });
          must(sim.enemyExtra.get(addEntity)).bossAdd = true;
          sim.sector2EntityMeta ??= {};
          sim.sector2EntityMeta[addEntity as number] = {
            entity: addEntity as number,
            zoneId: req.zoneId,
            archetypeId: req.addKind,
            isBoss: false,
            isCapstone: false,
            affixes: [],
            act2Affixes: [],
            spawnLevel: req.level,
          };
        }
      }
      initializeLiveEnemies(sim, false);
    }
  }

  // Apply active Sector 2 boss attack hits & magnetic vortex pulls from bossChoreography.
  const bossEffects = drainPendingBossAttackEffects(world);
  if (bossEffects.length > 0 && player && pe && pp) {
    const bossEntities = new Map<number, Entity>();
    for (const be of world.query(Enemy)) {
      bossEntities.set(be as number, be);
    }
    for (const fx of bossEffects) {
      const bossEnt = bossEntities.get(fx.bossEntity) ?? null;
      if (fx.isVortexPull) {
        const dx = fx.attack.originX - pp.x;
        const dz = fx.attack.originZ - pp.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.8 && dist <= fx.attack.rangeMeters + player.r) {
          moveCircle(sim.nav, pp, (dx / dist) * 0.09, (dz / dist) * 0.09, player.r);
          pe.set(Position, pp);
          player.x = pp.x;
          player.z = pp.z;
        }
      }
      if (fx.firstActiveStep && isPointInBossAttack(fx.attack, player.x, player.z, player.r)) {
        const { originX, originZ, windupTicks } = fx.attack;
        const opts = { warnSteps: windupTicks };
        if (hurtPlayer(sim, fx.damage, originX, originZ, fx.knockbackMeters, bossEnt, opts)) {
          if (fx.ailment) {
            applyAilmentBuildup(sim, fx.ailment, 22, fx.capstonePattern, bossEnt ?? undefined);
          }
        }
      }
    }
  }
}

import type { Entity } from 'koota';
import type { Vec2XZ } from '../../ai/enemyRoaming';
import { ACT2_AFFIX_DEFS, ACT2_ENEMY_ROSTER, isAct2PhaseWindowActive } from '../../enemies/act2FoundryRoster';
import { Health, Position } from '../../traits';
import { applyAilmentBuildup } from '../ailments';
import type { Target } from '../attackTurns';
import { moveCircle } from '../collide';
import type { EnemyLiveState } from '../combat';
import { SMELTER_AURA_RADIUS } from '../enemyAuras';
import { createEnemyMap } from '../enemyMap';
import { emit, type SimInternal } from '../internal';
import { STEP_S } from './shared';

export const getSmelterHeatMap = createEnemyMap<number>().ensure;

export function stepFoundryEffects(
  sim: SimInternal,
  e: Entity,
  live: EnemyLiveState,
  archetypeId: EnemyLiveState['archetypeId'],
  pos: Vec2XZ,
  tick: number,
  player: Target | null,
  pe: Entity | null,
  pp: { x: number; z: number } | null,
): void {
  if ((live.arcChainCooldownSteps ?? 0) > 0)
    live.arcChainCooldownSteps = (live.arcChainCooldownSteps ?? 1) - 1;
  if ((live.regenCooldownSteps ?? 0) > 0) {
    live.regenCooldownSteps = (live.regenCooldownSteps ?? 1) - 1;
  } else if (
    archetypeId === 'ferrofluid_hound' &&
    ACT2_ENEMY_ROSTER.ferrofluid_hound.mechanic.kind === 'ferrofluid_lunge'
  ) {
    const mech = ACT2_ENEMY_ROSTER.ferrofluid_hound.mechanic;
    live.ferroArmor = Math.min(mech.ferroArmorMax, (live.ferroArmor ?? 0) + mech.ferroArmorRegenPerStep);
    const h = e.get(Health);
    if (h && h.hp > 0 && h.hp < h.max) {
      h.hp = Math.min(h.max, h.hp + mech.ferroArmorRegenPerStep);
      e.set(Health, h);
    }
  }

  if (
    archetypeId === 'foundry_smelter' &&
    ACT2_ENEMY_ROSTER.foundry_smelter.mechanic.kind === 'thermal_crucible'
  ) {
    const mech = ACT2_ENEMY_ROSTER.foundry_smelter.mechanic;
    const worldHeatMap = getSmelterHeatMap(sim.world);
    const prevHeat = worldHeatMap.get(e) ?? 0;
    const pDist = player ? Math.hypot(player.x - pos.x, player.z - pos.z) : Number.POSITIVE_INFINITY;
    if (pDist <= ACT2_ENEMY_ROSTER.foundry_smelter.attackRange) {
      worldHeatMap.set(e, Math.min(mech.heatCapacity, prevHeat + mech.heatPerStepInRange));
      if (pDist <= SMELTER_AURA_RADIUS) {
        applyAilmentBuildup(sim, 'burn', 0.45, 'foundry_smelter_aura', e);
      }
    } else {
      worldHeatMap.set(e, Math.max(0, prevHeat - mech.heatDecayPerStep));
    }
  }

  if (live.act2Affixes && live.act2Affixes.length > 0) {
    if (live.act2Affixes.includes('shielded') && (live.maxShieldPool ?? 0) > 0) {
      if ((live.shieldRegenDelaySteps ?? 0) > 0) {
        live.shieldRegenDelaySteps = (live.shieldRegenDelaySteps ?? 1) - 1;
      } else if ((live.shieldPool ?? 0) < (live.maxShieldPool ?? 0)) {
        live.shieldPool = Math.min(
          live.maxShieldPool ?? 0,
          (live.shieldPool ?? 0) + ACT2_AFFIX_DEFS.shielded.shieldRegenPerStep,
        );
      }
    }
    if (live.act2Affixes.includes('ferrofluid_surge') && player && pe && pp) {
      const def = ACT2_AFFIX_DEFS.ferrofluid_surge;
      const ddx = pos.x - pp.x;
      const ddz = pos.z - pp.z;
      const pDist = Math.hypot(ddx, ddz);
      if (pDist > 0.7 && pDist <= def.magneticPullRadius + player.r) {
        const pull = def.magneticPullStrength * STEP_S;
        moveCircle(sim.nav, pp, (ddx / pDist) * pull, (ddz / pDist) * pull, player.r);
        pe.set(Position, pp);
        player.x = pp.x;
        player.z = pp.z;
        if ((tick + ((e as number) & 15)) % 30 === 0) {
          emit(sim, {
            type: 'affix',
            affix: 'ferrofluid_surge',
            ...(archetypeId && archetypeId !== 'understudy' ? { archetype: archetypeId } : {}),
            x: pos.x,
            z: pos.z,
          });
        }
      }
    }
    if (live.act2Affixes.includes('thermal_crucible') && player) {
      const def = ACT2_AFFIX_DEFS.thermal_crucible;
      if (def.ailment && Math.hypot(player.x - pos.x, player.z - pos.z) <= def.ailment.proximityRange) {
        applyAilmentBuildup(sim, 'burn', def.ailment.proximityBuildupPerStep, 'thermal_crucible', e);
        if ((tick + ((e as number) & 15)) % 30 === 0) {
          emit(sim, {
            type: 'affix',
            affix: 'thermal_crucible',
            ...(archetypeId && archetypeId !== 'understudy' ? { archetype: archetypeId } : {}),
            x: pos.x,
            z: pos.z,
          });
        }
      }
    }
    if (live.act2Affixes.includes('volatile') && player) {
      const def = ACT2_AFFIX_DEFS.volatile;
      if (def.ailment && Math.hypot(player.x - pos.x, player.z - pos.z) <= def.ailment.proximityRange) {
        applyAilmentBuildup(sim, 'burn', def.ailment.proximityBuildupPerStep, 'volatile', e);
      }
    }
    if (
      live.act2Affixes.includes('phased') &&
      isAct2PhaseWindowActive(ACT2_AFFIX_DEFS.phased, tick) &&
      tick % 60 === 0
    ) {
      emit(sim, {
        type: 'affix',
        affix: 'phased',
        ...(archetypeId && archetypeId !== 'understudy' ? { archetype: archetypeId } : {}),
        x: pos.x,
        z: pos.z,
      });
    }
  }
}

import type { Entity } from 'koota';
import {
  ACT2_CAPSTONE_ATTACK_SPECS,
  ACT2_CAPSTONE_BOSS_SPEC,
  LATE_ZONE_BOSS_PROFILES,
  SECTOR2_ZONE_BOSS_PROFILES,
  stepBossChoreography,
} from '../../enemies';
import { ENEMY, ENEMY_STATS } from '../../tuning';
import { Enemy, Health, Position } from '../../world/traits';
import { emit, must, type SimInternal } from '../internal';
import {
  alignAttackToZonePhasePool,
  buildSector2BossAttackInstance,
  pickSector2Act2Pattern,
} from './patterns';
import { registerLiveBoss } from './register';
import { ACT2_TO_CAPSTONE_PATTERN, DEFAULT_SECTOR2_ZONE_ID } from './specs';
import { getWorldBossStore, zoneBossSoundId } from './state';
import type { LiveBossChoreographyState } from './types';

/** Audio and view cue of a zone boss outside Sector II. */
function emitZoneBossEvent(
  sim: SimInternal,
  entity: Entity,
  state: LiveBossChoreographyState,
  action: 'telegraph' | 'attack',
  pos: { x: number; z: number },
): void {
  const soundId = zoneBossSoundId(sim.world, entity);
  emit(sim, {
    type: 'boss',
    action,
    kind: state.bossArchetype,
    ...(soundId ? { archetype: soundId } : {}),
    phase: state.phase,
    x: pos.x,
    z: pos.z,
  });
}

/**
 * Advances live boss invulnerability timers (`invulnTicks`), phase-shift ring telegraphs,
 * and 3-phase attack choreography once per `1/60 s` fixed step.
 */
export function stepLiveBossChoreography(sim: SimInternal): void {
  const store = getWorldBossStore(sim.world);
  const pPos = sim.player && sim.world.has(sim.player) ? sim.player.get(Position) : undefined;
  const targetX = pPos?.x ?? sim.level.start.x;
  const targetZ = pPos?.z ?? sim.level.start.z;

  // Prune dead or despawned bosses first.
  for (const ent of store.bosses.keys()) {
    if (!sim.world.has(ent) || !ent.has(Enemy)) {
      store.bosses.delete(ent);
    }
  }

  for (const e of sim.world.query(Enemy, Position, Health)) {
    const E = must(e.get(Enemy));
    if (E.kind !== 'understudy' || E.state === 'dead') continue;
    const h = must(e.get(Health));
    if (h.hp <= 0) continue;

    const state = registerLiveBoss(sim, e);
    if (state.external) continue;
    const floorDamageMult = sim.enemyExtra.get(e)?.floorDamage ?? 1;
    const pos = must(e.get(Position));

    const sectorPhases = state.sector === 3 || state.sector === 4;
    if (state.invulnTicks > 0 || state.activePhaseShiftRing) {
      if (!sectorPhases) state.invulnTicks--;
      if (state.invulnTicks <= 0) {
        state.invulnTicks = 0;
        state.activePhaseShiftRing = null;
      } else if (state.activePhaseShiftRing) {
        const total = state.activePhaseShiftRing.totalTicks;
        state.activePhaseShiftRing = {
          ...state.activePhaseShiftRing,
          originX: pos.x,
          originZ: pos.z,
          remainingTicks: state.invulnTicks,
          progress: Math.max(0, Math.min(1, (total - state.invulnTicks) / total)),
          active: true,
        };
      }
    }

    const paused = !E.awake || state.invulnTicks > 0;
    const stepRes = stepBossChoreography(state.sequencer, {
      phase: sectorPhases ? state.phase : undefined,
      hp: h.hp,
      maxHp: h.max,
      bossX: pos.x,
      bossZ: pos.z,
      targetX,
      targetZ,
      paused,
    });

    if (state.sector === 2) {
      const startedTelegraph = stepRes.events.find((ev) => ev.type === 'telegraph_start');
      if (startedTelegraph && stepRes.telegraphingAttack) {
        const act2Pattern = pickSector2Act2Pattern(state, stepRes.telegraphingAttack.attackIndex);
        const capstonePattern = ACT2_TO_CAPSTONE_PATTERN[act2Pattern];
        const s2Attack = buildSector2BossAttackInstance(
          state,
          act2Pattern,
          stepRes.telegraphingAttack.attackIndex,
          pos.x,
          pos.z,
          targetX,
          targetZ,
        );
        state.sequencer.currentAttack = s2Attack;
        state.sequencer.lastPattern = s2Attack.pattern;
        state.activeAct2Pattern = act2Pattern;
        state.activeCapstonePattern = capstonePattern;

        emit(sim, {
          type: 'boss',
          action: 'telegraph',
          kind: state.bossArchetype,
          archetype: state.bossArchetype,
          phase: state.phase,
          x: pos.x,
          z: pos.z,
        });
        emit(sim, {
          type: 'telegraph',
          entity: e as number,
          kind: 'understudy',
          archetype: state.bossArchetype,
          phase: state.phase,
          x: pos.x,
          z: pos.z,
          angle: s2Attack.angle,
          arc: s2Attack.arcRad,
          range: s2Attack.rangeMeters,
          steps: s2Attack.windupTicks,
        });
      }

      const enteredActive = stepRes.events.some((ev) => ev.type === 'attack_active');
      if (enteredActive) {
        emit(sim, {
          type: 'boss',
          action: 'attack',
          kind: state.bossArchetype,
          archetype: state.bossArchetype,
          phase: state.phase,
          x: pos.x,
          z: pos.z,
        });
      }

      if (stepRes.telegraphingAttack) {
        const activeAttack = state.sequencer.currentAttack ?? stepRes.telegraphingAttack;
        const progress = Math.max(0, Math.min(1, stepRes.statusTick / Math.max(1, activeAttack.windupTicks)));
        state.activeAttackTelegraph = {
          kind: 'boss_attack',
          entity: e as number,
          zoneId: state.zoneId,
          ...(state.sector2ZoneId ? { sector2ZoneId: state.sector2ZoneId } : {}),
          bossArchetype: state.bossArchetype,
          ...(state.activeCapstonePattern ? { capstonePattern: state.activeCapstonePattern } : {}),
          phase: state.phase,
          attack: activeAttack,
          progress,
          active: true,
        };
      } else if (stepRes.activeAttack) {
        const activeAttack = state.sequencer.currentAttack ?? stepRes.activeAttack;
        const act2Pattern = state.activeAct2Pattern ?? 'slag_cleave';
        const capstonePattern = state.activeCapstonePattern ?? ACT2_TO_CAPSTONE_PATTERN[act2Pattern];
        const spec = ACT2_CAPSTONE_ATTACK_SPECS[act2Pattern];
        const baseDamage = state.isCapstone
          ? ACT2_CAPSTONE_BOSS_SPEC.baseDamage
          : SECTOR2_ZONE_BOSS_PROFILES[state.sector2ZoneId ?? DEFAULT_SECTOR2_ZONE_ID].baseDamage;
        const levelScale = 1 + 0.14 * Math.max(0, E.level - 1);
        const damage = Math.round(baseDamage * floorDamageMult * levelScale * activeAttack.damageMultiplier);

        state.activeAttackTelegraph = {
          kind: 'boss_attack',
          entity: e as number,
          zoneId: state.zoneId,
          ...(state.sector2ZoneId ? { sector2ZoneId: state.sector2ZoneId } : {}),
          bossArchetype: state.bossArchetype,
          capstonePattern,
          phase: state.phase,
          attack: activeAttack,
          progress: 1,
          active: true,
        };

        store.pendingAttackEffects.push({
          bossEntity: e as number,
          bossArchetype: state.bossArchetype,
          capstonePattern,
          attack: activeAttack,
          damage,
          knockbackMeters: spec.knockbackMeters,
          ailment: spec.ailment === 'thermal_burn' ? 'burn' : spec.ailment === 'arc_shock' ? 'shock' : null,
          isVortexPull: act2Pattern === 'magnetic_vortex_pull',
          firstActiveStep: enteredActive || stepRes.statusTick === 0,
        });
      } else {
        state.activeAttackTelegraph = null;
      }
      continue;
    }

    if (stepRes.telegraphingAttack) {
      const aligned = alignAttackToZonePhasePool(state, stepRes.telegraphingAttack);
      const progress = Math.max(0, Math.min(1, stepRes.statusTick / Math.max(1, aligned.windupTicks)));
      state.activeAttackTelegraph = {
        kind: 'boss_attack',
        entity: e as number,
        zoneId: state.zoneId,
        phase: state.phase,
        attack: aligned,
        progress,
        active: true,
      };
      if (stepRes.events.some((ev) => ev.type === 'telegraph_start'))
        emitZoneBossEvent(sim, e, state, 'telegraph', pos);
    } else if (stepRes.activeAttack) {
      // the attack that was telegraphed, never re-drawn: what was shown is what hits
      const attack = stepRes.activeAttack;
      state.activeAttackTelegraph = {
        kind: 'boss_attack',
        entity: e as number,
        zoneId: state.zoneId,
        phase: state.phase,
        attack,
        progress: 1,
        active: true,
      };
      const firstActiveStep = stepRes.events.some((ev) => ev.type === 'attack_active');
      if (firstActiveStep) {
        emitZoneBossEvent(sim, e, state, 'attack', pos);
        store.pendingAttackEffects.push({
          bossEntity: e as number,
          bossArchetype: state.bossArchetype,
          capstonePattern: attack.pattern,
          attack,
          damage: Math.round(
            (state.lateZoneId
              ? LATE_ZONE_BOSS_PROFILES[state.lateZoneId].baseDamage
              : ENEMY_STATS.understudy.damage) *
              floorDamageMult *
              (1 + ENEMY.levelScale * Math.max(0, E.level - 1)) *
              attack.damageMultiplier,
          ),
          knockbackMeters: attack.knockbackMeters,
          ailment: null,
          isVortexPull: false,
          firstActiveStep,
        });
      }
    } else {
      state.activeAttackTelegraph = null;
    }
  }
}

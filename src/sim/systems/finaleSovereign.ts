/**
 * The Pale Sovereign's own attacks in the finale: a ground fissure in Opening, a shockwave and a ground
 * fissure below 75 percent health, and a sweeping laser as well below 40 percent. Its body and melee are
 * those of the `understudy`. The attacks are shown through the boss telegraphs the view already draws.
 */
import type { Entity } from 'koota';
import {
  ACT5_FINALE_ATTACK_SPECS,
  ACT5_FINALE_BOSS_SPEC,
  type Act5FinaleBossPhase,
  type Act5ResonanceShockwaveRing,
  type Act5SweepingLaserState,
  type BossAttackInstance,
  createAct5ResonanceShockwave,
  createAct5SweepingLaser,
  resolveAct5FinaleBossPhase,
  stepAct5ResonanceShockwave,
  stepAct5SweepingLaser,
} from '../enemies';
import { Body, Clock, Enemy, Health, Player, Position } from '../world/traits';
import { type LiveBossChoreographyState, registerLiveBoss } from './bossChoreography';
import { enemyDamage, hurtPlayer } from './combat';
import { createFissure, type FissureAttack, stepFissure } from './finaleFissure';
import { FINALE_ARENA } from './finaleTuning';
import { emit, must, type SimInternal } from './internal';

interface SpecialAttack {
  readonly kind: 'ring' | 'laser' | 'fissure';
  /** Steps of warning left; 0 while it runs. */
  windup: number;
  ring: Act5ResonanceShockwaveRing | null;
  laser: Act5SweepingLaserState | null;
  fissure: FissureAttack | null;
  /** One attack hits once. */
  struck: boolean;
}

export interface SovereignAttacks {
  special: SpecialAttack | null;
  rest: number;
  /** Special attacks so far; they follow `ORDER`. */
  specials: number;
  phase: Act5FinaleBossPhase;
  telegraphIndex: number;
}

export function createSovereignAttacks(): SovereignAttacks {
  return { special: null, rest: FINALE_ARENA.specialRestSteps, specials: 0, phase: 0, telegraphIndex: 0 };
}

/** Drops the running attack and its warning, for example when the core opens. */
export function stopSovereignAttacks(sim: SimInternal, st: SovereignAttacks, boss: Entity): void {
  st.special = null;
  registerLiveBoss(sim, boss).activeAttackTelegraph = null;
}

function publish(
  st: SovereignAttacks,
  live: LiveBossChoreographyState,
  attack: Pick<BossAttackInstance, 'pattern' | 'shape' | 'originX' | 'originZ' | 'angle' | 'rangeMeters'> &
    Partial<BossAttackInstance>,
  progress: number,
): void {
  live.activeAttackTelegraph = {
    kind: 'boss_attack',
    entity: live.entity as number,
    zoneId: live.zoneId,
    phase: live.phase,
    progress,
    active: true,
    attack: {
      attackIndex: ++st.telegraphIndex,
      phase: live.phase,
      callout: '',
      targetX: attack.originX,
      targetZ: attack.originZ,
      windupTicks: 0,
      activeTicks: 0,
      recoveryTicks: 0,
      arcRad: Math.PI * 2,
      innerRadiusMeters: 0,
      widthMeters: 1,
      subCount: 1,
      damageMultiplier: 1,
      knockbackMeters: 0,
      segments: [],
      ...attack,
    },
  };
}

/** The view and the sounds know its phases from 1 to 3. */
type ShownPhase = LiveBossChoreographyState['phase'];

function announce(
  sim: SimInternal,
  action: 'telegraph' | 'attack' | 'phase',
  phase: ShownPhase,
  at: { x: number; z: number },
): void {
  emit(sim, { type: 'boss', action, kind: 'pale_sovereign', phase, x: at.x, z: at.z });
}

/** Its core opens: the countdown of the last phase runs. */
export function announceCollapse(sim: SimInternal, boss: Entity): void {
  const { x, z } = must(boss.get(Position));
  emit(sim, {
    type: 'enemy_ability',
    archetype: 'pale_sovereign',
    action: 'singularity_core_overload',
    x,
    z,
  });
}

const RING = ACT5_FINALE_ATTACK_SPECS.resonance_shockwave_ring;
const LASER = ACT5_FINALE_ATTACK_SPECS.dimensional_fold_laser_sweep;
/** The turn of the special attacks in Opening (0), once the rings have begun (1), in the folded room (2) and at the end (3). */
const ORDER = {
  0: ['fissure'],
  1: ['ring', 'fissure'],
  2: ['laser', 'ring', 'laser', 'ring', 'fissure'],
  3: ['ring'],
} as const;

/** Shockwave and laser of the Pale Sovereign. Returns true in the step a shockwave leaves it. */
export function stepSovereignAttacks(sim: SimInternal, st: SovereignAttacks, boss: Entity): boolean {
  const live = registerLiveBoss(sim, boss);
  const h = must(boss.get(Health));
  const at = must(boss.get(Position));
  const phase = resolveAct5FinaleBossPhase(h.hp, h.max);
  const spec = ACT5_FINALE_BOSS_SPEC.phases[phase];
  if (phase > st.phase) {
    st.phase = phase;
    st.special = null;
    st.rest = spec.invulnerabilityStepsOnEntry;
    live.invulnTicks = spec.invulnerabilityStepsOnEntry;
    announce(sim, 'phase', Math.min(3, phase + 1) as ShownPhase, at);
  } else if (live.invulnTicks > 0) live.invulnTicks--;
  // The finale counts from 0 (sealed); everything that shows a boss phase counts from 1.
  live.phase = Math.min(3, st.phase + 1) as LiveBossChoreographyState['phase'];
  live.activeAttackTelegraph = null;

  if (!st.special) {
    if (st.rest-- > 0) return false;
    const kind = ORDER[phase][st.specials++ % ORDER[phase].length] ?? 'ring';
    const windup = Math.round((kind === 'laser' ? LASER : RING).windupSteps * spec.cadenceMultiplier);
    st.special = { kind, windup, ring: null, laser: null, fissure: null, struck: false };
    announce(sim, 'telegraph', live.phase, at);
  }

  const special = st.special;
  const pe = sim.player;
  if (!pe) return false;
  const pos = must(pe.get(Position));
  const P = must(pe.get(Player));
  const player = { x: pos.x, y: pos.z, radius: must(pe.get(Body)).radius, jumping: P.state === 'dodge' };
  const damage =
    enemyDamage('understudy', must(boss.get(Enemy)).level, false) *
    FINALE_ARENA.bossDamageMult *
    spec.damageMultiplier *
    (special.kind === 'laser' ? LASER : RING).damageMult;
  let released = false;
  let hit = false;

  if (special.kind === 'fissure') {
    special.fissure ??= createFissure(live.phase, must(sim.world.get(Clock)).seed, st.specials, at, pos);
    const { attack } = special.fissure;
    if (special.fissure.step === attack.windupTicks) announce(sim, 'attack', live.phase, at);
    const res = stepFissure(special.fissure, { x: pos.x, z: pos.z, radius: player.radius });
    if (res.hit && !special.struck) {
      const raw =
        enemyDamage('understudy', must(boss.get(Enemy)).level, false) *
        FINALE_ARENA.bossDamageMult *
        attack.damageMultiplier;
      special.struck = hurtPlayer(sim, Math.round(raw), at.x, at.z, attack.knockbackMeters, boss, {
        sourceKind: 'hazard',
        warnSteps: attack.windupTicks,
        threat: `sovereign:${st.specials}`,
      });
    }
    if (res.done) st.special = null;
    else publish(st, live, attack, res.progress);
  } else if (special.kind === 'ring') {
    if (!special.ring) {
      const total = Math.round(RING.windupSteps * spec.cadenceMultiplier);
      publish(
        st,
        live,
        {
          pattern: 'halo_charge',
          shape: 'halo_ring',
          originX: at.x,
          originZ: at.z,
          angle: 0,
          rangeMeters: FINALE_ARENA.ringWarningRadius,
          innerRadiusMeters: RING.innerRadiusMeters,
        },
        1 - special.windup / total,
      );
      if (special.windup-- > 0) return false;
      special.ring = createAct5ResonanceShockwave(at.x, at.z, phase);
      released = true;
      announce(sim, 'attack', live.phase, at);
    }
    const res = stepAct5ResonanceShockwave(special.ring, player);
    special.ring = res.ring;
    hit = res.hitPlayer;
    if (!res.ring.active) st.special = null;
    else {
      const half = res.ring.thicknessMeters / 2;
      publish(
        st,
        live,
        {
          pattern: 'halo_charge',
          shape: 'halo_ring',
          originX: res.ring.originX,
          originZ: res.ring.originY,
          angle: 0,
          rangeMeters: res.ring.currentRadiusMeters + half,
          innerRadiusMeters: Math.max(0, res.ring.currentRadiusMeters - half),
          subCount: 2,
        },
        1,
      );
    }
  } else {
    if (!special.laser) {
      // It starts beside the player and sweeps toward them, so there is time to see it come.
      const toPlayer = Math.atan2(pos.z - at.z, pos.x - at.x);
      special.laser = createAct5SweepingLaser(at.x, at.z, toPlayer - LASER.arcRad / 2, phase);
    }
    const beam = (laser: Act5SweepingLaserState, progress: number) => {
      const dx = Math.cos(laser.angleRad);
      const dz = Math.sin(laser.angleRad);
      // A single diameter represents both opposing rays. Publish its endpoints
      // for containment queries as well as the renderer's angle and range.
      const originX = laser.originX - dx * laser.rangeMeters;
      const originZ = laser.originY - dz * laser.rangeMeters;
      const angle = Math.atan2(dx, dz);
      const rangeMeters = laser.rangeMeters * 2;
      publish(
        st,
        live,
        {
          pattern: 'piercing_lance',
          shape: 'beam',
          originX,
          originZ,
          angle,
          rangeMeters,
          segments: [
            {
              kind: 'beam_ray',
              index: 0,
              startX: originX,
              startZ: originZ,
              endX: laser.originX + dx * laser.rangeMeters,
              endZ: laser.originY + dz * laser.rangeMeters,
              angle,
              arcRad: 0,
              radiusMeters: rangeMeters,
              widthMeters: laser.beamWidthMeters,
            },
          ],
          widthMeters: laser.beamWidthMeters,
        },
        progress,
      );
    };
    if (special.windup > 0) {
      const total = Math.round(LASER.windupSteps * spec.cadenceMultiplier);
      special.windup--;
      beam(special.laser, 1 - special.windup / total);
      if (special.windup === 0) announce(sim, 'attack', live.phase, at);
      return false;
    }
    const res = stepAct5SweepingLaser(special.laser, player);
    special.laser = res.laser;
    hit = res.hitPlayer;
    if (res.laser.remainingSteps <= 0) st.special = null;
    else beam(res.laser, 1);
  }

  if (hit && !special.struck) {
    const knockback = (special.kind === 'laser' ? LASER : RING).knockbackMeters;
    const sourceKind = special.kind === 'laser' ? 'laser' : 'shockwave';
    if (
      hurtPlayer(sim, Math.round(damage), at.x, at.z, knockback, boss, {
        sourceKind,
        threat: `sovereign:${st.specials}`,
      })
    )
      special.struck = true;
  }
  if (!st.special) {
    const restMult = phase === 0 ? 1.15 : spec.cadenceMultiplier;
    st.rest = Math.round(FINALE_ARENA.specialRestSteps * restMult);
  }
  return released;
}

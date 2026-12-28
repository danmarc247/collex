/**
 * Runs the Sector III enemy, elite and boss mechanics of `act3GalleryRoster` on the live world:
 * sentinel deflection, caster refraction, stalker cloak and ambush, warden barrier, elite affixes,
 * zone boss refraction stages and the beam split. Movement and basic attacks stay with
 * `enemies.ts`. The roster's maths uses (x, y) and angles from +x; the world uses (x, z) and
 * angles from +z.
 */
import { type Entity, getStore } from 'koota';
import { HEX_R, hexToWorld } from '../core';
import {
  ACT3_ENEMY_ROSTER,
  type Act3EnemyKind,
  evaluateAct3MonolithBarrier,
  evaluateAct3SentinelDeflection,
  isAct3PrismShieldPulseActive,
  refractAct3PrismBolt,
  resolveAct3Affix,
  resolveAct3OpticStalkerAmbush,
  rollAct3EliteAffix,
} from '../enemies';
import type { EnemyKind } from '../level';
import { ENEMY } from '../tuning';
import { cellAt, invalidateFlow } from '../world/nav';
import { Q_BODY_POS, Q_ENEMY_POS_HEALTH } from '../world/queries';
import type { Sim } from '../world/sim';
import { Body, Clock, Enemy, Facing, Health, Position } from '../world/traits';
import { type AilmentId, applyAilmentBuildup } from './ailments';
import { enemyDamage } from './combat';
import { registerCombatHooks } from './combatHooks';
import { emit, must, type SimInternal } from './internal';
import { BEAM, SECTOR3_BEHAVIOUR, stepBoss } from './sector3Boss';
import type { Sector3Barrier, Sector3Behaviours, Sector3EnemyState } from './sector3State';
import {
  deadElite,
  spawnHostileBolt,
  splitFreshBolts,
  stepBlasts,
  toMath,
  toWorld,
  warnBlast,
} from './sectorBehaviourKit';
import { supportState } from './supportRoles/state';
import { isGalleryZoneId } from './zones/galleryArena';

export type { Sector3Barrier, Sector3Behaviours, Sector3EnemyState };
export { SECTOR3_BEHAVIOUR };

const mechanic = <K extends Act3EnemyKind, M extends string>(kind: K, id: M) => {
  const m = ACT3_ENEMY_ROSTER[kind].mechanic;
  if (m.kind !== id) throw new Error(`${kind} has no ${id} mechanic`);
  return m as Extract<typeof m, { kind: M }>;
};
const STEALTH = mechanic('optic_stalker', 'optic_stealth');
const BARRIER = mechanic('monolith_warden', 'monolith_barrier');
const ARCHETYPE: Record<Exclude<EnemyKind, 'understudy'>, Act3EnemyKind> = {
  runner: 'optic_stalker',
  drone: 'prism_caster',
  heretic: 'refractive_sentinel',
  enforcer: 'monolith_warden',
  standin: 'refractive_sentinel',
};

const PLAYER_AILMENT = { thermal_burn: 'burn', arc_shock: 'shock', corrosive_acid: 'poison' } as const;

const byWorld = new WeakMap<object, Sector3Behaviours>();

/** State of the current gallery zone, or undefined elsewhere. For the view, the HUD and tests. */
export function readSector3Behaviours(sim: Sim): Sector3Behaviours | undefined {
  const s = byWorld.get(sim.world);
  return s?.level === sim.level ? s : undefined;
}

/** Test and debug seam: replaces an enemy's affix. */
export function forceSector3Affix(sim: Sim, e: Entity, affix: string): void {
  const s = readSector3Behaviours(sim)?.enemies.get(e);
  if (s) s.affix = resolveAct3Affix(affix) ?? null;
}

const tickOf = (sim: SimInternal) => must(sim.world.get(Clock)).tick;

export function stepSector3Behaviours(simIn: Sim): void {
  const sim = simIn as SimInternal;
  const zoneId = sim.level.tilesetId;
  if (!isGalleryZoneId(zoneId)) {
    byWorld.delete(sim.world);
    return;
  }
  let s = readSector3Behaviours(sim);
  if (!s) {
    s = {
      level: sim.level,
      zoneId,
      enemies: new Map(),
      barriers: [],
      flares: [],
      vulnerabilitySteps: 0,
      seen: 0,
      bolts: new Set(),
    };
    byWorld.set(sim.world, s);
  }
  if (s.vulnerabilitySteps > 0) s.vulnerabilitySteps--;
  stepBarriers(sim, s);
  forgetDead(sim, s);
  const enemies = sim.world.query(Q_ENEMY_POS_HEALTH);
  let hasScatter = false;
  if (enemies.length > 0) {
    const enemyStore = getStore(sim.world, Enemy);
    const healthStore = getStore(sim.world, Health);
    const posStore = getStore(sim.world, Position);
    const pRow = sim.player?.has(Position) ? (sim.player as number) & 0xfffff : -1;
    const hScratch = { hp: 0, max: 0 };
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i] as Entity;
      const row = (e as number) & 0xfffff;
      const kind = enemyStore.kind[row] as EnemyKind;
      const level = enemyStore.level[row] as number;
      const st = s.enemies.get(e) ?? track(sim, s, e, kind, level);
      // Friction can promote an enemy to elite after it spawned.
      if (enemyStore.elite[row] && !st.affix) st.affix = rollAct3EliteAffix(s.level.seed + s.seen, s.zoneId);
      if ((st.affix?.scatterProjectiles ?? 0) >= 3) hasScatter = true;
      const px = posStore.x[row] as number;
      const pz = posStore.z[row] as number;
      st.x = px;
      st.z = pz;
      st.level = level;
      if (st.refractCooldown > 0) st.refractCooldown--;
      if (st.barrierCooldown > 0) st.barrierCooldown--;
      if (st.immuneSteps > 0) st.immuneSteps--;
      const hp = healthStore.hp[row] as number;
      if (!enemyStore.awake[row] || hp <= 0) continue;

      stepCloak(sim, st);
      if (st.archetype === 'monolith_warden' || st.affix?.deploysBarrier) {
        hScratch.hp = hp;
        hScratch.max = healthStore.max[row] as number;
        raiseBarrier(sim, s, e, st, hScratch);
      }
      if (st.kind === 'understudy') {
        hScratch.hp = hp;
        hScratch.max = healthStore.max[row] as number;
        stepBoss(sim, s, e, st, hScratch);
      }

      const ailment = st.affix?.ailment;
      if (ailment && pRow >= 0) {
        const dx = (posStore.x[pRow] as number) - px;
        const dz = (posStore.z[pRow] as number) - pz;
        if (Math.hypot(dx, dz) <= ailment.proximityRange) {
          applyAilmentBuildup(
            sim,
            PLAYER_AILMENT[ailment.kind],
            ailment.proximityBuildupPerStep,
            st.affix?.id,
            e,
          );
        }
      }
    }
  }
  splitBolts(sim, s, hasScatter);
  s.flares = stepBlasts(sim, s.flares);
}

function track(
  sim: SimInternal,
  s: Sector3Behaviours,
  e: Entity,
  kind: EnemyKind,
  level: number,
): Sector3EnemyState {
  const state: Sector3EnemyState = {
    archetype: kind === 'understudy' || supportState(sim.world, e) ? null : ARCHETYPE[kind],
    floorDamage: sim.enemyExtra.get(e)?.floorDamage ?? 1,
    affix: null,
    cloaked: kind === 'runner',
    cloakSteps: STEALTH.cloakDurationSteps,
    refractCooldown: 0,
    barrierCooldown: 0,
    immuneSteps: 0,
    lowestHpRatio: 1,
    beam: null,
    beamCooldown: BEAM.cooldownSteps,
    x: 0,
    z: 0,
    level,
    kind,
  };
  s.seen++;
  s.enemies.set(e, state);
  return state;
}

// --- Stalker ---------------------------------------------------------------------------------

function stepCloak(sim: SimInternal, st: Sector3EnemyState): void {
  const affix = st.affix;
  if (st.archetype === 'optic_stalker') {
    if (--st.cloakSteps > 0) return;
    st.cloaked = !st.cloaked;
    st.cloakSteps = st.cloaked ? STEALTH.cloakDurationSteps : STEALTH.cloakCooldownSteps;
  } else if (affix && affix.stealthCycleSteps > 0) {
    // An ambush ends the current window early; the next one opens with the next cycle.
    const phase = tickOf(sim) % affix.stealthCycleSteps;
    if (phase === 0) st.cloaked = true;
    else if (phase >= affix.stealthActiveSteps) st.cloaked = false;
  }
}

// --- Warden ----------------------------------------------------------------------------------

function raiseBarrier(
  sim: SimInternal,
  s: Sector3Behaviours,
  e: Entity,
  st: Sector3EnemyState,
  h: { hp: number; max: number },
): void {
  const facing = toMath(e.get(Facing)?.angle ?? 0);
  const { barrier } = evaluateAct3MonolithBarrier({
    hp: h.hp,
    maxHp: h.max,
    barrierActive: false,
    cooldownRemainingSteps: st.barrierCooldown,
    wardenX: st.x,
    wardenY: st.z,
    facingRad: facing,
  });
  if (!barrier) return;
  st.barrierCooldown = BARRIER.barrierDurationSteps + BARRIER.barrierCooldownSteps;

  // Never close a cell whose hex overlaps any Body entity: that would trap a body inside the wall.
  const bodies: { x: number; z: number; r: number }[] = [];
  const bodyList = sim.world.query(Q_BODY_POS);
  if (bodyList.length > 0) {
    const posStore = getStore(sim.world, Position);
    const bodyStore = getStore(sim.world, Body);
    for (let i = 0; i < bodyList.length; i++) {
      const row = (bodyList[i] as number) & 0xfffff;
      bodies.push({
        x: posStore.x[row] as number,
        z: posStore.z[row] as number,
        r: bodyStore.radius[row] as number,
      });
    }
  }
  const cellPt = { x: 0, z: 0 };
  const cells: number[] = [];
  const alongX = -Math.sin(facing);
  const alongZ = Math.cos(facing);
  const half = barrier.widthMeters / 2;
  for (let d = -half; d <= half; d += HEX_R / 2) {
    const c = cellAt(sim.nav, barrier.x + alongX * d, barrier.y + alongZ * d);
    if (c < 0 || sim.nav.walk[c] !== 1) continue;
    hexToWorld(c % sim.nav.w, Math.floor(c / sim.nav.w), cellPt);
    let overlaps = false;
    for (const b of bodies) {
      if (Math.hypot(cellPt.x - b.x, cellPt.z - b.z) <= b.r + HEX_R) {
        overlaps = true;
        break;
      }
    }
    if (overlaps) continue;
    sim.nav.walk[c] = 0;
    cells.push(c);
  }
  if (cells.length === 0) return;
  invalidateFlow(sim.nav);
  if (st.archetype === 'monolith_warden')
    emit(sim, {
      type: 'enemy_ability',
      archetype: st.archetype,
      action: 'barrier_deploy',
      x: barrier.x,
      z: barrier.y,
    });
  s.barriers.push({
    x: barrier.x,
    z: barrier.y,
    angle: toWorld(facing),
    width: barrier.widthMeters,
    cells,
    remainingSteps: barrier.remainingSteps,
  });
}

function stepBarriers(sim: SimInternal, s: Sector3Behaviours): void {
  if (s.barriers.length === 0) return;
  const kept: Sector3Barrier[] = [];
  for (const b of s.barriers) {
    if (--b.remainingSteps > 0) {
      kept.push(b);
      continue;
    }
    // Cells are closed by one barrier at most, and nothing else reopens or closes open floor.
    for (const c of b.cells) sim.nav.walk[c] = 1;
    invalidateFlow(sim.nav);
  }
  s.barriers = kept;
}

// --- Elite affixes ---------------------------------------------------------------------------

function forgetDead(sim: SimInternal, s: Sector3Behaviours): void {
  for (const [e, st] of s.enemies) {
    if (sim.world.has(e) && e.has(Enemy)) continue;
    s.enemies.delete(e);
    if (!st.affix || st.affix.deathExplosionRadius <= 0) continue;
    warnBlast(
      sim,
      s.flares,
      { entity: e, kind: st.kind },
      {
        x: st.x,
        z: st.z,
        radius: st.affix.deathExplosionRadius,
        damage: enemyDamage(st.kind, st.level, true) * st.floorDamage * st.affix.deathExplosionDamageMult,
        level: st.level,
        warnSteps: SECTOR3_BEHAVIOUR.flareFuseSteps,
        source: deadElite(st),
      },
    );
  }
}

/** Chromatic Split: a fresh bolt of such an elite gets a sibling on either side. */
function splitBolts(sim: SimInternal, s: Sector3Behaviours, hasScatter: boolean): void {
  const spread = mechanic('prism_caster', 'prism_refraction').scatterSpreadRad / 2;
  splitFreshBolts(
    sim,
    s.bolts,
    spread,
    (e) => (s.enemies.get(e)?.affix?.scatterProjectiles ?? 0) >= 3,
    hasScatter,
  );
}

// --- Hooks into the shared combat code ---------------------------------------------------------

registerCombatHooks({
  identity: (sim, e) => readSector3Behaviours(sim)?.enemies.get(e),

  enemyImmune(sim, e, ailments) {
    const st = readSector3Behaviours(sim)?.enemies.get(e);
    if (!st) return false;
    if (st.immuneSteps > 0) return true;
    if (!isAct3PrismShieldPulseActive(st.affix, tickOf(sim))) return false;
    if (st.affix?.reflectsStatusBuildup && ailments) {
      for (const [id, amount] of Object.entries(ailments)) {
        // The player has no cryo ailment.
        if (id === 'cryo' || !amount) continue;
        applyAilmentBuildup(sim, id as AilmentId, amount * st.affix.statusReflectRatio, st.affix.id, e);
      }
    }
    return true;
  },

  playerDamageMult(sim, source) {
    const s = readSector3Behaviours(sim);
    if (!s) return 1;
    let mult = s.vulnerabilitySteps > 0 ? 1 + STEALTH.vulnerabilityDebuffPct : 1;
    const st = source ? s.enemies.get(source) : undefined;
    const pp = sim.player?.get(Position);
    if (!st || !pp) return mult;
    if (st.cloaked) {
      const ambush = resolveAct3OpticStalkerAmbush({
        cloaked: true,
        distanceToTarget: Math.hypot(pp.x - st.x, pp.z - st.z),
        baseDamage: 1000,
      });
      if (ambush.ambushed) {
        if (st.archetype === 'optic_stalker')
          emit(sim, { type: 'enemy_ability', archetype: st.archetype, action: 'ambush', x: st.x, z: st.z });
        mult *= ambush.burstDamage / 1000;
        st.cloaked = false;
        st.cloakSteps = STEALTH.cloakCooldownSteps;
        s.vulnerabilitySteps = ambush.vulnerabilityDurationSteps;
      }
    }
    const ailment = st.affix?.ailment;
    if (ailment)
      applyAilmentBuildup(
        sim,
        PLAYER_AILMENT[ailment.kind],
        ailment.hitBuildup,
        st.affix?.id,
        source ?? undefined,
      );
    return mult;
  },

  projectileContact(sim, target, c) {
    const s = readSector3Behaviours(sim);
    const st = s?.enemies.get(target);
    if (!s || !st) return false;
    const speed = Math.hypot(c.vel.x, c.vel.z);
    const travel = Math.atan2(c.vel.z, c.vel.x);

    const mirror = st.affix?.deflectArcRad ?? 0;
    if (st.archetype === 'refractive_sentinel' || mirror > 0) {
      const res = evaluateAct3SentinelDeflection({
        sentinelFacingRad: toMath(target.get(Facing)?.angle ?? 0),
        projectileTravelAngleRad: travel,
        projectileDamage: c.damage,
        ...(st.archetype === 'refractive_sentinel' ? {} : { shieldHalfAngleRad: mirror }),
      });
      if (res.deflected) {
        if (st.archetype === 'refractive_sentinel')
          emit(sim, { type: 'enemy_ability', archetype: st.archetype, action: 'deflect', x: c.x, z: c.z });
        c.vel.x = Math.cos(res.deflectedAngleRad) * speed;
        c.vel.z = Math.sin(res.deflectedAngleRad) * speed;
        return true;
      }
    }

    if (st.archetype === 'prism_caster' && st.refractCooldown === 0) {
      emit(sim, {
        type: 'enemy_ability',
        archetype: st.archetype,
        action: 'bolt_refraction',
        x: c.x,
        z: c.z,
      });
      st.refractCooldown = ACT3_ENEMY_ROSTER.prism_caster.attackCooldown;
      // The fan leaves on the side the bolt came from. A strong weapon must not make it
      // stronger than the caster's own shot.
      const { scatterProjectiles } = refractAct3PrismBolt({
        incomingAngleRad: travel + Math.PI,
        incomingDamage: c.damage,
        projectileSpeed: ENEMY.zapSpeed,
      });
      const cap = enemyDamage(st.kind, st.level, false) * st.floorDamage;
      for (const f of scatterProjectiles) {
        s.bolts.add(
          spawnHostileBolt(sim, target, {
            x: c.x,
            z: c.z,
            angle: toWorld(f.angleRad),
            speed: f.speed,
            damage: Math.min(f.damage, cap),
            radius: 0.25,
            ttl: 60,
          }),
        );
      }
    }
    return false;
  },
});

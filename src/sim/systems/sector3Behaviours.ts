import type { Sector3Barrier, Sector3Behaviours, Sector3EnemyState } from './sector3State';

export type { Sector3Barrier, Sector3Behaviours, Sector3EnemyState } from './sector3State';

/**
 * Runs the Sector III enemy, elite and boss mechanics of `act3GalleryRoster` on the live world:
 * sentinel deflection, caster refraction, stalker cloak and ambush, warden barrier, elite affixes,
 * zone boss refraction stages and the beam split. Movement and basic attacks stay with
 * `enemies.ts`. The roster's maths uses (x, y) and angles from +x; the world uses (x, z) and
 * angles from +z.
 */
import type { Entity } from 'koota';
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
} from '../enemies/act3GalleryRoster';
import { HEX_R } from '../hex';
import type { EnemyKind } from '../level';
import { cellAt, invalidateFlow } from '../nav';
import type { Sim } from '../sim';
import { Body, Clock, Enemy, Facing, Health, Position, PrevPosition, Projectile, Velocity } from '../traits';
import { ENEMY } from '../tuning';
import { isGalleryZoneId } from '../zones/galleryArena';
import { type AilmentId, applyAilmentBuildup } from './ailments';
import { enemyDamage, hurtPlayer } from './combat';
import { registerCombatHooks } from './combatHooks';
import { emit, must, type SimInternal } from './internal';

const mechanic = <K extends Act3EnemyKind, M extends string>(kind: K, id: M) => {
  const m = ACT3_ENEMY_ROSTER[kind].mechanic;
  if (m.kind !== id) throw new Error(`${kind} has no ${id} mechanic`);
  return m as Extract<typeof m, { kind: M }>;
};
const STEALTH = mechanic('optic_stalker', 'optic_stealth');
const BARRIER = mechanic('monolith_warden', 'monolith_barrier');

import { BEAM, SECTOR3_BEHAVIOUR, stepBoss } from './sector3Boss';

export { SECTOR3_BEHAVIOUR };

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

const toMath = (worldAngle: number) => Math.PI / 2 - worldAngle;
const toWorld = (mathAngle: number) => Math.PI / 2 - mathAngle;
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
  for (const e of [...sim.world.query(Enemy, Position, Health)]) stepEnemy(sim, s, e);
  splitBolts(sim, s);
  stepFlares(sim, s);
}

function track(s: Sector3Behaviours, e: Entity, kind: EnemyKind, level: number): Sector3EnemyState {
  const state: Sector3EnemyState = {
    archetype: kind === 'understudy' ? null : ARCHETYPE[kind],
    affix: null,
    cloaked: kind === 'runner',
    cloakSteps: STEALTH.cloakDurationSteps,
    refractCooldown: 0,
    barrierCooldown: 0,
    immuneSteps: 0,
    lastHp: e.get(Health)?.max ?? 0,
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

function stepEnemy(sim: SimInternal, s: Sector3Behaviours, e: Entity): void {
  const E = must(e.get(Enemy));
  const h = must(e.get(Health));
  const pos = must(e.get(Position));
  const st = s.enemies.get(e) ?? track(s, e, E.kind, E.level);
  // Friction can promote an enemy to elite after it spawned.
  if (E.elite && !st.affix) st.affix = rollAct3EliteAffix(s.level.seed + s.seen, s.zoneId);
  st.x = pos.x;
  st.z = pos.z;
  st.level = E.level;
  if (st.refractCooldown > 0) st.refractCooldown--;
  if (st.barrierCooldown > 0) st.barrierCooldown--;
  if (st.immuneSteps > 0) st.immuneSteps--;
  if (!E.awake || h.hp <= 0) return;

  stepCloak(sim, st);
  if (st.archetype === 'monolith_warden' || st.affix?.deploysBarrier) raiseBarrier(sim, s, e, st, h);
  if (st.archetype === null) stepBoss(sim, s, e, st, h);
  st.lastHp = h.hp;

  const ailment = st.affix?.ailment;
  const pp = sim.player?.get(Position);
  if (ailment && pp && Math.hypot(pp.x - pos.x, pp.z - pos.z) <= ailment.proximityRange) {
    applyAilmentBuildup(sim, PLAYER_AILMENT[ailment.kind], ailment.proximityBuildupPerStep, st.affix?.id);
  }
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

  // Never close a cell somebody stands in: that would trap a body inside the wall.
  const occupied = new Set<number>();
  for (const b of sim.world.query(Body, Position)) {
    const p = must(b.get(Position));
    const r = must(b.get(Body)).radius;
    for (const [dx, dz] of [
      [0, 0],
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ] as const) {
      occupied.add(cellAt(sim.nav, p.x + dx, p.z + dz));
    }
  }
  const cells: number[] = [];
  const alongX = -Math.sin(facing);
  const alongZ = Math.cos(facing);
  const half = barrier.widthMeters / 2;
  for (let d = -half; d <= half; d += HEX_R / 2) {
    const c = cellAt(sim.nav, barrier.x + alongX * d, barrier.y + alongZ * d);
    if (c < 0 || sim.nav.walk[c] !== 1 || occupied.has(c)) continue;
    sim.nav.walk[c] = 0;
    cells.push(c);
  }
  if (cells.length === 0) return;
  invalidateFlow(sim.nav);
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
    const radius = st.affix.deathExplosionRadius;
    s.flares.push({
      x: st.x,
      z: st.z,
      radius,
      damage: enemyDamage(st.kind, st.level, true) * st.affix.deathExplosionDamageMult,
      steps: SECTOR3_BEHAVIOUR.flareFuseSteps,
    });
    emit(sim, {
      type: 'telegraph',
      entity: e as number,
      kind: st.kind,
      x: st.x,
      z: st.z,
      angle: 0,
      arc: Math.PI * 2,
      range: radius,
      steps: SECTOR3_BEHAVIOUR.flareFuseSteps,
    });
  }
}

function stepFlares(sim: SimInternal, s: Sector3Behaviours): void {
  if (s.flares.length === 0) return;
  s.flares = s.flares.filter((f) => {
    if (--f.steps > 0) return true;
    emit(sim, { type: 'explosion', x: f.x, z: f.z, radius: f.radius });
    const pp = sim.player?.get(Position);
    if (pp && Math.hypot(pp.x - f.x, pp.z - f.z) <= f.radius) {
      hurtPlayer(sim, f.damage, f.x, f.z, 0.5, null);
    }
    return false;
  });
}

function spawnHostileBolt(
  sim: SimInternal,
  s: Sector3Behaviours,
  source: Entity,
  b: { x: number; z: number; angle: number; speed: number; damage: number; radius: number; ttl: number },
): void {
  const p = sim.world.spawn(
    Projectile({ kind: 'zap', fromPlayer: false, damage: b.damage, ttl: b.ttl, radius: b.radius }),
    Position({ x: b.x, z: b.z }),
    PrevPosition({ x: b.x, z: b.z }),
    Velocity({ x: Math.sin(b.angle) * b.speed, z: Math.cos(b.angle) * b.speed }),
    Facing({ angle: b.angle, prev: b.angle }),
  );
  sim.projExtra.set(p, {
    pierce: 0,
    hits: [],
    knockback: 0.3,
    stagger: 0,
    sx: b.x,
    sz: b.z,
    tx: b.x,
    tz: b.z,
    total: b.ttl,
    source: source as number,
  });
  s.bolts.add(p);
}

/** Chromatic Split: a fresh bolt of such an elite gets a sibling on either side. */
function splitBolts(sim: SimInternal, s: Sector3Behaviours): void {
  for (const p of s.bolts) if (!sim.world.has(p)) s.bolts.delete(p);
  for (const p of [...sim.world.query(Projectile, Position, Velocity)]) {
    const pr = must(p.get(Projectile));
    if (pr.fromPlayer || pr.kind !== 'zap' || s.bolts.has(p)) continue;
    s.bolts.add(p);
    const id = sim.projExtra.get(p)?.source;
    for (const [e, st] of s.enemies) {
      if ((e as number) !== id || !st.affix || st.affix.scatterProjectiles < 3) continue;
      const pos = must(p.get(Position));
      const vel = must(p.get(Velocity));
      const spread = mechanic('prism_caster', 'prism_refraction').scatterSpreadRad / 2;
      for (const side of [-1, 1]) {
        spawnHostileBolt(sim, s, e, {
          x: pos.x,
          z: pos.z,
          angle: Math.atan2(vel.x, vel.z) + side * spread,
          speed: Math.hypot(vel.x, vel.z),
          damage: pr.damage,
          radius: pr.radius,
          ttl: pr.ttl,
        });
      }
    }
  }
}

// --- Hooks into the shared combat code ---------------------------------------------------------

registerCombatHooks({
  bossMarks(sim) {
    const state = readSector3Behaviours(sim);
    if (!state) return 0;
    // Three converging strips are one boss attack, from warning until the last hit.
    for (const enemy of state.enemies.values()) if (enemy.beam) return 1;
    return 0;
  },
  enemyImmune(sim, e, ailments) {
    const st = readSector3Behaviours(sim)?.enemies.get(e);
    if (!st) return false;
    if (st.immuneSteps > 0) return true;
    if (!isAct3PrismShieldPulseActive(st.affix, tickOf(sim))) return false;
    if (st.affix?.reflectsStatusBuildup && ailments) {
      for (const [id, amount] of Object.entries(ailments)) {
        // The player has no cryo ailment.
        if (id === 'cryo' || !amount) continue;
        applyAilmentBuildup(sim, id as AilmentId, amount * st.affix.statusReflectRatio, st.affix.id);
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
        mult *= ambush.burstDamage / 1000;
        st.cloaked = false;
        st.cloakSteps = STEALTH.cloakCooldownSteps;
        s.vulnerabilitySteps = ambush.vulnerabilityDurationSteps;
      }
    }
    const ailment = st.affix?.ailment;
    if (ailment) applyAilmentBuildup(sim, PLAYER_AILMENT[ailment.kind], ailment.hitBuildup, st.affix?.id);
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
        c.vel.x = Math.cos(res.deflectedAngleRad) * speed;
        c.vel.z = Math.sin(res.deflectedAngleRad) * speed;
        return true;
      }
    }

    if (st.archetype === 'prism_caster' && st.refractCooldown === 0) {
      st.refractCooldown = ACT3_ENEMY_ROSTER.prism_caster.attackCooldown;
      // The fan leaves on the side the bolt came from. A strong weapon must not make it
      // stronger than the caster's own shot.
      const { scatterProjectiles } = refractAct3PrismBolt({
        incomingAngleRad: travel + Math.PI,
        incomingDamage: c.damage,
        projectileSpeed: ENEMY.zapSpeed,
      });
      const cap = enemyDamage(st.kind, st.level, false);
      for (const f of scatterProjectiles) {
        spawnHostileBolt(sim, s, target, {
          x: c.x,
          z: c.z,
          angle: toWorld(f.angleRad),
          speed: f.speed,
          damage: Math.min(f.damage, cap),
          radius: 0.25,
          ttl: 60,
        });
      }
    }
    return false;
  },
});

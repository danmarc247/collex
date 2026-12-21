/**
 * Runs the Sector III enemy, elite and boss mechanics of `act3GalleryRoster` on the live world:
 * sentinel deflection, caster refraction, stalker cloak and ambush, warden barrier, elite affixes,
 * zone boss refraction stages and the beam split. Movement and basic attacks stay with
 * `enemies.ts`. The roster's maths uses (x, y) and angles from +x; the world uses (x, z) and
 * angles from +z.
 */
import type { Entity } from 'koota';
import {
  ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
  ACT3_CAPSTONE_ATTACK_SPECS,
  ACT3_CAPSTONE_BOSS_SPEC,
  ACT3_ENEMY_ROSTER,
  ACT3_ZONE_BOSS_IDS,
  ACT3_ZONE_BOSS_SPECS,
  type Act3AffixDef,
  type Act3BeamSplitState,
  type Act3EnemyKind,
  type Act3ZoneBossId,
  createAct3BeamSplitState,
  evaluateAct3MonolithBarrier,
  evaluateAct3SentinelDeflection,
  evaluateAct3ZoneBossRefractionTransition,
  isAct3PrismShieldPulseActive,
  refractAct3PrismBolt,
  resolveAct3Affix,
  resolveAct3BossPhase,
  resolveAct3OpticStalkerAmbush,
  rollAct3EliteAffix,
  stepAct3BeamSplitState,
} from '../enemies/act3GalleryRoster';
import { HEX_R, hexToWorld } from '../hex';
import type { EnemyKind } from '../level';
import { cellAt, invalidateFlow } from '../nav';
import type { Sim } from '../sim';
import { Body, Clock, Enemy, Facing, Health, Position, PrevPosition, Projectile, Velocity } from '../traits';
import { ENEMY } from '../tuning';
import { type GalleryZoneId, isGalleryZoneId } from '../zones/galleryArena';
import { type AilmentId, applyAilmentBuildup } from './ailments';
import { enemyDamage, hurtPlayer, spawnEnemy } from './combat';
import { registerCombatHooks } from './combatHooks';
import { emit, must, run, type SimInternal } from './internal';

const mechanic = <K extends Act3EnemyKind, M extends string>(kind: K, id: M) => {
  const m = ACT3_ENEMY_ROSTER[kind].mechanic;
  if (m.kind !== id) throw new Error(`${kind} has no ${id} mechanic`);
  return m as Extract<typeof m, { kind: M }>;
};
const STEALTH = mechanic('optic_stalker', 'optic_stealth');
const BARRIER = mechanic('monolith_warden', 'monolith_barrier');
const BEAM = ACT3_CAPSTONE_ATTACK_SPECS.chrome_beam_split;

export const SECTOR3_BEHAVIOUR = {
  beamTelegraphSteps: ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
  /** Warning before an Ultraviolet Flare elite's body detonates. */
  flareFuseSteps: 45,
  /** A summoned sentinel is this many levels below its boss. */
  summonLevelDelta: 3,
} as const;

const ZONE_BOSS: Record<GalleryZoneId, Act3ZoneBossId> = Object.fromEntries(
  ACT3_ZONE_BOSS_IDS.map((id) => [ACT3_ZONE_BOSS_SPECS[id].tilesetId, id]),
) as Record<GalleryZoneId, Act3ZoneBossId>;

const ARCHETYPE: Record<Exclude<EnemyKind, 'understudy'>, Act3EnemyKind> = {
  runner: 'optic_stalker',
  drone: 'prism_caster',
  heretic: 'refractive_sentinel',
  enforcer: 'monolith_warden',
  standin: 'refractive_sentinel',
};

const PLAYER_AILMENT = { thermal_burn: 'burn', arc_shock: 'shock', corrosive_acid: 'poison' } as const;

export interface Sector3EnemyState {
  /** Null for the zone boss. */
  readonly archetype: Act3EnemyKind | null;
  affix: Act3AffixDef | null;
  cloaked: boolean;
  /** Steps until the cloak switches. */
  cloakSteps: number;
  refractCooldown: number;
  barrierCooldown: number;
  immuneSteps: number;
  /** Boss: health at the end of the previous step. */
  lastHp: number;
  beam: Act3BeamSplitState | null;
  beamCooldown: number;
  x: number;
  z: number;
  level: number;
  kind: EnemyKind;
}

export interface Sector3Barrier {
  readonly x: number;
  readonly z: number;
  /** World facing (from +z) of the wall's front. */
  readonly angle: number;
  readonly width: number;
  /** Nav cells this barrier closed. */
  readonly cells: readonly number[];
  remainingSteps: number;
}

export interface Sector3Behaviours {
  readonly level: Sim['level'];
  readonly zoneId: GalleryZoneId;
  readonly enemies: Map<Entity, Sector3EnemyState>;
  barriers: Sector3Barrier[];
  flares: { x: number; z: number; radius: number; damage: number; steps: number }[];
  /** Steps left in which the player takes more damage after an ambush. */
  vulnerabilitySteps: number;
  /** Enemies seen so far; seeds each elite's affix. */
  seen: number;
  /** Hostile bolts already looked at by Chromatic Split. */
  readonly bolts: Set<Entity>;
}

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

// --- Bosses ----------------------------------------------------------------------------------

function stepBoss(
  sim: SimInternal,
  s: Sector3Behaviours,
  e: Entity,
  st: Sector3EnemyState,
  h: { hp: number; max: number },
): void {
  const bossId = ZONE_BOSS[s.zoneId];
  const t = evaluateAct3ZoneBossRefractionTransition(bossId, st.lastHp, h.hp, h.max);
  if (t.transitioned) {
    st.immuneSteps = t.invulnerabilitySteps;
    st.beam = null;
    st.beamCooldown = BEAM.cooldownSteps;
    summonSentinels(sim, e, st, t.summonCount);
    emit(sim, {
      type: 'boss',
      action: 'phase',
      kind: bossId,
      invulnTicks: t.invulnerabilitySteps,
      x: st.x,
      z: st.z,
    });
  }
  if (ACT3_ZONE_BOSS_SPECS[bossId].patterns.includes('chrome_beam_split')) stepBeam(sim, e, st, h);
}

function summonSentinels(sim: SimInternal, boss: Entity, st: Sector3EnemyState, count: number): void {
  const pack = must(boss.get(Enemy)).pack;
  const at = { x: 0, z: 0 };
  let left = count;
  const home = cellAt(sim.nav, st.x, st.z);
  const col = home % sim.nav.w;
  const row = Math.floor(home / sim.nav.w);
  // Rings around the boss, so a wall on one side cannot swallow a sentinel.
  for (let ring = 3; ring <= 8 && left > 0; ring++) {
    for (let i = 0; i < 6 && left > 0; i++) {
      const a = (i * Math.PI) / 3 + ring;
      const c = col + Math.round(Math.cos(a) * ring);
      const r = row + Math.round(Math.sin(a) * ring);
      if (c < 0 || r < 0 || c >= sim.nav.w || r >= sim.nav.h) continue;
      if (sim.nav.walk[r * sim.nav.w + c] !== 1) continue;
      hexToWorld(c, r, at);
      spawnEnemy(sim, 'heretic', at.x, at.z, {
        pack,
        elite: false,
        level: Math.max(1, st.level - SECTOR3_BEHAVIOUR.summonLevelDelta),
        awake: true,
        angle: Math.atan2(st.x - at.x, st.z - at.z) + Math.PI,
      });
      left--;
    }
  }
}

function stepBeam(sim: SimInternal, e: Entity, st: Sector3EnemyState, h: { hp: number; max: number }): void {
  const pp = sim.player?.get(Position);
  if (!pp || run(sim.world).flow === 'dead') {
    st.beam = null;
    return;
  }
  if (!st.beam) {
    if (st.beamCooldown > 0) st.beamCooldown--;
    if (st.beamCooldown > 0 || st.immuneSteps > 0) return;
    if (Math.hypot(pp.x - st.x, pp.z - st.z) > BEAM.rangeMeters) return;
    const phase = resolveAct3BossPhase(h.hp, h.max);
    st.beam = createAct3BeamSplitState({
      phase,
      originX: st.x,
      originY: st.z,
      focusX: pp.x,
      focusY: pp.z,
    });
    const angle = Math.atan2(pp.x - st.x, pp.z - st.z);
    const reach = Math.hypot(pp.x - st.x, pp.z - st.z);
    // One warning strip per beam, from its emitter through the point where the three meet.
    for (const slot of [-1, 0, 1]) {
      const x = st.x + Math.cos(angle) * slot * st.beam.emitterSpanMeters;
      const z = st.z - Math.sin(angle) * slot * st.beam.emitterSpanMeters;
      emit(sim, {
        type: 'telegraph',
        entity: e as number,
        kind: 'understudy',
        x,
        z,
        angle: reach > 1e-6 ? Math.atan2(pp.x - x, pp.z - z) : angle,
        arc: BEAM.widthMeters / BEAM.rangeMeters,
        range: BEAM.rangeMeters,
        steps: ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
      });
    }
    return;
  }
  const radius = sim.player?.get(Body)?.radius ?? 0.4;
  const res = stepAct3BeamSplitState(st.beam, [{ id: 'player', x: pp.x, y: pp.z, radius }]);
  if (res.firedThisStep && res.hits.length > 0) {
    // The roster's absolute numbers are for its own sandbox; here the boss's live damage counts.
    const mult = BEAM.damageMult * ACT3_CAPSTONE_BOSS_SPEC.phases[st.beam.phase].damageMultiplier;
    hurtPlayer(sim, enemyDamage(st.kind, st.level, false) * mult, st.x, st.z, BEAM.knockbackMeters, e);
  }
  st.beam = res.state;
  if (st.beam.stage === 'complete') {
    st.beam = null;
    st.beamCooldown = BEAM.cooldownSteps;
  }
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

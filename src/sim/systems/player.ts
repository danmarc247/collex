import type { Entity } from 'koota';
import type { Actions } from '../actions';
import { linear } from '../curves';
import { Paint } from '../events';
import { DODGE_BUFF_STEPS } from '../items';
import { type PropKind, Surface, Tile } from '../level';
import { cellAt, descend, fillField, lineOfSight, UNREACHABLE } from '../nav';
import { sheetWeaponDamage, weaponLevelMult } from '../sheetNumbers';
import {
  Body,
  Clock,
  Decoy,
  Enemy,
  Facing,
  Health,
  Player,
  Position,
  PrevPosition,
  Projectile,
  Velocity,
} from '../traits';
import {
  DODGE,
  NAV,
  PAINT_RULES,
  PLAYER,
  RATING,
  RIFLE_STILL,
  SHEARING,
  STATIC_DEBT,
  WEAPONS,
} from '../tuning';
import { isGalleryZoneId } from '../zones/galleryArena';
import { shedBurnOnDodge } from './ailments';
import { getActiveChassisProfileModifiers } from './chassisProfiles';
import { moveCircle } from './collide';
import { damageEnemy, hitProvingTarget } from './combat';
import { playerMoveMult } from './combatHooks';
import {
  LOCOMOTION_TUNING,
  SURFACE_TRACTION,
  type SurfaceTraction,
  stepDodgeBuffer,
  stepVelocityRamp,
} from './heroLocomotion';
import { addStats, angleDiff, emit, must, run, type SimInternal, turnToward } from './internal';
import { paintAt, splatArc } from './paint';
import { breakPropsInRadius, damageProp, propsInArc } from './props';
import { addFriction } from './rating';

const STEP_S = 1 / 60;
const STREAK_SPEED_PER_KILL = 3;
const STREAK_SPEED_CAP = 36;
const DECEL_SCALE = LOCOMOTION_TUNING.decelSteps / PLAYER.decelSteps;
const DODGE_SHATTER_PAD = 0.35;
const DODGE_SHATTER_EXCLUDE: readonly PropKind[] = ['barrel_red'];
const FOUNDRY_SLIP_BLEND = 0.75;
const dir = { x: 0, z: 0 };

/** Resolves floor paint into a player traction profile matching tuning and dry-stop rules. */
function playerTraction(sim: SimInternal, x: number, z: number): SurfaceTraction {
  const paint = paintAt(sim, x, z);
  if (paint === Paint.CYAN) {
    return {
      speedMult: PAINT_RULES.cyanPlayerBoost,
      accelMult: SURFACE_TRACTION.cyan_paint.accelMult,
      decelMult: SURFACE_TRACTION.cyan_paint.decelMult * DECEL_SCALE,
    };
  }
  if (paint === Paint.OCHRE) {
    return {
      speedMult: PAINT_RULES.ochreSlow,
      accelMult: SURFACE_TRACTION.ferrofluid.accelMult,
      decelMult: SURFACE_TRACTION.ferrofluid.decelMult * DECEL_SCALE,
    };
  }
  return {
    speedMult: SURFACE_TRACTION.concrete.speedMult,
    accelMult: SURFACE_TRACTION.concrete.accelMult,
    decelMult: SURFACE_TRACTION.concrete.decelMult * DECEL_SCALE,
  };
}

export { weaponLevelMult };

/** Attack-speed percentage bonus from the current kill streak, capped at 36%. */
export function streakAttackSpeedPct(streak: number): number {
  return Math.min(STREAK_SPEED_CAP, linear(0, STREAK_SPEED_PER_KILL, streak));
}

/** Flat weapon damage for the current equipment, scaled by K-04's character level. */
export function weaponDamage(sim: SimInternal): number {
  const P = sim.player ? sim.player.get(Player) : undefined;
  return sheetWeaponDamage(sim.p.stats, run(sim.world).level, P?.weaponClass ?? 'baton', sim.p.hasWeapon);
}

function attackScale(sim: SimInternal, steps: number): number {
  const streakBonus = streakAttackSpeedPct(run(sim.world).streak);
  return Math.max(1, Math.round(steps / (1 + ((sim.p.stats.attackSpeedPct ?? 0) + streakBonus) / 100)));
}

/** Click-to-move: direction toward actions.moveTo, or null on arrival / no path. */
function clickDirection(
  sim: SimInternal,
  actions: Actions,
  x: number,
  z: number,
): { x: number; z: number } | null {
  const goal = actions.moveTo;
  if (!goal) return null;
  const dx = goal.x - x;
  const dz = goal.z - z;
  const d = Math.hypot(dx, dz);
  if (d <= PLAYER.arriveRadius) {
    actions.moveTo = null;
    return null;
  }
  const gc = cellAt(sim.nav, goal.x, goal.z);
  if (gc < 0 || sim.nav.walk[gc] !== 1) {
    // Steer smoothly toward off-floor/wall cursors so holding mouse-to-move glides along walls.
    return { x: dx / d, z: dz / d };
  }
  const p = sim.p;
  if (p.moveField.length !== sim.nav.walk.length) p.moveField = new Uint16Array(sim.nav.walk.length);
  if (p.moveGoal !== gc) {
    p.moveGoal = gc;
    fillField(sim.nav, gc, p.moveField, NAV.maxCost * 8);
  }
  const here = cellAt(sim.nav, x, z);
  if (here === gc || (d < 3 && lineOfSight(sim.nav, sim.level, x, z, goal.x, goal.z))) {
    return { x: dx / d, z: dz / d };
  }
  if (here >= 0 && p.moveField[here] === UNREACHABLE) {
    actions.moveTo = null;
    return null;
  }
  if (descend(sim.nav, p.moveField, x, z, dir)) return { x: dir.x, z: dir.z };
  return { x: dx / d, z: dz / d };
}

type PlayerRec = NonNullable<ReturnType<typeof readPlayer>>;
const readPlayer = (e: Entity) => e.get(Player);

function startAttack(
  sim: SimInternal,
  P: PlayerRec,
  facing: number,
  actions: Actions,
  x: number,
  z: number,
): void {
  const W = WEAPONS[P.weaponClass];
  P.combo = sim.p.comboWindow > 0 ? (P.combo + 1) % 3 : 0;
  const k = P.combo as 0 | 1 | 2;
  sim.p.windup = attackScale(sim, W.windup[k]);
  sim.p.active = attackScale(sim, W.active[k]);
  sim.p.recover = attackScale(sim, W.recover[k]);
  P.attackSteps = sim.p.windup + sim.p.active + sim.p.recover;
  P.state = 'attack';
  P.stateSteps = 0;
  const ax = actions.aimX - x;
  const az = actions.aimZ - z;
  sim.p.attackAngle = Math.hypot(ax, az) > 1e-4 ? Math.atan2(ax, az) : facing;
}

/** The first active step of an attack: melee arc or projectiles. */
function strike(sim: SimInternal, pe: Entity, P: PlayerRec, pos: { x: number; z: number }): void {
  const W = WEAPONS[P.weaponClass];
  const k = P.combo as 0 | 1 | 2;
  const angle = sim.p.attackAngle;
  const base = weaponDamage(sim) * W.mult[k];
  const tick = must(sim.world.get(Clock)).tick;
  if (W.projectile) {
    const pr = W.projectile;
    let dmg = base * pr.share;
    if (pr.kind === 'round') {
      const t = Math.min(1, P.stillSteps / RIFLE_STILL.fullSteps);
      dmg *= 1 + (RIFLE_STILL.maxMult - 1) * t;
    }
    emit(sim, { type: 'shot', entity: pe as number, weapon: P.weaponClass, x: pos.x, z: pos.z, angle });
    for (let i = 0; i < pr.count; i++) {
      const t = pr.count === 1 ? 0 : i / (pr.count - 1) - 0.5;
      const a = angle + t * pr.spread + (pr.count > 1 ? sim.rng.combat.range(-0.03, 0.03) : 0);
      const vx = Math.sin(a) * pr.speed;
      const vz = Math.cos(a) * pr.speed;
      const sx = pos.x + Math.sin(a) * 0.5;
      const sz = pos.z + Math.cos(a) * 0.5;
      const e = sim.world.spawn(
        Projectile({
          kind: pr.kind,
          fromPlayer: true,
          damage: dmg,
          ttl: pr.ttl,
          radius: pr.radius,
          crit: false,
        }),
        Position({ x: sx, z: sz }),
        PrevPosition({ x: pos.x, z: pos.z }),
        Velocity({ x: vx, z: vz }),
        Facing({ angle: a, prev: a }),
      );
      sim.projExtra.set(e, {
        pierce: pr.pierce,
        hits: [],
        knockback: pr.kind === 'pellet' ? W.knockback / 3 : W.knockback,
        stagger: W.stagger,
        sx,
        sz,
        tx: sx,
        tz: sz,
        total: pr.ttl,
        source: 0,
      });
    }
    return;
  }
  const arc = W.arc[k];
  const range = W.range[k];
  emit(sim, {
    type: 'swing',
    entity: pe as number,
    weapon: P.weaponClass,
    x: pos.x,
    z: pos.z,
    angle,
    arc,
    range,
  });
  const shearing = sim.p.effects.has('chromatic_shearing');
  let hits = 0;
  for (const e of sim.world.query(Enemy, Position, Body)) {
    // A kill earlier in this loop (splash, on-kill effects) can strip Body from a later entry.
    const body = e.get(Body);
    if (!body) continue;
    const ep = must(e.get(Position));
    const r = body.radius;
    const dx = ep.x - pos.x;
    const dz = ep.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (d > range + r) continue;
    if (arc < Math.PI * 2 && d > 1e-6) {
      const da = Math.abs(angleDiff(Math.atan2(dx, dz), angle));
      if (da > arc / 2 + Math.asin(Math.min(1, r / d))) continue;
    }
    hits++;
    const len = d || 1;
    const amount = shearing ? base * SHEARING.share : base;
    damageEnemy(sim, e, amount, {
      crit: true,
      dirX: dx / len,
      dirZ: dz / len,
      knockback: W.knockback,
      stagger: W.stagger,
      leech: true,
    });
    if (shearing) {
      for (let j = 1; j < SHEARING.hits; j++) {
        sim.pendingHits.push({ target: e, at: tick + j * SHEARING.gap, amount, crit: false, angle });
      }
    }
    if (W.staticPerHit > 0) {
      P.staticDebt += W.staticPerHit;
    }
  }
  for (const e of propsInArc(sim, pos.x, pos.z, angle, arc, range)) damageProp(sim, e, base);
  if (sim.provingBay) {
    for (const target of sim.provingBay.targets) {
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > range + target.radius) continue;
      if (arc < Math.PI * 2 && d > 1e-6) {
        const da = Math.abs(angleDiff(Math.atan2(dx, dz), angle));
        if (da > arc / 2 + Math.asin(Math.min(1, target.radius / d))) continue;
      }
      hits++;
      const amount = shearing ? base * SHEARING.share : base;
      hitProvingTarget(sim, target, amount, {
        crit: true,
        stagger: W.stagger,
        leech: true,
        ailments: W.staticPerHit > 0 ? { shock: W.staticPerHit * 2 } : undefined,
      });
      if (shearing) {
        for (let j = 1; j < SHEARING.hits; j++) {
          sim.pendingHits.push({
            target: pe,
            provingTargetId: target.id,
            at: tick + j * SHEARING.gap,
            amount,
            crit: false,
            angle,
          });
        }
      }
      if (W.staticPerHit > 0) {
        P.staticDebt += W.staticPerHit;
      }
    }
  }
  if (hits > 0 && P.weaponClass === 'halberd') {
    const paint = k === 0 ? Paint.CYAN : k === 1 ? Paint.CRIMSON : Paint.OCHRE;
    const width = Math.min(arc, Math.PI * 2 - 0.01);
    splatArc(sim, pos.x, pos.z, range * PAINT_RULES.streakAt, angle - width / 2, width, paint);
  }
  if (P.staticDebt >= STATIC_DEBT.max) {
    P.staticDebt = 0;
    const chassisMechanics = getActiveChassisProfileModifiers(sim).mechanics;
    const harmonicOverload = chassisMechanics.harmonicDetonationOnFullStacks === true;
    const overloadPotencyPct =
      typeof chassisMechanics.overloadAilmentPotencyPct === 'number'
        ? chassisMechanics.overloadAilmentPotencyPct
        : 0;
    const energyRefund =
      typeof chassisMechanics.energyRefundOnAilment === 'number' ? chassisMechanics.energyRefundOnAilment : 0;
    if (energyRefund > 0) {
      P.energy = Math.min(P.energyMax, P.energy + energyRefund);
    }
    const staticRadius = harmonicOverload ? STATIC_DEBT.radius * 1.35 : STATIC_DEBT.radius;
    const staticMult = harmonicOverload
      ? STATIC_DEBT.damageMult * (1 + overloadPotencyPct / 100)
      : STATIC_DEBT.damageMult;
    emit(sim, { type: 'static', x: pos.x, z: pos.z, radius: staticRadius });
    const dmg = weaponDamage(sim) * staticMult;
    for (const e of [...sim.world.query(Enemy, Position)]) {
      if (!sim.world.has(e)) continue;
      const ep = e.get(Position);
      if (!ep) continue;
      const dx = ep.x - pos.x;
      const dz = ep.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > staticRadius) continue;
      const len = d || 1;
      damageEnemy(sim, e, dmg, {
        crit: true,
        dirX: dx / len,
        dirZ: dz / len,
        knockback: 0.8,
        stagger: STATIC_DEBT.stagger,
      });
    }
    if (sim.provingBay) {
      for (const target of sim.provingBay.targets) {
        const d = Math.hypot(target.x - pos.x, target.z - pos.z);
        if (d > staticRadius + target.radius) continue;
        hitProvingTarget(sim, target, dmg, {
          crit: true,
          stagger: STATIC_DEBT.stagger,
          ailments: { shock: 40 },
        });
      }
    }
  }
}

/** Delayed Chromatic Shearing hits. */
export function pendingHitStep(sim: SimInternal): void {
  if (sim.pendingHits.length === 0) return;
  const tick = must(sim.world.get(Clock)).tick;
  const keep = [];
  for (const h of sim.pendingHits) {
    if (h.at > tick) {
      keep.push(h);
      continue;
    }
    if (h.provingTargetId) {
      const target = sim.provingBay?.targets.find((t) => t.id === h.provingTargetId);
      if (target) {
        hitProvingTarget(sim, target, h.amount, {
          forceCrit: h.crit,
          stagger: 4,
          leech: true,
          delayed: true,
        });
      }
      continue;
    }
    damageEnemy(sim, h.target, h.amount, {
      forceCrit: h.crit,
      dirX: Math.sin(h.angle),
      dirZ: Math.cos(h.angle),
      knockback: 0,
      stagger: 4,
      leech: true,
      delayed: true,
    });
  }
  sim.pendingHits = keep;
}

/** Player control: timers, dodge, attacks, movement, facing, footfalls, stillness. */
export function playerStep(sim: SimInternal, actions: Actions): void {
  const pe = sim.player;
  if (!pe) return;
  const P = must(pe.get(Player));
  const pos = must(pe.get(Position));
  const fac = must(pe.get(Facing));
  const vel = must(pe.get(Velocity));
  const r = run(sim.world);
  if (r.flow === 'dead' || P.state === 'dead') {
    P.state = 'dead';
    P.stateSteps++;
    P.speed = 0;
    sim.p.dodgeBufferSteps = 0;
    pe.set(Player, P);
    pe.set(Velocity, { x: 0, z: 0 });
    return;
  }
  const stats = sim.p.stats;
  P.stateSteps++;
  if (sim.p.sinceDodge >= 0) sim.p.sinceDodge++;
  if (P.iframes > 0) P.iframes--;
  if (P.dodgeCooldown > 0) P.dodgeCooldown--;
  if (sim.p.comboWindow > 0) sim.p.comboWindow--;
  const regen = P.state !== 'dodge' ? PLAYER.energyRegenPerSecond * STEP_S : 0;
  P.energy = Math.min(P.energyMax, P.energy + regen + sim.p.energyGain);
  sim.p.energyGain = 0;

  // Move intent: keys win over click-to-move.
  let ix = actions.moveX;
  let iz = actions.moveZ;
  let il = Math.hypot(ix, iz);
  if (il > 0.01) {
    actions.moveTo = null;
    if (il > 1) {
      ix /= il;
      iz /= il;
      il = 1;
    }
  } else {
    ix = 0;
    iz = 0;
    il = 0;
    const c = clickDirection(sim, actions, pos.x, pos.z);
    if (c) {
      ix = c.x;
      iz = c.z;
      il = 1;
    }
  }

  // Orb-walking / backswing cancel (PoE / Last Epoch feel): moving during attack recovery cancels backswing.
  const inRecovery = P.state === 'attack' && P.stateSteps >= sim.p.windup + sim.p.active;
  if (inRecovery && il > 0.01 && !actions.attack) {
    P.state = 'move';
    P.stateSteps = 0;
    P.attackSteps = 0;
    sim.p.comboWindow = PLAYER.comboWindow;
  }

  // Dodge: allowed from idle/move/hit and from an attack's recovery (with 8-step input buffer).
  const canDodgeState = P.energy >= DODGE.cost && P.dodgeCooldown === 0 && P.state !== 'dodge';
  const canDodgeNow = canDodgeState && P.state !== 'attack';
  const canDodgeRecovery = canDodgeState && inRecovery;
  const dodgeBuf = stepDodgeBuffer(
    sim.p.dodgeBufferSteps,
    actions.dodge && P.energy >= DODGE.cost,
    canDodgeNow,
    canDodgeRecovery,
  );
  sim.p.dodgeBufferSteps = dodgeBuf.bufferSteps;
  if (dodgeBuf.triggerDodge) {
    let dx = ix;
    let dz = iz;
    if (il < 0.01) {
      // Dash toward cursor when no directional input is held (falls back to facing).
      const ax = actions.aimX - pos.x;
      const az = actions.aimZ - pos.z;
      if (Math.hypot(ax, az) > 0.2) {
        dx = ax;
        dz = az;
      } else {
        dx = Math.sin(fac.angle);
        dz = Math.cos(fac.angle);
      }
    }
    const len = Math.hypot(dx, dz) || 1;
    sim.p.dodgeX = dx / len;
    sim.p.dodgeZ = dz / len;
    sim.p.dodgeScale = 1 + (stats.dodgeDistancePct ?? 0) / 100;
    P.state = 'dodge';
    P.stateSteps = 0;
    P.attackSteps = 0;
    P.iframes = DODGE.iframes;
    P.energy -= DODGE.cost;
    P.dodgeCooldown =
      DODGE.steps + Math.round(DODGE.cooldown * Math.max(0.2, 1 - (stats.cooldownPct ?? 0) / 100));
    fac.angle = Math.atan2(sim.p.dodgeX, sim.p.dodgeZ);
    emit(sim, { type: 'dodge', x: pos.x, z: pos.z, angle: fac.angle });
    shedBurnOnDodge(sim);
    sim.p.sinceDodge = 0;
    if (sim.p.effects.has('cardboard_decoy')) {
      sim.world.spawn(Decoy({ steps: DODGE.decoySteps }), Position({ x: pos.x, z: pos.z }));
    }
  }

  // After-dodge conditional affixes ride on the sheet while the window (0..DODGE_BUFF_STEPS) is open.
  const dodgeWindow = sim.p.sinceDodge >= 0 && sim.p.sinceDodge <= DODGE_BUFF_STEPS;
  if (dodgeWindow !== sim.p.dodgeBonus) {
    sim.p.dodgeBonus = dodgeWindow;
    addStats(stats, sim.p.cond.dodge, dodgeWindow ? 1 : -1);
  }

  if (actions.attack && (P.state === 'idle' || P.state === 'move')) {
    startAttack(sim, P, fac.angle, actions, pos.x, pos.z);
  }

  let mx = 0;
  let mz = 0;
  const dodging = P.state === 'dodge';
  if (dodging) {
    const i = P.stateSteps;
    const n = DODGE.steps;
    const d = (DODGE.distance * sim.p.dodgeScale * (2 * (n - i) - 1)) / (n * n);
    mx = sim.p.dodgeX * d;
    mz = sim.p.dodgeZ * d;
    vel.x = mx / STEP_S;
    vel.z = mz / STEP_S;
    if (P.stateSteps >= n - 1) {
      P.state = 'idle';
      P.stateSteps = 0;
    }
  } else {
    let factor = 1;
    if (P.state === 'attack') {
      factor =
        P.stateSteps >= sim.p.windup + sim.p.active ? PLAYER.recoverMoveFactor : PLAYER.attackMoveFactor;
    } else if (P.state === 'hit') factor = 0.3;
    const top = PLAYER.speed * (1 + (stats.moveSpeedPct ?? 0) / 100) * factor * playerMoveMult(sim);
    const foundryGround = r.scene === 'foundry' && !isGalleryZoneId(sim.level.tilesetId);
    const haz = r.flow === 'playing' && foundryGround ? sim.act2Hazards : undefined;
    const baseTraction = playerTraction(sim, pos.x, pos.z);
    const traction =
      haz && haz.lastSpeedMultiplier !== 1
        ? {
            speedMult: baseTraction.speedMult * haz.lastSpeedMultiplier,
            accelMult: baseTraction.accelMult,
            decelMult: baseTraction.decelMult,
          }
        : baseTraction;
    const nextVel = stepVelocityRamp(vel.x, vel.z, ix, iz, top, traction, STEP_S);
    if (haz) {
      vel.x = nextVel.vx + haz.lastSlipVelX * FOUNDRY_SLIP_BLEND;
      vel.z = nextVel.vz + haz.lastSlipVelZ * FOUNDRY_SLIP_BLEND;
      mx = (vel.x + haz.lastImpulseX) * STEP_S;
      mz = (vel.z + haz.lastImpulseZ) * STEP_S;
    } else {
      vel.x = nextVel.vx;
      vel.z = nextVel.vz;
      mx = vel.x * STEP_S;
      mz = vel.z * STEP_S;
    }
  }

  const bodyRadius = must(pe.get(Body)).radius;
  if (dodging) {
    const smashRadius = bodyRadius + DODGE_SHATTER_PAD;
    breakPropsInRadius(sim, pos.x, pos.z, smashRadius, DODGE_SHATTER_EXCLUDE);
    const stepDist = Math.hypot(mx, mz);
    const subSteps = Math.max(1, Math.ceil(stepDist / smashRadius));
    for (let s = 1; s <= subSteps; s++) {
      const sx = pos.x + (mx * s) / subSteps;
      const sz = pos.z + (mz * s) / subSteps;
      const c = cellAt(sim.nav, sx, sz);
      if (c < 0 || sim.level.tiles[c] === Tile.WALL) break;
      breakPropsInRadius(sim, sx, sz, smashRadius, DODGE_SHATTER_EXCLUDE);
    }
  }

  const ox = pos.x;
  const oz = pos.z;
  if (mx !== 0 || mz !== 0) moveCircle(sim.nav, pos, mx, mz, bodyRadius);
  const moved = Math.hypot(pos.x - ox, pos.z - oz);
  P.speed = moved / STEP_S;
  if (P.state !== 'dodge' && moved < 1e-4 && (mx !== 0 || mz !== 0)) {
    // Blocked: drop the velocity into the wall.
    vel.x = 0;
    vel.z = 0;
  }
  // Stillness counts this step before a strike reads it (rifles ramp with it).
  if (moved < 1e-4) P.stillSteps++;
  else P.stillSteps = 0;

  // Attack phases.
  if (P.state === 'attack') {
    fac.angle = turnToward(fac.angle, sim.p.attackAngle, PLAYER.turnRate * STEP_S);
    if (P.stateSteps === sim.p.windup) strike(sim, pe, P, pos);
    if (P.stateSteps >= P.attackSteps) {
      P.state = 'idle';
      P.stateSteps = 0;
      P.attackSteps = 0;
      sim.p.comboWindow = PLAYER.comboWindow;
      if (actions.attack) startAttack(sim, P, fac.angle, actions, pos.x, pos.z);
    }
  } else if (P.state !== 'dodge' && P.speed > 0.2 && Math.hypot(vel.x, vel.z) > 0.2) {
    fac.angle = turnToward(fac.angle, Math.atan2(vel.x, vel.z), PLAYER.turnRate * STEP_S);
  }
  if (P.state === 'hit' && P.stateSteps >= PLAYER.hitStateSteps) {
    P.state = 'idle';
    P.stateSteps = 0;
  }
  if (P.state === 'idle' || P.state === 'move') {
    const next = P.speed > 0.2 ? 'move' : 'idle';
    if (next !== P.state) {
      P.state = next;
      P.stateSteps = 0;
    }
  }

  // Footfalls.
  if (P.state !== 'dodge' && moved > 1e-4) {
    sim.p.stride += moved;
    if (sim.p.stride >= PLAYER.stride) {
      sim.p.stride -= PLAYER.stride;
      const c = cellAt(sim.nav, pos.x, pos.z);
      const surface = c >= 0 ? (sim.level.surface[c] ?? 0) : 0;
      const wet =
        surface === Surface.ASPHALT || surface === Surface.FLOODED || paintAt(sim, pos.x, pos.z) !== 0;
      emit(sim, { type: 'step', x: pos.x, z: pos.z, surface, wet });
    }
  } else if (moved <= 1e-4) sim.p.stride = 0;

  // Friction when an awake pack watches a still player.
  if (P.stillSteps > 0 && awakeNear(sim, pos.x, pos.z, RATING.stillRange)) {
    sim.p.stillFriction++;
    if (sim.p.stillFriction >= RATING.stillSteps) {
      sim.p.stillFriction = 0;
      addFriction(sim, RATING.stillFriction, 'stillness');
    }
  } else sim.p.stillFriction = 0;

  pe.set(Player, P);
  pe.set(Position, pos);
  pe.set(Velocity, vel);
  pe.set(Facing, fac);
}

function awakeNear(sim: SimInternal, x: number, z: number, range: number): boolean {
  for (const e of sim.world.query(Enemy, Position)) {
    const E = must(e.get(Enemy));
    if (!E.awake) continue;
    const p = must(e.get(Position));
    if ((p.x - x) ** 2 + (p.z - z) ** 2 <= range * range) return true;
  }
  return false;
}

/** Stims heal over time. */
export function stimStep(sim: SimInternal): void {
  if (sim.p.stimSteps <= 0 || !sim.player) return;
  sim.p.stimSteps--;
  const h = must(sim.player.get(Health));
  if (h.hp <= 0) {
    sim.p.stimSteps = 0;
    return;
  }
  sim.player.set(Health, { hp: Math.min(h.max, h.hp + sim.p.stimPerStep), max: h.max });
}

/** Decoys tick down and vanish: one dropped at tick T exists through T + decoySteps. Runs before playerStep. */
export function decoyStep(sim: SimInternal): void {
  for (const e of sim.world.query(Decoy)) {
    const d = must(e.get(Decoy));
    d.steps--;
    if (d.steps < 0) e.destroy();
    else e.set(Decoy, d);
  }
}

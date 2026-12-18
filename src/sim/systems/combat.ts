import type { Entity } from 'koota';
import { Paint, type PaintId } from '../events';
import { rollDrops } from '../items';
import type { EnemyKind } from '../level/schema';
import {
  Body,
  Corpse,
  Enemy,
  Facing,
  Health,
  Player,
  Position,
  PrevPosition,
  Run,
  Velocity,
} from '../traits';
import { BARKS, ENEMY, ENEMY_STATS, PAINT_RULES, PLAYER, RATING, SECOND_TAKE } from '../tuning';
import { moveCircle } from './collide';
import { type EnemyExtra, emit, inventory, must, run, type SimInternal } from './internal';
import { spawnDrops } from './loot';
import { paintAt, paintCell, splatBlob } from './paint';
import { onKill } from './rating';

/** hp/damage multiplier of an enemy level. */
export const levelMult = (level: number) => 1 + ENEMY.levelScale * Math.max(0, level - 1);

export function enemyDamage(kind: EnemyKind, level: number, elite: boolean): number {
  return ENEMY_STATS[kind].damage * levelMult(level) * (elite ? ENEMY.eliteDamage : 1);
}

export function enemyMaxHp(kind: EnemyKind, level: number, elite: boolean): number {
  return Math.round(ENEMY_STATS[kind].hp * levelMult(level) * (elite ? ENEMY.eliteHp : 1));
}

export function spawnEnemy(
  sim: SimInternal,
  kind: EnemyKind,
  x: number,
  z: number,
  o: { pack: number; elite: boolean; level: number; awake?: boolean; guard?: boolean; angle?: number },
): Entity {
  const S = ENEMY_STATS[kind];
  const hp = enemyMaxHp(kind, o.level, o.elite);
  const angle = o.angle ?? 0;
  const e = sim.world.spawn(
    Enemy({
      kind,
      state: o.awake ? 'chase' : 'idle',
      pack: o.pack,
      elite: o.elite,
      level: o.level,
      awake: o.awake ?? false,
    }),
    Position({ x, z }),
    PrevPosition({ x, z }),
    Facing({ angle, prev: angle }),
    Velocity,
    Body({ radius: S.radius * (o.elite ? ENEMY.eliteRadius : 1) }),
    Health({ hp, max: hp }),
  );
  const extra: EnemyExtra = {
    tx: x,
    tz: z,
    side: sim.rng.spawn.chance(0.5) ? 1 : -1,
    struck: false,
    summons: 0,
    summonPending: false,
    leashArmed: true,
    pause: 0,
    guard: o.guard ?? false,
  };
  sim.enemyExtra.set(e, extra);
  if (extra.guard) sim.guards++;
  return e;
}

/** Wakes every sleeping member of a pack (elite promotion by Friction, Budget Cut fragility). */
export function wakePack(sim: SimInternal, pack: number): void {
  const friction = run(sim.world).friction;
  let count = 0;
  let sx = 0;
  let sz = 0;
  const fragile = sim.fragileNext;
  for (const e of sim.world.query(Enemy)) {
    const E = must(e.get(Enemy));
    if (E.standIn || E.pack !== pack || E.awake) continue;
    E.awake = true;
    E.state = 'chase';
    E.stateSteps = 0;
    if (fragile) E.fragile = true;
    if (!E.elite && friction > 0 && sim.rng.spawn.chance(friction / RATING.eliteDiv)) {
      E.elite = true;
      const h = must(e.get(Health));
      const max = enemyMaxHp(E.kind, E.level, true);
      e.set(Health, { hp: Math.round((h.hp / h.max) * max), max });
      e.set(Body, { radius: ENEMY_STATS[E.kind].radius * ENEMY.eliteRadius });
    }
    e.set(Enemy, E);
    const p = must(e.get(Position));
    sx += p.x;
    sz += p.z;
    count++;
  }
  if (count === 0) return;
  if (fragile) sim.fragileNext = false;
  emit(sim, { type: 'wake', pack, x: sx / count, z: sz / count, count });
}

export interface HitOpts {
  /** Roll a crit with the player's stats. */
  crit?: boolean;
  /** Crit decided by the caller (delayed hits). */
  forceCrit?: boolean;
  dirX: number;
  dirZ: number;
  knockback: number;
  stagger: number;
  /** Heal the player by leechPct of the damage. */
  leech?: boolean;
}

function critOf(sim: SimInternal, staggered: boolean): { chance: number; mult: number } {
  const s = sim.p.stats;
  const pl = sim.player ? sim.player.get(Player) : undefined;
  const still = pl && pl.weaponClass === 'rifle' && pl.stillSteps >= 240 ? (s.stillCritPct ?? 0) : 0;
  return {
    chance: (PLAYER.baseCritPct + (s.critPct ?? 0) + (staggered ? sim.p.cond.crit_vs_staggered : 0)) / 100,
    mult: PLAYER.critMult + ((s.critDamagePct ?? 0) + still) / 100,
  };
}

/** Applies player damage to an enemy. Returns the damage dealt (0 when the target is gone). */
export function damageEnemy(sim: SimInternal, e: Entity, raw: number, o: HitOpts): number {
  if (!sim.world.has(e) || !e.has(Enemy)) return 0;
  const E = must(e.get(Enemy));
  if (E.standIn) {
    burstStandIn(sim, e);
    return 0;
  }
  const S = ENEMY_STATS[E.kind];
  let crit = o.forceCrit ?? false;
  let amount = raw;
  // Damage vs. Elites applies to weapon hits only (not to barrel explosions).
  const weaponHit = o.crit !== undefined || o.forceCrit !== undefined;
  if (weaponHit && E.elite && sim.p.cond.dmg_vs_elites > 0) {
    const pct = sim.p.stats.damagePct ?? 0;
    amount *= (100 + pct + sim.p.cond.dmg_vs_elites) / (100 + pct);
  }
  if (o.crit) {
    const c = critOf(sim, E.state === 'stagger');
    crit = sim.rng.combat.chance(c.chance);
    if (crit) amount *= c.mult;
  }
  if (E.fragile) amount *= RATING.fragileMult;
  else amount -= S.armor;
  amount = Math.max(1, Math.round(amount * 10) / 10);
  const h = must(e.get(Health));
  h.hp -= amount;
  e.set(Health, h);
  const pos = must(e.get(Position));
  const killed = h.hp <= 0;
  emit(sim, { type: 'hit', target: e as number, x: pos.x, z: pos.z, amount, crit, player: false, killed });
  if (o.leech && sim.player) {
    const leech = sim.p.stats.leechPct ?? 0;
    if (leech > 0) {
      const ph = must(sim.player.get(Health));
      if (ph.hp > 0)
        sim.player.set(Health, { hp: Math.min(ph.max, ph.hp + (amount * leech) / 100), max: ph.max });
    }
  }
  if (!E.awake) wakePack(sim, E.pack);
  if (killed) {
    killEnemy(sim, e, crit);
    return amount;
  }
  // Knockback, scaled down for heavy bodies.
  if (o.knockback > 0) {
    const k = o.knockback / Math.sqrt(Math.max(1, S.staggerResist)) / (E.elite ? 1.3 : 1);
    moveCircle(sim.nav, pos, o.dirX * k, o.dirZ * k, must(e.get(Body)).radius);
    e.set(Position, pos);
  }
  const E2 = must(e.get(Enemy));
  if (E2.state !== 'frozen') {
    E2.stagger += (o.stagger * (1 + (sim.p.stats.staggerPct ?? 0) / 100)) / S.staggerResist;
    if (E2.stagger >= 100) {
      E2.stagger = 0;
      E2.state = 'stagger';
      E2.stateSteps = 0;
    }
    e.set(Enemy, E2);
  }
  return amount;
}

function killPaint(sim: SimInternal, crit: boolean): PaintId {
  const fx = sim.p.effects;
  if (fx.has('industrial_cyan')) return Paint.CYAN;
  if (fx.has('monochrome_bleach')) return Paint.WHITE;
  if (crit && fx.has('sodium_overdrive')) return Paint.AMBER;
  return Paint.CRIMSON;
}

/** Death: event, paint, drops, rating; the entity becomes a corpse. */
export function killEnemy(sim: SimInternal, e: Entity, crit: boolean): void {
  const E = must(e.get(Enemy));
  const pos = must(e.get(Position));
  const extra = sim.enemyExtra.get(e);
  emit(sim, { type: 'death', entity: e as number, kind: E.kind, x: pos.x, z: pos.z, elite: E.elite });
  const rng = sim.rng.combat;
  const radius =
    (PAINT_RULES.killRadiusMin + rng.next() * (PAINT_RULES.killRadiusMax - PAINT_RULES.killRadiusMin)) *
    (1 + (sim.p.stats.splatterPct ?? 0) / 100);
  splatBlob(sim, pos.x, pos.z, radius, killPaint(sim, crit), rng.range(0, Math.PI * 2));
  if (crit && sim.p.effects.has('cut_to_black') && paintCell(sim, pos.x, pos.z, Paint.VOID)) {
    emit(sim, { type: 'splat', x: pos.x, z: pos.z, radius: 0.5, paint: Paint.VOID, angle: 0, streak: 0 });
  }
  const r = run(sim.world);
  const rolls = rollDrops(sim.rng.loot, inventory(sim.world), {
    enemyKind: E.kind,
    elite: E.elite,
    boss: E.kind === 'understudy',
    level: E.level,
    friction: r.friction,
    compliance: r.compliance,
    scripPct: sim.p.stats.scripPct ?? 0,
  });
  spawnDrops(sim, pos.x, pos.z, rolls);
  onKill(sim);
  sim.p.energyGain += PLAYER.energyPerKill;
  // Becomes a corpse: same entity id, so the view can play the death on the same mesh.
  e.remove(Enemy, Health, Body, Velocity);
  const returns = sim.p.effects.has('second_take') && !E.elite && SECOND_TAKE.trashKinds.includes(E.kind);
  e.add(Corpse({ kind: E.kind, steps: ENEMY.corpseSteps, returns }));
  sim.enemyExtra.delete(e);
  if (extra?.guard) {
    sim.guards--;
    const rr = run(sim.world);
    if (sim.guards <= 0 && !rr.exitOpen && rr.scene !== 'hub') {
      rr.exitOpen = true;
      sim.world.set(Run, rr);
      emit(sim, { type: 'exitOpen', x: sim.level.exit.x, z: sim.level.exit.z });
    }
  }
}

/** Corpses dissolve into staging foam after their timer. */
export function corpseStep(sim: SimInternal): void {
  for (const e of sim.world.query(Corpse, Position)) {
    const c = must(e.get(Corpse));
    c.steps--;
    if (c.steps > 0) {
      e.set(Corpse, c);
      continue;
    }
    const p = must(e.get(Position));
    if (paintCell(sim, p.x, p.z, Paint.FOAM)) {
      emit(sim, { type: 'splat', x: p.x, z: p.z, radius: 0.5, paint: Paint.FOAM, angle: 0, streak: 0 });
    }
    emit(sim, { type: 'foam', x: p.x, z: p.z });
    if (c.returns) spawnStandIn(sim, c.kind, p.x, p.z);
    e.destroy();
  }
}

/** Second Take: a translucent stand-in with no behaviour, no loot and no kill credit. */
function spawnStandIn(sim: SimInternal, kind: EnemyKind, x: number, z: number): void {
  const angle = sim.rng.combat.range(-Math.PI, Math.PI);
  const e = sim.world.spawn(
    Enemy({ kind, state: 'idle', pack: -1, level: 1, awake: true, standIn: true }),
    Position({ x, z }),
    PrevPosition({ x, z }),
    Facing({ angle, prev: angle }),
    Velocity,
    Body({ radius: ENEMY_STATS[kind].radius }),
    Health({ hp: 1, max: 1 }),
  );
  emit(sim, { type: 'standInSpawn', entity: e as number, kind, x, z });
}

/** Bursts a stand-in into crimson paint (or the active lens colour) and removes it. */
function burstStandIn(sim: SimInternal, e: Entity): void {
  const E = must(e.get(Enemy));
  const p = must(e.get(Position));
  const radius = SECOND_TAKE.burstRadius * (1 + (sim.p.stats.splatterPct ?? 0) / 100);
  splatBlob(sim, p.x, p.z, radius, killPaint(sim, false), sim.rng.combat.range(0, Math.PI * 2));
  emit(sim, { type: 'standInBurst', entity: e as number, kind: E.kind, x: p.x, z: p.z, radius });
  e.destroy();
}

/** Stand-ins burst when the player walks into them. */
export function standInStep(sim: SimInternal): void {
  const pe = sim.player;
  if (!pe || run(sim.world).flow !== 'playing') return;
  const pp = must(pe.get(Position));
  const pr = must(pe.get(Body)).radius;
  for (const e of sim.world.query(Enemy, Position, Body)) {
    if (!must(e.get(Enemy)).standIn) continue;
    const p = must(e.get(Position));
    const r = pr + must(e.get(Body)).radius;
    if ((p.x - pp.x) ** 2 + (p.z - pp.z) ** 2 <= r * r) burstStandIn(sim, e);
  }
}

/**
 * Damages the player. Returns false when iframes or death absorbed it (`dodged` true for iframes).
 * Armour: damage * 100 / (100 + armor).
 */
export function hurtPlayer(
  sim: SimInternal,
  raw: number,
  fromX: number,
  fromZ: number,
  knockback: number,
  source: Entity | null,
): boolean {
  const pe = sim.player;
  if (!pe) return false;
  const P = must(pe.get(Player));
  const h = must(pe.get(Health));
  if (P.state === 'dead' || h.hp <= 0) return false;
  if (P.iframes > 0) {
    if (source && sim.p.effects.has('missed_mark') && sim.world.has(source) && source.has(Enemy)) {
      const E = must(source.get(Enemy));
      if (E.kind !== 'understudy' && E.state !== 'frozen') {
        E.state = 'frozen';
        E.stateSteps = 0;
        source.set(Enemy, E);
        emit(sim, { type: 'bark', ...BARKS.frozen });
      }
    }
    return false;
  }
  const pp = must(pe.get(Position));
  const inPaint = paintAt(sim, pp.x, pp.z) !== Paint.NONE;
  const armor = Math.max(0, (sim.p.stats.armor ?? 0) + (inPaint ? sim.p.cond.armor_in_paint : 0));
  const amount = Math.max(1, Math.round(((raw * PLAYER.armorScale) / (PLAYER.armorScale + armor)) * 10) / 10);
  h.hp = Math.max(0, h.hp - amount);
  pe.set(Health, h);
  const pos = must(pe.get(Position));
  const killed = h.hp <= 0;
  emit(sim, {
    type: 'hit',
    target: pe as number,
    x: pos.x,
    z: pos.z,
    amount,
    crit: false,
    player: true,
    killed,
  });
  if (knockback > 0 && !killed) {
    let dx = pos.x - fromX;
    let dz = pos.z - fromZ;
    const len = Math.hypot(dx, dz);
    if (len > 1e-6) {
      dx /= len;
      dz /= len;
      moveCircle(sim.nav, pos, dx * knockback, dz * knockback, must(pe.get(Body)).radius);
      pe.set(Position, pos);
    }
  }
  if (killed) {
    playerDies(sim);
    return true;
  }
  if (amount >= h.max * PLAYER.hitStateShare && P.state !== 'attack' && P.state !== 'dodge') {
    P.state = 'hit';
    P.stateSteps = 0;
    pe.set(Player, P);
  }
  return true;
}

export function playerDies(sim: SimInternal): void {
  const pe = sim.player;
  if (!pe) return;
  const P = must(pe.get(Player));
  P.state = 'dead';
  P.stateSteps = 0;
  P.attackSteps = 0;
  pe.set(Player, P);
  pe.set(Velocity, { x: 0, z: 0 });
  sim.p.stimSteps = 0;
  const r = run(sim.world);
  r.flow = 'dead';
  r.streak = 0;
  r.streakSteps = 0;
  sim.world.set(Run, r);
  const pos = must(pe.get(Position));
  emit(sim, { type: 'playerDeath', x: pos.x, z: pos.z });
}

/**
 * What a skill leaves behind when it acts later or for a while: a delayed strike, a guard that returns
 * shots, a ground zone, a buff. Gone with the level and on death, never saved. Spec: skill-kinds.
 */

import type { Entity } from 'koota';
import type { SkillId } from '../../core';
import type { Stats } from '../../items';
import type { Level } from '../../level';
import { TAU } from '../../math/angles';
import { Paint } from '../../world/events';
import { lineOfSight } from '../../world/nav';
import type { Sim } from '../../world/sim';
import { Body, Enemy, Facing, Position, Projectile, Velocity } from '../../world/traits';
import { emit, must, type SimInternal } from '../internal';
import { splatBlob } from '../paint';
import { damagePropsInArc } from '../props';
import { syncBoost } from './boost';
import { SKILL_DEFS } from './definitions.data';
import { applyEnemySkillHit, applyProvingSkillHit } from './hit';
import { maxWallFreeRange } from './reach';
import type { LastingDelivery, SkillDef, SkillEvent, SkillLoadoutState, SkillSlotIndex } from './types';

export interface LastingEffect {
  readonly skillId: SkillId;
  readonly kind: LastingDelivery;
  readonly slot: SkillSlotIndex;
  /** Centre. A guard and a buff follow the player. */
  x: number;
  z: number;
  readonly radius: number;
  /** Steps since it began, and at which it ends. */
  age: number;
  readonly total: number;
  /** Fixed at the cast. */
  readonly damage: number;
  hitEntities: number[];
}

/** Steps a returned shot flies at most. */
const RETURN_TTL = 90;
const NONE: readonly LastingEffect[] = [];
const BEGIN = { strike: 'mark', reflect: 'guard', zone: 'zone', buff: 'boost' } as const;

const worlds = new WeakMap<object, { level: Level; effects: LastingEffect[] }>();

/** The effects of the running level, oldest first. */
export function getLastingEffects(sim: Sim): readonly LastingEffect[] {
  const known = worlds.get(sim.world);
  return known && known.level === sim.level ? known.effects : NONE;
}

export type ObservedSkillEffect = Readonly<
  Pick<LastingEffect, 'kind' | 'x' | 'z' | 'radius' | 'age' | 'total'>
>;

/** Copies for the view. */
export const observeLastingEffects = (sim: Sim): readonly ObservedSkillEffect[] =>
  getLastingEffects(sim).map(({ kind, x, z, radius, age, total }) => ({ kind, x, z, radius, age, total }));

function keep(sim: SimInternal, effects: LastingEffect[]): void {
  worlds.set(sim.world, { level: sim.level, effects });
}

function boostNow(sim: SimInternal): void {
  const bonus: Stats = {};
  for (const e of getLastingEffects(sim)) Object.assign(bonus, SKILL_DEFS[e.skillId].boost);
  syncBoost(sim, bonus);
}

/** The first active step of a lasting skill. `angle` and the distance come from the cast. */
export function beginLasting(
  sim: SimInternal,
  loadout: SkillLoadoutState,
  slot: SkillSlotIndex,
  def: SkillDef,
  damage: number,
): void {
  const kind = def.delivery as LastingDelivery;
  const from = must(must(sim.player).get(Position));
  const dx = Math.sin(loadout.castAngle);
  const dz = Math.cos(loadout.castAngle);
  const aimed = kind === 'strike' || kind === 'zone';
  const reach = Math.min(def.range, loadout.castDistance ?? def.range);
  const d = aimed ? maxWallFreeRange(sim, from.x, from.z, dx, dz, reach) : 0;
  const effect: LastingEffect = {
    skillId: def.id,
    kind,
    slot,
    x: from.x + dx * d,
    z: from.z + dz * d,
    radius: def.radius ?? def.range,
    age: 0,
    total: must(def.lastsSteps),
    damage,
    hitEntities: [],
  };
  // A guard and a buff are renewed; marks and zones lie side by side.
  const others = getLastingEffects(sim).filter((e) => aimed || e.skillId !== def.id);
  keep(sim, [...others, effect]);
  boostNow(sim);
  emit(sim, { type: 'heroEffect', effect: BEGIN[kind], x: effect.x, z: effect.z, radius: effect.radius });
  if (kind === 'zone' && def.paint !== Paint.NONE)
    splatBlob(sim, effect.x, effect.z, effect.radius * 0.6, def.paint, loadout.castAngle);
}

/** Hits everything in the circle that no wall shields. */
function hitCircle(sim: SimInternal, effect: LastingEffect, def: SkillDef, out: SkillEvent[]): void {
  effect.hitEntities = [];
  for (const e of [...sim.world.query(Enemy, Position, Body)]) {
    // A kill earlier in this loop can take others with it.
    const p = sim.world.has(e) && e.has(Enemy) ? e.get(Position) : undefined;
    const body = p && e.get(Body);
    if (!p || !body) continue;
    const dx = p.x - effect.x;
    const dz = p.z - effect.z;
    const d = Math.hypot(dx, dz);
    if (d > effect.radius + body.radius) continue;
    if (!lineOfSight(sim.nav, sim.level, effect.x, effect.z, p.x, p.z)) continue;
    const len = d || 1;
    applyEnemySkillHit(sim, effect, effect.slot, def, e, effect.damage, dx / len, dz / len, out);
  }
  for (const target of sim.provingBay?.targets ?? []) {
    if (Math.hypot(target.x - effect.x, target.z - effect.z) > effect.radius + target.radius) continue;
    applyProvingSkillHit(sim, effect, effect.slot, def, target, effect.damage, out);
  }
}

function strike(sim: SimInternal, effect: LastingEffect, def: SkillDef, out: SkillEvent[]): void {
  const { x, z, radius, damage } = effect;
  emit(sim, { type: 'heroEffect', effect: 'strike', x, z, radius });
  if (def.paint !== Paint.NONE) splatBlob(sim, x, z, radius * 0.55, def.paint);
  hitCircle(sim, effect, def, out);
  damagePropsInArc(sim, x, z, 0, TAU, radius, damage);
}

/** A shot of the enemy turns round and flies on as an ordinary shot of the player. */
function sendBack(sim: SimInternal, shot: Entity, effect: LastingEffect, def: SkillDef): void {
  const pos = must(shot.get(Position));
  const vel = must(shot.get(Velocity));
  shot.set(Velocity, { x: -vel.x, z: -vel.z });
  const angle = Math.atan2(-vel.x, -vel.z);
  if (shot.has(Facing)) shot.set(Facing, { angle, prev: angle });
  const { kind, radius } = must(shot.get(Projectile));
  shot.set(Projectile, {
    kind,
    radius,
    fromPlayer: true,
    damage: effect.damage,
    ttl: RETURN_TTL,
    crit: false,
  });
  sim.projExtra.set(shot, {
    pierce: 0,
    hits: [],
    knockback: def.knockback,
    stagger: def.stagger,
    sx: pos.x,
    sz: pos.z,
    tx: pos.x,
    tz: pos.z,
    total: RETURN_TTL,
    source: 0,
  });
  emit(sim, { type: 'heroEffect', effect: 'return', x: pos.x, z: pos.z, radius: 0.5 });
}

function guard(sim: SimInternal, effect: LastingEffect, def: SkillDef): void {
  for (const shot of [...sim.world.query(Projectile, Position, Velocity)]) {
    const pr = must(shot.get(Projectile));
    if (pr.fromPlayer || pr.kind === 'canister') continue;
    const p = must(shot.get(Position));
    if (Math.hypot(p.x - effect.x, p.z - effect.z) <= effect.radius + pr.radius)
      sendBack(sim, shot, effect, def);
  }
}

/** One step of all effects. Runs after the player moved and before enemies and projectiles. */
export function lastingStep(sim: SimInternal, out: SkillEvent[]): void {
  const effects = getLastingEffects(sim);
  if (effects.length > 0) {
    const player = must(must(sim.player).get(Position));
    for (const effect of effects) {
      const def = SKILL_DEFS[effect.skillId];
      effect.age++;
      if (effect.kind === 'reflect' || effect.kind === 'buff') {
        effect.x = player.x;
        effect.z = player.z;
      }
      if (effect.kind === 'reflect') guard(sim, effect, def);
      else if (effect.kind === 'strike' && effect.age === effect.total) strike(sim, effect, def, out);
      else if (effect.kind === 'zone' && effect.age % must(def.tickIntervalSteps) === 0)
        hitCircle(sim, effect, def, out);
    }
    keep(
      sim,
      effects.filter((e) => e.age < e.total),
    );
  }
  boostNow(sim);
}

export function clearLasting(sim: SimInternal): void {
  keep(sim, []);
  syncBoost(sim, {});
}

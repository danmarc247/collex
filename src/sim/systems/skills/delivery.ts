import { type Entity, getStore } from 'koota';
import type { PropKind } from '../../level';
import { Paint } from '../../world/events';
import { lineOfSight } from '../../world/nav';
import { Q_ENEMY_POS_BODY } from '../../world/queries';
import { Body, Enemy, Player, Position, Velocity } from '../../world/traits';
import { moveCircle } from '../collide';
import { angleDiff, must, run, type SimInternal } from '../internal';
import { splatArc, splatBlob } from '../paint';
import { breakPropsInRadius, damagePropsInArc } from '../props';
import { sheetWeaponDamage } from '../sheetNumbers';
import { SKILL_DEFS } from './definitions.data';
import { applyEnemySkillHit, applyProvingSkillHit } from './hit';
import { beginLasting } from './lasting';
import { getSkillLoadout } from './loadout';
import { maxWallFreeRange } from './reach';
import type { SkillDef, SkillEvent, SkillLoadoutState, SkillSlotIndex, SkillSlotState } from './types';

const STEP_S = 1 / 60;

const DASH_SHATTER_PAD = 0.35;
const DASH_SHATTER_EXCLUDE: readonly PropKind[] = ['barrel_red'];

/** True while a `delivery === 'dash'` skill is in its `active` phase. */
export function isDashSkillActive(sim: SimInternal): boolean {
  const loadout = getSkillLoadout(sim);
  const slot = loadout.slots[loadout.activeSlot];
  if (!slot?.skillId || slot.phase !== 'active') return false;
  return SKILL_DEFS[slot.skillId].delivery === 'dash';
}

function distanceToRaySegment(
  px: number,
  pz: number,
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  maxDist: number,
): { dist: number; along: number } {
  const rx = px - ox;
  const rz = pz - oz;
  const along = Math.max(0, Math.min(maxDist, rx * dx + rz * dz));
  const cx = ox + dx * along;
  const cz = oz + dz * along;
  return { dist: Math.hypot(px - cx, pz - cz), along };
}

export function executeSkillActiveStep(
  sim: SimInternal,
  loadout: SkillLoadoutState,
  slot: SkillSlotIndex,
  s: SkillSlotState,
  def: SkillDef,
  out: SkillEvent[],
): void {
  const pe = sim.player;
  if (!pe) return;
  const P = must(pe.get(Player));
  const pos = must(pe.get(Position));
  const baseDamage = sheetWeaponDamage(sim.p.stats, run(sim.world).level, P.weaponClass, sim.p.hasWeapon);
  const rawDamage = baseDamage * def.damageMult;
  const angle = loadout.castAngle + (def.orbit ? (2 * Math.PI * s.phaseSteps) / def.activeSteps : 0);

  if (def.iframes && s.phaseSteps === 0) {
    P.iframes = Math.max(P.iframes, def.iframes);
    pe.set(Player, P);
  }

  if (def.lastsSteps !== undefined) {
    if (s.phaseSteps === 0) beginLasting(sim, loadout, slot, def, rawDamage);
    return;
  }

  if (def.delivery === 'dash') {
    const speed = def.dashSpeed ?? 12;
    const dx = Math.sin(angle) * speed * STEP_S;
    const dz = Math.cos(angle) * speed * STEP_S;
    const body = must(pe.get(Body));
    const smashRadius = body.radius + DASH_SHATTER_PAD;
    const ox = pos.x;
    const oz = pos.z;
    moveCircle(sim.nav, pos, dx, dz, body.radius);
    pe.set(Position, pos);
    const mdx = pos.x - ox;
    const mdz = pos.z - oz;
    const moved = Math.hypot(mdx, mdz);
    pe.set(Velocity, { x: mdx / STEP_S, z: mdz / STEP_S });
    P.speed = moved / STEP_S;
    if (moved > 1e-4) P.stillSteps = 0;
    pe.set(Player, P);
    if (lineOfSight(sim.nav, sim.level, ox, oz, pos.x, pos.z)) {
      breakPropsInRadius(sim, pos.x, pos.z, smashRadius, DASH_SHATTER_EXCLUDE);
    }

    const hitRadius = body.radius + 0.75;
    const dashEnemies = sim.world.query(Q_ENEMY_POS_BODY);
    if (dashEnemies.length > 0) {
      const posStore = getStore(sim.world, Position);
      const bodyStore = getStore(sim.world, Body);
      for (let i = 0; i < dashEnemies.length; i++) {
        const e = dashEnemies[i] as Entity;
        if (!sim.world.has(e) || !e.has(Enemy) || !e.has(Body) || !e.has(Position)) continue;
        const row = (e as number) & 0xfffff;
        const reach = hitRadius + (bodyStore.radius[row] as number);
        const px = posStore.x[row] as number;
        const pz = posStore.z[row] as number;
        const ex = px - pos.x;
        if (Math.abs(ex) > reach) continue;
        const ez = pz - pos.z;
        if (Math.abs(ez) > reach) continue;
        const d = Math.hypot(ex, ez);
        if (d > reach) continue;
        if (!lineOfSight(sim.nav, sim.level, pos.x, pos.z, px, pz)) continue;
        const len = d || 1;
        applyEnemySkillHit(sim, loadout, slot, def, e, rawDamage, ex / len, ez / len, out);
      }
    }
    if (sim.provingBay) {
      for (const target of sim.provingBay.targets) {
        const d = Math.hypot(target.x - pos.x, target.z - pos.z);
        if (d > hitRadius + target.radius) continue;
        if (!lineOfSight(sim.nav, sim.level, pos.x, pos.z, target.x, target.z)) continue;
        applyProvingSkillHit(sim, loadout, slot, def, target, rawDamage, out);
      }
    }
    if (s.phaseSteps === 0 && def.paint !== Paint.NONE) {
      splatBlob(sim, pos.x, pos.z, 1.4, def.paint, angle);
    }
    return;
  }

  // Non-dash channeled skills strike on cadence; burst skills strike once on entering active.
  if (def.channeled) {
    const cadence = def.tickIntervalSteps ?? 6;
    if (s.phaseSteps % cadence !== 0) return;
    loadout.hitEntities = [];
  } else if (!def.orbit && s.phaseSteps !== 0) {
    return;
  }

  if (def.delivery === 'line') {
    const dirX = Math.sin(angle);
    const dirZ = Math.cos(angle);
    const effRange = maxWallFreeRange(sim, pos.x, pos.z, dirX, dirZ, def.range);
    const targets: { e: Entity; along: number }[] = [];
    const lineEnemies = sim.world.query(Q_ENEMY_POS_BODY);
    if (lineEnemies.length > 0) {
      const posStore = getStore(sim.world, Position);
      const bodyStore = getStore(sim.world, Body);
      for (let i = 0; i < lineEnemies.length; i++) {
        const e = lineEnemies[i] as Entity;
        const row = (e as number) & 0xfffff;
        const ebRadius = bodyStore.radius[row] as number;
        const { dist, along } = distanceToRaySegment(
          posStore.x[row] as number,
          posStore.z[row] as number,
          pos.x,
          pos.z,
          dirX,
          dirZ,
          effRange,
        );
        if (dist <= ebRadius + def.arc) {
          targets.push({ e, along });
        }
      }
    }
    // Everything beside the hero is equally far along: the entity decides, not the order of the query.
    targets.sort((a, b) => a.along - b.along || (a.e as number) - (b.e as number));
    for (const t of targets) {
      if (!sim.world.has(t.e) || !t.e.has(Enemy)) continue;
      applyEnemySkillHit(sim, loadout, slot, def, t.e, rawDamage, dirX, dirZ, out);
    }
    if (sim.provingBay) {
      const provingTargets = sim.provingBay.targets
        .map((target) => ({
          target,
          ...distanceToRaySegment(target.x, target.z, pos.x, pos.z, dirX, dirZ, effRange),
        }))
        .filter((entry) => entry.dist <= entry.target.radius + def.arc)
        .sort((a, b) => a.along - b.along || a.target.index - b.target.index);
      for (const entry of provingTargets) {
        applyProvingSkillHit(sim, loadout, slot, def, entry.target, rawDamage, out);
      }
    }
    damagePropsInArc(sim, pos.x, pos.z, angle, 0.35, effRange, rawDamage);
    if (def.paint !== Paint.NONE) {
      splatArc(sim, pos.x, pos.z, Math.min(effRange, 3.2), angle - 0.15, 0.3, def.paint);
    }
    return;
  }

  // Radial or cone area delivery.
  if (def.paint !== Paint.NONE) {
    if (def.delivery === 'cone') {
      const width = Math.min(def.arc, Math.PI * 2 - 0.01);
      splatArc(sim, pos.x, pos.z, def.range * 0.75, angle - width / 2, width, def.paint);
    } else {
      splatBlob(sim, pos.x, pos.z, Math.min(2.2, def.range * 0.55), def.paint, angle);
    }
  }

  const areaEnemies = sim.world.query(Q_ENEMY_POS_BODY);
  if (areaEnemies.length > 0) {
    const posStore = getStore(sim.world, Position);
    const bodyStore = getStore(sim.world, Body);
    for (let i = 0; i < areaEnemies.length; i++) {
      const e = areaEnemies[i] as Entity;
      if (!sim.world.has(e) || !e.has(Enemy) || !e.has(Body) || !e.has(Position)) continue;
      const row = (e as number) & 0xfffff;
      const ebRadius = bodyStore.radius[row] as number;
      const reach = def.range + ebRadius;
      const px = posStore.x[row] as number;
      const pz = posStore.z[row] as number;
      const dx = px - pos.x;
      if (Math.abs(dx) > reach) continue;
      const dz = pz - pos.z;
      if (Math.abs(dz) > reach) continue;
      const d = Math.hypot(dx, dz);
      if (d > reach) continue;
      if (def.arc < Math.PI * 2 && d > 1e-6) {
        const da = Math.abs(angleDiff(Math.atan2(dx, dz), angle));
        if (da > def.arc / 2 + Math.asin(Math.min(1, ebRadius / d))) continue;
      }
      if (!lineOfSight(sim.nav, sim.level, pos.x, pos.z, px, pz)) continue;
      const len = d || 1;
      applyEnemySkillHit(sim, loadout, slot, def, e, rawDamage, dx / len, dz / len, out);
    }
  }
  if (sim.provingBay) {
    for (const target of sim.provingBay.targets) {
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > def.range + target.radius) continue;
      if (def.arc < Math.PI * 2 && d > 1e-6) {
        const da = Math.abs(angleDiff(Math.atan2(dx, dz), angle));
        if (da > def.arc / 2 + Math.asin(Math.min(1, target.radius / d))) continue;
      }
      if (!lineOfSight(sim.nav, sim.level, pos.x, pos.z, target.x, target.z)) continue;
      applyProvingSkillHit(sim, loadout, slot, def, target, rawDamage, out);
    }
  }
  if (!def.orbit || s.phaseSteps === 0)
    damagePropsInArc(sim, pos.x, pos.z, angle, def.orbit ? 2 * Math.PI : def.arc, def.range, rawDamage);
}

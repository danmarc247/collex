import type { Entity } from 'koota';
import { Paint } from '../../events';
import { type PropKind, Tile } from '../../level';
import { cellAt } from '../../nav';
import { sheetWeaponDamage } from '../../sheetNumbers';
import { Body, Enemy, Player, Position } from '../../traits';
import { moveCircle } from '../collide';
import { angleDiff, must, run, type SimInternal } from '../internal';
import { splatArc, splatBlob } from '../paint';
import { breakPropsInRadius, damagePropsInArc } from '../props';
import { applyEnemySkillHit, applyProvingSkillHit } from './hit';
import type { SkillDef, SkillEvent, SkillLoadoutState, SkillSlotIndex, SkillSlotState } from './types';

const STEP_S = 1 / 60;

const DASH_SHATTER_PAD = 0.35;
const DASH_SHATTER_EXCLUDE: readonly PropKind[] = ['barrel_red'];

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

function maxWallFreeRange(
  sim: SimInternal,
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  maxRange: number,
): number {
  const steps = Math.max(1, Math.ceil(maxRange / 0.25));
  for (let i = 1; i <= steps; i++) {
    const d = (maxRange * i) / steps;
    const c = cellAt(sim.nav, ox + dx * d, oz + dz * d);
    if (c < 0 || sim.level.tiles[c] === Tile.WALL) {
      return (maxRange * (i - 1)) / steps;
    }
  }
  return maxRange;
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

  if (def.delivery === 'dash') {
    const speed = def.dashSpeed ?? 12;
    const dx = Math.sin(angle) * speed * STEP_S;
    const dz = Math.cos(angle) * speed * STEP_S;
    const body = must(pe.get(Body));
    const smashRadius = body.radius + DASH_SHATTER_PAD;
    breakPropsInRadius(sim, pos.x, pos.z, smashRadius, DASH_SHATTER_EXCLUDE);
    const stepDist = Math.hypot(dx, dz);
    const subSteps = Math.max(1, Math.ceil(stepDist / smashRadius));
    for (let st = 1; st <= subSteps; st++) {
      const sx = pos.x + (dx * st) / subSteps;
      const sz = pos.z + (dz * st) / subSteps;
      const c = cellAt(sim.nav, sx, sz);
      if (c < 0 || sim.level.tiles[c] === Tile.WALL) break;
      breakPropsInRadius(sim, sx, sz, smashRadius, DASH_SHATTER_EXCLUDE);
    }
    moveCircle(sim.nav, pos, dx, dz, body.radius);
    pe.set(Position, pos);

    const hitRadius = body.radius + 0.75;
    for (const e of [...sim.world.query(Enemy, Position, Body)]) {
      const eb = e.get(Body);
      if (!eb) continue;
      const ep = must(e.get(Position));
      const ex = ep.x - pos.x;
      const ez = ep.z - pos.z;
      const d = Math.hypot(ex, ez);
      if (d > hitRadius + eb.radius) continue;
      const len = d || 1;
      applyEnemySkillHit(sim, loadout, slot, def, e, rawDamage, ex / len, ez / len, out);
    }
    if (sim.provingBay) {
      for (const target of sim.provingBay.targets) {
        const d = Math.hypot(target.x - pos.x, target.z - pos.z);
        if (d > hitRadius + target.radius) continue;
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
    for (const e of sim.world.query(Enemy, Position, Body)) {
      const eb = e.get(Body);
      if (!eb) continue;
      const ep = must(e.get(Position));
      const { dist, along } = distanceToRaySegment(ep.x, ep.z, pos.x, pos.z, dirX, dirZ, effRange);
      if (dist <= eb.radius + def.arc) {
        targets.push({ e, along });
      }
    }
    targets.sort((a, b) => a.along - b.along);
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
        .sort((a, b) => a.along - b.along);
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

  for (const e of [...sim.world.query(Enemy, Position, Body)]) {
    const eb = e.get(Body);
    if (!eb) continue;
    const ep = must(e.get(Position));
    const dx = ep.x - pos.x;
    const dz = ep.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (d > def.range + eb.radius) continue;
    if (def.arc < Math.PI * 2 && d > 1e-6) {
      const da = Math.abs(angleDiff(Math.atan2(dx, dz), angle));
      if (da > def.arc / 2 + Math.asin(Math.min(1, eb.radius / d))) continue;
    }
    const len = d || 1;
    applyEnemySkillHit(sim, loadout, slot, def, e, rawDamage, dx / len, dz / len, out);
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
      applyProvingSkillHit(sim, loadout, slot, def, target, rawDamage, out);
    }
  }
  if (!def.orbit || s.phaseSteps === 0)
    damagePropsInArc(sim, pos.x, pos.z, angle, def.orbit ? 2 * Math.PI : def.arc, def.range, rawDamage);
}

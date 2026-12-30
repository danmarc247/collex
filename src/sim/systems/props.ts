import { type Entity, getStore } from 'koota';
import type { PropKind } from '../level';
import { PROPS } from '../tuning';
import { cellAt, invalidateFlow, lineOfSight } from '../world/nav';
import { Q_ENEMY_POS, Q_PROP_POS } from '../world/queries';
import { Enemy, Position, PropEntity } from '../world/traits';
import { payCampaignContainer } from './campaignXp';
import { damageEnemy, hurtPlayer } from './combat';
import { inStrikeArc, strikeHazardsInArc } from './hazardStrikes';
import { emit, must, type SimInternal } from './internal';
import { spawnDrops } from './loot';
import { onTrainingLoan } from './provingBay/trials/loan';
import { addFriction } from './rating';

/** One PropEntity per breakable prop of the level. */
export function spawnProps(sim: SimInternal): void {
  sim.level.props.forEach((p, index) => {
    if (!p.breakable) return;
    const hp = PROPS.hp[p.kind] ?? PROPS.hp.default ?? 1;
    sim.world.spawn(PropEntity({ index, kind: p.kind, hp }), Position({ x: p.x, z: p.z }));
  });
}

export function damageProp(sim: SimInternal, e: Entity, amount: number): void {
  if (!sim.world.has(e) || !e.has(PropEntity)) return;
  const pr = must(e.get(PropEntity));
  pr.hp -= amount;
  if (pr.hp > 0) {
    e.set(PropEntity, pr);
    return;
  }
  breakProp(sim, e);
}

export function breakProp(sim: SimInternal, e: Entity): void {
  // A training trial breaks nothing: what lies in a prop would be a gain.
  if (onTrainingLoan(sim)) return;
  const pr = must(e.get(PropEntity));
  const pos = must(e.get(Position));
  const prop = sim.level.props[pr.index];
  emit(sim, { type: 'propBreak', kind: `${pr.kind}#${pr.index}`, x: pos.x, z: pos.z });
  e.destroy();
  sim.brokenProps.add(pr.index);
  if (prop?.solid) {
    const c = cellAt(sim.nav, prop.x, prop.z);
    if (c >= 0 && sim.level.tiles[c] === 1) {
      // Another solid prop may share the cell.
      let stillBlocked = false;
      sim.level.props.forEach((q, i) => {
        if (q.solid && !sim.brokenProps.has(i) && cellAt(sim.nav, q.x, q.z) === c) stillBlocked = true;
      });
      if (!stillBlocked) {
        sim.nav.walk[c] = 1;
        invalidateFlow(sim.nav);
      }
    }
  }
  const pays = payCampaignContainer(sim, pr.index);
  if (pr.kind === 'crate') {
    if (!pays) return;
    const [lo, hi] = PROPS.crateScrip;
    spawnDrops(sim, pos.x, pos.z, [{ what: 'scrip', amount: sim.rng.loot.int(lo, hi), tier: 0, item: null }]);
  } else if (pr.kind === 'barrel_red') {
    sim.pendingExplosions.push({ x: pos.x, z: pos.z });
  } else if (pr.kind === 'camera_post') {
    addFriction(sim, PROPS.cameraFriction, 'camera');
    if (!pays) return;
    spawnDrops(sim, pos.x, pos.z, [{ what: 'redaction', amount: 1, tier: 0, item: null }]);
  } else if (pays && sim.rng.loot.chance(PROPS.furnitureScripChance)) {
    const [lo, hi] = PROPS.furnitureScrip;
    spawnDrops(sim, pos.x, pos.z, [{ what: 'scrip', amount: sim.rng.loot.int(lo, hi), tier: 0, item: null }]);
  }
}

/** Breaks matching breakable props within `radius` of (x, z) and returns the count broken. */
export function breakPropsInRadius(
  sim: SimInternal,
  x: number,
  z: number,
  radius: number,
  excludeKinds?: readonly PropKind[],
): number {
  if (radius < 0) return 0;
  const list = sim.world.query(Q_PROP_POS);
  if (list.length === 0) return 0;
  const r2 = radius * radius;
  const propStore = getStore(sim.world, PropEntity);
  const posStore = getStore(sim.world, Position);
  const targets: Entity[] = [];
  for (let i = 0; i < list.length; i++) {
    const e = list[i] as Entity;
    const row = (e as number) & 0xfffff;
    if ((excludeKinds as readonly string[] | undefined)?.includes(propStore.kind[row] as string)) continue;
    const dx = (posStore.x[row] as number) - x;
    if (Math.abs(dx) > radius) continue;
    const dz = (posStore.z[row] as number) - z;
    if (Math.abs(dz) > radius) continue;
    if (dx * dx + dz * dz <= r2) targets.push(e);
  }
  let broken = 0;
  for (const e of targets) {
    if (!sim.world.has(e) || !e.has(PropEntity)) continue;
    breakProp(sim, e);
    broken++;
  }
  return broken;
}

/** Props hit by a strike: within `range` of (x, z) and inside the arc (full width `arc`) around `angle`. */
export function propsInArc(
  sim: SimInternal,
  x: number,
  z: number,
  angle: number,
  arc: number,
  range: number,
) {
  const out: Entity[] = [];
  const entities = sim.world.query(Q_PROP_POS);
  if (entities.length === 0) return out;
  const reach = range + PROPS.hitRadius;
  const positions = getStore(sim.world, Position);
  const fromCell = cellAt(sim.nav, x, z);
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i] as Entity;
    const row = (e as number) & 0xfffff;
    const px = positions.x[row] as number;
    const pz = positions.z[row] as number;
    const dx = px - x;
    const dz = pz - z;
    if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
    if (inStrikeArc(dx, dz, angle, arc, range)) {
      const toCell = cellAt(sim.nav, px, pz);
      if (fromCell < 0 || toCell < 0 || lineOfSight(sim.nav, sim.level, x, z, px, pz)) {
        out.push(e);
      }
    }
  }
  return out;
}

/** A strike on everything breakable in reach: props, canisters and coolant pipes. */
export function damagePropsInArc(
  sim: SimInternal,
  x: number,
  z: number,
  angle: number,
  arc: number,
  range: number,
  amount: number,
): void {
  for (const e of propsInArc(sim, x, z, angle, arc, range)) damageProp(sim, e, amount);
  strikeHazardsInArc(sim, x, z, angle, arc, range, amount);
}

/** Barrel explosions, chained in order until none is left. */
export function explosionStep(sim: SimInternal): void {
  for (let guard = 0; sim.pendingExplosions.length > 0 && guard < 256; guard++) {
    const ex = sim.pendingExplosions.shift();
    if (!ex) break;
    const R = PROPS.explosionRadius;
    emit(sim, { type: 'explosion', x: ex.x, z: ex.z, radius: R });
    const enemies = sim.world.query(Q_ENEMY_POS);
    if (enemies.length > 0) {
      const posStore = getStore(sim.world, Position);
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i] as Entity;
        if (!sim.world.has(e) || !e.has(Enemy)) continue;
        const row = (e as number) & 0xfffff;
        const px = posStore.x[row] as number;
        const pz = posStore.z[row] as number;
        const dx = px - ex.x;
        if (Math.abs(dx) > R) continue;
        const dz = pz - ex.z;
        if (Math.abs(dz) > R) continue;
        const d = Math.hypot(dx, dz);
        if (d > R || !lineOfSight(sim.nav, sim.level, ex.x, ex.z, px, pz)) continue;
        const len = d || 1;
        damageEnemy(sim, e, PROPS.explosionDamage, {
          environment: true,
          dirX: dx / len,
          dirZ: dz / len,
          knockback: 1.5,
          stagger: 60,
        });
      }
    }
    if (sim.player) {
      const p = must(sim.player.get(Position));
      if (Math.hypot(p.x - ex.x, p.z - ex.z) <= R && lineOfSight(sim.nav, sim.level, ex.x, ex.z, p.x, p.z))
        hurtPlayer(sim, PROPS.explosionDamage, ex.x, ex.z, 1.5, null, {
          cause: { kind: 'explosion', source: { id: 'barrel' } },
        });
    }
    damagePropsInArc(sim, ex.x, ex.z, 0, Math.PI * 2, R, PROPS.explosionDamage);
  }
}

/** Mirror Strike Hammer: the third combo hit repeats once from the opposite side for half damage. */
import type { WeaponClass } from '../../items';
import { WEAPONS } from '../../tuning';
import { lineOfSight } from '../../world/nav';
import { Body, Enemy, Player, Position } from '../../world/traits';
import { damageEnemy } from '../combat';
import { angleDiff, emit, must, type SimInternal } from '../internal';
import { weaponDamage } from '../weaponDamage';
import { relicRuntime, tickOf } from './runtime';
import { RELIC_RULES } from './tuning';

const RULE = RELIC_RULES.mirror;

/** Remembers the swing of a third combo hit. Only strikes call it, so an echo never echoes itself. */
export function noteThirdHit(
  sim: SimInternal,
  weapon: WeaponClass,
  swing: { readonly angle: number; readonly arc: number; readonly range: number },
): void {
  if (!sim.p.effects.has('mirror_clause')) return;
  relicRuntime(sim).mirror = {
    at: tickOf(sim) + RULE.delaySteps,
    weapon,
    angle: swing.angle + Math.PI,
    arc: swing.arc,
    range: swing.range,
    damage: weaponDamage(sim) * WEAPONS[weapon].mult[2] * RULE.damageShare,
  };
}

export function mirrorStep(sim: SimInternal): void {
  const rt = relicRuntime(sim);
  const m = rt.mirror;
  if (!m || tickOf(sim) < m.at) return;
  rt.mirror = null;
  const pe = must(sim.player);
  const P = must(pe.get(Player));
  if (P.state === 'dead') return;
  const pos = must(pe.get(Position));
  const { knockback, stagger } = WEAPONS[m.weapon];
  emit(sim, {
    type: 'swing',
    entity: pe as number,
    weapon: m.weapon,
    x: pos.x,
    z: pos.z,
    angle: m.angle,
    arc: m.arc,
    range: m.range,
  });
  emit(sim, { type: 'relic', effect: 'mirror_clause', x: pos.x, z: pos.z, radius: m.range });
  for (const e of [...sim.world.query(Enemy, Position, Body)]) {
    // An earlier hit of this swing can splash a later enemy to death.
    const body = e.get(Body);
    const ep = e.get(Position);
    if (!body || !ep) continue;
    const dx = ep.x - pos.x;
    const dz = ep.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (d > m.range + body.radius) continue;
    if (m.arc < Math.PI * 2 && d > 1e-6) {
      const off = Math.abs(angleDiff(Math.atan2(dx, dz), m.angle));
      if (off > m.arc / 2 + Math.asin(Math.min(1, body.radius / d))) continue;
    }
    if (!lineOfSight(sim.nav, sim.level, pos.x, pos.z, ep.x, ep.z)) continue;
    const len = d || 1;
    damageEnemy(sim, e, m.damage, {
      crit: true,
      dirX: dx / len,
      dirZ: dz / len,
      knockback,
      stagger,
      leech: true,
    });
  }
}

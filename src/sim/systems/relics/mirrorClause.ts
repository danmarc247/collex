/** Mirror Clause: the third combo hit repeats once from the opposite side for half damage. */
import { Body, Enemy, Player, Position } from '../../traits';
import { WEAPONS } from '../../tuning';
import { damageEnemy } from '../combat';
import { angleDiff, emit, must, type SimInternal } from '../internal';
import { weaponDamage } from '../weaponDamage';
import { relicRuntime, tickOf } from './runtime';
import { RELIC_RULES } from './tuning';

const RULE = RELIC_RULES.mirror;

/** Remembers the swing of a third combo hit made in this step. */
export function noteThirdHit(sim: SimInternal): void {
  if (!sim.p.effects.has('mirror_clause')) return;
  const swing = sim.events.find((ev) => ev.type === 'swing');
  const P = must(must(sim.player).get(Player));
  if (!swing || P.combo !== 2) return;
  relicRuntime(sim).mirror = {
    at: tickOf(sim) + RULE.delaySteps,
    angle: swing.angle + Math.PI,
    arc: swing.arc,
    range: swing.range,
    damage: weaponDamage(sim) * WEAPONS[P.weaponClass].mult[2] * RULE.damageShare,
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
  const { knockback, stagger } = WEAPONS[P.weaponClass];
  emit(sim, {
    type: 'swing',
    entity: pe as number,
    weapon: P.weaponClass,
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

/** Static Charge: the charge that batons, and any weapon with the relic, build up and let go. */
import type { Entity } from 'koota';
import { STATIC_DEBT, WEAPONS } from '../../tuning';
import { Enemy, Player, Position } from '../../world/traits';
import { getActiveChassisProfileModifiers } from '../chassisProfiles';
import { damageEnemy, hitProvingTarget } from '../combat';
import { emit, must, type SimInternal } from '../internal';
import { provingAilments, STATIC_DISCHARGE_AILMENTS } from '../playerAilments';
import { weaponDamage } from '../weaponDamage';
import { relicRuntime, tickOf } from './runtime';
import { RELIC_RULES } from './tuning';

type PlayerState = NonNullable<ReturnType<typeof readPlayer>>;
const readPlayer = (e: Entity) => e.get(Player);

/** Charge for one enemy hit with the weapon in hand. */
export function staticPerHit(sim: SimInternal, weapon: PlayerState['weaponClass']): number {
  return (
    WEAPONS[weapon].staticPerHit + (sim.p.effects.has('static_debt') ? RELIC_RULES.staticDebt.perHit : 0)
  );
}

interface Blast {
  readonly radius: number;
  readonly mult: number;
}

/** Empties a full charge and refunds energy where the chassis does; changes `P`. Null below the maximum. */
function releaseCharge(sim: SimInternal, P: PlayerState): Blast | null {
  if (P.staticDebt < STATIC_DEBT.max) return null;
  P.staticDebt = 0;
  const { mechanics } = getActiveChassisProfileModifiers(sim);
  const num = (v: unknown) => (typeof v === 'number' ? v : 0);
  const refund = num(mechanics.energyRefundOnAilment);
  if (refund > 0) P.energy = Math.min(P.energyMax, P.energy + refund);
  if (mechanics.harmonicDetonationOnFullStacks !== true) {
    return { radius: STATIC_DEBT.radius, mult: STATIC_DEBT.damageMult };
  }
  return {
    radius: STATIC_DEBT.radius * 1.35,
    mult: STATIC_DEBT.damageMult * (1 + num(mechanics.overloadAilmentPotencyPct) / 100),
  };
}

function detonate(sim: SimInternal, blast: Blast, pos: { x: number; z: number }): void {
  emit(sim, { type: 'static', x: pos.x, z: pos.z, radius: blast.radius });
  const dmg = weaponDamage(sim) * blast.mult;
  for (const e of [...sim.world.query(Enemy, Position)]) {
    if (!sim.world.has(e)) continue;
    const ep = e.get(Position);
    if (!ep) continue;
    const dx = ep.x - pos.x;
    const dz = ep.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (d > blast.radius) continue;
    const len = d || 1;
    damageEnemy(sim, e, dmg, {
      crit: true,
      dirX: dx / len,
      dirZ: dz / len,
      knockback: 0.8,
      stagger: STATIC_DEBT.stagger,
      ailments: STATIC_DISCHARGE_AILMENTS,
    });
  }
  if (sim.provingBay) {
    for (const target of sim.provingBay.targets) {
      const d = Math.hypot(target.x - pos.x, target.z - pos.z);
      if (d > blast.radius + target.radius) continue;
      hitProvingTarget(sim, target, dmg, {
        crit: true,
        stagger: STATIC_DEBT.stagger,
        ailments: provingAilments(STATIC_DISCHARGE_AILMENTS),
      });
    }
  }
}

/** Detonates around the player once the charge is full. Changes `P`; the caller stores it. */
export function dischargeStaticDebt(sim: SimInternal, P: PlayerState, pos: { x: number; z: number }): void {
  const blast = releaseCharge(sim, P);
  if (blast) detonate(sim, blast, pos);
}

/** A shot of the player hit an enemy: charges once per enemy and step, however many pellets land. */
export function chargeFromShot(sim: SimInternal, target: Entity): void {
  if (!sim.p.effects.has('static_debt')) return;
  const rt = relicRuntime(sim);
  const tick = tickOf(sim);
  if (rt.charged.tick !== tick) rt.charged = { tick, targets: new Set() };
  if (rt.charged.targets.has(target)) return;
  rt.charged.targets.add(target);
  const pe = must(sim.player);
  const P = must(pe.get(Player));
  P.staticDebt += RELIC_RULES.staticDebt.perHit;
  const blast = releaseCharge(sim, P);
  // Stored first: the detonation can change the player's energy itself.
  pe.set(Player, P);
  if (blast) detonate(sim, blast, must(pe.get(Position)));
}

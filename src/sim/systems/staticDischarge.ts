/** The burst when the static collected by a weapon discharges around the player. */
import { Enemy, Position } from '../traits';
import { STATIC_DEBT } from '../tuning';
import { getActiveChassisProfileModifiers } from './chassisProfiles';
import { damageEnemy, hitProvingTarget } from './combat';
import { emit, type SimInternal } from './internal';
import { provingAilments, STATIC_DISCHARGE_AILMENTS } from './playerAilments';

/** Changes `P`, the copy of the player's record that the caller writes back. */
export function dischargeStatic(
  sim: SimInternal,
  P: { staticDebt: number; energy: number; energyMax: number },
  pos: { x: number; z: number },
  weaponDamage: number,
): void {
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
  const dmg = weaponDamage * staticMult;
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
      ailments: STATIC_DISCHARGE_AILMENTS,
    });
  }
  if (sim.provingBay) {
    for (const target of sim.provingBay.targets) {
      const d = Math.hypot(target.x - pos.x, target.z - pos.z);
      if (d > staticRadius + target.radius) continue;
      hitProvingTarget(sim, target, dmg, {
        crit: true,
        stagger: STATIC_DEBT.stagger,
        ailments: provingAilments(STATIC_DISCHARGE_AILMENTS),
      });
    }
  }
}

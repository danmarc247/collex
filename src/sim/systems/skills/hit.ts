import type { Entity } from 'koota';
import { Player, Position } from '../../world/traits';
import { damageEnemy, hitProvingTarget } from '../combat';
import { must, type SimInternal } from '../internal';
import { lastHitCritAndKilled } from '../lastHit';
import { provingAilments, skillAilments } from '../playerAilments';
import type { ProvingTarget } from '../provingBay';
import type { SkillDef, SkillEvent, SkillLoadoutState, SkillSlotIndex } from './types';

/** Targets one cast or pulse has already hit. */
type Struck = Pick<SkillLoadoutState, 'hitEntities'>;

export function applyEnemySkillHit(
  sim: SimInternal,
  loadout: Struck,
  slot: SkillSlotIndex,
  def: SkillDef,
  e: Entity,
  rawDamage: number,
  dirX: number,
  dirZ: number,
  out: SkillEvent[],
): void {
  const id = e as number;
  if (loadout.hitEntities.includes(id)) return;
  loadout.hitEntities.push(id);

  const pos = must(e.get(Position));
  const amount = damageEnemy(sim, e, rawDamage, {
    crit: true,
    dirX: def.pull ? -dirX : dirX,
    dirZ: def.pull ? -dirZ : dirZ,
    knockback: def.knockback,
    stagger: def.stagger,
    armorShare: def.channeled || def.delivery === 'zone' ? def.damageMult : 1,
    leech: true,
    ailments: skillAilments(def.id),
  });
  if (amount <= 0) return;

  const { crit, killed } = lastHitCritAndKilled(sim, id);
  out.push({
    type: 'skillHit',
    slot,
    skillId: def.id,
    target: id,
    x: pos.x,
    z: pos.z,
    amount,
    crit,
    killed,
  });

  if (def.energyOnHit && sim.player) {
    const P = must(sim.player.get(Player));
    P.energy = Math.min(P.energyMax, P.energy + def.energyOnHit);
    sim.player.set(Player, P);
  }
}

export function applyProvingSkillHit(
  sim: SimInternal,
  loadout: Struck,
  slot: SkillSlotIndex,
  def: SkillDef,
  target: ProvingTarget,
  rawDamage: number,
  out: SkillEvent[],
): void {
  const keyId = -1000 - target.index;
  if (loadout.hitEntities.includes(keyId)) return;
  loadout.hitEntities.push(keyId);

  const res = hitProvingTarget(sim, target, rawDamage, {
    crit: true,
    stagger: def.stagger,
    leech: true,
    ailments: provingAilments(skillAilments(def.id)),
  });
  if (!res || res.effectiveDamage <= 0) return;

  out.push({
    type: 'skillHit',
    slot,
    skillId: def.id,
    target: target.entityId,
    x: target.x,
    z: target.z,
    amount: res.effectiveDamage,
    crit: res.crit,
    killed: res.killed,
  });

  if (def.energyOnHit && sim.player) {
    const P = must(sim.player.get(Player));
    P.energy = Math.min(P.energyMax, P.energy + def.energyOnHit);
    sim.player.set(Player, P);
  }
}

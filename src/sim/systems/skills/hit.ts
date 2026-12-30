import type { Entity } from 'koota';
import { Player, Position } from '../../world/traits';
import { damageEnemy, hitProvingTarget } from '../combat';
import { must, type SimInternal } from '../internal';
import { lastHitCritAndKilled } from '../lastHit';
import { type AilmentBuildup, provingAilments, skillAilments } from '../playerAilments';
import type { ProvingTarget } from '../provingBay';
import type { SkillDef, SkillEvent, SkillLoadoutState, SkillSlotIndex } from './types';

/** Targets one cast or pulse has already hit, and for a zone how often it built up an ailment on each. */
type Struck = Pick<SkillLoadoutState, 'hitEntities'> & { readonly builtUp?: Map<number, number> };

/** What this hit builds up on `target`. A zone spends its ailment on the first pulses that reach it. */
function buildupOn(struck: Struck, def: SkillDef, target: number): AilmentBuildup | undefined {
  const { builtUp } = struck;
  if (!builtUp || def.ailmentPulses === undefined) return skillAilments(def.id);
  const pulses = builtUp.get(target) ?? 0;
  if (pulses >= def.ailmentPulses) return undefined;
  builtUp.set(target, pulses + 1);
  return skillAilments(def.id);
}

/** Lowest stagger at which a melee skill counts as a finisher. Spec: tactical-combat. */
const FINISHER_STAGGER = 45;
const isFinisher = (def: SkillDef): boolean =>
  def.stagger >= FINISHER_STAGGER &&
  (def.delivery === 'radial' || def.delivery === 'cone' || def.delivery === 'dash');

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
    ailments: buildupOn(loadout, def, id),
    // A cast begins a new list, so the list stands for the attack.
    finisher: isFinisher(def) ? loadout.hitEntities : undefined,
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
    ailments: provingAilments(buildupOn(loadout, def, keyId)),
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

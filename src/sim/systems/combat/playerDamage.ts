import type { Entity, World } from 'koota';
import { ACT2_AFFIX_DEFS } from '../../enemies/act2FoundryRoster';
import { Body, Enemy, Health, Player, Position } from '../../traits';
import { BARKS, PLAYER } from '../../tuning';
import { ailmentIncomingDamageMult, applyAilmentBuildup } from '../ailments';
import { moveCircle } from '../collide';
import { playerDamageMult } from '../combatHooks';
import type { DamageCause, DamageKind } from '../damageCause';
import { describeEnemy, recordDamage } from '../damageHistory';
import { inGrace, limitHit, noteHit } from '../hitLimits';
import { emit, must, run, type SimInternal } from '../internal';
import { gapDamageTaken, gapLevelOf, gapTo } from '../levelGap';
import { paintAt } from '../paint';
import { playerDies } from '../playerDeath';
import { interceptTrainingDeath } from '../provingBay/playerSafety';
import { noteEvaded } from '../relics/sector/notes';
import { applySurvivalIncomingDamage, getPassiveSkillsState } from '../survivalPassives';
import { emitAudioEvent } from './audio';
import { bossEventIds } from './death';
import { enemyFightLevel, getEnemyLiveState } from './enemyState';

const playerArmorShredByWorld = new WeakMap<World, number>();

export function applyPlayerArmorShred(sim: SimInternal, steps: number): void {
  const prev = playerArmorShredByWorld.get(sim.world) ?? 0;
  playerArmorShredByWorld.set(sim.world, Math.max(prev, Math.max(0, Math.floor(steps))));
}

export function getPlayerArmorShredSteps(world: World): number {
  return playerArmorShredByWorld.get(world) ?? 0;
}

export function stepPlayerArmorShred(sim: SimInternal): void {
  const cur = playerArmorShredByWorld.get(sim.world) ?? 0;
  if (cur > 0) playerArmorShredByWorld.set(sim.world, cur - 1);
}

export interface HurtPlayerOpts {
  isProjectile?: boolean;
  /** Level of the attacker when `source` is not given (bolts, death explosions). */
  attackerLevel?: number;
  /** Its level for the level gap when that differs (bosses). */
  gapLevel?: number;
  /** Steps the marker of this attack was shown. */
  warnSteps?: number;
  /** One tick of a lasting hazard: neither stopped by the grace period nor starting it. */
  tick?: boolean;
  /** Classify a direct hit while retaining the attacking entity as the source. */
  sourceKind?: DamageKind;
  /** Explicit attribution for indirect damage takes priority. */
  cause?: DamageCause;
}

/**
 * Damages the player. Returns false when iframes or death absorbed it (`dodged` true for iframes).
 * Armour: damage * 100 / (100 + armor), then survival passive mitigation, shields, and cheat-death.
 */
export function hurtPlayer(
  sim: SimInternal,
  raw: number,
  fromX: number,
  fromZ: number,
  knockback: number,
  source: Entity | null,
  opts?: HurtPlayerOpts,
): boolean {
  const pe = sim.player;
  if (!pe) return false;
  const P = must(pe.get(Player));
  const h = must(pe.get(Health));
  if (P.state === 'dead' || h.hp <= 0) return false;
  if (P.iframes > 0) {
    if (P.state === 'dodge' && !opts?.tick) noteEvaded(sim);
    if (source && sim.p.effects.has('missed_mark') && sim.world.has(source) && source.has(Enemy)) {
      const E = must(source.get(Enemy));
      if (E.kind !== 'understudy' && E.state !== 'frozen') {
        E.state = 'frozen';
        E.stateSteps = 0;
        source.set(Enemy, E);
        emit(sim, { type: 'bark', ...BARKS.frozen });
      }
    }
    return false;
  }
  if (!opts?.tick && inGrace(sim)) return false;
  const attackerLevel = opts?.attackerLevel ?? (source ? enemyFightLevel(sim, source) : undefined);
  const gapLevel = opts?.gapLevel ?? opts?.attackerLevel ?? (source ? gapLevelOf(sim, source) : undefined);
  // shock and paradox items first, then the limit: one hit stays survivable with them too
  const hit = limitHit(
    raw *
      gapDamageTaken(gapTo(sim, gapLevel)) *
      playerDamageMult(sim, source) *
      ailmentIncomingDamageMult(sim) *
      (1 + sim.p.downsides.damageTakenPct / 100),
    h.max,
    run(sim.world).level,
    attackerLevel,
    opts?.warnSteps,
  );
  const pos = must(pe.get(Position));
  const paintArmor = sim.p.cond.paint.armor ?? 0;
  const onPaint = paintArmor !== 0 && paintAt(sim, pos.x, pos.z) !== 0;
  const rawArmor = Math.max(0, (sim.p.stats.armor ?? 0) + (onPaint ? paintArmor : 0));
  const armorShredded = (playerArmorShredByWorld.get(sim.world) ?? 0) > 0;
  const armor = armorShredded ? Math.round(rawArmor * 0.65) : rawArmor;
  const dmgRes = applySurvivalIncomingDamage(getPassiveSkillsState(sim), {
    rawDamage: hit,
    hp: h.hp,
    maxHp: h.max,
    baseArmor: armor,
    isProjectile: opts?.isProjectile,
    godMode: sim.god,
  });
  for (const ev of dmgRes.events) emit(sim, ev);
  if (dmgRes.deflected) {
    return true;
  }
  if (dmgRes.killed && interceptTrainingDeath(sim)) {
    emit(sim, {
      type: 'hit',
      target: pe as number,
      x: pos.x,
      z: pos.z,
      amount: dmgRes.damageToHp,
      crit: false,
      player: true,
      killed: false,
    });
    return true;
  }
  // Debug god mode: hits still land and show, but never kill; godStep refills at step end.
  const hpLost = Math.max(0, h.hp - dmgRes.hp);
  h.hp = dmgRes.hp;
  pe.set(Health, h);
  const amount = dmgRes.damageToHp;
  if (!opts?.tick) noteHit(sim, amount, h.max);
  const killed = dmgRes.killed;
  const by = source ? describeEnemy(sim, source) : { id: 'unknown' };
  recordDamage(
    sim,
    opts?.cause ?? { kind: opts?.sourceKind ?? 'melee', source: by },
    amount,
    killed,
    dmgRes.absorbedByShield,
    hpLost,
  );
  emit(sim, {
    type: 'hit',
    target: pe as number,
    x: pos.x,
    z: pos.z,
    amount,
    crit: false,
    player: true,
    killed,
  });
  if (source && sim.world.has(source) && source.has(Enemy)) {
    const SE = must(source.get(Enemy));
    const sourceLive = getEnemyLiveState(sim.world, source);
    const s2Meta = sim.sector2EntityMeta?.[source as number];
    const archetype = sourceLive?.archetypeId ?? s2Meta?.archetypeId;
    emitAudioEvent(sim, {
      type: 'attack',
      ...(SE.kind === 'understudy'
        ? bossEventIds(sim, source, archetype)
        : { kind: SE.kind, ...(archetype && archetype !== 'understudy' ? { archetype } : {}) }),
      x: fromX,
      z: fromZ,
    });
    const act2Affixes = sourceLive?.act2Affixes ?? [];
    if (act2Affixes.length > 0) {
      const primaryAct2 = act2Affixes[0];
      if (primaryAct2) {
        emitAudioEvent(sim, {
          type: 'affix',
          affix: primaryAct2,
          ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
          x: fromX,
          z: fromZ,
        });
      }
      if (act2Affixes.includes('vampiric') && amount > 0) {
        const sh = source.get(Health);
        if (sh && sh.hp > 0 && sh.hp < sh.max) {
          const heal = Math.max(1, Math.round(amount * ACT2_AFFIX_DEFS.vampiric.leechRatio));
          source.set(Health, { hp: Math.min(sh.max, sh.hp + heal), max: sh.max });
          emitAudioEvent(sim, {
            type: 'affix',
            affix: 'vampiric',
            ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
            x: fromX,
            z: fromZ,
          });
        }
      }
      for (const id of act2Affixes) {
        const ail = ACT2_AFFIX_DEFS[id].ailment;
        if (!ail) continue;
        const ailKind = ail.kind === 'thermal_burn' ? 'burn' : ail.kind === 'arc_shock' ? 'shock' : 'poison';
        applyAilmentBuildup(sim, ailKind, ail.hitBuildup, id, by);
      }
    } else {
      const primaryAffix = sourceLive?.affixes[0];
      if (primaryAffix) {
        emitAudioEvent(sim, { type: 'affix', affix: primaryAffix, x: fromX, z: fromZ });
      }
    }
  }
  if (knockback > 0 && !killed && amount > 0) {
    let dx = pos.x - fromX;
    let dz = pos.z - fromZ;
    const len = Math.hypot(dx, dz);
    if (len > 1e-6) {
      dx /= len;
      dz /= len;
      moveCircle(sim.nav, pos, dx * knockback, dz * knockback, must(pe.get(Body)).radius);
      pe.set(Position, pos);
    }
  }
  if (killed) {
    playerDies(sim);
    return true;
  }
  if (amount >= h.max * PLAYER.hitStateShare && P.state !== 'attack' && P.state !== 'dodge') {
    P.state = 'hit';
    P.stateSteps = 0;
    pe.set(Player, P);
  }
  return true;
}

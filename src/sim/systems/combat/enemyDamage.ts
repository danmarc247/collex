import type { Entity } from 'koota';
import {
  ACT2_AFFIX_DEFS,
  ACT2_ENEMY_ROSTER,
  applyAct2ShieldAbsorption,
  isAct2PhaseWindowActive,
} from '../../enemies/act2FoundryRoster';
import { Body, Clock, Enemy, Health, Player, Position } from '../../traits';
import { ENEMY_STATS, RATING } from '../../tuning';
import {
  applyEnemyImpact,
  areAilmentCombosUnlocked,
  ENEMY_AILMENT_IDS,
  enemyIncomingDamageMult,
  SHATTER_IMPACT_THRESHOLD,
} from '../ailmentCombos';
import { addStagger } from '../bossAilmentLimits';
import { isBossInvulnerable, onBossDamaged } from '../bossChoreography';
import { getActiveChassisProfileModifiers } from '../chassisProfiles';
import { moveEnemy } from '../collide';
import { absorbEnemyDamage, isEnemyImmune } from '../combatHooks';
import { computeLevelDeltaCombatModifiers } from '../enemyLevelScaling';
import { opensCore } from '../finaleHold';
import type { HitOpts } from '../hitOpts';
import { emit, must, run, type SimInternal } from '../internal';
import { damageShareAgainst } from '../levelGap';
import { leechLife, siphonLife } from '../playerRecovery';
import { applyCombatAilmentToEnemy, resolveCombatTilesetId } from './ailments';
import { emitAudioEvent } from './audio';
import {
  ARC_CHAIN_RADIUS_METERS,
  ARC_HARMONIC_RADIUS_METERS,
  ARC_HARMONIC_STACK_THRESHOLD,
  getChassisCombatState,
  numericMechanic,
  OPTIC_TELEMETRY_RANGE_METERS,
  VANGUARD_CLOSE_RANGE_METERS,
  VANGUARD_MOMENTUM_DECAY_STEPS,
} from './chassis';
import { bossEventIds, killEnemy } from './death';
import { getEnemyLiveState } from './enemyState';
import { condDamagePct, critChance, critMult } from './hitModifiers';
import { wakePack } from './spawn';

/** Applies player damage to an enemy. Returns the damage dealt (0 when the target is gone). */
export function damageEnemy(sim: SimInternal, e: Entity, raw: number, o: HitOpts): number {
  if (!sim.world.has(e) || !e.has(Enemy)) return 0;
  const E = must(e.get(Enemy));
  if (E.kind === 'understudy' && isBossInvulnerable(sim.world, e)) {
    return 0;
  }
  if (isEnemyImmune(sim, e, o.ailments)) return 0;
  const S = ENEMY_STATS[E.kind];
  const pos = must(e.get(Position));
  const chassisMods = getActiveChassisProfileModifiers(sim);
  const mechanics = chassisMods.mechanics;
  const chassisRuntime = getChassisCombatState(sim.world);
  const isPrimaryHit = !o.secondary && !o.delayed && !o.forceCrit;

  let playerDist = Number.POSITIVE_INFINITY;
  if (sim.player) {
    const pp = sim.player.get(Position);
    if (pp) {
      playerDist = Math.hypot(pos.x - pp.x, pos.z - pp.z);
    }
  }

  let crit = o.forceCrit ?? false;
  let amount = raw;
  // Weapon hits (those that roll a crit, and delayed Shearing parts) take conditional damage affixes.
  if (o.crit || o.delayed) {
    const extra = condDamagePct(sim, E);
    const sheetMult = 1 + (sim.p.stats.damagePct ?? 0) / 100;
    if (extra !== 0 && sheetMult > 0) amount *= (sheetMult + extra / 100) / sheetMult;
  }

  // Vanguard Breacher mid-tier: close-range impact bonus.
  if (isPrimaryHit) {
    const closeRangeBonusPct = numericMechanic(mechanics, 'closeRangeImpactBonusPct');
    if (closeRangeBonusPct > 0 && playerDist <= VANGUARD_CLOSE_RANGE_METERS) {
      amount *= 1 + closeRangeBonusPct / 100;
    }
  }

  // Vanguard Breacher endgame: staggered targets take bonus follow-up impact damage.
  if (!o.secondary && E.state === 'stagger') {
    const staggerVulnPct = numericMechanic(mechanics, 'staggerVulnerabilityPct');
    if (staggerVulnPct > 0) {
      amount *= 1 + staggerVulnPct / 100;
    }
  }

  // Optic Marksman mid-tier: Telemetry Lock bonus crit chance on locked or long-range targets.
  let telemetryCritPct = 0;
  if (isPrimaryHit) {
    const lockBonus = numericMechanic(mechanics, 'targetLockBonusCritPct');
    if (lockBonus > 0 && (chassisRuntime.lockedTarget === e || playerDist >= OPTIC_TELEMETRY_RANGE_METERS)) {
      telemetryCritPct = lockBonus;
    }
  }

  if (o.crit) {
    crit = sim.rng.combat.chance(critChance(sim, E, telemetryCritPct));
    if (crit) amount *= critMult(sim, E);
  }

  const h = must(e.get(Health));
  const executeThresholdPct = !o.secondary ? numericMechanic(mechanics, 'executeThresholdPct') : 0;

  // Optic Marksman endgame: Zero-Latency weakpoint multiplier on crits against staggered or low-HP bosses.
  if (crit && !o.secondary) {
    const weakpointMult = numericMechanic(mechanics, 'zeroLatencyWeakpointMult');
    const isLowHpBoss =
      E.kind === 'understudy' &&
      executeThresholdPct > 0 &&
      h.max > 0 &&
      (h.hp / h.max) * 100 <= executeThresholdPct;
    if (weakpointMult > 1 && (E.state === 'stagger' || isLowHpBoss)) {
      amount *= weakpointMult;
    }
  }

  const live = getEnemyLiveState(sim.world, e);
  const s2Meta = sim.sector2EntityMeta?.[e as number];
  const archetype = live?.archetypeId ?? s2Meta?.archetypeId;
  if (E.fragile) amount *= RATING.fragileMult;
  else amount -= (S.armor + (live?.affixArmorBonus ?? 0)) * (o.armorShare ?? 1);
  if (live) {
    const playerLevel = Math.max(1, run(sim.world).level);
    const levelMods = computeLevelDeltaCombatModifiers(live.spawnLevel, playerLevel);
    amount *= levelMods.damageTakenMult * damageShareAgainst(sim, e);
    const regenDelay =
      ACT2_ENEMY_ROSTER.ferrofluid_hound.mechanic.kind === 'ferrofluid_lunge'
        ? ACT2_ENEMY_ROSTER.ferrofluid_hound.mechanic.ferroArmorRegenDelaySteps
        : 90;
    live.regenCooldownSteps = regenDelay;
    live.shieldRegenDelaySteps = ACT2_AFFIX_DEFS.shielded.shieldRegenDelaySteps;
  }
  const ailmentVulnMult = enemyIncomingDamageMult(sim, e);
  if (ailmentVulnMult !== 1) amount *= ailmentVulnMult;
  amount = Math.max(1, Math.round(amount * 10) / 10);

  // Optic Marksman endgame: execute non-boss targets at or below executeThresholdPct HP.
  if (executeThresholdPct > 0 && E.kind !== 'understudy' && h.max > 0 && h.hp > 0) {
    const postHitHp = h.hp - amount;
    if (postHitHp > 0 && (postHitHp / h.max) * 100 <= executeThresholdPct) {
      amount = Math.max(amount, Math.round(h.hp * 10) / 10);
    }
  }

  const tick = sim.world.get(Clock)?.tick ?? 0;
  const hasPhased = Boolean(
    live?.act2Affixes?.includes('phased') || (s2Meta && live?.affixes.includes('phase_flicker')),
  );
  const phasedActive = hasPhased && isAct2PhaseWindowActive(ACT2_AFFIX_DEFS.phased, tick);
  let shieldAbsorbed = 0;
  let hpDamage = amount;

  if (live && ((live.shieldPool ?? 0) > 0 || phasedActive)) {
    const shieldRes = applyAct2ShieldAbsorption({
      hp: h.hp,
      shield: live.shieldPool ?? 0,
      rawDamage: amount,
      armor: 0,
      phasedActive,
      phaseDamageReduction: ACT2_AFFIX_DEFS.phased.phaseDamageReduction,
    });
    live.shieldPool = shieldRes.nextShield;
    shieldAbsorbed = shieldRes.shieldAbsorbed;
    hpDamage = shieldRes.hpDamage;
    amount = hpDamage;
  }

  const hookAbsorbed = absorbEnemyDamage(sim, e, amount, { x: o.dirX, z: o.dirZ });
  if (hookAbsorbed > 0) {
    shieldAbsorbed += hookAbsorbed;
    hpDamage = amount - hookAbsorbed;
    amount = hpDamage;
  }

  h.hp -= hpDamage;
  if (h.hp <= 0 && opensCore(sim.world, e)) h.hp = 1;
  e.set(Health, h);
  const killed = h.hp <= 0;
  if (isPrimaryHit) {
    chassisRuntime.lockedTarget = killed ? null : e;
  } else if (killed && chassisRuntime.lockedTarget === e) {
    chassisRuntime.lockedTarget = null;
  }
  emit(sim, {
    type: 'hit',
    target: e as number,
    x: pos.x,
    z: pos.z,
    amount: hpDamage + shieldAbsorbed,
    crit,
    player: false,
    killed,
  });
  if (shieldAbsorbed > 0) {
    emitAudioEvent(sim, {
      type: 'affix',
      affix: 'shielded',
      ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
      x: pos.x,
      z: pos.z,
    });
  }
  if (phasedActive) {
    emitAudioEvent(sim, {
      type: 'affix',
      affix: 'phased',
      ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
      x: pos.x,
      z: pos.z,
    });
  }
  if (!killed && E.kind !== 'understudy') {
    emitAudioEvent(sim, {
      type: 'hurt',
      kind: E.kind,
      ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
      x: pos.x,
      z: pos.z,
    });
  }
  if (o.leech) leechLife(sim, amount);
  if (crit && !o.forceCrit && !o.delayed && !o.secondary) siphonLife(sim, 'crit');
  if (!E.awake) wakePack(sim, E.pack);

  // Arc Technician mid/endgame: Conductive Relay arc chain + Harmonic Overload stack detonation.
  const overloadAilmentPct = numericMechanic(mechanics, 'overloadAilmentPotencyPct');
  const ailmentPotencyMult = 1 + overloadAilmentPct / 100;
  if (isPrimaryHit) {
    const totalChainTargets =
      numericMechanic(mechanics, 'arcChainTargets') + numericMechanic(mechanics, 'extraArcChainTargets');
    const arcChainDamagePct = numericMechanic(mechanics, 'arcChainDamagePct');
    if (totalChainTargets > 0 && arcChainDamagePct > 0) {
      const chainR2 = ARC_CHAIN_RADIUS_METERS * ARC_CHAIN_RADIUS_METERS;
      const candidates: Array<{ entity: Entity; d2: number; dx: number; dz: number }> = [];
      for (const other of [...sim.world.query(Enemy, Position)]) {
        if (other === e || !sim.world.has(other)) continue;
        const op = other.get(Position);
        if (!op) continue;
        const dx = op.x - pos.x;
        const dz = op.z - pos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 <= chainR2) {
          candidates.push({ entity: other, d2, dx, dz });
        }
      }
      candidates.sort((a, b) => a.d2 - b.d2 || (a.entity as number) - (b.entity as number));
      const chainDmg = Math.max(1, Math.round(amount * (arcChainDamagePct / 100) * 10) / 10);
      const chainStagger = Math.round(o.stagger * 0.35 * ailmentPotencyMult);
      for (let i = 0; i < Math.min(totalChainTargets, candidates.length); i++) {
        const target = candidates[i];
        if (!target || !sim.world.has(target.entity)) continue;
        const d = Math.sqrt(target.d2) || 1;
        damageEnemy(sim, target.entity, chainDmg, {
          crit: false,
          secondary: true,
          dirX: target.dx / d,
          dirZ: target.dz / d,
          knockback: 0.15,
          stagger: chainStagger,
          leech: false,
        });
      }
    }

    if (mechanics.harmonicDetonationOnFullStacks === true) {
      chassisRuntime.capacitorStacks++;
      if (chassisRuntime.capacitorStacks >= ARC_HARMONIC_STACK_THRESHOLD) {
        chassisRuntime.capacitorStacks = 0;
        const burstR = ARC_HARMONIC_RADIUS_METERS;
        const burstR2 = burstR * burstR;
        const burstDmg = Math.max(4, Math.round(amount * 0.75 * ailmentPotencyMult));
        emit(sim, { type: 'static', x: pos.x, z: pos.z, radius: burstR });
        for (const other of [...sim.world.query(Enemy, Position)]) {
          if (other === e || !sim.world.has(other)) continue;
          const op = other.get(Position);
          if (!op) continue;
          const dx = op.x - pos.x;
          const dz = op.z - pos.z;
          const d2 = dx * dx + dz * dz;
          if (d2 <= burstR2) {
            const d = Math.sqrt(d2) || 1;
            damageEnemy(sim, other, burstDmg, {
              crit: false,
              secondary: true,
              dirX: dx / d,
              dirZ: dz / d,
              knockback: 0.5,
              stagger: Math.round(45 * ailmentPotencyMult),
              leech: false,
            });
          }
        }
      }
    }
  }

  if (killed) {
    // Optic Marksman endgame: critical eliminations reset dodge cooldown.
    if (crit && !o.secondary && !o.delayed && mechanics.critKillCooldownReset === true && sim.player) {
      const P = must(sim.player.get(Player));
      if (P.dodgeCooldown > 0) {
        P.dodgeCooldown = 0;
        sim.player.set(Player, P);
      }
    }
    killEnemy(sim, e, crit);
    // Kinetic shockwave splash on Crit Kills or Elite Kills for explosive pack-clearing fun!
    if ((crit || E.elite) && !o.forceCrit && !o.delayed && !o.secondary) {
      const blastR = E.elite ? 3.2 : 2.5;
      const blastR2 = blastR * blastR;
      const splashDmg = Math.max(4, Math.round(amount * (E.elite ? 0.45 : 0.32)));
      emit(sim, { type: 'explosion', x: pos.x, z: pos.z, radius: blastR });
      for (const other of [...sim.world.query(Enemy, Position)]) {
        if (other === e || !sim.world.has(other)) continue;
        const op = other.get(Position);
        if (!op) continue;
        const dx = op.x - pos.x;
        const dz = op.z - pos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 0.001 && d2 <= blastR2) {
          const d = Math.sqrt(d2);
          damageEnemy(sim, other, splashDmg, {
            crit: false,
            forceCrit: true, // marks splash so it never infinite-recurses
            secondary: true,
            dirX: dx / d,
            dirZ: dz / d,
            knockback: 0.65,
            stagger: 35,
            leech: false,
          });
        }
      }
    }
    return amount;
  }
  // Live combat ailment buildup + Sector 2+ gated cross-ailment combo detonation (guarded against recursion).
  if (!o.secondary && sim.world.has(e) && e.has(Enemy)) {
    if (o.ailments) {
      for (const ailmentId of ENEMY_AILMENT_IDS) {
        const rawBuildup = o.ailments[ailmentId];
        if (typeof rawBuildup !== 'number' || !Number.isFinite(rawBuildup) || rawBuildup <= 0) continue;
        if (!sim.world.has(e) || !e.has(Enemy)) break;
        applyCombatAilmentToEnemy(sim, e, ailmentId, rawBuildup * ailmentPotencyMult, {
          secondary: o.secondary,
          source: 'combat_hit',
          tilesetId: o.tilesetId,
          hitDamage: amount,
        });
      }
    }
    if (!o.delayed && o.stagger >= SHATTER_IMPACT_THRESHOLD && sim.world.has(e) && e.has(Enemy)) {
      const r = run(sim.world);
      const allowCombo = areAilmentCombosUnlocked(r.level, r.scene, resolveCombatTilesetId(sim, o.tilesetId));
      const shatter = applyEnemyImpact(sim, e, o.stagger, SHATTER_IMPACT_THRESHOLD, {
        allowCombo,
        hitDamage: amount,
      });
      if (shatter) {
        emit(sim, { type: 'explosion', x: shatter.x, z: shatter.z, radius: shatter.radius });
      }
    }
    if (!sim.world.has(e) || !e.has(Enemy)) return amount;
  }
  // Knockback, scaled down for heavy bodies.
  if (o.knockback > 0) {
    const k = o.knockback / Math.sqrt(Math.max(1, S.staggerResist)) / (E.elite ? 1.3 : 1);
    moveEnemy(sim.nav, pos, o.dirX * k, o.dirZ * k, must(e.get(Body)).radius);
    e.set(Position, pos);
  }
  const E2 = must(e.get(Enemy));
  if (E2.state !== 'frozen') {
    let momentumStaggerPct = 0;
    if (isPrimaryHit) {
      const stackPct = numericMechanic(mechanics, 'staggerMomentumStackPct');
      const maxStacks = numericMechanic(mechanics, 'maxMomentumStacks');
      if (stackPct > 0 && maxStacks > 0) {
        const tick = sim.world.get(Clock)?.tick ?? 0;
        if (tick - chassisRuntime.lastMomentumTick > VANGUARD_MOMENTUM_DECAY_STEPS) {
          chassisRuntime.momentumStacks = 0;
        }
        momentumStaggerPct = chassisRuntime.momentumStacks * stackPct;
        chassisRuntime.momentumStacks = Math.min(maxStacks, chassisRuntime.momentumStacks + 1);
        chassisRuntime.lastMomentumTick = tick;
      }
    }
    const totalStaggerPct = (sim.p.stats.staggerPct ?? 0) + momentumStaggerPct + overloadAilmentPct;
    const push = (o.stagger * (1 + totalStaggerPct / 100)) / S.staggerResist;
    const triggeredStagger = addStagger(sim, e, E2, push);
    e.set(Enemy, E2);

    if (triggeredStagger) {
      // Arc Technician mid-tier: energy refund on ailment/stagger trigger.
      const energyRefund = numericMechanic(mechanics, 'energyRefundOnAilment');
      if (energyRefund > 0 && sim.player) {
        const P = must(sim.player.get(Player));
        P.energy = Math.min(P.energyMax, P.energy + energyRefund);
        sim.player.set(Player, P);
      }

      // Vanguard Breacher endgame: Seismic Overdrive shockwave on stagger.
      if (!o.secondary && !o.delayed && mechanics.seismicShockwaveOnStagger === true) {
        const shockR = numericMechanic(mechanics, 'shockwaveRadiusMeters') || 4.5;
        const shockR2 = shockR * shockR;
        const shockMult = numericMechanic(mechanics, 'shockwaveDamageMult') || 1.45;
        const shockDmg = Math.max(4, Math.round(amount * shockMult));
        emit(sim, { type: 'explosion', x: pos.x, z: pos.z, radius: shockR });
        for (const other of [...sim.world.query(Enemy, Position)]) {
          if (other === e || !sim.world.has(other)) continue;
          const op = other.get(Position);
          if (!op) continue;
          const dx = op.x - pos.x;
          const dz = op.z - pos.z;
          const d2 = dx * dx + dz * dz;
          if (d2 <= shockR2) {
            const d = Math.sqrt(d2) || 1;
            damageEnemy(sim, other, shockDmg, {
              crit: false,
              secondary: true,
              dirX: dx / d,
              dirZ: dz / d,
              knockback: 0.9,
              stagger: 25,
              leech: false,
            });
          }
        }
      }
    }
  }
  if (E.kind === 'understudy') {
    const curHealth = e.get(Health);
    if (curHealth) {
      const phaseShift = onBossDamaged(sim, e, curHealth.hp, curHealth.max);
      if (phaseShift) {
        emitAudioEvent(sim, {
          type: 'phase',
          ...bossEventIds(sim, e, s2Meta?.archetypeId ?? live?.archetypeId),
          phase: phaseShift.toPhase,
          invulnTicks: phaseShift.invulnTicks,
          x: phaseShift.originX,
          z: phaseShift.originZ,
        });
      }
    }
  }
  return amount;
}

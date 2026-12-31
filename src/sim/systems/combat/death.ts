import { type Entity, getStore } from 'koota';
import { entityIndex } from '../../core';
import { computeLevelDeltaCombatModifiers } from '../../enemies';
import type { DropContext, DropRoll } from '../../items';
import { ENEMY, PAINT_RULES, PLAYER } from '../../tuning';
import { Paint } from '../../world/events';
import { Q_CORPSE_POS } from '../../world/queries';
import { Body, Corpse, Enemy, Health, Position, Run, Velocity } from '../../world/traits';
import { clearLiveBossState, stepLiveBossChoreography } from '../bossChoreography';
import { rollKillDrops } from '../bossItems';
import { campaignLootMult, payCampaignKill, paysAsElite } from '../campaignXp';
import { openClearanceGate } from '../clearanceGate';
import { describeEnemy } from '../damageHistory';
import { burstOnDeath, isVolatile } from '../deathBlasts';
import { splatScale } from '../finaleHold';
import { emit, inventory, must, run, type SimInternal } from '../internal';
import { settleKillRolls } from '../killRolls';
import { gapLevelOf, gapTo, gapXpShare } from '../levelGap';
import { rollSector2Drops, spawnDrops } from '../loot';
import { killPaint, paintCell, splatKill } from '../paint';
import { siphonLife } from '../playerRecovery';
import { inActivePrologue } from '../prologueStep';
import { killXp, onKill } from '../rating';
import { noteKill } from '../relics/sector/notes';
import { bossEventIds, emitAudioEvent, eventName } from './combatModifiers';
import { getEnemyLiveState } from './enemyState';
import { enemyDamage } from './spawn';

export { bossEventIds };

/** Death: event, paint, drops, rating; the entity becomes a corpse. */
export function killEnemy(
  sim: SimInternal,
  e: Entity,
  crit: boolean,
  deliver?: (rolls: DropRoll[]) => void,
): void {
  const E = must(e.get(Enemy));
  const pos = must(e.get(Position));
  const extra = sim.enemyExtra.get(e);
  const liveAtDeath = getEnemyLiveState(sim.world, e);
  const s2Meta = sim.sector2EntityMeta?.[e as number];
  const archetype = liveAtDeath?.archetypeId ?? s2Meta?.archetypeId;
  noteKill(sim, e, pos);
  emit(sim, {
    type: 'death',
    entity: e as number,
    kind: E.kind,
    x: pos.x,
    z: pos.z,
    elite: E.elite,
    ...eventName(sim, e),
  });
  if (E.kind === 'understudy') {
    emitAudioEvent(sim, {
      type: 'boss',
      action: 'death',
      ...bossEventIds(sim, e, archetype),
      x: pos.x,
      z: pos.z,
    });
  }
  if (liveAtDeath && isVolatile(liveAtDeath)) {
    emitAudioEvent(sim, { type: 'affix', affix: 'volatile_sump', x: pos.x, z: pos.z });
    const attack = enemyDamage(E.kind, liveAtDeath.spawnLevel, E.elite) * (extra?.floorDamage ?? 1);
    burstOnDeath(sim, E.kind, archetype, pos, attack, liveAtDeath.spawnLevel, describeEnemy(sim, e));
  }
  const rng = sim.rng.combat;
  const radius =
    (PAINT_RULES.killRadiusMin + rng.next() * (PAINT_RULES.killRadiusMax - PAINT_RULES.killRadiusMin)) *
    (1 + (sim.p.stats.splatterPct ?? 0) / 100) *
    splatScale(sim.level);
  splatKill(sim, pos, radius, killPaint(sim, crit));
  if (crit && sim.p.effects.has('cut_to_black') && paintCell(sim, pos.x, pos.z, Paint.VOID)) {
    emit(sim, { type: 'splat', x: pos.x, z: pos.z, radius: 0.5, paint: Paint.VOID, angle: 0, streak: 0 });
  }
  const r = run(sim.world);
  const inv = inventory(sim.world);
  const isBoss = E.kind === 'understudy';
  const live = liveAtDeath;
  const effectiveEnemyLevel = live?.spawnLevel ?? E.level;
  const paidElite = paysAsElite(sim, e, E.elite);
  const summoned = Boolean(extra?.called || extra?.bossAdd);
  if (!summoned) {
    // Placed floor bosses retain their material payout but use campaign elite gear.
    // The separately spawned zone boss keeps its full reward table.
    const budget = campaignLootMult(sim, e, paidElite);
    const lootMult = isBoss && budget.campaign ? { ...budget, material: 1 } : budget;
    const rolls = s2Meta
      ? rollSector2Drops(sim, {
          // A contract elite pays like the enemy it replaced, so its modifiers choose no elite rewards.
          meta: E.elite && !paidElite ? { ...s2Meta, act2Affixes: [] } : s2Meta,
          elite: paidElite,
          level: effectiveEnemyLevel,
          friction: r.friction,
          scripPct: sim.p.stats.scripPct ?? 0,
          lootMult,
        })
      : (() => {
          const dropCtx: DropContext = {
            enemyKind: E.kind,
            elite: paidElite,
            level: effectiveEnemyLevel,
            characterLevel: Math.max(1, r.level),
            friction: r.friction,
            compliance: r.compliance,
            scripPct: sim.p.stats.scripPct ?? 0,
            lootMult,
          };
          return rollKillDrops(sim.rng.loot, inv, dropCtx, isBoss && !lootMult.campaign);
        })();
    settleKillRolls(sim, e, E.kind, rolls, effectiveEnemyLevel);
    // The guaranteed drop is the only gear in the prologue, so nothing can be mistaken for it.
    if (deliver) deliver(rolls);
    else
      spawnDrops(sim, pos.x, pos.z, inActivePrologue(sim) ? rolls.filter((d) => d.what !== 'item') : rolls);
  }
  if (!summoned) {
    const campaignXp = payCampaignKill(sim, e, E.kind, paidElite);
    if (live) {
      const playerLevel = Math.max(1, r.level);
      const levelMods = computeLevelDeltaCombatModifiers(live.spawnLevel, playerLevel);
      const baseXp = campaignXp ?? killXp(live.spawnLevel, E.elite, isBoss);
      const share = gapXpShare(gapTo(sim, gapLevelOf(sim, e)));
      onKill(sim, live.spawnLevel, E.elite, isBoss, baseXp * levelMods.xpMult * share);
    } else {
      onKill(sim, E.level, E.elite, isBoss, campaignXp ?? undefined);
    }
  }
  sim.p.energyGain += PLAYER.energyPerKill;
  siphonLife(sim, 'kill');
  // Becomes a corpse: same entity id, so the view can play the death on the same mesh.
  e.remove(Enemy, Health, Body, Velocity);
  e.add(Corpse({ kind: E.kind, steps: ENEMY.corpseSteps }));
  sim.enemyExtra.delete(e);
  clearLiveBossState(sim.world, e);
  if (extra?.guard) {
    sim.guards--;
    const rr = run(sim.world);
    // In the prologue the exit opens with the guaranteed drop, not with the last guard.
    if (sim.guards <= 0 && !rr.exitOpen && rr.scene !== 'hub' && !inActivePrologue(sim)) {
      rr.exitOpen = true;
      sim.world.set(Run, rr);
      if (rr.scene === 'stacks') openClearanceGate(sim);
      else emit(sim, { type: 'exitOpen', x: sim.level.exit.x, z: sim.level.exit.z });
    }
  }
}

/** Corpses dissolve into staging foam after their timer. */
export function corpseStep(sim: SimInternal): void {
  stepLiveBossChoreography(sim);
  const corpses = sim.world.query(Q_CORPSE_POS);
  if (corpses.length === 0) return;
  const corpse = getStore(sim.world, Corpse);
  const pos = getStore(sim.world, Position);
  for (let i = 0; i < corpses.length; i++) {
    const e = corpses[i] as Entity;
    const row = entityIndex(e as number);
    const steps = (corpse.steps[row] as number) - 1;
    if (steps > 0) {
      corpse.steps[row] = steps;
      continue;
    }
    const px = pos.x[row] as number;
    const pz = pos.z[row] as number;
    if (paintCell(sim, px, pz, Paint.FOAM)) {
      emit(sim, { type: 'splat', x: px, z: pz, radius: 0.5, paint: Paint.FOAM, angle: 0, streak: 0 });
    }
    emit(sim, { type: 'foam', x: px, z: pz });
    e.destroy();
  }
}

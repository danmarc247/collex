import type { Entity } from 'koota';
import { computeLevelDeltaCombatModifiers } from '../../enemies';
import { type DropContext, NO_LOOT_MULT } from '../../items';
import { ENEMY, PAINT_RULES, PLAYER } from '../../tuning';
import { Paint } from '../../world/events';
import { Body, Corpse, Enemy, Health, Position, Run, Velocity } from '../../world/traits';
import {
  clearLiveBossState,
  getLiveBossState,
  stepLiveBossChoreography,
  zoneBossSoundId,
} from '../bossChoreography';
import { rollKillDrops } from '../bossItems';
import { campaignLootMult, payCampaignKill } from '../campaignXp';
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
import { emitAudioEvent } from './audio';
import { getEnemyLiveState } from './enemyState';
import { enemyDamage } from './spawn';

/** Ids of a boss sound event: its model id as `kind`, and the id of its own sound set where it has one. */
export function bossEventIds(
  sim: SimInternal,
  e: Entity,
  archetype: string | undefined,
): { kind: string; archetype?: string } {
  if (archetype && archetype !== 'understudy') return { kind: archetype, archetype };
  const soundId = zoneBossSoundId(sim.world, e);
  return {
    kind: getLiveBossState(sim.world, e)?.bossArchetype ?? 'ochre_sovereign',
    ...(soundId ? { archetype: soundId } : {}),
  };
}

/** Death: event, paint, drops, rating; the entity becomes a corpse. */
export function killEnemy(
  sim: SimInternal,
  e: Entity,
  crit: boolean,
  loot: 'normal' | 'paid' = 'normal',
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
    ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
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
  const live = getEnemyLiveState(sim.world, e);
  const effectiveEnemyLevel = live?.spawnLevel ?? E.level;
  if (loot === 'normal' && !extra?.called) {
    const lootMult = isBoss ? NO_LOOT_MULT : campaignLootMult(sim, e, E.elite);
    const rolls = s2Meta
      ? rollSector2Drops(sim, {
          meta: s2Meta,
          elite: E.elite,
          level: effectiveEnemyLevel,
          friction: r.friction,
          scripPct: sim.p.stats.scripPct ?? 0,
          lootMult,
        })
      : (() => {
          const dropCtx: DropContext = {
            enemyKind: E.kind,
            elite: E.elite,
            level: effectiveEnemyLevel,
            characterLevel: Math.max(1, r.level),
            friction: r.friction,
            compliance: r.compliance,
            scripPct: sim.p.stats.scripPct ?? 0,
            lootMult,
          };
          return rollKillDrops(sim.rng.loot, inv, dropCtx, isBoss);
        })();
    settleKillRolls(sim, e, E.kind, rolls, effectiveEnemyLevel);
    // The guaranteed drop is the only gear in the prologue, so nothing can be mistaken for it.
    spawnDrops(sim, pos.x, pos.z, inActivePrologue(sim) ? rolls.filter((d) => d.what !== 'item') : rolls);
  }
  const campaignXp = extra?.called ? 0 : payCampaignKill(sim, e, E.kind, E.elite);
  if (live) {
    const playerLevel = Math.max(1, r.level);
    const levelMods = computeLevelDeltaCombatModifiers(live.spawnLevel, playerLevel);
    const baseXp = campaignXp ?? killXp(live.spawnLevel, E.elite, isBoss);
    const share = gapXpShare(gapTo(sim, gapLevelOf(sim, e)));
    onKill(sim, live.spawnLevel, E.elite, isBoss, baseXp * levelMods.xpMult * share);
  } else {
    onKill(sim, E.level, E.elite, isBoss, campaignXp ?? undefined);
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
      emit(sim, { type: 'exitOpen', x: sim.level.exit.x, z: sim.level.exit.z });
    }
  }
}

/** Corpses dissolve into staging foam after their timer. */
export function corpseStep(sim: SimInternal): void {
  stepLiveBossChoreography(sim);
  for (const e of sim.world.query(Corpse, Position)) {
    const c = must(e.get(Corpse));
    c.steps--;
    if (c.steps > 0) {
      e.set(Corpse, c);
      continue;
    }
    const p = must(e.get(Position));
    if (paintCell(sim, p.x, p.z, Paint.FOAM)) {
      emit(sim, { type: 'splat', x: p.x, z: p.z, radius: 0.5, paint: Paint.FOAM, angle: 0, streak: 0 });
    }
    emit(sim, { type: 'foam', x: p.x, z: p.z });
    e.destroy();
  }
}

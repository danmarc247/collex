import { geometric, linear, rounded } from '../core';
import { maxEligibleTierForLevel } from '../items';
import { PLAYER, RATING, XP } from '../tuning';
import { Clock, Health, Player, Run } from '../world/traits';
import { CHASSIS_PROFILES, getActiveChassisProfile } from './chassisProfiles';
import { CHASSIS_SKILL_UNLOCKS } from './chassisSkillGrants';
import { clamp, emit, must, run, type SimInternal } from './internal';
import { PASSIVE_DEFS, SURVIVAL_PASSIVE_IDS } from './survivalPassives/passives.data';

export function xpForLevel(level: number): number {
  return rounded(geometric(XP.base, XP.growth, level - 1));
}

/** Maximum health: a pure function of character level and the retention stat. */
export function maxHpFor(level: number, retention: number): number {
  return Math.max(1, linear(PLAYER.baseHp, PLAYER.levelHp, Math.max(1, level) - 1) + retention);
}

/** XP of one kill: 18 + 8 per enemy level, times 2.5 for an elite and 8 for a boss. */
export function killXp(enemyLevel: number, elite: boolean, boss: boolean): number {
  return linear(XP.killBase, XP.killPerLevel, enemyLevel) * (boss ? XP.bossMult : elite ? XP.eliteMult : 1);
}

/** Compliance gained per kill at the given kill streak (before relic multipliers). */
export function killCompliance(streak: number): number {
  return linear(1, 1 / RATING.streakDiv, streak);
}

function applyXpToRun(sim: SimInternal, r: ReturnType<typeof run>, amount: number): boolean {
  if (!Number.isFinite(amount) || amount <= 0) return false;
  if (r.level >= XP.maxLevel) {
    r.level = XP.maxLevel;
    r.xp = Math.max(0, r.xp);
    r.xpNext = xpForLevel(XP.maxLevel);
    return false;
  }
  r.xp = Math.max(0, r.xp) + amount;
  const from = r.level;
  let unlocks: string[] | undefined;
  while (r.level < XP.maxLevel && r.xp >= r.xpNext) {
    r.xp -= r.xpNext;
    r.level++;
    const tier = maxEligibleTierForLevel(r.level);
    unlocks ??= [];
    for (const id of SURVIVAL_PASSIVE_IDS) if (PASSIVE_DEFS[id].unlockLevel === r.level) unlocks.push(id);
    const profile = CHASSIS_PROFILES[getActiveChassisProfile(sim)];
    if (profile.midPerk.unlockLevel === r.level) unlocks.push(profile.midPerk.id);
    if (profile.endgameKeystone.unlockLevel === r.level) unlocks.push(profile.endgameKeystone.id);
    for (const grant of CHASSIS_SKILL_UNLOCKS[profile.id])
      if (grant.unlockLevel === r.level) unlocks.push(grant.skillId);
    if (tier > maxEligibleTierForLevel(r.level - 1)) {
      unlocks.push(`tier:${tier}`);
      emit(sim, { type: 'rarityUnlock', tier });
    }
    r.xpNext = xpForLevel(r.level);
    if (sim.player) {
      const newMax = maxHpFor(r.level, sim.p.stats.retention ?? 0);
      const h = sim.player.get(Health);
      const pl = sim.player.get(Player);
      if (r.flow !== 'dead' && pl?.state !== 'dead' && (h?.hp ?? 0) > 0) {
        sim.player.set(Health, { hp: newMax, max: newMax });
        if (pl) sim.player.set(Player, { ...pl, energy: pl.energyMax });
      } else if (h) {
        sim.player.set(Health, { hp: Math.max(0, Math.min(h.hp, newMax)), max: newMax });
      }
    }
  }
  if (r.level >= XP.maxLevel) {
    r.level = XP.maxLevel;
    r.xp = 0;
    r.xpNext = xpForLevel(XP.maxLevel);
  }
  if (unlocks) emit(sim, { type: 'levelUp', from, to: r.level, unlocks });
  return r.level > from;
}

/** Grants character XP, kept with its fraction, and triggers level-ups (scaling base HP & damage; items stay fixed at drop level). */
export function grantXp(sim: SimInternal, amount: number): boolean {
  if (!Number.isFinite(amount) || amount <= 0) return false;
  const r = run(sim.world);
  const leveled = applyXpToRun(sim, r, amount);
  sim.world.set(Run, r);
  return leveled;
}

function applyComplianceToRun(
  sim: SimInternal,
  r: ReturnType<typeof run>,
  delta: number,
  reason: string,
): void {
  if (!Number.isFinite(delta)) return;
  const before = Math.floor(r.compliance);
  r.compliance = clamp(r.compliance + delta, 0, 100);
  const after = Math.floor(r.compliance);
  if (after !== before) emit(sim, { type: 'compliance', delta: after - before, reason });
}

export function addCompliance(sim: SimInternal, delta: number, reason: string): void {
  if (!Number.isFinite(delta)) return;
  const r = run(sim.world);
  applyComplianceToRun(sim, r, delta, reason);
  sim.world.set(Run, r);
}

export function addFriction(sim: SimInternal, delta: number, reason: string): void {
  if (!Number.isFinite(delta)) return;
  const r = run(sim.world);
  const before = r.friction;
  r.friction = clamp(r.friction + delta, 0, 100);
  sim.world.set(Run, r);
  if (r.friction !== before) emit(sim, { type: 'friction', delta: r.friction - before, reason });
}

/** Kill bookkeeping: counters, XP/leveling, streak, Compliance and the Cardboard Pack Cue cue. */
export function onKill(
  sim: SimInternal,
  enemyLevel = 1,
  elite = false,
  boss = false,
  xpAmount?: number,
): void {
  const tick = must(sim.world.get(Clock)).tick;
  const r = run(sim.world);
  r.kills++;
  r.streak = tick - sim.lastKillTick <= RATING.streakWindow && r.streak > 0 ? r.streak + 1 : 1;
  r.streakSteps = RATING.streakWindow;
  const xp = xpAmount !== undefined ? Math.max(0, xpAmount) : killXp(enemyLevel, elite, boss);
  applyXpToRun(sim, r, xp);
  sim.lastKillTick = tick;
  sim.noKillSteps = 0;
  sim.levelKills++;
  const mult = sim.p.effects.has('monochrome_bleach') ? RATING.bleachMult : 1;
  applyComplianceToRun(sim, r, killCompliance(r.streak) * mult, r.streak > 1 ? 'streak' : 'kill');
  sim.world.set(Run, r);
  sim.killTicks.push(tick);
  if (sim.killTicks.length > RATING.budgetCutKills) sim.killTicks.shift();
  if (
    sim.p.effects.has('budget_cut') &&
    sim.killTicks.length === RATING.budgetCutKills &&
    tick - (sim.killTicks[0] as number) <= RATING.budgetCutWindow
  ) {
    sim.fragileNext = true;
    sim.killTicks.length = 0;
  }
}

/** Per-step timers: streak lapse, Compliance decay, and anomaly (fellFor) logging on death. */
export function ratingStep(sim: SimInternal): void {
  const r = run(sim.world);
  let dirty = false;
  if (r.streakSteps > 0 && sim.noKillSteps > 0) {
    r.streakSteps--;
    if (r.streakSteps === 0) r.streak = 0;
    dirty = true;
  }
  if (sim.events.some((ev) => ev.type === 'playerDeath')) {
    r.fellFor++;
    dirty = true;
  }
  if (dirty) sim.world.set(Run, r);
  sim.noKillSteps++;
  if (sim.noKillSteps % RATING.decaySteps === 0 && r.compliance > 0) addCompliance(sim, -1, 'decay');
}

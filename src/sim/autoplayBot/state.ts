/** Creates the state of the bot, resets it on a new level and counts kills and pickups. */

import type { Sim } from '../world/sim';
import { Clock } from '../world/traits';
import type { AutoplayBotState } from './types';

/** Creates a fresh, deterministic state container for `stepAutoplayBot`. */
export function createAutoplayBotState(): AutoplayBotState {
  return {
    mode: 'EXPLORE',
    dropApproaches: new Map(),
    visitedCells: new Set<number>(),
    blacklistedCells: new Set<number>(),
    stallTicks: 0,
    lastPos: null,
    target: null,
    ticksWithoutHit: 0,
    kills: 0,
    pickups: 0,
    backtrackTicks: 0,
    cachedPath: [],
    crossing: false,
    cachedGoalCell: -1,
    repathCooldown: 0,
    interactToggle: false,
    lastObservedTick: -1,
    lastLevelKey: '',
  };
}

export function levelKey(sim: Sim): string {
  return `${sim.level.theme}:${sim.level.depth}:${sim.level.seed}:${sim.level.w}x${sim.level.h}`;
}

export function resetNavigationForLevel(bot: AutoplayBotState, key: string): void {
  bot.lastLevelKey = key;
  bot.visitedCells.clear();
  bot.appraisals?.clear();
  bot.bagCheck = undefined;
  bot.dropApproaches.clear();
  bot.blacklistedCells.clear();
  bot.stallTicks = 0;
  bot.backtrackTicks = 0;
  bot.lastPos = null;
  bot.target = null;
  bot.missedShots = undefined;
  bot.ticksWithoutHit = 0;
  bot.cachedPath = [];
  bot.crossing = false;
  bot.cachedGoalCell = -1;
  bot.repathCooldown = 0;
  bot.interactToggle = false;
  bot.gateSteps = 0;
}

export function observeEvents(sim: Sim, bot: AutoplayBotState): void {
  const tick = sim.world.get(Clock)?.tick ?? 0;
  if (tick === bot.lastObservedTick) return;
  bot.lastObservedTick = tick;
  for (const ev of sim.events) {
    if (ev.type === 'hit' && !ev.player) {
      bot.missedShots = undefined;
      bot.ticksWithoutHit = 0;
      if (ev.killed) bot.kills++;
    } else if (ev.type === 'shot' && bot.target?.label.startsWith('HOSTILE#')) {
      const target = bot.target.label;
      if (bot.missedShots?.target === target) bot.missedShots.count++;
      else bot.missedShots = { target, count: 1 };
    } else if (ev.type === 'pickup') {
      bot.pickups++;
    }
  }
}

/** Plays a whole zone with the bot, without a screen. */

import type { Sim } from '../../sim';
import { step } from '../../step';
import { summarize } from '../../summary';
import { Run } from '../../traits';
import { createAutoplayBotState, observeEvents } from './state';
import { stepAutoplayBot } from './stepBot';
import type { RunAutoplayZoneOptions, RunAutoplayZoneResult } from './types';

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Headless playthrough runner: steps `sim` with `stepAutoplayBot` until the zone exit is
 * reached (level transition) or `maxSteps` is hit. Deterministic per seed and initial state.
 */
export function runAutoplayZone(sim: Sim, options?: RunAutoplayZoneOptions): RunAutoplayZoneResult {
  const maxSteps = Math.max(1, options?.maxSteps ?? 3600);
  const bot = options?.botState ?? createAutoplayBotState();
  const initialRun = sim.world.get(Run);
  const startScene = initialRun?.scene ?? 'tenement';
  const startDepth = initialRun?.depth ?? 0;
  const startSectorsCleared = initialRun?.sectorsCleared ?? 0;

  let cleared = false;
  let steps = 0;

  for (let i = 0; i < maxSteps; i++) {
    const actions = stepAutoplayBot(sim, bot);
    if (options?.advance) options.advance(actions);
    else step(sim, actions);
    steps++;
    observeEvents(sim, bot);

    const r = sim.world.get(Run);
    const levelChanged = sim.events.some((ev) => ev.type === 'level');
    if (
      levelChanged ||
      (r && (r.scene !== startScene || r.depth !== startDepth || r.sectorsCleared > startSectorsCleared))
    ) {
      cleared = true;
      break;
    }
    if (r?.flow === 'dead') {
      break;
    }
  }

  const summary = summarize(sim);
  const hashPayload = JSON.stringify({
    summary,
    steps,
    kills: bot.kills,
    pickups: bot.pickups,
    finalMode: bot.mode,
    cleared,
  });

  return {
    cleared,
    steps,
    kills: bot.kills,
    pickups: bot.pickups,
    finalMode: bot.mode,
    summaryHash: fnv1aHex(hashPayload),
  };
}

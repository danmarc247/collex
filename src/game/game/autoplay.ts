/** The autoplay bot of the debug panel: switched and asked for its state through window events. */

import { type AutoplayBotState, createAutoplayBotState, stepAutoplayBot } from '../../sim/autoplayBot';
import type { Actions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import {
  AUTOPLAY_QUERY_EVENT,
  AUTOPLAY_TOGGLE_EVENT,
  type AutoplayTelemetrySnapshot,
  dispatchAutoplayState,
} from '../contracts/autoplayBridge';
import type { Flow } from '../flow';

export interface Autoplay {
  readonly enabled: boolean;
  /** What the bot does in the next simulation step. */
  nextActions(): Actions;
  /** Tells the debug panel what the bot is doing; without `force` only when that changed. */
  report(force?: boolean): void;
  dispose(): void;
}

export function createAutoplay(deps: {
  sim: Sim;
  flow: Flow;
  /** The bot was switched off: forget everything it held down, so that manual control resumes cleanly. */
  releaseControls(): void;
}): Autoplay {
  const { sim, flow } = deps;
  let enabled = false;
  let bot: AutoplayBotState = createAutoplayBotState();
  let lastSignature = '';

  const report = (force = false): void => {
    const detail: AutoplayTelemetrySnapshot = {
      enabled,
      mode: bot.mode,
      targetLabel: bot.target?.label ?? 'NONE',
      targetX: bot.target?.x ?? null,
      targetZ: bot.target?.z ?? null,
      kills: bot.kills,
      pickups: bot.pickups,
      stallTicks: bot.stallTicks,
    };
    const signature = `${detail.enabled}|${detail.mode}|${detail.targetLabel}|${detail.kills}|${detail.pickups}|${Math.floor(detail.stallTicks / 10)}`;
    if (!force && signature === lastSignature) return;
    lastSignature = signature;
    dispatchAutoplayState(detail);
  };

  const setEnabled = (next: boolean): void => {
    if (next && flow.state === 'title') return;
    if (enabled !== next) {
      enabled = next;
      if (enabled) {
        bot = createAutoplayBotState();
      } else deps.releaseControls();
    }
    report(true);
  };

  const onToggle = (ev: Event): void => {
    const detail = (ev as CustomEvent<{ enabled?: boolean } | undefined>).detail;
    setEnabled(typeof detail?.enabled === 'boolean' ? detail.enabled : !enabled);
  };
  const onQuery = (): void => report(true);
  const listeners = new AbortController();
  window.addEventListener(AUTOPLAY_TOGGLE_EVENT, onToggle, { signal: listeners.signal });
  window.addEventListener(AUTOPLAY_QUERY_EVENT, onQuery, { signal: listeners.signal });

  return {
    get enabled() {
      return enabled;
    },
    nextActions: () => stepAutoplayBot(sim, bot),
    report,
    dispose() {
      listeners.abort();
    },
  };
}

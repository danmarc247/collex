/** The autoplay bot of the debug panel: switched and asked for its state through window events. */
import type { Actions } from '../../sim/actions';
import { type AutoplayBotState, createAutoplayBotState, stepAutoplayBot } from '../../sim/ai/autoplayBot';
import type { Sim } from '../../sim/sim';
import type { Flow } from '../flow';
import {
  AUTOPLAY_QUERY_EVENT,
  AUTOPLAY_TOGGLE_EVENT,
  type AutoplayTelemetrySnapshot,
  dispatchAutoplayState,
} from '../hud/debug/autoplayBridge';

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
    if (enabled !== next) {
      enabled = next;
      if (enabled) {
        bot = createAutoplayBotState();
        if (flow.state === 'title') flow.send({ type: 'START' });
      } else deps.releaseControls();
    }
    report(true);
  };

  const onToggle = (ev: Event): void => {
    const detail = (ev as CustomEvent<{ enabled?: boolean } | undefined>).detail;
    setEnabled(typeof detail?.enabled === 'boolean' ? detail.enabled : !enabled);
  };
  const onQuery = (): void => report(true);
  window.addEventListener(AUTOPLAY_TOGGLE_EVENT, onToggle);
  window.addEventListener(AUTOPLAY_QUERY_EVENT, onQuery);

  return {
    get enabled() {
      return enabled;
    },
    nextActions: () => stepAutoplayBot(sim, bot),
    report,
    dispose() {
      window.removeEventListener(AUTOPLAY_TOGGLE_EVENT, onToggle);
      window.removeEventListener(AUTOPLAY_QUERY_EVENT, onQuery);
    },
  };
}

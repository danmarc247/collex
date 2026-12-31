/** The autoplay bot of the debug panel: switched and asked for its state through window events. */

import type { AutoplayBotState } from '../../sim/autoplayBot';
import { type Actions, noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import {
  AUTOPLAY_QUERY_EVENT,
  AUTOPLAY_TOGGLE_EVENT,
  type AutoplayTelemetrySnapshot,
  dispatchAutoplayState,
} from '../contracts/autoplayBridge';
import type { Flow } from '../flow';

import { type CampaignControls, createCampaignPilot } from './autoplayCampaign';

type AutoplayMod = typeof import('../../sim/autoplayBot');

export interface Autoplay {
  readonly enabled: boolean;
  /** What the bot does in the next simulation step. */
  nextActions(): Actions;
  frame?(dt: number): void;
  /** Tells the debug panel what the bot is doing; without `force` only when that changed. */
  report(force?: boolean): void;
  dispose(): void;
}

export function createAutoplay(deps: {
  sim: Sim;
  flow: Flow;
  campaign?: CampaignControls;
  /** The bot was switched off: forget everything it held down, so that manual control resumes cleanly. */
  releaseControls(): void;
}): Autoplay {
  const { sim, flow } = deps;
  let enabled = false;
  let pilot: ReturnType<typeof createCampaignPilot> | undefined;
  let disposed = false;
  let mod: AutoplayMod | null = null;
  let loading = false;
  let bot: AutoplayBotState | null = null;
  let lastSignature = '';

  const report = (force = false): void => {
    if (disposed) return;
    const detail: AutoplayTelemetrySnapshot = {
      enabled,
      mode: bot?.mode ?? 'EXPLORE',
      targetLabel: pilot?.status || bot?.target?.label || 'NONE',
      targetX: pilot?.status ? null : (bot?.target?.x ?? null),
      targetZ: pilot?.status ? null : (bot?.target?.z ?? null),
      kills: bot?.kills ?? 0,
      pickups: bot?.pickups ?? 0,
      stallTicks: bot?.stallTicks ?? 0,
    };
    const signature = `${detail.enabled}|${detail.mode}|${detail.targetLabel}|${detail.kills}|${detail.pickups}|${Math.floor(detail.stallTicks / 10)}`;
    if (!force && signature === lastSignature) return;
    lastSignature = signature;
    dispatchAutoplayState(detail);
  };

  const setEnabled = (next: boolean): void => {
    if (disposed) return;
    if (next && flow.state === 'title') return;
    if (enabled !== next) {
      enabled = next;
      pilot = enabled && deps.campaign ? createCampaignPilot(sim, deps.campaign) : undefined;
      if (enabled) {
        if (mod) {
          bot = mod.createAutoplayBotState();
          bot.campaign = !!pilot;
        } else if (!loading) {
          loading = true;
          void import('../../sim/autoplayBot')
            .then((loaded) => {
              loading = false;
              if (disposed) return;
              mod = loaded;
              if (enabled) {
                bot = loaded.createAutoplayBotState();
                bot.campaign = !!pilot;
                report(true);
              }
            })
            .catch(() => {
              loading = false;
            });
        }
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
    frame(dt) {
      if (enabled && bot && pilot?.frame(dt, flow.state) === 'done') setEnabled(false);
    },
    nextActions: () =>
      !disposed && enabled && mod && bot ? (pilot?.actions() ?? mod.stepAutoplayBot(sim, bot)) : noActions(),
    report,
    dispose() {
      if (disposed) return;
      disposed = true;
      enabled = false;
      bot = null;
      listeners.abort();
    },
  };
}

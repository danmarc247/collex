/**
 * Debug tab: Live AUTO-PLAY autonomous bot controller & telemetry readout.
 *
 * Communicates with `src/game/game.ts` via typed `window` CustomEvents so the HUD
 * never mutates simulation state directly and turning AUTO-PLAY off returns manual
 * control immediately.
 */
import type { AutoplayMode } from '../../../sim/ai/autoplayBot';
import { h, setText } from '../dom';
import type { DebugTabMount } from './types';
import { chip, section } from './ui';

export const AUTOPLAY_TOGGLE_EVENT = 'collex:autoplay-toggle';
export const AUTOPLAY_QUERY_EVENT = 'collex:autoplay-query';
export const AUTOPLAY_STATE_EVENT = 'collex:autoplay-state';

export interface AutoplayTelemetry {
  enabled: boolean;
  mode: AutoplayMode;
  targetLabel: string;
  targetX: number | null;
  targetZ: number | null;
  kills: number;
  pickups: number;
  stallTicks: number;
}

export function formatAutoplayTarget(t: AutoplayTelemetry): string {
  if (t.targetX === null || t.targetZ === null) return t.targetLabel || 'NONE';
  return `${t.targetLabel} (${t.targetX.toFixed(1)}, ${t.targetZ.toFixed(1)})`;
}

export const mountAutoplayTab: DebugTabMount = (ctx) => {
  const badge = chip('MANUAL', 'muted-chip');
  const status = h('span', {
    class: 'mono small',
    'data-testid': 'dbg-autoplay-status',
    role: 'status',
    text: 'MANUAL CONTROL ACTIVE — Toggle AUTO-PLAY to hand control to the autonomous bot.',
  });
  const toggleBtn = h('button', {
    type: 'button',
    class: 'dbg-btn accent',
    'data-testid': 'dbg-autoplay-toggle',
    text: 'AUTO-PLAY: OFF',
  });

  const modeVal = h('span', { class: 'mono', text: 'EXPLORE' });
  const targetVal = h('span', { class: 'mono', text: 'NONE' });
  const killsVal = h('span', { class: 'mono', text: '0' });
  const pickupsVal = h('span', { class: 'mono', text: '0' });
  const stallVal = h('span', { class: 'mono', text: '0' });

  let enabled = false;

  const apply = (state: AutoplayTelemetry): void => {
    enabled = state.enabled;
    setText(badge, enabled ? `AUTO-PLAY // ${state.mode}` : 'MANUAL');
    badge.className = `dbgx-chip ${enabled ? 'live' : 'muted-chip'}`;
    setText(toggleBtn, enabled ? 'AUTO-PLAY: ON (CLICK TO STOP)' : 'AUTO-PLAY: OFF');
    toggleBtn.className = `dbg-btn ${enabled ? 'danger' : 'accent'}`;
    toggleBtn.setAttribute('aria-pressed', String(enabled));
    setText(
      status,
      enabled
        ? `AUTONOMOUS BOT ACTIVE — Mode: ${state.mode} | Target: ${formatAutoplayTarget(state)}`
        : 'MANUAL CONTROL ACTIVE — Toggle AUTO-PLAY to hand control to the autonomous bot.',
    );
    setText(modeVal, state.mode);
    setText(targetVal, formatAutoplayTarget(state));
    setText(killsVal, String(state.kills));
    setText(pickupsVal, String(state.pickups));
    setText(stallVal, String(state.stallTicks));
  };

  const onState = (ev: Event): void => {
    const detail = (ev as CustomEvent<AutoplayTelemetry>).detail;
    if (!detail) return;
    apply(detail);
  };

  toggleBtn.addEventListener('click', () => {
    const next = !enabled;
    window.dispatchEvent(new CustomEvent(AUTOPLAY_TOGGLE_EVENT, { detail: { enabled: next } }));
    ctx.log(`AUTO-PLAY ${next ? 'ENABLED' : 'DISABLED'}`);
    ctx.intents?.uiSound('click');
  });

  window.addEventListener(AUTOPLAY_STATE_EVENT, onState);
  window.dispatchEvent(new CustomEvent(AUTOPLAY_QUERY_EVENT));

  const kv = h(
    'div',
    { class: 'dbg-kv' },
    h('div', { text: 'BOT MODE' }),
    modeVal,
    h('div', { text: 'CURRENT TARGET' }),
    targetVal,
    h('div', { text: 'BOT KILLS' }),
    killsVal,
    h('div', { text: 'BOT PICKUPS' }),
    pickupsVal,
    h('div', { text: 'STALL TICKS' }),
    stallVal,
  );

  const el = section(
    h('h4', { class: 'dbg-group-title', text: 'AUTONOMOUS PLAYTHROUGH BOT (AUTO-PLAY)' }),
    h('div', { class: 'dbg-card-head' }, badge, status),
    h('div', { class: 'dbg-grid' }, toggleBtn),
    kv,
    h('p', {
      class: 'muted small',
      text: 'Drives player actions deterministically from Sim state (combat, dodge, loot pickup, BFS exploration, stall backtracking, exit extraction). Toggling OFF returns manual control immediately.',
    }),
  );
  el.dataset.testid = 'dbg-autoplay';

  return {
    el,
    dispose() {
      window.removeEventListener(AUTOPLAY_STATE_EVENT, onState);
    },
  };
};

/**
 * Debug tab: THREE.JS INSPECTOR toggle.
 *
 * Talks to src/engine/inspectorToggle.ts only through the game bus (`debug:inspector`,
 * `debug:inspector-query`, `debug:inspector-state`); the HUD never touches the renderer. The
 * Inspector itself (performance, memory, timeline, render-target viewer, parameters, console)
 * is loaded on first attach in its own chunk, and never in test mode.
 */
import { gameBus, type InspectorState } from '../../../engine/bus';
import { h, setText } from '../dom';
import { createMemoryPanel } from './memoryPanel';
import type { DebugTabMount } from './types';
import { chip, section } from './ui';

export const mountInspectorTab: DebugTabMount = (ctx) => {
  const status = h('span', {
    class: 'mono small',
    'data-testid': 'dbg-inspector-status',
    role: 'status',
    text: 'No renderer binding answered: the Inspector is available only in a running game.',
  });
  const badge = chip('UNKNOWN', 'muted-chip');
  const btn = h('button', {
    type: 'button',
    class: 'dbg-btn accent',
    'data-testid': 'dbg-inspector-toggle',
    text: 'ATTACH INSPECTOR',
    disabled: true,
  });
  let state: InspectorState | null = null;

  const apply = (s: InspectorState) => {
    state = s;
    setText(status, s.message);
    setText(badge, s.attached ? 'ATTACHED' : s.available ? 'DETACHED' : 'UNAVAILABLE');
    badge.className = `dbgx-chip ${s.attached ? 'live' : 'muted-chip'}`;
    btn.disabled = !s.available;
    setText(btn, s.attached ? 'DETACH INSPECTOR' : 'ATTACH INSPECTOR');
  };
  const off = gameBus.on('debug:inspector-state', (s) => {
    apply(s);
    ctx.log(s.message);
  });
  btn.addEventListener('click', () => {
    if (!state?.available) return;
    btn.disabled = true;
    setText(status, state.attached ? 'Detaching…' : 'Loading the Inspector chunk…');
    gameBus.emit('debug:inspector', !state.attached);
  });
  gameBus.emit('debug:inspector-query');

  const statsBtn = h('button', { type: 'button', class: 'dbg-btn', text: 'TOGGLE STATS-GL' });
  statsBtn.addEventListener('click', () => {
    const msg = ctx.intents?.debugAction?.({ type: 'toggle_stats' }) ?? 'No live game binding';
    ctx.log(msg);
  });

  const el = section(
    h('h4', { class: 'dbg-group-title', text: 'THREE.JS r188 INSPECTOR (three/addons/inspector)' }),
    h('div', { class: 'dbg-card-head' }, badge, status),
    h('div', { class: 'dbg-grid' }, btn, statsBtn),
    h(
      'ul',
      { class: 'dbg-roadmap' },
      h('li', { text: 'PERFORMANCE — CPU/GPU time per render and compute call (GPU needs timestamp-query)' }),
      h('li', { text: 'MEMORY — geometries, textures, buffers held by the backend' }),
      h('li', { text: 'TIMELINE — frame-by-frame record of render passes' }),
      h('li', { text: 'VIEWER — render targets and post-processing nodes' }),
      h('li', { text: 'PARAMETERS — groups registered with inspector.createParameters()' }),
      h('li', { text: 'CONSOLE — renderer warnings and errors' }),
    ),
    h('p', {
      class: 'muted small',
      text: 'Attaching turns on backend timestamp tracking for the session; detaching restores the previous inspector and removes the panel.',
    }),
  );
  el.dataset.testid = 'dbg-inspector';
  const memory = createMemoryPanel();
  el.append(memory.el);
  return {
    el,
    dispose() {
      off();
      memory.dispose();
    },
  };
};

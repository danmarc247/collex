import { expect, test, vi } from 'vitest';
import { createHud, createHudStore } from '../../src/game/hud';
import { createMinimapFeed } from '../../src/game/hudSync/minimap';
import type { Sim } from '../../src/sim/sim';

test('finale hides the radar, relabels both bars and restores decay labels on exit', () => {
  const host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  const hud = createHud(host, store, {
    command: vi.fn(),
    flow: vi.fn(),
    openStation: vi.fn(),
    toggleInventory: vi.fn(),
    settings: vi.fn(),
    uiSound: vi.fn(),
  });
  const feed = createMinimapFeed();
  const enter = (tilesetId: string) => {
    const sim = {
      level: { tilesetId, w: 1, h: 1, tiles: [1], rooms: [], stations: [] },
      nav: { w: 1, h: 1, walk: new Uint8Array(1) },
      world: { get: () => undefined, query: () => [] },
    } as unknown as Sim;
    feed.begin(sim, [], 0);
    store.setState({ flow: 'playing', scene: 'foundry', decay: 0.9, map: feed.map(sim) });
  };
  const labels = (hp: string, energy: string) => {
    for (const [id, label] of [
      ['hp', hp],
      ['energy', energy],
    ]) {
      const dock = host.querySelector<HTMLElement>(`[data-testid=dock-${id}] .ad-finale-label`);
      expect(dock?.checkVisibility()).toBe(store.getState().map.finale);
      if (store.getState().map.finale) expect(dock?.textContent).toBe(label);
      const bar = host.querySelector(`[data-testid=hud-${id}]`);
      expect(bar?.querySelector('.bar-label')?.textContent).toBe(label);
      expect(bar?.querySelector('[role=progressbar]')?.getAttribute('aria-label')).toBe(label);
    }
  };
  try {
    enter('wet_room_finale');
    labels('RETENTION INDEX', 'STIM / ADRENALINE BUFFER');
    expect(host.querySelector('.ad-rail-group-thrm')?.checkVisibility()).toBe(false);
    for (const id of ['hud-minimap', 'minimap-readout'])
      expect(host.querySelector(`[data-testid=${id}]`)?.closest('[hidden]')).toBeTruthy();
    const overlay = host.querySelector<HTMLElement>('[data-testid=collapse-overlay]');
    store.setState({ collapsePhase: 'hex', refusalStep: 119 });
    const text = overlay?.querySelector<HTMLElement>('.refusal-text');
    expect(text?.checkVisibility()).toBe(true);
    expect(text?.textContent).toMatch(/^[A-F0-9 ]+$/);
    expect(hud.capturesInput()).toBe(true);
    store.setState({ collapsePhase: 'cursor', refusalStep: 120 });
    expect(text?.textContent).toBe('>');
    expect(host.querySelector('.ad-vitals')?.checkVisibility({ visibilityProperty: true })).toBe(false);
    store.setState({ collapsePhase: 'running', refusalStep: undefined });
    expect(overlay?.hidden).toBe(true);
    store.setState({ collapsePhase: 'idle' });
    enter('synaptic_cortex');
    labels('CHASSIS COHERENCE', 'NEURAL LOAD');
    for (const id of ['hud-minimap', 'minimap-readout'])
      expect(host.querySelector(`[data-testid=${id}]`)?.closest('[hidden]')).toBeNull();
  } finally {
    hud.dispose();
    host.remove();
  }
});

/**
 * world-sector-atlas scenarios that need a real DOM (openspec/changes/world-sector-atlas).
 * The whole HUD is mounted so the `[M]` / `[N]` key wiring and `capturesInput()` are the real ones.
 */
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { TILESETS } from '../../src/game/view/level/tilesets';
import { TILESET_ECOLOGIES } from '../../src/sim/enemies/ecology';

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;
let flows: string[];
const startUrl = window.location.href;

const q = <T extends Element = HTMLElement>(sel: string): T => {
  const el = host.querySelector<T>(sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
};
const shown = (sel: string) => {
  const el = host.querySelector<HTMLElement>(sel);
  return !!el && !el.hidden && !el.closest('[hidden]');
};
const key = (k: string) =>
  window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const mapOpen = () => shown('[data-testid=minimap-overlay]');
const atlasOpen = () => shown('[data-testid=world-map]');

function mount(): void {
  host = document.createElement('div');
  document.body.append(host);
  flows = [];
  const intents: HudIntents = {
    command: () => {},
    flow: (a) => flows.push(a),
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  };
  store = createHudStore();
  hud = createHud(host, store, intents);
  store.setState({ flow: 'playing' });
}

beforeEach(mount);
afterEach(() => {
  hud.dispose();
  host.remove();
  window.history.replaceState(null, '', startUrl);
});

describe('world sector atlas', () => {
  test('Mutual exclusion between M and N overlays: at most one is open and Escape closes it without pausing', () => {
    key('m');
    expect(mapOpen()).toBe(true);
    key('n');
    expect(atlasOpen()).toBe(true);
    expect(mapOpen()).toBe(false);
    key('m');
    expect(mapOpen()).toBe(true);
    expect(atlasOpen()).toBe(false);
    key('n');
    expect(atlasOpen()).toBe(true);
    expect(mapOpen()).toBe(false);
    key('Escape');
    expect(atlasOpen()).toBe(false);
    expect(mapOpen()).toBe(false);
    expect(flows).toEqual([]);
    key('m');
    key('Escape');
    expect(mapOpen()).toBe(false);
    expect(flows).toEqual([]);
  });

  test('Quick trigger from minimap to World Sector Atlas: [ATLAS N] opens the atlas and focus lands inside the dialog', () => {
    key('m');
    const btn = q<HTMLButtonElement>('[data-testid=minimap-open-atlas]');
    expect(btn.tagName).toBe('BUTTON');
    expect(btn.getAttribute('aria-label')).toBeTruthy();
    btn.click();
    expect(atlasOpen()).toBe(true);
    expect(mapOpen()).toBe(false);
    const dlg = q('[data-testid=world-map]');
    expect(dlg.contains(document.activeElement)).toBe(true);
  });

  test('Active zone via URL parameter: polarized_prism shows its swatch, tag, boss line and is the only is-active node', () => {
    window.history.replaceState(null, '', `${window.location.pathname}?tileset=polarized_prism&dev=1`);
    key('n');
    const active = [...host.querySelectorAll<HTMLElement>('[data-testid=world-map] .wm-node.is-active')];
    expect(active.length).toBe(1);
    const node = active[0] as HTMLElement;
    const ts = TILESETS.polarized_prism;
    expect(node.textContent).toContain(ts.label);
    const swatch = node.querySelector<HTMLElement>('.wm-swatch');
    const probe = document.createElement('i');
    probe.style.color = `#${ts.primaryAccent.toString(16).padStart(6, '0')}`;
    document.body.append(probe);
    const expected = getComputedStyle(probe).color;
    probe.remove();
    expect(swatch && getComputedStyle(swatch).backgroundColor).toBe(expected);
    expect(node.querySelector('.wm-tag')?.textContent).toBe(ts.whiteMode ? 'HIGH-KEY' : 'NOIR');
    expect(node.querySelector('.wm-node-sub')?.textContent).toContain(
      `◆ ${TILESET_ECOLOGIES.polarized_prism?.boss.name}`,
    );
    const tags = new Set(
      [...host.querySelectorAll('[data-testid=world-map] .wm-tag')].map((e) => e.textContent),
    );
    expect(tags).toEqual(new Set(['NOIR', 'HIGH-KEY', 'FINALE']));
  });

  test('Input captured while atlas open: capturesInput is true while open and false after closing', () => {
    expect(hud.capturesInput()).toBe(false);
    key('n');
    expect(atlasOpen()).toBe(true);
    expect(hud.capturesInput()).toBe(true);
    q<HTMLButtonElement>('[data-testid=world-map] header button, [data-testid=world-map] .btn').click();
    expect(atlasOpen()).toBe(false);
    expect(hud.capturesInput()).toBe(false);
    key('n');
    expect(hud.capturesInput()).toBe(true);
    key('Escape');
    expect(hud.capturesInput()).toBe(false);
  });
});

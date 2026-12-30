/**
 * world-sector-atlas scenarios that need a real DOM (openspec/specs/world-sector-atlas).
 * The whole HUD is mounted so the `[M]` / `[N]` key wiring and `capturesInput()` are the real ones.
 */

import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { SECTORS, TILESETS } from '../../src/game/view/level/tilesets';
import { TILESET_ECOLOGIES } from '../../src/sim/enemies/ecology';
import { recordSignatureKill } from '../../src/sim/items/signatureDrops';
import type { Command } from '../../src/sim/world/actions';

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;
let flows: string[];
let commands: Command[];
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

const campaign = (
  openZones: string[],
  currentZone: string | null = null,
): NonNullable<HudState['campaign']> => ({
  openZones,
  outpost2Open: false,
  outpost3Open: false,
  currentZone,
});

function mount(): void {
  host = document.createElement('div');
  document.body.append(host);
  flows = [];
  commands = [];
  const intents: HudIntents = {
    command: (c) => commands.push(c),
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

  test('Deploy from the atlas: the command of the gate, no page load, and the atlas closes', () => {
    store.setState({ scene: 'hub', depth: 0, campaign: campaign(['corroded_noir']) });
    const url = window.location.href;
    key('n');
    q<HTMLButtonElement>('[data-tileset=corroded_noir]').click();
    expect(commands).toEqual([{ type: 'deploy_sector1_zone', zoneId: 'corroded_noir' }]);
    expect(window.location.href).toBe(url);
    expect(atlasOpen()).toBe(false);
    expect(hud.capturesInput()).toBe(false);
  });

  test('Deploy without a page load: an open foundry zone from Outpost II sends its command, the address stays', () => {
    store.setState({
      scene: 'hub',
      depth: 1,
      campaign: { ...campaign(['sodium_lightbox']), outpost2Open: true },
    });
    const url = window.location.href;
    key('n');
    q<HTMLButtonElement>('[data-testid=world-map] [data-tileset=sodium_lightbox]').click();
    expect(commands).toEqual([{ type: 'deploy_sector2_zone', zoneId: 'sodium_lightbox' }]);
    expect(window.location.href).toBe(url);
    expect(atlasOpen()).toBe(false);
  });

  test('Active node: a direct white_void address marks its node alone', () => {
    window.history.replaceState(null, '', `${window.location.pathname}?tileset=white_void&dev=1`);
    key('n');
    const active = [...host.querySelectorAll<HTMLElement>('[data-testid=world-map] .wm-node.is-active')];
    expect(active.map((n) => n.dataset.tileset)).toEqual(['white_void']);
  });

  test('Atlas opened in a zone: no node travels, and open zones say where to deploy from', () => {
    store.setState({ scene: 'tenement', depth: 1, campaign: campaign(['corroded_noir']) });
    key('n');
    const nodes = [...host.querySelectorAll<HTMLButtonElement>('[data-testid=world-map] .wm-node')];
    expect(nodes).toHaveLength(21);
    expect(nodes.every((n) => n.disabled)).toBe(true);
    for (const n of nodes) n.click();
    expect(commands).toEqual([]);
    expect(q('[data-tileset=corroded_noir]').textContent).toContain('Deploy at Outpost-04');
  });

  test('Progress made in a zone: the open atlas unlocks the next zone at once and marks the current one', () => {
    const zone = (id: string) => q(`[data-testid=world-map] [data-tileset=${id}]`);
    store.setState({ scene: 'tenement', depth: 0, campaign: campaign(['corroded_noir'], 'corroded_noir') });
    key('n');
    expect(zone('subdeck_media').dataset.locked).toBe('true');
    expect(zone('corroded_noir').textContent).toContain('You are here');
    expect(host.querySelectorAll('[data-testid=world-map] .is-active')).toHaveLength(1);
    store.setState({ campaign: campaign(['corroded_noir', 'subdeck_media'], 'corroded_noir') });
    expect(zone('subdeck_media').dataset.locked).toBe('false');
  });
});

test('the atlas has five sector columns, five outposts and sixteen distinct zone buttons', () => {
  key('n');
  const grid = q('[data-testid=world-map]');
  expect(grid.querySelectorAll('section.wm-sector')).toHaveLength(5);
  expect(grid.querySelectorAll('button.wm-node-hub')).toHaveLength(5);
  const zones = grid.querySelectorAll<HTMLButtonElement>('button.wm-node:not(.wm-node-hub)');
  expect(zones).toHaveLength(16);
  expect(new Set([...zones].map((button) => button.dataset.tileset)).size).toBe(16);
});

test.each([true, false])('all atlas cards retain their registry details with dev unlock %s', (dev) => {
  window.history.replaceState(null, '', window.location.pathname + (dev ? '?dev=1' : ''));
  key('n');
  const sections = q('[data-testid=world-map]').querySelectorAll('section.wm-sector');
  for (const [index, group] of SECTORS.entries()) {
    const section = sections[index];
    if (!section) throw new Error(group.name);
    const hub = section.querySelector('button.wm-node-hub');
    expect(hub?.textContent).toContain('◇ HUB');
    expect(hub?.textContent).toContain(TILESETS[group.hub].label);
    expect(hub?.getAttribute('data-tileset')).toBe(group.hub);
    expect(hub?.textContent).not.toContain(group.hub);
    for (const id of [...group.zones, ...(group.finale ? [group.finale] : [])]) {
      const button = section.querySelector<HTMLButtonElement>(`button[data-tileset="${id}"]`);
      const swatch = button?.querySelector<HTMLElement>('.wm-swatch');
      if (!button || !swatch) throw new Error(id);
      const ts = TILESETS[id];
      const rgb = [16, 8, 0].map((shift) => (ts.primaryAccent >> shift) & 255);
      expect(getComputedStyle(swatch).backgroundColor, id).toBe(`rgb(${rgb.join(', ')})`);
      expect(button.querySelector('strong')?.textContent).toBe(ts.label);
      expect(button.querySelector('.wm-tag')?.textContent).toBe(
        id === group.finale ? 'FINALE' : ts.whiteMode ? 'HIGH-KEY' : 'NOIR',
      );
      expect(button.textContent).toContain(`◆ ${TILESET_ECOLOGIES[id]?.boss.name}`);
      if (button.dataset.locked === 'true') expect(button.textContent).toContain('[LOCKED]');
    }
  }
});

test('after the first kill, the atlas shows only known bosses and follows relic unlocks and drops', async () => {
  await page.viewport(1280, 720);
  const character = { level: 7, xp: 0, xpNext: 100, weaponClass: 'halberd' as const, hasWeapon: true };
  const progress = campaign(['corroded_noir']);
  store.setState({
    character,
    campaign: progress,
    settings: { ...store.getState().settings, reducedMotion: true },
  });
  key('n');
  expect(host.querySelector('.wm-relics')).toBeNull();
  const zone = () => q('[data-testid=world-map] [data-tileset=corroded_noir]');
  zone().focus();
  expect(document.activeElement).toBe(zone());
  const first = recordSignatureKill({}, 'corroded_noir', 7, false);
  store.setState({ campaign: { ...progress, signatures: first.state } });
  expect(document.activeElement).toBe(zone());
  const report = () => q('[data-testid=wm-relics-corroded_noir]');
  expect(host.querySelectorAll('.wm-relics')).toHaveLength(1);
  expect(zone().getAttribute('aria-describedby')).toBe(report().id);
  expect(report().textContent).toContain('Mirror Strike Hammer · Not found');
  expect(report().textContent).toContain('Paint Shock Boots · Not found');
  expect(report().textContent).toContain('30%');
  expect(report().textContent).toContain('level 12');
  expect(report().scrollWidth).toBeLessThanOrEqual(report().clientWidth);
  const shots = import.meta.env.VITE_SHOTS;
  if (shots) await page.screenshot({ path: `${shots}/atlas-relics.png` });
  store.setState({ character: { ...character, level: 12 } });
  expect(document.activeElement).toBe(zone());
  expect(report().textContent).not.toContain('level 12');
  expect(report().textContent).toContain('30%');
  const signatures = { corroded_noir: { kills: 2, misses: 0, found: ['mirror_clause'] } };
  store.setState({ campaign: { ...progress, signatures } });
  expect(report().textContent).toContain('Mirror Strike Hammer · Found');
  expect(report().textContent).toContain('Paint Shock Boots · Not found');
  expect(report().textContent).toContain('20%');
  store.setState({ campaign: progress });
  expect(host.querySelector('.wm-relics')).toBeNull();
});

test('late deployment uses a live command and follows final gate changes while the atlas is open', () => {
  const url = window.location.href;
  store.setState({ scene: 'hub', depth: 3, campaign: { ...campaign(['white_void']), outpost4Open: true } });
  key('n');
  const node = (id: string) => q<HTMLButtonElement>(`[data-testid=world-map] [data-tileset=${id}]`);
  node('white_void').click();
  expect(commands).toEqual([{ type: 'deploy_zone', zoneId: 'white_void' }]);
  expect(atlasOpen()).toBe(false);
  const gate = { depth: 4, sector: 'Sector V', zones: [], back: [], onward: null };
  const story = { chapter15Told: true, knowledge: 90 };
  store.setState({
    depth: 4,
    outpostGate: { ...gate, finale: { missing: ['knowledge'], story: { ...story, knowledge: 89 } } },
  });
  key('n');
  expect(node('wet_room_finale').disabled).toBe(true);
  store.setState({ outpostGate: { ...gate, finale: { missing: [], story } } });
  node('wet_room_finale').click();
  expect(commands.at(-1)).toEqual({ type: 'deploy_finale', ...story });
  expect(window.location.href).toBe(url);
  expect(hud.capturesInput()).toBe(false);
});

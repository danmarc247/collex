/** What the debug view shows and sends (openspec/specs/debug-view). */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { LOADED_LIBRARIES } from '../../src/engine/libraryRegistry';
import { interfaceDecay } from '../../src/game/game/hudFrame';
import { createDebugIntent } from '../../src/game/game/intents/debug';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { SECTORS } from '../../src/game/view/level/tilesets';
import { TILESET_ECOLOGIES } from '../../src/sim/enemies';

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;
let onCommand: NonNullable<HudIntents['debugAction']>;

const q = <T extends Element = HTMLElement>(sel: string): T => {
  const el = host.querySelector<T>(sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
};
const all = (sel: string) => [...host.querySelectorAll<HTMLElement>(sel)];
const button = (text: string) => {
  const found = all('button').find((b) => b.textContent === text);
  if (!found) throw new Error(`no button ${text}`);
  return found;
};

async function openTab(id: string): Promise<void> {
  if (q('[data-testid=debug-atlas]').hidden) q<HTMLButtonElement>('[data-testid=debug-trigger]').click();
  await vi.waitFor(() => q<HTMLButtonElement>(`[data-tab="${id}"]`).click(), { timeout: 5000 });
}

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  const intents: HudIntents = {
    storyVisits: () => null,
    command: () => {},
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
    debugAction: (action) => onCommand(action),
  };
  onCommand = () => '';
  store = createHudStore();
  hud = createHud(host, store, intents);
});
afterEach(() => {
  hud.dispose();
  host.remove();
  vi.restoreAllMocks();
});

describe('debug view', () => {
  test('Decay override: forced to the highest, then back to the computed value', async () => {
    const debug = createDebugIntent({} as Parameters<typeof createDebugIntent>[0]);
    const frame = () => store.setState({ decay: interfaceDecay(0.2, 0, debug.decay) });
    onCommand = (action) => {
      const answer = debug.act(action);
      frame();
      return answer;
    };
    const shown = () => q('[data-decay]').dataset.decay;
    frame();
    await openTab('sandbox');
    await vi.waitFor(() => button('FORCE MAX UI DECAY').click());
    expect(store.getState().decay).toBe(1);
    expect(shown()).toBe('high');
    button('AUTO UI DECAY').click();
    expect(store.getState().decay).toBeCloseTo(0.12);
    expect(shown()).toBe('low');
  });

  test('Live position: the hex and world coordinates follow the player while the tab is open', async () => {
    await openTab('state');
    const at = (x: number, z: number) => {
      store.setState({ me: { ...store.getState().me, x, z } });
      return all('.dbg-kv .mono')
        .map((e) => e.textContent ?? '')
        .find((t) => t.startsWith('hex('));
    };
    const first = at(3, 4);
    expect(first).toContain('world(3.0, 4.0)');
    const second = at(20, 9);
    expect(second).toContain('world(20.0, 9.0)');
    expect(second?.split('world')[0]).not.toBe(first?.split('world')[0]);
  });

  test('Reference tabs: ecology per tileset, and the surfaces and pipeline features with their state', async () => {
    await openTab('enemies');
    await vi.waitFor(() => expect(all('.dbg-card')).toHaveLength(Object.keys(TILESET_ECOLOGIES).length), {
      timeout: 5000,
    });
    for (const card of all('.dbg-card'))
      for (const part of ['BOSS:', 'SWARM (', 'CORE (', 'HEAVY SOLO (', 'ELITES ('])
        expect(card.textContent).toContain(part);
    await openTab('assets');
    await vi.waitFor(() => expect(all('.dbg-badge.live').length).toBeGreaterThan(0), { timeout: 5000 });
    expect(all('.dbg-badge.wip').map((b) => b.textContent)).toContain('COMING SOON');
    expect(host.textContent).toContain('CC0 PBR SURFACE SETS');
  });

  test('Library grouping: the libraries stand under their layer headings with counts', async () => {
    await openTab('libraries');
    await vi.waitFor(() => q('[data-testid=dbg-lab]'), { timeout: 5000 });
    const headings = all('.dbg-group-title').map((h) => h.textContent);
    for (const layer of new Set(LOADED_LIBRARIES.map((l) => l.layer))) {
      const count = LOADED_LIBRARIES.filter((l) => l.layer === layer).length;
      expect(headings).toContain(`${layer.toUpperCase()} (${count})`);
    }
  });

  test('Load a zone: a Sector III zone reloads the page with scene=stacks and that tileset', async () => {
    const zone = SECTORS[2]?.zones[0] as string;
    await openTab('tilesets');
    const card = await vi.waitFor(() => {
      const found = all('.dbg-card').find((c) => c.textContent?.includes(`(${zone})`));
      if (!found) throw new Error('no card');
      return found;
    });
    // The navigation is caught and cancelled, so the test page stays.
    const targets: string[] = [];
    const catchIt = (e: Event) => {
      targets.push((e as Event & { destination: { url: string } }).destination.url);
      e.preventDefault();
    };
    const navigation = (window as unknown as { navigation: EventTarget }).navigation;
    navigation.addEventListener('navigate', catchIt);
    try {
      card.querySelector<HTMLButtonElement>('.dbg-jump')?.click();
      await vi.waitFor(() => expect(targets).toHaveLength(1));
    } finally {
      navigation.removeEventListener('navigate', catchIt);
    }
    const query = new URL(targets[0] as string).searchParams;
    expect([query.get('scene'), query.get('tileset')]).toEqual(['stacks', zone]);
  });
});

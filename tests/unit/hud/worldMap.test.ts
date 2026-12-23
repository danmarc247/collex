import { afterEach, describe, expect, test, vi } from 'vitest';
import type { CampaignProgress } from '../../../src/game/contracts/campaignProgress';
import { initialHudState } from '../../../src/game/hud';
import {
  atlasHubAccess,
  atlasZoneAccess,
  buildDeployUrl,
  createWorldMap,
  formatZoneTag,
  hexCss,
  isHubUnlocked,
  isZoneUnlocked,
  sceneForSector,
  sectorDispatch,
} from '../../../src/game/hud/worldMap';
import { SECTORS, TILESETS, type TilesetId } from '../../../src/game/view/level/tilesets';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';

const SECTOR1 = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'];
const progress = (openZones: string[], more: Partial<CampaignProgress> = {}): CampaignProgress => ({
  openZones,
  outpost2Open: false,
  outpost3Open: false,
  currentZone: null,
  ...more,
});

describe('World Sector Atlas — Sectors, Outposts, and Zones census', () => {
  test('contains exactly 5 Sectors, 5 Outpost hubs, and 16 combat Zones', () => {
    expect(SECTORS).toHaveLength(5);
    expect(SECTORS.map((i) => i.sector)).toEqual([1, 2, 3, 4, 5]);

    const outposts = SECTORS.map((i) => i.hub);
    const zones = SECTORS.flatMap((i) => [...i.zones, ...(i.finale ? [i.finale] : [])]);

    expect(outposts).toHaveLength(5);
    expect(new Set(outposts).size).toBe(5);

    expect(zones).toHaveLength(16);
    expect(new Set(zones).size).toBe(16);

    // Outposts and Zones are strictly disjoint and cover all 21 tileset IDs.
    for (const hub of outposts) {
      expect(zones).not.toContain(hub);
    }
    expect(outposts.length + zones.length).toBe(Object.keys(TILESETS).length);

    // Sectors I–IV have 3 zones and no finale; Sector V has 3 zones + 1 finale.
    for (const group of SECTORS) {
      expect(group.zones).toHaveLength(3);
      if (group.sector === 5) {
        expect(group.finale).toBe('wet_room_finale');
      } else {
        expect(group.finale).toBeUndefined();
      }
    }
  });

  test('every Outpost and Zone resolves in TILESETS and every Zone has a named Sector Boss', () => {
    for (const group of SECTORS) {
      const hubSpec = TILESETS[group.hub];
      expect(hubSpec).toBeDefined();
      expect(hubSpec.id).toBe(group.hub);
      expect(hubSpec.label.length).toBeGreaterThan(0);

      const allZones: TilesetId[] = [...group.zones, ...(group.finale ? [group.finale] : [])];
      for (const zid of allZones) {
        const ts = TILESETS[zid];
        const eco = TILESET_ECOLOGIES[zid];
        expect(ts).toBeDefined();
        expect(ts.id).toBe(zid);
        expect(ts.label.length).toBeGreaterThan(0);
        expect(ts.floorMode.length).toBeGreaterThan(0);
        expect(eco).toBeDefined();
        expect(eco?.boss.name.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('World Sector Atlas — deploy URL generation', () => {
  test('maps Sector index to the expected scene id', () => {
    expect(sceneForSector(1)).toBe('tenement');
    expect(sceneForSector(2)).toBe('foundry');
    expect(sceneForSector(3)).toBe('foundry');
    expect(sceneForSector(4)).toBe('foundry');
    expect(sceneForSector(5)).toBe('foundry');
  });

  test('sets scene and tileset from an empty query string', () => {
    const url = buildDeployUrl('', 'tenement', 'corroded_noir');
    expect(url).toBe('?scene=tenement&tileset=corroded_noir');
  });

  test('preserves unrelated query parameters such as seed and forceWebGL', () => {
    const url = buildDeployUrl('?seed=7&forceWebGL=1', 'stacks', 'polarized_prism');
    const params = new URLSearchParams(url);
    expect(params.get('seed')).toBe('7');
    expect(params.get('forceWebGL')).toBe('1');
    expect(params.get('scene')).toBe('stacks');
    expect(params.get('tileset')).toBe('polarized_prism');
  });

  test('replaces existing scene and tileset parameters without duplication', () => {
    const url = buildDeployUrl('?scene=tenement&tileset=corroded_noir&seed=42', 'hub', 'hub_foundry');
    const params = new URLSearchParams(url);
    expect(params.getAll('scene')).toEqual(['hub']);
    expect(params.getAll('tileset')).toEqual(['hub_foundry']);
    expect(params.get('seed')).toBe('42');
  });

  test('generates valid deployment URLs for all 5 Outposts and 16 Zones', () => {
    for (const group of SECTORS) {
      const hubUrl = buildDeployUrl('?seed=7', 'hub', group.hub);
      const hubParams = new URLSearchParams(hubUrl);
      expect(hubParams.get('scene')).toBe('hub');
      expect(hubParams.get('tileset')).toBe(group.hub);
      expect(hubParams.get('seed')).toBe('7');

      const expectedScene = sceneForSector(group.sector);
      const allZones = [...group.zones, ...(group.finale ? [group.finale] : [])];
      for (const zid of allZones) {
        const zoneUrl = buildDeployUrl('?seed=7', expectedScene, zid);
        const zoneParams = new URLSearchParams(zoneUrl);
        expect(zoneParams.get('scene')).toBe(expectedScene);
        expect(zoneParams.get('tileset')).toBe(zid);
        expect(zoneParams.get('seed')).toBe('7');
      }
    }
  });
});

describe('World Sector Atlas — tag and swatch formatting', () => {
  test('formatZoneTag returns FINALE, HIGH-KEY, or NOIR with FINALE taking precedence', () => {
    expect(formatZoneTag(true, false)).toBe('FINALE');
    expect(formatZoneTag(true, true)).toBe('FINALE');
    expect(formatZoneTag(false, true)).toBe('HIGH-KEY');
    expect(formatZoneTag(false, false)).toBe('NOIR');
  });

  test('classifies every Zone in SECTORS with its expected tag', () => {
    const tags = new Map<TilesetId, string>();
    for (const group of SECTORS) {
      const allZones = [...group.zones, ...(group.finale ? [group.finale] : [])];
      for (const zid of allZones) {
        tags.set(zid, formatZoneTag(zid === group.finale, TILESETS[zid].whiteMode));
      }
    }

    expect(tags.get('wet_room_finale')).toBe('FINALE');
    expect(tags.get('white_void')).toBe('HIGH-KEY');
    expect(tags.get('schematic_vellum')).toBe('HIGH-KEY');
    expect(tags.get('corroded_noir')).toBe('NOIR');
    expect(tags.get('polarized_prism')).toBe('NOIR');
  });

  test('hexCss formats 24-bit integer colors as zero-padded 6-digit hex strings', () => {
    expect(hexCss(0x000000)).toBe('#000000');
    expect(hexCss(0x00ff44)).toBe('#00ff44');
    expect(hexCss(0x38f2ff)).toBe('#38f2ff');
    expect(hexCss(0xffffff)).toBe('#ffffff');
  });
});

interface FakeElement {
  tagName: string;
  className: string;
  textContent: string | null;
  hidden: boolean;
  children: FakeElement[];
  parentElement: FakeElement | null;
  attrs: Map<string, string>;
  style: Record<string, string> & {
    getPropertyValue(prop: string): string;
    setProperty(prop: string, value: string): void;
    removeProperty(prop: string): void;
  };
  classList: {
    contains(cls: string): boolean;
    toggle(cls: string, force?: boolean): boolean;
  };
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
  hasAttribute(name: string): boolean;
  removeAttribute(name: string): void;
  append(...nodes: (FakeElement | string)[]): void;
  replaceChildren(...nodes: FakeElement[]): void;
  addEventListener(type: string, fn: () => void): void;
  click(): void;
  focus(): void;
  closest(selector: string): FakeElement | null;
  querySelectorAll(selector: string): FakeElement[];
}

function installFakeDom(): void {
  class StubElement implements FakeElement {
    tagName: string;
    className = '';
    textContent: string | null = null;
    hidden = false;
    children: FakeElement[] = [];
    parentElement: FakeElement | null = null;
    attrs = new Map<string, string>();
    listeners = new Map<string, (() => void)[]>();
    style: FakeElement['style'];
    classList: FakeElement['classList'];

    constructor(tagName: string) {
      this.tagName = tagName.toUpperCase();
      const props = new Map<string, string>();
      this.style = new Proxy(
        {
          getPropertyValue: (p: string) => props.get(p) ?? '',
          setProperty: (p: string, v: string) => {
            props.set(p, v);
          },
          removeProperty: (p: string) => {
            props.delete(p);
          },
        } as FakeElement['style'],
        {
          set(target, prop, value) {
            if (typeof prop === 'string') props.set(prop, String(value));
            Reflect.set(target, prop, value);
            return true;
          },
          get(target, prop) {
            if (typeof prop === 'string' && !(prop in target)) return props.get(prop) ?? '';
            return Reflect.get(target, prop);
          },
        },
      );
      this.classList = {
        contains: (cls: string) => this.className.split(/\s+/).includes(cls),
        toggle: (cls: string, force?: boolean) => {
          const parts = new Set(this.className.split(/\s+/).filter(Boolean));
          const on = force ?? !parts.has(cls);
          if (on) parts.add(cls);
          else parts.delete(cls);
          this.className = [...parts].join(' ');
          return on;
        },
      };
    }

    setAttribute(name: string, value: string): void {
      this.attrs.set(name, value);
    }
    getAttribute(name: string): string | null {
      return this.attrs.get(name) ?? null;
    }
    hasAttribute(name: string): boolean {
      return this.attrs.has(name);
    }
    removeAttribute(name: string): void {
      this.attrs.delete(name);
    }
    contains(node: FakeElement | null): boolean {
      for (let cursor = node; cursor; cursor = cursor.parentElement) {
        if (cursor === this) return true;
      }
      return false;
    }
    append(...nodes: (FakeElement | string)[]): void {
      for (const n of nodes) {
        if (typeof n === 'string') continue;
        n.parentElement = this;
        this.children.push(n);
      }
    }
    replaceChildren(...nodes: FakeElement[]): void {
      this.children = [];
      this.append(...nodes);
    }
    addEventListener(type: string, fn: () => void): void {
      const list = this.listeners.get(type) ?? [];
      list.push(fn);
      this.listeners.set(type, list);
    }
    click(): void {
      for (const fn of this.listeners.get('click') ?? []) fn();
    }
    focus(): void {}
    closest(selector: string): FakeElement | null {
      if (selector === '[hidden]') {
        let cur: FakeElement | null = this;
        while (cur) {
          if (cur.hidden) return cur;
          cur = cur.parentElement;
        }
      }
      return null;
    }
    querySelectorAll(selector: string): FakeElement[] {
      const out: FakeElement[] = [];
      const classMatch = selector.startsWith('.') ? selector.slice(1) : null;
      const visit = (node: FakeElement) => {
        for (const child of node.children) {
          if (classMatch) {
            if (child.classList.contains(classMatch)) out.push(child);
          } else if (selector.includes('button') && child.tagName === 'BUTTON') {
            out.push(child);
          }
          visit(child);
        }
      };
      visit(this);
      return out;
    }
  }

  const body = new StubElement('body');
  vi.stubGlobal('HTMLElement', StubElement);
  vi.stubGlobal('document', {
    activeElement: body,
    body,
    createElement: (tag: string) => new StubElement(tag),
    querySelector: () => null,
  });
}

function installFakeWindow(initialSearch = ''): { location: { search: string } } {
  const win = { location: { search: initialSearch } };
  vi.stubGlobal('window', win);
  return win;
}

describe('World Sector Atlas — deterministic Tracery telemetry dispatches', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('sectorDispatch is deterministic and free of #tag# leaks across all Sectors and node indices', () => {
    for (const group of SECTORS) {
      const nodeCount = 2 + group.zones.length + (group.finale ? 1 : 0);
      for (let idx = 0; idx < nodeCount; idx++) {
        const first = sectorDispatch(group.sector, idx);
        const second = sectorDispatch(group.sector, idx);
        expect(first).toBe(second);
        expect(first.trim().length).toBeGreaterThan(20);
        expect(first).not.toContain('#');
      }
    }
  });

  test('every Sector renders a non-empty deterministic .wm-lore caption and node tooltips with zero #tag# leaks', () => {
    installFakeDom();
    const map = createWorldMap();
    map.setOpen(true);

    const sections = map.dialog.el.querySelectorAll('.wm-sector') as unknown as FakeElement[];
    expect(sections).toHaveLength(SECTORS.length);

    const firstRenderLore: string[] = [];
    const firstRenderTooltips: string[] = [];

    for (const [sectorIdx, section] of sections.entries()) {
      const group = SECTORS[sectorIdx];
      expect(group).toBeDefined();
      if (!group) throw new Error(`Missing sector at index ${sectorIdx}`);
      const loreEls = section.querySelectorAll('.wm-lore');
      expect(loreEls).toHaveLength(1);

      const loreEl = loreEls[0] as FakeElement;
      const caption = loreEl.textContent ?? '';
      const headerTooltip = loreEl.getAttribute('title') ?? '';

      expect(caption.trim().length).toBeGreaterThan(20);
      expect(caption).toBe(sectorDispatch(group.sector, 0));
      expect(headerTooltip).toBe(caption);
      expect(caption).not.toContain('#');
      firstRenderLore.push(caption);

      const nodes = section.querySelectorAll('.wm-node');
      const expectedNodes = 1 + group.zones.length + (group.finale ? 1 : 0);
      expect(nodes).toHaveLength(expectedNodes);
      for (const [nodeIdx, node] of nodes.entries()) {
        const tip = node.getAttribute('title') ?? '';
        expect(tip.trim().length).toBeGreaterThan(20);
        expect(tip).toBe(sectorDispatch(group.sector, nodeIdx + 1));
        expect(tip).not.toContain('#');
        firstRenderTooltips.push(tip);
      }
    }

    // Re-opening regenerates identical deterministic telemetry strings.
    map.setOpen(false);
    map.setOpen(true);
    const secondRenderLore = (map.dialog.el.querySelectorAll('.wm-lore') as unknown as FakeElement[]).map(
      (el) => el.textContent ?? '',
    );
    const secondRenderTooltips = (map.dialog.el.querySelectorAll('.wm-node') as unknown as FakeElement[]).map(
      (el) => el.getAttribute('title') ?? '',
    );
    expect(secondRenderLore).toEqual(firstRenderLore);
    expect(secondRenderTooltips).toEqual(firstRenderTooltips);

    const headerTitle = map.dialog.titleEl.textContent ?? '';
    expect(headerTitle).toContain('THE LEGEND TO COME // SECTOR OVERVIEW');
  });
});

function collectText(el: FakeElement): string {
  const parts: string[] = [];
  if (el.textContent) parts.push(el.textContent);
  for (const child of el.children) {
    parts.push(collectText(child));
  }
  return parts.join(' ');
}

describe('World Sector Atlas — player-facing text', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test.each(['', '?dev=1'])('no internal id reaches the panel (page address "%s")', (search) => {
    installFakeDom();
    installFakeWindow(search);
    const map = createWorldMap();
    const places = [
      { scene: 'hub', depth: 0 },
      { scene: 'hub', depth: 1 },
      { scene: 'tenement', depth: 2 },
    ] as const;
    for (const place of places) {
      map.update({ ...initialHudState(), flow: 'playing', ...place });
      map.setOpen(true);
      const all = map.dialog.el as unknown as FakeElement;
      const texts = [
        collectText(all),
        ...all.querySelectorAll('.wm-node').map((n) => n.getAttribute('title') ?? ''),
        ...all.querySelectorAll('.wm-lore').map((n) => n.getAttribute('title') ?? ''),
      ];
      // Ids are written in snake_case; no text for the player is.
      for (const text of texts) expect(text.match(/[a-z0-9]+_[a-z0-9_]+/gi) ?? [], place.scene).toEqual([]);
    }
  });

  test('names the outposts as the rest of the game does, and each zone with its boss', () => {
    installFakeDom();
    installFakeWindow();
    const map = createWorldMap();
    map.setOpen(true);
    const text = collectText(map.dialog.el as unknown as FakeElement);
    expect(text).toContain('OUTPOST-04 // PROJECTION SANCTUARY');
    expect(text).toContain(`◆ ${TILESET_ECOLOGIES.corroded_noir?.boss.name}`);
  });
});

describe('World Sector Atlas — Campaign Lock states (Owner Decision A1)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('defaults safely with Outpost-04 + corroded_noir unlocked and all other zones/sectors [LOCKED]', () => {
    installFakeDom();
    const win = installFakeWindow('?seed=7');
    const uiSound = vi.fn();
    const command = vi.fn();
    const map = createWorldMap({
      command,
      flow: vi.fn(),
      openStation: vi.fn(),
      toggleInventory: vi.fn(),
      settings: vi.fn(),
      uiSound,
    });
    map.setOpen(true);

    map.update({ ...initialHudState(), campaign: progress(['corroded_noir']) });
    const nodes = map.dialog.el.querySelectorAll('.wm-node') as unknown as FakeElement[];
    const byTileset = new Map(nodes.map((n) => [n.getAttribute('data-tileset') ?? '', n]));

    // Outpost-04 & Zone 1 (corroded_noir) are unlocked by default.
    const outpost04 = byTileset.get('projection_sanctuary');
    const zone1 = byTileset.get('corroded_noir');
    const zone2 = byTileset.get('subdeck_media');
    const zone3 = byTileset.get('cyanotype_vault');
    const outpost2 = byTileset.get('hub_foundry');
    const inst2Zone1 = byTileset.get('sodium_lightbox');
    const finale = byTileset.get('wet_room_finale');

    expect(outpost04?.getAttribute('data-locked')).toBe('false');
    // The player stands there already.
    expect(outpost04?.hasAttribute('disabled')).toBe(true);
    expect(zone1?.getAttribute('data-locked')).toBe('false');
    expect(zone1?.hasAttribute('disabled')).toBe(false);

    // Zone 2, Zone 3, Outpost II–V, and Sectors II–V are locked and display [LOCKED].
    for (const lockedId of [
      'subdeck_media',
      'cyanotype_vault',
      'hub_foundry',
      'sodium_lightbox',
      'ferrofluid_forge',
      'amber_dew',
      'hub_gallery',
      'bloom_gallery',
      'hub_bleach',
      'white_void',
      'hub_collapse',
      'wet_room_finale',
    ]) {
      const node = byTileset.get(lockedId);
      expect(node).toBeDefined();
      expect(node?.getAttribute('data-locked')).toBe('true');
      expect(node?.hasAttribute('disabled')).toBe(true);
      expect(node?.classList.contains('is-locked')).toBe(true);
      expect(collectText(node as FakeElement)).toContain('[LOCKED]');
    }

    // Clicking a locked node must not deploy or change window.location.search.
    zone2?.click();
    zone3?.click();
    outpost2?.click();
    inst2Zone1?.click();
    finale?.click();
    expect(win.location.search).toBe('?seed=7');
    expect(uiSound).toHaveBeenCalledWith('deny');
    expect(uiSound).not.toHaveBeenCalledWith('click');

    // Clicking unlocked Zone 1 deploys with the command of the gate, without a page load.
    zone1?.click();
    expect(uiSound).toHaveBeenCalledWith('click');
    expect(command.mock.calls).toEqual([[{ type: 'deploy_sector1_zone', zoneId: 'corroded_noir' }]]);
    expect(win.location.search).toBe('?seed=7');
    expect(map.isOpen()).toBe(false);
  });

  test('unlocks Zone 2 after Zone 1, Zone 3 after Zone 2, and Outpost II only when it is authorized', () => {
    installFakeDom();
    const win = installFakeWindow('?seed=7');
    const uiSound = vi.fn();
    const command = vi.fn();
    const map = createWorldMap({
      command,
      flow: vi.fn(),
      openStation: vi.fn(),
      toggleInventory: vi.fn(),
      settings: vi.fn(),
      uiSound,
    });
    map.setOpen(true);
    map.update({ ...initialHudState(), campaign: progress(['corroded_noir', 'subdeck_media']) });

    const getNode = (id: string) =>
      (map.dialog.el.querySelectorAll('.wm-node') as unknown as FakeElement[]).find(
        (n) => n.getAttribute('data-tileset') === id,
      );

    // Zone 2 unlocked, Zone 3 + Outpost II still locked.
    expect(getNode('subdeck_media')?.getAttribute('data-locked')).toBe('false');
    expect(getNode('cyanotype_vault')?.getAttribute('data-locked')).toBe('true');
    expect(getNode('hub_foundry')?.getAttribute('data-locked')).toBe('true');

    // Clearing Zone 2 unlocks Zone 3, while Outpost II remains locked until authorized.
    map.update({ ...initialHudState(), campaign: progress(SECTOR1) });
    expect(getNode('cyanotype_vault')?.getAttribute('data-locked')).toBe('false');
    expect(getNode('hub_foundry')?.getAttribute('data-locked')).toBe('true');
    expect(getNode('sodium_lightbox')?.getAttribute('data-locked')).toBe('true');

    // Authorizing Outpost II unlocks Outpost II + Sector II Zone 1 while keeping III–V locked.
    map.update({
      ...initialHudState(),
      campaign: progress([...SECTOR1, 'sodium_lightbox'], { outpost2Open: true }),
    });
    expect(getNode('hub_foundry')?.getAttribute('data-locked')).toBe('false');
    expect(getNode('sodium_lightbox')?.getAttribute('data-locked')).toBe('false');
    expect(getNode('ferrofluid_forge')?.getAttribute('data-locked')).toBe('true');
    expect(getNode('hub_gallery')?.getAttribute('data-locked')).toBe('true');
    expect(getNode('hub_bleach')?.getAttribute('data-locked')).toBe('true');
    expect(getNode('hub_collapse')?.getAttribute('data-locked')).toBe('true');

    getNode('hub_foundry')?.click();
    expect(command.mock.calls).toEqual([[{ type: 'travel_hub', hubId: 'hub_foundry' }]]);
    expect(win.location.search).toBe('?seed=7');
  });

  test('offers each zone from its own outpost only, and says where to go otherwise', () => {
    const outpost1 = {
      scene: 'hub',
      depth: 0,
      campaign: progress(['corroded_noir', 'subdeck_media']),
    } as const;
    expect(atlasZoneAccess('subdeck_media', outpost1).command).toEqual({
      type: 'deploy_sector1_zone',
      zoneId: 'subdeck_media',
    });
    expect(atlasZoneAccess('cyanotype_vault', outpost1).locked).toBe(true);
    expect(atlasZoneAccess('sodium_lightbox', outpost1).locked).toBe(true);
    expect(atlasHubAccess('hub_foundry', outpost1).locked).toBe(true);

    const open = { ...outpost1, campaign: progress([...SECTOR1, 'sodium_lightbox'], { outpost2Open: true }) };
    expect(atlasHubAccess('hub_foundry', open).command).toEqual({ type: 'travel_hub', hubId: 'hub_foundry' });
    expect(atlasZoneAccess('sodium_lightbox', open).note).toBe('Deploy at Outpost II');
    expect(atlasZoneAccess('sodium_lightbox', { ...open, depth: 1 }).command).toEqual({
      type: 'deploy_sector2_zone',
      zoneId: 'sodium_lightbox',
    });

    const fighting = {
      scene: 'tenement',
      depth: 0,
      campaign: progress(['corroded_noir', 'subdeck_media'], { currentZone: 'corroded_noir' }),
    } as const;
    expect(atlasZoneAccess('corroded_noir', fighting)).toEqual({
      locked: false,
      command: null,
      note: 'You are here',
    });
    expect(atlasZoneAccess('subdeck_media', fighting).note).toBe('Deploy at Outpost-04');
    expect(atlasHubAccess('projection_sanctuary', fighting).command).toBeNull();
    expect(atlasHubAccess('hub_bleach', open).locked).toBe(true);
  });

  test('preserves ?dev=1 override so all 5 Outposts and 16 Zones are unlocked for dev inspection', () => {
    installFakeDom();
    const win = installFakeWindow('?seed=7&dev=1');
    const map = createWorldMap();
    map.setOpen(true);

    const nodes = map.dialog.el.querySelectorAll('.wm-node') as unknown as FakeElement[];
    expect(nodes).toHaveLength(21);
    for (const node of nodes) {
      expect(node.getAttribute('data-locked')).toBe('false');
      expect(node.hasAttribute('disabled')).toBe(false);
      expect(collectText(node)).not.toContain('[LOCKED]');
    }

    const finale = nodes.find((n) => n.getAttribute('data-tileset') === 'wet_room_finale');
    finale?.click();
    const params = new URLSearchParams(win.location.search);
    expect(params.get('scene')).toBe('foundry');
    expect(params.get('tileset')).toBe('wet_room_finale');
    expect(params.get('dev')).toBe('1');
  });

  test('pure lock helpers evaluate sector and zone progression deterministically', () => {
    const inst1Zones: TilesetId[] = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'];
    expect(isHubUnlocked(1)).toBe(true);
    expect(isHubUnlocked(2)).toBe(false);
    expect(isHubUnlocked(2, { outpost2Authorized: true })).toBe(true);
    expect(isHubUnlocked(3, { outpost2Authorized: true })).toBe(false);
    expect(isHubUnlocked(5, {}, true)).toBe(true);

    expect(isZoneUnlocked(1, 0, inst1Zones)).toBe(true);
    expect(isZoneUnlocked(1, 1, inst1Zones)).toBe(false);
    expect(isZoneUnlocked(1, 1, inst1Zones, { clearedZones: ['corroded_noir'] })).toBe(true);
    expect(isZoneUnlocked(1, 2, inst1Zones, { clearedZones: ['corroded_noir'] })).toBe(false);
    expect(isZoneUnlocked(1, 2, inst1Zones, { clearedZones: ['corroded_noir', 'subdeck_media'] })).toBe(true);
  });
});

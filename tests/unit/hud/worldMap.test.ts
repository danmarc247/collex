import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  buildDeployUrl,
  createWorldMap,
  formatZoneTag,
  hexCss,
  sceneForInstallment,
  sectorDispatch,
} from '../../../src/game/hud/worldMap';
import { INSTALLMENTS, TILESETS, type TilesetId } from '../../../src/game/view/level/tilesets';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';

describe('World Sector Atlas — Installments, Outposts, and Zones census', () => {
  test('contains exactly 5 Installments, 5 Outpost hubs, and 16 combat Zones', () => {
    expect(INSTALLMENTS).toHaveLength(5);
    expect(INSTALLMENTS.map((i) => i.installment)).toEqual([1, 2, 3, 4, 5]);

    const outposts = INSTALLMENTS.map((i) => i.hub);
    const zones = INSTALLMENTS.flatMap((i) => [...i.zones, ...(i.finale ? [i.finale] : [])]);

    expect(outposts).toHaveLength(5);
    expect(new Set(outposts).size).toBe(5);

    expect(zones).toHaveLength(16);
    expect(new Set(zones).size).toBe(16);

    // Outposts and Zones are strictly disjoint and cover all 21 tileset IDs.
    for (const hub of outposts) {
      expect(zones).not.toContain(hub);
    }
    expect(outposts.length + zones.length).toBe(Object.keys(TILESETS).length);

    // Installments I–IV have 3 zones and no finale; Installment V has 3 zones + 1 finale.
    for (const inst of INSTALLMENTS) {
      expect(inst.zones).toHaveLength(3);
      if (inst.installment === 5) {
        expect(inst.finale).toBe('wet_room_finale');
      } else {
        expect(inst.finale).toBeUndefined();
      }
    }
  });

  test('every Outpost and Zone resolves in TILESETS and every Zone has a named Sector Boss', () => {
    for (const inst of INSTALLMENTS) {
      const hubSpec = TILESETS[inst.hub];
      expect(hubSpec).toBeDefined();
      expect(hubSpec.id).toBe(inst.hub);
      expect(hubSpec.label.length).toBeGreaterThan(0);

      const allZones: TilesetId[] = [...inst.zones, ...(inst.finale ? [inst.finale] : [])];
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
  test('maps Installment index to the expected scene id', () => {
    expect(sceneForInstallment(1)).toBe('tenement');
    expect(sceneForInstallment(2)).toBe('foundry');
    expect(sceneForInstallment(3)).toBe('stacks');
    expect(sceneForInstallment(4)).toBe('stacks');
    expect(sceneForInstallment(5)).toBe('stacks');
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
    for (const inst of INSTALLMENTS) {
      const hubUrl = buildDeployUrl('?seed=7', 'hub', inst.hub);
      const hubParams = new URLSearchParams(hubUrl);
      expect(hubParams.get('scene')).toBe('hub');
      expect(hubParams.get('tileset')).toBe(inst.hub);
      expect(hubParams.get('seed')).toBe('7');

      const expectedScene = sceneForInstallment(inst.installment);
      const allZones = [...inst.zones, ...(inst.finale ? [inst.finale] : [])];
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

  test('classifies every Zone in INSTALLMENTS with its expected tag', () => {
    const tags = new Map<TilesetId, string>();
    for (const inst of INSTALLMENTS) {
      const allZones = [...inst.zones, ...(inst.finale ? [inst.finale] : [])];
      for (const zid of allZones) {
        tags.set(zid, formatZoneTag(zid === inst.finale, TILESETS[zid].whiteMode));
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
  addEventListener(): void;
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
    addEventListener(): void {}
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

describe('World Sector Atlas — deterministic Tracery telemetry dispatches', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('sectorDispatch is deterministic and free of #tag# leaks across all Installments and node indices', () => {
    for (const inst of INSTALLMENTS) {
      const nodeCount = 2 + inst.zones.length + (inst.finale ? 1 : 0);
      for (let idx = 0; idx < nodeCount; idx++) {
        const first = sectorDispatch(inst.installment, idx);
        const second = sectorDispatch(inst.installment, idx);
        expect(first).toBe(second);
        expect(first.trim().length).toBeGreaterThan(20);
        expect(first).not.toContain('#');
      }
    }
  });

  test('every Installment renders a non-empty deterministic .wm-lore caption and node tooltips with zero #tag# leaks', () => {
    installFakeDom();
    const map = createWorldMap();
    map.setOpen(true);

    const sections = map.dialog.el.querySelectorAll('.wm-installment') as unknown as FakeElement[];
    expect(sections).toHaveLength(INSTALLMENTS.length);

    const firstRenderLore: string[] = [];
    const firstRenderTooltips: string[] = [];

    for (const [instIdx, section] of sections.entries()) {
      const inst = INSTALLMENTS[instIdx];
      expect(inst).toBeDefined();
      if (!inst) throw new Error(`Missing installment at index ${instIdx}`);
      const loreEls = section.querySelectorAll('.wm-lore');
      expect(loreEls).toHaveLength(1);

      const loreEl = loreEls[0] as FakeElement;
      const caption = loreEl.textContent ?? '';
      const headerTooltip = loreEl.getAttribute('title') ?? '';

      expect(caption.trim().length).toBeGreaterThan(20);
      expect(caption).toBe(sectorDispatch(inst.installment, 0));
      expect(headerTooltip).toBe(caption);
      expect(caption).not.toContain('#');
      firstRenderLore.push(caption);

      const nodes = section.querySelectorAll('.wm-node');
      const expectedNodes = 1 + inst.zones.length + (inst.finale ? 1 : 0);
      expect(nodes).toHaveLength(expectedNodes);
      for (const [nodeIdx, node] of nodes.entries()) {
        const tip = node.getAttribute('title') ?? '';
        expect(tip.trim().length).toBeGreaterThan(20);
        expect(tip).toBe(sectorDispatch(inst.installment, nodeIdx + 1));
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

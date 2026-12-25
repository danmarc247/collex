/**
 * Anti-AI Craft Upgrades (#1, #3, #4, #5) regression suite:
 * - #1: Kill symmetrical `LABEL // [ADJECTIVE] SANCTUARY` double-slash formula in `.place`.
 * - #3: Distinct instanced hub fixtures/poles in Outposts II–V with 0 extra draw calls and 0 golden regressions.
 * - #4: >= 7:1 WCAG AAA contrast on Outpost IV white-mode header & nameplates + human/telemetry font separation.
 * - #5: Per-sector distinct station signage & prompts across Outposts I–V with zero forbidden film words.
 */
import { readFileSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { stationGreeting, stationName, stationTitle } from '../../../src/game/contracts/strings';
import { type CurrenciesViewInput, createPlace, isLightGroundPlace } from '../../../src/game/hud/currencies';
import { createHubNameplates } from '../../../src/game/hud/hubLabels';
import { initialHudState } from '../../../src/game/hud/initialState';
import { placeText, stationPrompt } from '../../../src/game/hudSync/place';
import { createFixtures, resolveHubFixtureVariant } from '../../../src/game/view/level/lights/fixturesView';
import { TILESET_META } from '../../../src/shared/tilesets';
import type { LevelLight, StationKind } from '../../../src/sim/level';
import type { Sim } from '../../../src/sim/world/sim';

const FILM_WORDS =
  /\b(greenroom|soundstage|backstage|directors?|movies?|films?|cinemas?|clapper\w*|slates?|reels?|audiences?|scenes?|stages?|staged|actors?|actress(es)?|performers?|on-camera|off-camera|camera crew|script(s|ed)?|unscripted|rehears\w*|stunts?|understud\w*|stand-?ins?|gaffers?|casting|auditions?|props?|dubbing|studios?|footage|screenplay|premiere|encore|sequel|episodes?|seasons?|best boy|call sheet|cue cards?|(new|second) take|take \d+)\b/i;

function relLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const r = toLinear(Number.parseInt(clean.slice(0, 2), 16) / 255);
  const g = toLinear(Number.parseInt(clean.slice(2, 4), 16) / 255);
  const b = toLinear(Number.parseInt(clean.slice(4, 6), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const la = relLuminance(hexA);
  const lb = relLuminance(hexB);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

class StubClassList {
  private readonly set = new Set<string>();
  add(cls: string): void {
    this.set.add(cls);
  }
  remove(cls: string): void {
    this.set.delete(cls);
  }
  contains(cls: string): boolean {
    return this.set.has(cls);
  }
  toggle(cls: string, force?: boolean): boolean {
    const on = force ?? !this.set.has(cls);
    if (on) this.set.add(cls);
    else this.set.delete(cls);
    return on;
  }
}

class StubEl {
  tagName: string;
  classList = new StubClassList();
  hidden = false;
  offsetWidth = 100;
  offsetHeight = 24;
  clientWidth = 1280;
  children: StubEl[] = [];
  private _text = '';
  private readonly attrs = new Map<string, string>();
  private readonly styles = new Map<string, string>();

  style = {
    getPropertyValue: (k: string) => this.styles.get(k) ?? '',
    setProperty: (k: string, v: string) => {
      this.styles.set(k, v);
    },
    removeProperty: (k: string) => {
      this.styles.delete(k);
    },
  };

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  get textContent(): string {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }

  set textContent(value: string) {
    this.children = [];
    this._text = String(value ?? '');
  }

  set className(value: string) {
    this.attrs.set('class', value);
    this.classList = new StubClassList();
    for (const cls of value.split(/\s+/).filter(Boolean)) this.classList.add(cls);
  }

  get className(): string {
    return this.attrs.get('class') ?? '';
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
    if (name === 'hidden') this.hidden = true;
    if (name === 'class') this.className = value;
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
    if (name === 'hidden') this.hidden = false;
  }

  append(...nodes: (StubEl | string)[]): void {
    for (const node of nodes) {
      if (typeof node === 'string') this._text += node;
      else this.children.push(node);
    }
  }

  getBoundingClientRect() {
    return { left: 0, top: 0, right: 1280, bottom: 720, width: 1280, height: 720 };
  }

  querySelector(selector: string): StubEl | null {
    const cls = selector.startsWith('.') ? selector.slice(1) : null;
    const walk = (node: StubEl): StubEl | null => {
      for (const child of node.children) {
        if (cls && child.classList.contains(cls)) return child;
        const hit = walk(child);
        if (hit) return hit;
      }
      return null;
    };
    return walk(this);
  }
}

function installStubDom() {
  vi.stubGlobal('document', {
    createElement: (tag: string) => new StubEl(tag),
  });
  vi.stubGlobal('window', {
    location: { search: '?test=1' },
    matchMedia: () => ({ matches: true }),
    addEventListener: () => {},
    removeEventListener: () => {},
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Upgrade #1 — Kill symmetrical LABEL // [ADJECTIVE] SANCTUARY formula', () => {
  test('hub display banners use lived-in sector-native names without repetitive SANCTUARY clones', () => {
    const hubs = [
      { depth: 0, tilesetId: 'projection_sanctuary', prefix: 'OUTPOST-04' },
      { depth: 1, tilesetId: 'hub_foundry', prefix: 'OUTPOST II' },
      { depth: 2, tilesetId: 'hub_gallery', prefix: 'OUTPOST III' },
      { depth: 3, tilesetId: 'hub_bleach', prefix: 'OUTPOST IV' },
      { depth: 4, tilesetId: 'hub_collapse', prefix: 'OUTPOST V' },
    ] as const;

    const names = hubs.map((h) => {
      const sim = { level: { tilesetId: h.tilesetId }, prologue: null } as unknown as Sim;
      const run = { scene: 'hub' as const, depth: h.depth } as Parameters<typeof placeText>[1];
      const text = placeText(sim, run);
      expect(text.startsWith(`${h.prefix} // `)).toBe(true);
      expect(text).not.toMatch(/SANCTUARY/i);
      expect(FILM_WORDS.test(text)).toBe(false);
      return text;
    });
    expect(new Set(names).size).toBe(5);
  });

  test('createPlace renders kicker and title in separate typographic spans with visually hidden separator', () => {
    installStubDom();
    const place = createPlace();
    const el = place.el as unknown as StubEl;
    const base: CurrenciesViewInput = {
      currencies: { scrip: 0, tape: 0, redactions: 0 },
      stims: 0,
      scene: 'hub',
      place: 'OUTPOST IV // WHITE ANNEX',
      depth: 3,
      streak: 0,
    };

    place.update(base);
    const nameEl = el.querySelector('.place-name');
    const kickerEl = el.querySelector('.place-kicker');
    const sepEl = el.querySelector('.place-sep');
    const titleEl = el.querySelector('.place-title');
    expect(nameEl?.textContent).toBe('OUTPOST IV // WHITE ANNEX');
    expect(kickerEl?.textContent).toBe('OUTPOST IV');
    expect(kickerEl?.hidden).toBe(false);
    expect(sepEl?.getAttribute('aria-hidden')).toBe('true');
    expect(titleEl?.textContent).toBe('WHITE ANNEX');
    expect(el.getAttribute('data-has-kicker')).toBe('true');
    expect(el.getAttribute('data-light-ground')).toBe('true');

    // Unsplit combat zone hides kicker and clears light-ground on dark zones.
    place.update({ ...base, scene: 'tenement', place: 'CORRODED NOIR', depth: 1 });
    expect(nameEl?.textContent).toBe('CORRODED NOIR');
    expect(kickerEl?.hidden).toBe(true);
    expect(titleEl?.textContent).toBe('CORRODED NOIR');
    expect(el.getAttribute('data-has-kicker')).toBeNull();
    expect(el.getAttribute('data-light-ground')).toBeNull();
  });

  test('dock.css visually hides .place-sep so literal double-slash never appears on screen', () => {
    const dockCss = readFileSync('src/game/hud/styles/dock.css', 'utf8');
    expect(dockCss).toMatch(/\.place-sep\s*\{[^}]*display\s*:\s*none\s*;/);
  });
});

describe('Upgrade #5 — Per-sector distinct station signage', () => {
  const activeKinds: readonly StationKind[] = [
    'merchant',
    'gaffer',
    'supervisor',
    'vending',
    'proptable',
    'dubbing',
    'gate',
  ];

  test('Outpost I preserves pinned canonical titles while Outposts II–V have distinct sector-native signage', () => {
    expect(stationTitle('merchant', 0)).toBe('QUARTERMASTER-09 // SUPPLY');
    expect(stationName('vending', 0)).toBe('FABRICATOR');

    for (const kind of activeKinds) {
      const namesByDepth = [0, 1, 2, 3, 4].map((d) => stationName(kind, d));
      expect(new Set(namesByDepth).size, `${kind} should differ across all 5 outposts`).toBe(5);
      for (const depth of [1, 2, 3, 4]) {
        const title = stationTitle(kind, depth);
        const greeting = stationGreeting(kind, depth);
        expect(title.length).toBeGreaterThan(3);
        expect(greeting.length).toBeGreaterThan(8);
        expect(title).not.toContain('QUARTERMASTER-09');
        expect(title).not.toContain('FABRICATOR //');
        expect(FILM_WORDS.test(title), `film word in depth ${depth} ${kind} title: ${title}`).toBe(false);
        expect(FILM_WORDS.test(greeting), `film word in depth ${depth} ${kind} greeting: ${greeting}`).toBe(
          false,
        );
      }
    }
  });

  test('interact prompts in Outposts III–V reflect sector-native station signage', () => {
    for (const depth of [2, 3, 4]) {
      const p = stationPrompt(
        { scene: 'hub', depth, nearStation: 'merchant', exitOpen: true } as Parameters<
          typeof stationPrompt
        >[0],
        { x: 0, z: 0 },
      );
      expect(p?.text).toContain(stationName('merchant', depth));
      expect(p?.text).not.toContain('QUARTERMASTER-09');
    }
  });
});

describe('Upgrade #4 — High-contrast white-mode header & human/telemetry typography', () => {
  test('isLightGroundPlace identifies all 4 whiteMode biomes and rejects dark biomes', () => {
    for (const meta of Object.values(TILESET_META)) {
      const isHub4 = meta.id === 'hub_bleach';
      const got = isLightGroundPlace({
        scene: isHub4 ? 'hub' : 'foundry',
        depth: isHub4 ? 3 : 1,
        place: meta.label,
      });
      expect(got, meta.id).toBe(meta.whiteMode);
    }
    expect(isLightGroundPlace({ scene: 'hub', depth: 3, place: 'OUTPOST IV // WHITE ANNEX' })).toBe(true);
    expect(isLightGroundPlace({ scene: 'hub', depth: 0, place: 'OUTPOST-04 // SUB-DECK ROTUNDA' })).toBe(
      false,
    );
  });

  test('hub nameplates mark data-light-ground="true" in Outpost IV white mode', () => {
    installStubDom();
    const plates = createHubNameplates();
    const el = plates.el as unknown as StubEl;
    plates.update({
      ...initialHudState(),
      flow: 'playing',
      scene: 'hub',
      depth: 3,
      place: 'OUTPOST IV // WHITE ANNEX',
      hubLabels: [],
    });
    expect(el.getAttribute('data-light-ground')).toBe('true');

    plates.update({
      ...initialHudState(),
      flow: 'playing',
      scene: 'hub',
      depth: 0,
      place: 'OUTPOST-04 // SUB-DECK ROTUNDA',
      hubLabels: [],
    });
    expect(el.getAttribute('data-light-ground')).toBeNull();
    plates.dispose();
  });

  test('white-mode .place header achieves >= 7:1 WCAG AAA contrast and avoids backdrop-filter', () => {
    const dockCss = readFileSync('src/game/hud/styles/dock.css', 'utf8');
    const hubCss = readFileSync('src/game/hud/hubLabels.css', 'utf8');
    const convCss = readFileSync('src/game/hud/styles/conversation.css', 'utf8');
    const telemetryCss = readFileSync('src/game/hud/styles/telemetry.css', 'utf8');

    // No backdrop-filter on .place or .hub-nameplate.
    expect(dockCss).not.toMatch(/backdrop-filter\s*:\s*(?!none)/i);
    expect(hubCss).not.toMatch(/backdrop-filter\s*:\s*(?!none)/i);

    // Chamfered industrial clip-path on .place and .hub-nameplate.
    expect(dockCss).toMatch(/\.place\s*\{[^}]*clip-path\s*:\s*polygon\(/);
    expect(hubCss).toMatch(/\.hub-nameplate\s*\{[^}]*clip-path\s*:\s*polygon\(/);

    // Parse white-mode background and ink colors (hex or var(--ui-*)) from dock.css + skinTokens.css and verify >= 7:1 contrast.
    const skinCss = readFileSync('src/game/hud/skinTokens.css', 'utf8');
    const resolveColor = (raw: string | undefined): string | undefined => {
      if (!raw) return undefined;
      if (raw.startsWith('#')) return raw;
      const varName = /var\((--[\w-]+)\)/.exec(raw)?.[1];
      if (!varName) return undefined;
      return new RegExp(`${varName}\\s*:\\s*(#[0-9a-fA-F]{6})`).exec(skinCss)?.[1];
    };
    const plateBg = resolveColor(
      /\[data-light-ground="true"\]\s+\.place-name\s*\{[^}]*background\s*:\s*([^;]+)/
        .exec(dockCss)?.[1]
        ?.trim(),
    );
    const titleInk = resolveColor(
      /\[data-light-ground="true"\]\s+\.place-name\s*\{[^}]*(?<![\w-])color\s*:\s*([^;]+)/
        .exec(dockCss)?.[1]
        ?.trim(),
    );
    const kickerInk = resolveColor(
      /\[data-light-ground="true"\]\s+\.place-kicker\s*\{[^}]*(?<![\w-])color\s*:\s*([^;]+)/
        .exec(dockCss)?.[1]
        ?.trim(),
    );
    const depthInk = resolveColor(
      /\[data-light-ground="true"\]\s+\.place-depth\s*\{[^}]*(?<![\w-])color\s*:\s*([^;]+)/
        .exec(dockCss)?.[1]
        ?.trim(),
    );
    expect(plateBg).toBeDefined();
    expect(titleInk).toBeDefined();
    expect(kickerInk).toBeDefined();
    expect(depthInk).toBeDefined();
    if (plateBg && titleInk && kickerInk && depthInk) {
      expect(contrastRatio(titleInk, plateBg)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(kickerInk, plateBg)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(depthInk, plateBg)).toBeGreaterThanOrEqual(7);
      // Plate itself contrasts sharply against the #f0f0f3 Outpost IV alabaster floor.
      expect(contrastRatio('#f0f0f3', plateBg)).toBeGreaterThanOrEqual(7);
    }

    // Typographic hierarchy: human names use --font-display; machine telemetry uses --font-mono.
    expect(hubCss).toMatch(/\.hub-nameplate\s*\{[^}]*font-family\s*:\s*var\(--font-display\)/);
    expect(hubCss).toMatch(
      /\.hub-nameplate\[data-role="station"\]\s*\{[^}]*font-family\s*:\s*var\(--font-mono\)/,
    );
    expect(convCss).toMatch(/\.story-speaker\s*\{[^}]*font-family\s*:\s*var\(--font-display\)/);
    expect(telemetryCss).toMatch(
      /\.hud\s+\.cur-val,\s*\.hud\s+\.streak-num\s*\{[^}]*font-family\s*:\s*var\(--font-mono\)/,
    );
  });
});

describe('Upgrade #3 — Distinct per-sector instanced hub fixtures with 0 golden regressions', () => {
  test('all 5 golden scenes resolve to null variant (bit-identical to baseline)', () => {
    expect(resolveHubFixtureVariant({ theme: 'reference', depth: 0 })).toBeNull();
    expect(
      resolveHubFixtureVariant({ theme: 'hub', depth: 0, tilesetId: 'projection_sanctuary' }),
    ).toBeNull();
    expect(resolveHubFixtureVariant({ theme: 'tenement', depth: 1 })).toBeNull();
    expect(resolveHubFixtureVariant({ theme: 'foundry', depth: 1 })).toBeNull();
    expect(resolveHubFixtureVariant({ theme: 'stacks', depth: 1 })).toBeNull();
    expect(resolveHubFixtureVariant({})).toBeNull();
  });

  test('Outposts II–V resolve distinct fixture variants with 0 extra draw calls and distinct silhouettes', () => {
    expect(resolveHubFixtureVariant({ theme: 'hub', depth: 1, tilesetId: 'hub_foundry' })).toBe('foundry');
    expect(resolveHubFixtureVariant({ theme: 'hub', depth: 2, tilesetId: 'hub_gallery' })).toBe('gallery');
    expect(resolveHubFixtureVariant({ theme: 'hub', depth: 3, tilesetId: 'hub_bleach' })).toBe('bleach');
    expect(resolveHubFixtureVariant({ theme: 'hub', depth: 4, tilesetId: 'hub_collapse' })).toBe('collapse');

    const lights: LevelLight[] = [
      {
        kind: 'flood',
        x: 8,
        y: 4,
        z: 16,
        color: 0xffffff,
        intensity: 1,
        radius: 10,
        flicker: 'steady',
        rot: 0,
      },
      {
        kind: 'sodium',
        x: 16,
        y: 4,
        z: 16,
        color: 0xffb347,
        intensity: 1,
        radius: 10,
        flicker: 'steady',
        rot: 1,
      },
    ];
    const fixtureMat = new THREE.MeshBasicNodeMaterial();
    const poleMat = new THREE.MeshStandardNodeMaterial({ color: 0x1c1f23, roughness: 0.55, metalness: 0.6 });

    const base = createFixtures(
      { theme: 'hub', depth: 0, tilesetId: 'projection_sanctuary', lights },
      fixtureMat,
      poleMat,
    );
    const out2 = createFixtures(
      { theme: 'hub', depth: 1, tilesetId: 'hub_foundry', lights },
      fixtureMat,
      poleMat,
    );
    const out4 = createFixtures(
      { theme: 'hub', depth: 3, tilesetId: 'hub_bleach', lights },
      fixtureMat,
      poleMat,
    );
    const out5 = createFixtures(
      { theme: 'hub', depth: 4, tilesetId: 'hub_collapse', lights },
      fixtureMat,
      poleMat,
    );

    try {
      // Zero extra draw calls: exact same InstancedMesh batch count as baseline.
      expect(out2.meshes.length).toBe(base.meshes.length);
      expect(out4.meshes.length).toBe(base.meshes.length);
      expect(out5.meshes.length).toBe(base.meshes.length);

      const poleOf = (view: ReturnType<typeof createFixtures>) =>
        view.meshes.find((m) => m.name === 'fixture-poles') as THREE.InstancedMesh;
      const floodOf = (view: ReturnType<typeof createFixtures>) =>
        view.meshes.find((m) => m.name === 'fixture-flood') as THREE.InstancedMesh;

      // Baseline uses the passed-in poleMat unchanged.
      expect(poleOf(base).material).toBe(poleMat);

      // Outposts II, IV, V break the thin-cylinder repetition with multi-part architectural geometries.
      const basePoleVerts = poleOf(base).geometry.getAttribute('position').count;
      const p2Verts = poleOf(out2).geometry.getAttribute('position').count;
      const p4Verts = poleOf(out4).geometry.getAttribute('position').count;
      const p5Verts = poleOf(out5).geometry.getAttribute('position').count;
      expect(p2Verts).not.toBe(basePoleVerts);
      expect(p4Verts).not.toBe(basePoleVerts);
      expect(p5Verts).not.toBe(basePoleVerts);
      expect(new Set([basePoleVerts, p2Verts, p4Verts, p5Verts]).size).toBe(4);

      // Outpost IV White Annex pole uses a pale brushed architectural finish, not black.
      const mat4 = poleOf(out4).material as THREE.MeshStandardNodeMaterial;
      expect(mat4).not.toBe(poleMat);
      expect(mat4.color.r).toBeGreaterThan(0.5);
      expect(mat4.color.g).toBeGreaterThan(0.5);
      expect(mat4.color.b).toBeGreaterThan(0.5);

      // Floodlight heads differ in Outpost IV / V vs baseline.
      expect(floodOf(out4).geometry.getAttribute('position').count).not.toBe(
        floodOf(base).geometry.getAttribute('position').count,
      );
      expect(floodOf(out5).geometry.getAttribute('position').count).not.toBe(
        floodOf(base).geometry.getAttribute('position').count,
      );
    } finally {
      base.dispose();
      out2.dispose();
      out4.dispose();
      out5.dispose();
      fixtureMat.dispose();
      poleMat.dispose();
    }
  });
});

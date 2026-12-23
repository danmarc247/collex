import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const idbStore = new Map<string, unknown>();

vi.mock('idb-keyval', () => ({
  get: vi.fn(async (key: string) => idbStore.get(key)),
  set: vi.fn(async (key: string, value: unknown) => {
    idbStore.set(key, value);
  }),
}));

import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { loadSettings, storeSettings } from '../../../src/game/storage';
import { WorldTextLayer, type WorldTextStyle } from '../../../src/game/view/fx/worldText';
import { createSim, destroySim } from '../../../src/sim/create';
import { TIER_COLORS, TIER_NAMES } from '../../../src/sim/items/tuning';
import { enterFinale, finaleRuntime } from '../../../src/sim/systems/finaleRuntime';

interface DrawRecord {
  text: string;
  fillStyle: string;
  strokeStyle: string;
  pillFills: Array<{ style: string; x: number; y: number; w: number; h: number }>;
  pillStrokes: Array<{ style: string; lineWidth: number }>;
}

interface MockCanvasEnv {
  canvasesCreated: number;
  records: DrawRecord[];
}

function installMockCanvasDocument(): MockCanvasEnv {
  const env: MockCanvasEnv = { canvasesCreated: 0, records: [] };

  vi.stubGlobal('document', {
    createElement(tag: string) {
      if (tag !== 'canvas') return {};
      env.canvasesCreated += 1;

      let current: DrawRecord | null = null;
      const ctx = {
        font: '',
        textAlign: 'center',
        textBaseline: 'middle',
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        lineJoin: 'miter',
        clearRect() {
          current = { text: '', fillStyle: '', strokeStyle: '', pillFills: [], pillStrokes: [] };
          env.records.push(current);
        },
        getImageData() {
          return { data: new Uint8ClampedArray([env.records.length]) };
        },
        measureText(text: string) {
          return { width: text.length * 16 };
        },
        fillRect(x: number, y: number, w: number, h: number) {
          current?.pillFills.push({ style: String(ctx.fillStyle), x, y, w, h });
        },
        strokeRect() {
          current?.pillStrokes.push({ style: String(ctx.strokeStyle), lineWidth: ctx.lineWidth });
        },
        strokeText(text: string) {
          if (current) {
            current.text = text;
            current.strokeStyle = String(ctx.strokeStyle);
          }
        },
        fillText(text: string) {
          if (current) {
            current.text = text;
            current.fillStyle = String(ctx.fillStyle);
          }
        },
      };

      return {
        width: 0,
        height: 0,
        getContext: () => ctx,
      };
    },
  });

  return env;
}

describe('WorldTextLayer', () => {
  let env: MockCanvasEnv;

  beforeEach(() => {
    env = installMockCanvasDocument();
    idbStore.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('shares one raster canvas across the fixed texture layers at each quality tier', () => {
    for (const maxSlots of [18, 36]) {
      const before = env.canvasesCreated;
      const layer = new WorldTextLayer(maxSlots);
      expect(layer.group.name).toBe('world-text-3d');
      expect(layer.labels).toHaveLength(maxSlots);
      expect(env.canvasesCreated - before).toBe(1);

      expect(layer.group.children).toHaveLength(1);
      for (const child of layer.group.children) {
        expect(child).toBeInstanceOf(THREE.Sprite);
        expect(child.visible).toBe(false);
        expect(child.renderOrder).toBe(25);
      }

      const createdAfterInit = env.canvasesCreated;
      for (let i = 0; i < 40; i++) {
        layer.spawn(`${i + 1}`, i, 1, 0, 'hit', 1.0, 0.5);
      }
      expect(env.canvasesCreated).toBe(createdAfterInit);
      expect(layer.labels).toHaveLength(maxSlots);
      layer.dispose();
    }
  });

  test('identical hits rasterize once and survive independent movement, expiry and recycling', () => {
    const layer = new WorldTextLayer(3);
    layer.spawn('42', -1, 1, 0, 'hit', 0, 0.5);
    layer.spawn('42', 1, 1, 0, 'hit', 0.2, 0.5);
    layer.spawn('42', 0, 1, 0, 'hurt', 0.2, 0.5);
    expect(env.records).toHaveLength(2);
    expect(layer.labels[0]?.position.x).not.toBe(layer.labels[1]?.position.x);
    layer.spawn('24', 3, 1, 0, 'hit', 0.3, 0.5);
    expect(layer.labels.map((slot) => slot.rgba[0])).toEqual([3, 1, 2]);
    layer.update(1);
    expect(layer.labels.map((slot) => slot.visible)).toEqual([true, false, false]);
    layer.clear();
    for (const color of ['#ff0000', '#00ff00', '#0000ff']) {
      layer.spawn('DROP', 0, 1, 0, 'loot', 1, 0.5, color);
    }
    expect(new Set(layer.labels.map((slot) => slot.rgba)).size).toBe(3);
    layer.dispose();
  });

  test('recycles oldest ring-buffer slots when spawning beyond maxSlots', () => {
    const layer = new WorldTextLayer(4);

    // Fill all 4 slots.
    layer.spawn('10', 0, 1, 0, 'hit', 1.0, 0.5);
    layer.spawn('20', 0, 1, 0, 'hit', 1.0, 0.5);
    layer.spawn('30', 0, 1, 0, 'hit', 1.0, 0.5);
    layer.spawn('40', 0, 1, 0, 'hit', 1.0, 0.5);
    expect(layer.labels.filter((c) => c.visible)).toHaveLength(4);

    // 5th and 6th spawns wrap around and reuse slot 0 and slot 1.
    layer.spawn('50', 0, 1, 0, 'hit', 1.0, 0.5);
    layer.spawn('60', 0, 1, 0, 'hit', 1.0, 0.5);

    expect(layer.labels).toHaveLength(4);
    expect(layer.labels.map((label) => label.rgba[0])).toEqual([5, 6, 3, 4]);
    layer.dispose();
  });

  test('closing dialogue groups scattered drops by rarity above the boss even when drops arrive first', () => {
    const sim = createSim({ seed: 7, scene: 'reference' });
    enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: true });
    const rt = finaleRuntime(sim);
    if (!rt) throw new Error('no finale');
    const layer = new WorldTextLayer(6);
    try {
      for (const x of [-1.2, 0, 1.2]) layer.spawnLootDrop(5, x, 0, 1, 0.5);
      layer.spawnLootDrop(4, 0, 0, 1, 0.5);
      layer.spawnLootDrop(5, 10, 0, 1, 0.5);
      layer.spawn('BOSS', 0, 2.2, 0, 'boss', 1, 0.5);
      rt.finale.ending = 'renewal';
      layer.update(1, sim);
      layer.update(2, sim);
      expect(env.records.filter((r) => r.text === '3 × LEGENDARY DROP')).toHaveLength(1);
      const live = layer.labels.filter((s) => s.visible);
      expect(live).toHaveLength(4);
      const boss = live.find((s) => s.style === 'boss');
      if (!boss) throw new Error('missing boss banner');
      const grouped = live.filter((s) => s.style === 'loot' && Math.abs(s.baseX) < 2);
      expect(grouped).toHaveLength(2);
      expect(grouped.every((s) => s.baseY > boss.baseY)).toBe(true);
      expect(new Set(grouped.map((s) => s.baseY)).size).toBe(2);
    } finally {
      layer.dispose();
      destroySim(sim);
    }
  });

  test('Closing lines first: the banners of the victory wait until the lines are read, then run in full', () => {
    const sim = createSim({ seed: 7, scene: 'reference' });
    enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: true });
    const layer = new WorldTextLayer(4);
    const shown = () => layer.group.children.filter((c) => c.visible).length;
    const rt = finaleRuntime(sim);
    if (!rt) throw new Error('no finale');
    layer.spawn('BANNER', 0, 1, 0, 'boss', 0, 0.5);
    rt.finale.ending = 'renewal';
    layer.update(0, sim);
    layer.update(30, sim);
    expect(shown()).toBe(0);
    rt.scene = 'told';
    layer.update(30.1, sim);
    expect(shown()).toBe(1);
    layer.update(33, sim);
    expect(shown()).toBe(0);
    destroySim(sim);
  });

  test('reuses expired inactive slots before overwriting still-active ones', () => {
    const layer = new WorldTextLayer(2);
    layer.spawn('SHORT', 0, 1, 0, 'hit', 0.0, 0.5); // expires at 0.78
    layer.spawn('LONG', 0, 1, 0, 'boss', 0.0, 0.5); // expires at 1.85

    layer.update(0.9);
    expect(layer.labels[0]?.visible).toBe(false);
    expect(layer.labels[1]?.visible).toBe(true);

    layer.spawn('NEW', 0, 1, 0, 'hit', 0.9, 0.5);
    expect(layer.labels.map((label) => label.rgba[0])).toEqual([3, 2]);
    expect(layer.labels[0]?.visible).toBe(true);
    expect(layer.labels[1]?.visible).toBe(true);
    layer.dispose();
  });

  test('renders all 6 visual styles with expected typography, redaction bars, and lifetimes', () => {
    const layer = new WorldTextLayer(6);
    const cases: Array<{
      style: WorldTextStyle;
      text: string;
      hasPill: boolean;
      expectedFg: string;
      expectedBorder?: string;
      life: number;
      accent?: string;
    }> = [
      { style: 'hit', text: '24', hasPill: false, expectedFg: '#F5F5F7', life: 0.78 },
      {
        style: 'crit',
        text: 'CRIT 42!',
        hasPill: true,
        expectedFg: '#FFB347',
        expectedBorder: '#FF2442',
        life: 1.05,
      },
      { style: 'hurt', text: '-18', hasPill: false, expectedFg: '#FF2442', life: 0.78 },
      {
        style: 'event',
        text: 'ELITE DOWN',
        hasPill: true,
        expectedFg: '#F5F5F7',
        expectedBorder: '#18E0D0',
        life: 1.45,
      },
      {
        style: 'boss',
        text: 'SECTOR BOSS NEUTRALIZED',
        hasPill: true,
        expectedFg: '#FFFFFF',
        expectedBorder: '#FF2442',
        life: 1.85,
      },
      {
        style: 'loot',
        text: 'LEGENDARY DROP',
        hasPill: true,
        expectedFg: '#ff8a1f',
        expectedBorder: '#ff8a1f',
        life: 1.45,
        accent: '#ff8a1f',
      },
    ];

    cases.forEach((c, i) => {
      layer.spawn(c.text, 0, 1, 0, c.style, 0, 0.5, c.accent);
      const draw = env.records[i];
      expect(draw?.text).toBe(c.text);
      expect(draw?.fillStyle).toBe(c.expectedFg);
      if (c.hasPill) {
        expect(draw?.pillFills.length).toBeGreaterThanOrEqual(2); // backing pill + left accent bar
        expect(draw?.pillStrokes[0]?.style).toBe(c.expectedBorder);
      } else {
        expect(draw?.pillFills).toHaveLength(0);
        expect(draw?.pillStrokes).toHaveLength(0);
      }
      expect(layer.labels[i]?.visible).toBe(true);
    });

    // All 6 are still alive at t = 0.76 (just before shortest lifetime 0.78).
    layer.update(0.76);
    expect(layer.labels.every((c) => c.visible)).toBe(true);

    // Verify expiration boundaries in order.
    layer.update(0.8);
    expect(layer.labels[0]?.visible).toBe(false); // hit (0.78)
    expect(layer.labels[2]?.visible).toBe(false); // hurt (0.78)
    expect(layer.labels[1]?.visible).toBe(true); // crit (1.05)

    layer.update(1.1);
    expect(layer.labels[1]?.visible).toBe(false); // crit (1.05)
    expect(layer.labels[3]?.visible).toBe(true); // event (1.45)
    expect(layer.labels[5]?.visible).toBe(true); // loot (1.45)

    layer.update(1.5);
    expect(layer.labels[3]?.visible).toBe(false); // event (1.45)
    expect(layer.labels[5]?.visible).toBe(false); // loot (1.45)
    expect(layer.labels[4]?.visible).toBe(true); // boss (1.85)

    layer.update(1.9);
    expect(layer.labels[4]?.visible).toBe(false); // boss (1.85)
    layer.dispose();
  });

  test('spawnLootDrop skips tiers 1–2 and spawns canonical rarity banners for tiers 3–6', () => {
    const layer = new WorldTextLayer(8);

    layer.spawnLootDrop(0, 0, 0, 0, 0.5);
    layer.spawnLootDrop(1, 0, 0, 0, 0.5);
    layer.spawnLootDrop(2, 0, 0, 0, 0.5);
    expect(layer.labels.filter((c) => c.visible)).toHaveLength(0);

    const tiers = [3, 4, 5, 6] as const;
    tiers.forEach((tier, idx) => {
      layer.spawnLootDrop(tier, idx, 0, 1.0, 0.5);
      const draw = env.records[idx];
      const expectedHex = `#${TIER_COLORS[tier].toString(16).padStart(6, '0')}`;
      expect(draw?.text).toBe(`${TIER_NAMES[tier].toUpperCase()} DROP`);
      expect(draw?.fillStyle).toBe(expectedHex);
      expect(draw?.pillStrokes[0]?.style).toBe(expectedHex);
    });

    // Out-of-range high tier clamps to tier 6 (Artifact).
    layer.spawnLootDrop(99, 0, 0, 1.0, 0.5);
    expect(env.records).toHaveLength(4);
    expect(layer.labels[4]?.rgba).toBe(layer.labels[3]?.rgba);
    expect(layer.labels.filter((c) => c.visible)).toHaveLength(5);
    layer.dispose();
  });

  test('setEnabled(false) hides group, clears active slots, and ignores spawns until re-enabled', () => {
    const layer = new WorldTextLayer(4);
    expect(layer.isEnabled()).toBe(true);
    expect(layer.group.visible).toBe(true);

    layer.spawn('55', 0, 1, 0, 'hit', 0, 0.5);
    expect(layer.labels[0]?.visible).toBe(true);

    layer.setEnabled(false);
    expect(layer.isEnabled()).toBe(false);
    expect(layer.group.visible).toBe(false);
    expect(layer.labels.every((c) => !c.visible)).toBe(true);

    // Spawns while disabled are ignored.
    layer.spawn('99', 0, 1, 0, 'crit', 0.5, 0.5);
    layer.spawnLootDrop(5, 0, 0, 0.5, 0.5);
    expect(layer.labels.every((c) => !c.visible)).toBe(true);

    // Re-enabling restores spawning.
    layer.setEnabled(true);
    expect(layer.isEnabled()).toBe(true);
    expect(layer.group.visible).toBe(true);
    layer.spawn('77', 0, 1, 0, 'hit', 1.0, 0.5);
    expect(layer.labels[0]?.visible).toBe(true);
    layer.dispose();
  });

  test('clear() immediately hides all active sprites', () => {
    const layer = new WorldTextLayer(4);
    layer.spawn('10', 0, 1, 0, 'hit', 0, 0.5);
    layer.spawn('CRIT 88!', 0, 1, 0, 'crit', 0, 0.5);
    expect(layer.labels.filter((c) => c.visible)).toHaveLength(2);

    layer.clear();
    expect(layer.labels.every((c) => !c.visible)).toBe(true);
    layer.dispose();
  });

  test('update(time) animates cubic ease-out rise, gravity on hit/crit/hurt only, floor clamp, pop-in scale, and final-30% fade', () => {
    const layer = new WorldTextLayer(4);

    // seed=0.5 zeroes spread X for clean position verification.
    layer.spawn('12', 0, 1.0, 0, 'hit', 0, 0.5); // baseY = 1.25, vy = 1.9, life = 0.78, baseH = 0.62
    layer.spawn('CRIT 99!', 0, 1.0, 0, 'crit', 0, 0.5); // baseY = 1.25, vy = 2.55, life = 1.05, baseH = 0.86
    layer.spawn('DETONATION', 0, 1.0, 0, 'event', 0, 0.5); // baseY = 1.65, vy = 1.35, life = 1.45, baseH = 0.88, no gravity
    layer.spawn('-5', 0, 0.0, 0, 'hurt', 0, 0.5); // low spawn to verify y >= 0.4 floor clamp

    const hitSprite = layer.labels[0] as (typeof layer.labels)[number];
    const critSprite = layer.labels[1] as (typeof layer.labels)[number];
    const eventSprite = layer.labels[2] as (typeof layer.labels)[number];
    const hurtSprite = layer.labels[3] as (typeof layer.labels)[number];

    // Pop-in peak at u = 0.14 for hit (age = 0.14 * 0.78 = 0.1092).
    const hitPeakT = 0.14 * 0.78;
    layer.update(hitPeakT);
    const hitEase = 1 - (1 - 0.14) ** 3;
    expect(hitSprite.position.y).toBeCloseTo(1.25 + 1.9 * hitEase - 1.45 * hitPeakT * hitPeakT, 4);
    expect(hitSprite.scale.y).toBeCloseTo(0.62 * 1.14, 4);
    expect(hitSprite.opacity).toBe(1);

    // Pop-in peak at u = 0.14 for crit (age = 0.14 * 1.05 = 0.147).
    const critPeakT = 0.14 * 1.05;
    layer.update(critPeakT);
    expect(critSprite.scale.y).toBeCloseTo(0.86 * 1.36, 4);

    // Settle to 1.0x at u = 0.30 for event (age = 0.30 * 1.45 = 0.435), with NO gravity.
    const eventMidT = 0.3 * 1.45;
    layer.update(eventMidT);
    const eventEase = 1 - (1 - 0.3) ** 3;
    expect(eventSprite.position.y).toBeCloseTo(1.65 + 1.35 * eventEase, 4);
    expect(eventSprite.scale.y).toBeCloseTo(0.88 * 1.0, 4);
    expect(eventSprite.opacity).toBe(1);

    // Final 30% fade-out: at u = 0.85 for hit (age = 0.85 * 0.78 = 0.663), opacity = 0.5.
    const hitFadeT = 0.85 * 0.78;
    layer.update(hitFadeT);
    expect(hitSprite.opacity).toBeCloseTo(0.5, 4);
    // Floor clamp for low hurt sprite.
    expect(hurtSprite.position.y).toBeGreaterThanOrEqual(0.4);

    // Negative age deactivates slot safely.
    layer.spawn('BACK', 0, 1, 0, 'hit', 5.0, 0.5);
    layer.update(4.0);
    expect(layer.labels.filter((c) => c.visible)).toHaveLength(0);

    layer.dispose();
  });

  test('constructs cleanly as a no-op when document is undefined', () => {
    vi.unstubAllGlobals();
    const layer = new WorldTextLayer(18);
    expect(layer.labels).toHaveLength(0);
    expect(() => layer.spawn('10', 0, 1, 0, 'hit', 0, 0.5)).not.toThrow();
    expect(() => layer.update(1)).not.toThrow();
    layer.dispose();
  });
});

describe('combatText settings default and persistence schema', () => {
  beforeEach(() => {
    idbStore.clear();
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('DEFAULT_SETTINGS enables combatText by default', () => {
    expect(DEFAULT_SETTINGS.combatText).toBe(true);
  });

  test('loadSettings defaults combatText to true when storage is empty or omits combatText', async () => {
    const empty = await loadSettings();
    expect(empty.combatText).toBe(true);

    // Simulate legacy saved settings without combatText field.
    const { combatText: _omitted, ...legacy } = DEFAULT_SETTINGS;
    idbStore.set('collex.settings.v1', legacy);
    const migrated = await loadSettings();
    expect(migrated.combatText).toBe(true);
  });

  test('storeSettings and loadSettings persist combatText=false and combatText=true', async () => {
    await storeSettings({ ...DEFAULT_SETTINGS, combatText: false });
    const disabled = await loadSettings();
    expect(disabled.combatText).toBe(false);

    await storeSettings({ ...DEFAULT_SETTINGS, combatText: true });
    const enabled = await loadSettings();
    expect(enabled.combatText).toBe(true);
  });
});

describe('Banners do not cover each other', () => {
  let env: MockCanvasEnv;
  beforeEach(() => {
    env = installMockCanvasDocument();
  });
  afterEach(() => vi.unstubAllGlobals());

  const heights = (layer: WorldTextLayer) => layer.labels.filter((c) => c.visible).map((c) => c.position.y);

  test('a second banner at the same place stays a banner height above the first', () => {
    const layer = new WorldTextLayer(8);
    expect(env.canvasesCreated).toBe(1);
    layer.spawn('ELITE DOWN', 5, 2, 5, 'event', 0, 0.5);
    layer.spawn('DETONATION', 5.4, 1.9, 5, 'event', 0.5, 0.5);
    for (const t of [0.5, 0.7, 1, 1.4]) {
      layer.update(t);
      const [first, second] = heights(layer) as [number, number];
      expect(second - first).toBeGreaterThanOrEqual(0.85 - 1e-9);
    }
  });

  test('banners far apart, finished banners and hit numbers keep their own height', () => {
    const lone = new WorldTextLayer(8);
    lone.spawn('DETONATION', 5, 1.9, 5, 'event', 0, 0.5);
    const own = heights(lone)[0];
    const layer = new WorldTextLayer(8);
    layer.spawn('21', 5, 1.9, 5, 'hit', 2, 0.5);
    layer.spawn('ELITE DOWN', 9, 2, 5, 'event', 2, 0.5);
    layer.spawn('DETONATION', 5, 1.9, 5, 'event', 2, 0.5);
    expect(heights(layer)[2]).toBe(own);
    layer.update(10);
    layer.spawn('DETONATION', 5, 1.9, 5, 'event', 10, 0.5);
    expect(heights(layer)).toEqual([own]);
  });
});

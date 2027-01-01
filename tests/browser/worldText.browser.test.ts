import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { createHud, createHudStore } from '../../src/game/hud';
import type { HudIntents, Settings } from '../../src/game/hud/state';
import { loadSettings, storeSettings } from '../../src/game/storage';
import { createDropMaterial, createEnemyArsenalMaterial } from '../../src/game/view/actors/arsenal/material';
import { type ActorLookup, Fx } from '../../src/game/view/fx';
import { CANVAS_H, CANVAS_W, prepareLabelFonts, rasterLabel } from '../../src/game/view/fx/labelRaster';
import { WorldTextLayer } from '../../src/game/view/fx/worldText';
import { createSim, destroySim } from '../../src/sim/create';
import { enterFinale, finaleRuntime } from '../../src/sim/systems/finaleRuntime';
import type { SimEvent } from '../../src/sim/world/events';
import { isolateSettingsStorage } from './fixtures/settingsStorage';

const ACCENT = [0xff, 0x24, 0x42];

let renderer: THREE.WebGPURenderer;
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
let canvas: HTMLCanvasElement;
let tick = 0;

const look: ActorLookup = {
  position: () => false,
  kind: () => null,
  canStrike: () => false,
  player: { x: 0, z: 0, ok: false },
};

beforeAll(async () => {
  canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
  camera.position.set(0, 3, 9);
  camera.lookAt(0, 1.5, 0);
});

afterAll(() => {
  renderer.dispose();
  canvas.remove();
});

/** An Fx in the scene, built the way the actors view builds it; disposed with everything it owns. */
async function withFx(fn: (fx: Fx) => Promise<void>): Promise<void> {
  const propMaterial = createEnemyArsenalMaterial();
  const tinted: THREE.Material[] = [];
  const fx = new Fx(QUALITY.low, propMaterial, (t) => {
    const m = createDropMaterial(t);
    tinted.push(m);
    return m;
  });
  scene.add(fx.group);
  try {
    await fn(fx);
  } finally {
    fx.dispose();
    propMaterial.dispose();
    for (const m of tinted) m.dispose();
  }
}

async function render(fx: Fx, time: number): Promise<void> {
  tick++;
  fx.worldText.update(time);
  await new Promise(requestAnimationFrame);
  renderer.render(scene, camera);
}

const sprites = (fx: Fx) => fx.worldText.labels;
const visibleCount = (fx: Fx) => sprites(fx).filter((s) => s.visible).length;

/** The accent bar colour drawn at the left edge of a callout's pill, read from its texture slice. */
function accentOf(sprite: WorldTextLayer['labels'][number]): number[] {
  const px = sprite.rgba;
  // Sample inside the solid bar, away from antialiased edge pixels.
  for (let i = px.length / 2; i < px.length; i += 4) {
    if ((px[i + 3] ?? 0) > 200) return Array.from(px.subarray(i + 12, i + 15));
  }
  return [];
}

const critHit: SimEvent = {
  type: 'hit',
  target: 1,
  x: 0,
  z: 0,
  amount: 42,
  crit: true,
  player: false,
  killed: false,
};
const bossDeath: SimEvent = { type: 'death', entity: 2, kind: 'understudy', x: 1, z: 0, elite: true };
const levelChange: SimEvent = { type: 'level', scene: 'hub', depth: 0 };

describe('WorldTextLayer on the WebGL 2 fallback', () => {
  test('damage rounds once and preserves the decayed interface prefix', async () => {
    await withFx(async (fx) => {
      const spawn = vi.spyOn(fx.worldText, 'spawn');
      fx.onEvents([{ ...critHit, amount: 21.4 }], 0, look);
      fx.onEvents(
        [
          { ...critHit, crit: false, amount: 0.1 },
          { ...critHit, crit: false, player: true, amount: 4 },
        ],
        0,
        look,
        'Δ ',
      );
      expect(spawn.mock.calls.map(([text]) => text)).toEqual(['CRIT 21!', 'Δ 1', 'Δ -4']);
    });
  });

  test('a full burst spans three frames and pending hits clear with the layer', async () => {
    await withFx(async (fx) => {
      const capacity = sprites(fx).length;
      const burst = Array.from({ length: capacity }, (_, i) => ({ ...critHit, amount: i + 1 }));
      fx.onEvents(burst, 0, look);
      await render(fx, 0);
      expect(visibleCount(fx)).toBe(capacity / 3);
      for (const n of [1, 2]) {
        fx.onEvents([], n / 60, look);
        await render(fx, n / 60);
        expect(visibleCount(fx)).toBe(((n + 1) * capacity) / 3);
      }
      for (const reset of ['level', 'toggle']) {
        fx.onEvents(burst, 1, look);
        if (reset === 'level') fx.onEvents([levelChange], 1, look);
        else {
          fx.setWorldTextEnabled(false);
          fx.setWorldTextEnabled(true);
        }
        fx.onEvents([], 1.01, look);
        await render(fx, 1.01);
        expect(visibleCount(fx)).toBe(0);
      }
    });
  });

  test('WebGL 2 fallback compatibility: callouts render under forceWebGL without errors', async () => {
    const errors: unknown[] = [];
    const onError = (e: ErrorEvent) => errors.push(e.error ?? e.message);
    window.addEventListener('error', onError);
    try {
      await withFx(async (fx) => {
        fx.onEvents([critHit, bossDeath], 0, look);
        await render(fx, 0.2);
        await render(fx, 0.25);
        expect(visibleCount(fx)).toBe(2);
        const batch = fx.worldText.group.children[0] as THREE.Sprite;
        expect(batch.material).toBeInstanceOf(THREE.SpriteNodeMaterial);
        expect(batch.count).toBe(2);
      });
    } finally {
      window.removeEventListener('error', onError);
    }
    expect(errors).toEqual([]);
    expect(tick).toBeGreaterThan(0);
  });

  test('Critical hit and boss callouts: a crit hit and a boss death each light a sprite with the #FF2442 accent', async () => {
    await withFx(async (fx) => {
      fx.onEvents([critHit], 0, look);
      expect(visibleCount(fx)).toBe(1);
      fx.onEvents([bossDeath], 0, look);
      expect(visibleCount(fx)).toBe(2); // the crit and the boss banner (a boss gets no 'ELITE DOWN')
      await render(fx, 0.3);
      const lit = sprites(fx).filter((s) => s.visible);
      const accents = lit.map(accentOf);
      // crit and boss pills both carry the #FF2442 border bar
      expect(accents.filter((a) => a.join() === ACCENT.join()).length).toBe(2);
      for (const s of lit) {
        expect(s.position.y).toBeGreaterThanOrEqual(0.4);
        expect(s.opacity).toBe(1);
      }
      // a boss banner outlives a crit: after 1.2 s the crit is gone, the boss is still up
      await render(fx, 1.2);
      expect(visibleCount(fx)).toBe(1);
    });
  });

  test('Level change clears active callouts: a level event hides every active sprite at once', async () => {
    await withFx(async (fx) => {
      fx.onEvents([critHit, bossDeath], 0, look);
      await render(fx, 0.1);
      expect(visibleCount(fx)).toBeGreaterThan(0);
      fx.onEvents([levelChange], 0.1, look);
      expect(visibleCount(fx)).toBe(0);
      await render(fx, 0.12);
      expect(visibleCount(fx)).toBe(0);
    });
  });

  test('leaves no textures or geometries behind once the layer is disposed', async () => {
    const before = { ...renderer.info.memory };
    const layer = new WorldTextLayer(8);
    scene.add(layer.group);
    layer.spawn('CRIT 42!', 0, 1, 0, 'crit', 0, 0.5);
    layer.spawn('SECTOR BOSS NEUTRALIZED', 1, 1, 0, 'boss', 0, 0.2);
    layer.update(0.2);
    await new Promise(requestAnimationFrame);
    renderer.render(scene, camera);
    expect(renderer.info.memory.textures).toBeGreaterThan(before.textures);
    layer.dispose();
    await new Promise(requestAnimationFrame);
    expect(renderer.info.memory.textures).toBe(before.textures);
    expect(renderer.info.memory.geometries).toBe(before.geometries);
  });
});

describe('combatText setting', () => {
  isolateSettingsStorage();
  /** The wiring of game.ts and the actors view: HUD intent, then store, then the layer. */
  function boot(fx: Fx, settings: Settings) {
    const host = document.createElement('div');
    document.body.append(host);
    const store = createHudStore();
    let current = settings;
    let saved = Promise.resolve();
    const intents: HudIntents = {
      command: () => {},
      flow: () => {},
      openStation: () => {},
      toggleInventory: () => {},
      settings(patch) {
        current = { ...current, ...patch };
        store.setState({ settings: current });
        fx.setWorldTextEnabled(current.combatText);
        saved = storeSettings(current);
      },
      uiSound: () => {},
    };
    store.setState({ flow: 'title', settings: current });
    fx.setWorldTextEnabled(current.combatText);
    const hud = createHud(host, store, intents);
    const box = () =>
      host.querySelector<HTMLInputElement>('[data-testid=set-combatText]') as HTMLInputElement;
    return {
      box,
      saved: () => saved,
      openSettings: async () => {
        await expect.poll(() => host.querySelector('.dlg-title-screen')).toBeTruthy();
        host.querySelector<HTMLButtonElement>('[data-testid=title-settings]')?.click();
      },
      dispose: () => {
        hud.dispose();
        host.remove();
      },
    };
  }

  const plainHit: SimEvent = {
    type: 'hit',
    target: 1,
    x: 0,
    z: 0,
    amount: 7,
    crit: false,
    player: false,
    killed: false,
  };

  test('Toggling combatText off and on: the layer is disabled with no visible sprite, re-enabled, and the preference persists across a reload', async () => {
    await withFx(async (fx) => {
      const app = boot(fx, await loadSettings());
      try {
        await app.openSettings();
        expect(app.box().checked).toBe(true);
        expect(fx.worldText.isEnabled()).toBe(true);

        fx.onEvents([plainHit], 0, look);
        expect(visibleCount(fx)).toBe(1);

        app.box().click(); // off
        expect(fx.worldText.isEnabled()).toBe(false);
        expect(fx.worldText.group.visible).toBe(false);
        expect(visibleCount(fx)).toBe(0);
        fx.onEvents([plainHit], 0.1, look);
        await render(fx, 0.12);
        expect(visibleCount(fx)).toBe(0);

        // reload while it is off: the stored value is read back and the layer starts disabled
        await app.saved();
        const reloaded = await loadSettings();
        expect(reloaded.combatText).toBe(false);
        const second = boot(fx, reloaded);
        try {
          await second.openSettings();
          expect(second.box().checked).toBe(false);
          expect(fx.worldText.isEnabled()).toBe(false);
        } finally {
          second.dispose();
        }

        app.box().click(); // on again
        expect(fx.worldText.isEnabled()).toBe(true);
        expect(fx.worldText.group.visible).toBe(true);
        fx.onEvents([plainHit], 0.2, look);
        expect(visibleCount(fx)).toBe(1);
        await app.saved();
        expect((await loadSettings()).combatText).toBe(true);
      } finally {
        app.dispose();
      }
    });
  });
});

test('replacing one shared label preserves the other in a single draw', async () => {
  const layer = new WorldTextLayer(2);
  scene.add(layer.group);
  try {
    await layer.prepare(renderer);
    layer.spawn('8888', -2, 0, 0, 'hit', 0, 0.5);
    layer.spawn('8888', 2, 0, 0, 'hit', 0, 0.5);
    expect(layer.labels[0]?.index).toBe(layer.labels[1]?.index);
    layer.update(0.1);
    await new Promise(requestAnimationFrame);
    renderer.render(scene, camera);
    layer.spawn('8888', -2, 0, 0, 'hurt', 0.1, 0.5);
    expect(layer.labels[0]?.index).not.toBe(layer.labels[1]?.index);
    layer.update(0.2);
    await new Promise(requestAnimationFrame);
    let draws = 0;
    const batch = layer.group.children[0];
    if (!batch) throw new Error('missing batch');
    batch.onBeforeRender = () => {
      draws++;
    };
    renderer.render(scene, camera);
    const gl = canvas.getContext('webgl2');
    if (!gl) throw new Error('missing WebGL2');
    const pixels = new Uint8Array(canvas.width * canvas.height * 4);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    expect(gl.getError()).toBe(gl.NO_ERROR);
    let red = 0,
      white = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if ((pixels[i] ?? 0) < 150) continue;
      const left = (i / 4) % canvas.width < canvas.width / 2;
      if (left && (pixels[i + 1] ?? 0) < 90) red++;
      if (!left && (pixels[i + 1] ?? 0) > 150) white++;
    }
    expect(red).toBeGreaterThan(0);
    expect(white).toBeGreaterThan(0);
    expect(draws).toBe(1);
  } finally {
    scene.remove(layer.group);
    layer.dispose();
  }
});

test('two shared hits render the same pixels as independently rasterized labels', async () => {
  const gl = canvas.getContext('webgl2');
  if (!gl) throw new Error('missing WebGL2');
  const capture = async (shared: boolean) => {
    const left = new WorldTextLayer(2);
    const right = shared ? left : new WorldTextLayer(1);
    const layers = shared ? [left] : [left, right];
    try {
      left.spawn('42', -2, 0, 0, 'hit', 0, 0.3);
      right.spawn('42', 2, 0, 0, 'hit', 0.1, 0.7);
      for (const layer of layers) {
        scene.add(layer.group);
        layer.update(0.25);
      }
      await new Promise(requestAnimationFrame);
      renderer.render(scene, camera);
      const pixels = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      expect(gl.getError()).toBe(gl.NO_ERROR);
      return pixels;
    } finally {
      for (const layer of layers) layer.dispose();
    }
  };
  const expected = await capture(false);
  expect(expected.some((v, i) => i % 4 === 0 && v > 150)).toBe(true);
  const actual = await capture(true);
  expect(actual.every((v, i) => v === expected[i])).toBe(true);
});

test('leaving during the closing lines cancels pending victory and loot banners', async () => {
  await withFx(async (fx) => {
    const sim = createSim({ seed: 7, scene: 'reference' });
    try {
      enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: true });
      const rt = finaleRuntime(sim);
      if (!rt) throw new Error('missing finale');
      rt.finale.ending = 'renewal';
      fx.worldText.spawn('VICTORY', 0, 1, 0, 'boss', 0, 0.5);
      fx.worldText.spawnLootDrop(5, 0, 0, 0, 0.5);
      fx.worldText.update(10, sim);
      expect(visibleCount(fx)).toBe(2);
      expect(fx.worldText.group.children[0]?.visible).toBe(false);
      fx.onEvents([levelChange], 10, look);
      rt.scene = 'told';
      await render(fx, 10.1);
      expect(visibleCount(fx)).toBe(0);
      expect(fx.worldText.group.children[0]?.visible).toBe(false);
    } finally {
      destroySim(sim);
    }
  });
});

test('a recycled label reads only its painted bounds and still matches the entire canvas', () => {
  const layer = new WorldTextLayer(1);
  const proto = CanvasRenderingContext2D.prototype;
  const read = proto.getImageData;
  let area = 0;
  let full: Uint8ClampedArray | undefined;
  const spy = vi.spyOn(proto, 'getImageData').mockImplementation(function (
    this: CanvasRenderingContext2D,
    x,
    y,
    w,
    h,
  ) {
    const { width, height } = this.canvas;
    full = read.call(this, 0, 0, width, height).data;
    area = w * h;
    return read.call(this, x, y, w, h);
  });
  try {
    for (const [text, style] of [
      ['SECTOR BOSS NEUTRALIZED', 'boss'],
      ['9', 'hit'],
      ['CRIT 4321!', 'crit'],
      ['-32', 'hurt'],
      ['ELITE DOWN', 'event'],
      ['RARE DROP', 'loot'],
      ['Íçज影🚀', 'event'],
      ['1', 'hit'],
    ] as const) {
      spy.mockClear();
      layer.spawn(text, 0, 1, 0, style, 0, 0.5);
      expect(spy).toHaveBeenCalledTimes(1);
      const rgba = layer.labels[0]?.rgba;
      expect(full?.length).toBe(512 * 128 * 4);
      expect(
        rgba?.every((byte, i) => byte === full?.[i]),
        text,
      ).toBe(true);
      if (style === 'hit' || style === 'hurt') expect(area).toBeLessThan((512 * 128) / 2);
    }
  } finally {
    spy.mockRestore();
    layer.dispose();
  }
});

test('preparing the layer paints its glyphs once and leaves every slot and texture layer empty', async () => {
  const layer = new WorldTextLayer(2);
  const proto = CanvasRenderingContext2D.prototype;
  const stroke = vi.spyOn(proto, 'strokeText');
  try {
    await layer.prepare(renderer);
    const painted = stroke.mock.calls.length;
    expect(painted).toBeGreaterThan(0);
    await layer.prepare(renderer);
    expect(stroke).toHaveBeenCalledTimes(painted);
    expect(layer.labels.every((s) => !s.visible)).toBe(true);
    expect(layer.labels.every((s) => s.rgba.every((b) => b === 0))).toBe(true);
  } finally {
    stroke.mockRestore();
    layer.dispose();
  }
});

test('glyphs skipped at the first load are prepared when combat text is switched on, or at the next level', async () => {
  const stroke = vi.spyOn(CanvasRenderingContext2D.prototype, 'strokeText');
  const off = new WorldTextLayer(1);
  const late = new WorldTextLayer(1);
  try {
    off.setEnabled(false);
    await off.prepare(renderer);
    expect(stroke, 'no label is shown').not.toHaveBeenCalled();
    off.setEnabled(true);
    await vi.waitFor(() => expect(stroke).toHaveBeenCalled());
    const once = stroke.mock.calls.length;
    await off.prepare(renderer);
    expect(stroke).toHaveBeenCalledTimes(once);

    stroke.mockClear();
    vi.useFakeTimers();
    const load = vi.spyOn(document.fonts, 'load').mockReturnValue(new Promise(() => {}));
    const first = late.prepare(renderer);
    await vi.advanceTimersByTimeAsync(2000);
    await first;
    expect(stroke, 'the fonts came too late').not.toHaveBeenCalled();
    load.mockRestore();
    vi.useRealTimers();
    await late.prepare(renderer);
    expect(stroke).toHaveBeenCalledTimes(once);
  } finally {
    vi.useRealTimers();
    vi.restoreAllMocks();
    off.dispose();
    late.dispose();
  }
});

describe('label glyphs prepared while loading', () => {
  function context(): CanvasRenderingContext2D {
    const host = document.createElement('canvas');
    host.width = CANVAS_W;
    host.height = CANVAS_H;
    const ctx = host.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('missing context');
    return ctx;
  }

  test('strokes and fills every damage glyph at all four quarter pixel positions, never scaled down', async () => {
    const ctx = context();
    const drawn = { strokeText: new Set<string>(), fillText: new Set<string>() };
    for (const name of ['strokeText', 'fillText'] as const) {
      const real = ctx[name].bind(ctx);
      vi.spyOn(ctx, name).mockImplementation((text, x, y, maxWidth) => {
        // A line wider than its limit is drawn at another size, which prepares the wrong glyphs.
        expect(ctx.measureText(text).width).toBeLessThanOrEqual(maxWidth ?? Number.POSITIVE_INFINITY);
        for (const glyph of text) drawn[name].add(`${ctx.font}|${ctx.getTransform().e}|${glyph}`);
        real(text, x, y, maxWidth);
      });
    }
    await prepareLabelFonts(ctx);
    for (const [size, glyphs] of [
      [50, '-0123456789'],
      [62, 'CRIT0123456789!'],
    ] as const)
      for (const offset of [0, 0.25, 0.5, 0.75])
        for (const glyph of glyphs)
          for (const name of ['strokeText', 'fillText'] as const)
            expect(
              [...drawn[name]].some(
                (key) => key.includes(` ${size}px`) && key.endsWith(`|${offset}|${glyph}`),
              ),
              `${name} ${size}px ${glyph} at ${offset}`,
            ).toBe(true);
    expect(ctx.getTransform().isIdentity).toBe(true);
  });

  test('waits for the label fonts, and still prepares when one cannot load', async () => {
    const ctx = context();
    const stroke = vi.spyOn(ctx, 'strokeText');
    let fail!: (reason: Error) => void;
    const load = vi.spyOn(document.fonts, 'load').mockReturnValue(
      new Promise((_, reject) => {
        fail = reject;
      }),
    );
    try {
      const done = prepareLabelFonts(ctx);
      await Promise.resolve();
      expect(load.mock.calls.map(([font]) => font).join()).toMatch(/Inter.*IBM Plex Mono/);
      expect(load).toHaveBeenCalledWith('600 90px "Bodoni Moda"', '0123456789');
      expect(stroke, 'painted with a fallback font').not.toHaveBeenCalled();
      fail(new Error('offline'));
      await done;
      expect(stroke).toHaveBeenCalled();
    } finally {
      load.mockRestore();
    }
  });

  test('a font request that never ends does not hold the loading screen', async () => {
    vi.useFakeTimers();
    const load = vi.spyOn(document.fonts, 'load').mockReturnValue(new Promise(() => {}));
    try {
      const ctx = context();
      const stroke = vi.spyOn(ctx, 'strokeText');
      const done = prepareLabelFonts(ctx);
      await vi.advanceTimersByTimeAsync(2000);
      await done;
      expect(stroke, 'painted with a fallback font').not.toHaveBeenCalled();
    } finally {
      load.mockRestore();
      vi.useRealTimers();
    }
  });

  test('downloads no fallback family', async () => {
    const load = vi.spyOn(document.fonts, 'load');
    try {
      await prepareLabelFonts(context());
      expect(load).toHaveBeenCalledTimes(5);
      for (const [font] of load.mock.calls) expect(font).toMatch(/^\d+ \d+px "[^",]+"$/);
    } finally {
      load.mockRestore();
    }
  });

  test('changes no pixel of the labels drawn afterwards', async () => {
    const prepared = context();
    await prepareLabelFonts(prepared);
    for (const [text, style] of [
      ['137', 'hit'],
      ['-64', 'hurt'],
      ['CRIT 480!', 'crit'],
      ['ELITE DOWN', 'event'],
      ['LEGENDARY DROP', 'loot'],
      ['SECTOR BOSS NEUTRALIZED', 'boss'],
    ] as const) {
      const before = new Uint8Array(CANVAS_W * CANVAS_H * 4);
      const after = new Uint8Array(CANVAS_W * CANVAS_H * 4);
      // A fresh canvas each time: the result may not depend on an earlier label either.
      rasterLabel(before, context(), text, style);
      rasterLabel(after, prepared, text, style);
      expect(before.some((v) => v > 0)).toBe(true);
      expect(
        after.every((v, i) => v === before[i]),
        text,
      ).toBe(true);
    }
  });

  test('high-decay Δ-prefixed numeric labels stay on the zero-getImageData glyph blit path after prepare', async () => {
    const layer = new WorldTextLayer(8);
    try {
      await layer.prepare(renderer);
      const readSpy = vi.spyOn(CanvasRenderingContext2D.prototype, 'getImageData');
      try {
        layer.spawn('Δ 42', 0, 1, 0, 'hit', 0, 0.5);
        layer.spawn('Δ -17', 1, 1, 0, 'hurt', 0, 0.5);
        layer.spawn('Δ CRIT 128!', 2, 1, 0, 'crit', 0, 0.5);
        expect(readSpy).not.toHaveBeenCalled();
        expect(layer.labels.slice(0, 3).every((s) => s.rgba.some((b) => b > 0))).toBe(true);
      } finally {
        readSpy.mockRestore();
      }
    } finally {
      layer.dispose();
    }
  });
});

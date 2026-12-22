import { del } from 'idb-keyval';
import * as THREE from 'three/webgpu';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { createHud, createHudStore } from '../../src/game/hud';
import { DEFAULT_SETTINGS, type HudIntents, type Settings } from '../../src/game/hud/state';
import { loadSettings, storeSettings } from '../../src/game/storage';
import { createPropMaterial } from '../../src/game/view/actors/prop-geo';
import { type ActorLookup, Fx } from '../../src/game/view/fx';
import { WorldTextLayer } from '../../src/game/view/fx/worldText';
import type { SimEvent } from '../../src/sim/events';

const SETTINGS_KEY = 'collex.settings.v1';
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

afterEach(async () => {
  await del(SETTINGS_KEY);
});

afterAll(() => {
  renderer.dispose();
  canvas.remove();
});

/** An Fx in the scene, built the way the actors view builds it; disposed with everything it owns. */
async function withFx(fn: (fx: Fx) => Promise<void>): Promise<void> {
  const propMaterial = createPropMaterial();
  const tinted: THREE.Material[] = [];
  const fx = new Fx(QUALITY.low, propMaterial, (t) => {
    const m = createPropMaterial(t);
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

const sprites = (fx: Fx) => fx.worldText.group.children as THREE.Sprite[];
const visibleCount = (fx: Fx) => sprites(fx).filter((s) => s.visible).length;

/** The accent bar colour drawn at the left edge of a callout's pill, read from the slot canvas. */
function accentOf(sprite: THREE.Sprite): number[] {
  const tex = (sprite.material as THREE.SpriteNodeMaterial).map as THREE.CanvasTexture;
  const cv = tex.image as HTMLCanvasElement;
  const px = cv.getContext('2d')?.getImageData(0, cv.height / 2, cv.width, 1).data;
  if (!px) throw new Error('no 2d context');
  for (let x = 0; x < cv.width; x++) {
    const a = px[x * 4 + 3] ?? 0;
    if (a > 200) return [px[x * 4] ?? 0, px[x * 4 + 1] ?? 0, px[x * 4 + 2] ?? 0];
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
        expect(sprites(fx).every((s) => s.material instanceof THREE.SpriteNodeMaterial)).toBe(true);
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
        expect((s.material as THREE.SpriteNodeMaterial).opacity).toBe(1);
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
  /** The wiring of game.ts and the actors view: HUD intent, then store, then the layer. */
  function boot(fx: Fx, settings: Settings) {
    const host = document.createElement('div');
    document.body.append(host);
    const store = createHudStore();
    let current = settings;
    const intents: HudIntents = {
      command: () => {},
      flow: () => {},
      openStation: () => {},
      toggleInventory: () => {},
      settings(patch) {
        current = { ...current, ...patch };
        store.setState({ settings: current });
        fx.setWorldTextEnabled(current.combatText);
        void storeSettings(current);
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
        await storeSettings({ ...DEFAULT_SETTINGS, combatText: false });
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
        await new Promise((r) => setTimeout(r, 50));
        expect((await loadSettings()).combatText).toBe(true);
      } finally {
        app.dispose();
      }
    });
  });
});

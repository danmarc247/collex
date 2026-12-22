import * as THREE from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import '../../src/game/base.css';
import { createCameraRig } from '../../src/game/camera';
import { createHud, createHudStore } from '../../src/game/hud';
import { WorldTextLayer } from '../../src/game/view/fx/worldText';
import { createSim, destroySim } from '../../src/sim/create';
import { enterFinale, finaleRuntime } from '../../src/sim/systems/finaleRuntime';

const shots: string | undefined = import.meta.env.VITE_SHOTS;

// Sample the rendered frame independently of the layer's CPU-side slot ids.
// A dark row separates neighboring banners. Only victory text contains white.
function bannerRows(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2');
  if (!gl) throw new Error('missing WebGL2');
  const { width, height } = canvas;
  const pixels = new Uint8Array(width * height * 4);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  expect(gl.getError()).toBe(gl.NO_ERROR);
  const rows: { top: number; bottom: number; victory: boolean }[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = ((height - 1 - y) * width + x) * 4;
      if ((pixels[i] ?? 0) < 100) continue;
      let row = rows.at(-1);
      if (!row || row.bottom < y) {
        row = { top: y, bottom: y + 1, victory: false };
        rows.push(row);
      }
      row.bottom = y + 1;
      if ((pixels[i + 2] ?? 0) > 150) row.victory = true;
    }
  }
  return rows;
}

test.each([640, 1280])('closing lines and three legendary rewards at %i px', async (width) => {
  const height = (width * 9) / 16;
  await page.viewport(width, height);
  const canvas = document.createElement('canvas');
  const host = document.createElement('div');
  document.body.append(canvas, host);
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  renderer.setSize(width, height);
  const scene = new THREE.Scene();
  const rig = createCameraRig(width / height, { testMode: true });
  rig.snap(0, 0);
  rig.camera.updateMatrixWorld();
  const sim = createSim({ seed: 7, scene: 'reference' });
  enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: true });
  const layer = new WorldTextLayer(4);
  scene.add(layer.group);
  const store = createHudStore();
  const pickupDrop = vi.fn();
  const hud = createHud(host, store, {
    pickupDrop,
    command: vi.fn(),
    flow: vi.fn(),
    openStation: vi.fn(),
    toggleInventory: vi.fn(),
    settings: vi.fn(),
    uiSound: vi.fn(),
  });
  try {
    const rt = finaleRuntime(sim);
    if (!rt) throw new Error('missing finale');
    rt.finale.ending = 'renewal';
    const names = ['Shock Baton', 'Sonic Cannon', 'Rebar Halberd'];
    store.setState((s) => ({
      flow: 'playing',
      scene: 'foundry',
      map: { ...s.map, finale: true },
      conversation: { lines: [{ speaker: 'k04', line: 'RENEWED' }], choices: [] },
      loot: names.map((name, id) => ({
        id: id + 1,
        x: width / 2,
        y: height / 2,
        worldX: 0,
        worldZ: 0,
        name,
        tier: 5,
      })),
    }));
    layer.spawn('SECTOR BOSS NEUTRALIZED', 0, 2.2, 0, 'boss', 0, 0.5);
    for (const _name of names) layer.spawnLootDrop(5, 0, 0, 0, 0.5);
    const render = async (time: number) => {
      layer.update(time, sim);
      await new Promise(requestAnimationFrame);
      renderer.render(scene, rig.camera);
    };
    await render(12);
    expect(layer.group.children[0]?.visible).toBe(false);
    const labels = host.querySelector<HTMLElement>('.loot-labels');
    expect.soft(labels?.checkVisibility()).toBe(false);
    rt.scene = 'told';
    store.setState({ conversation: null });
    await render(12.14);
    const rows = bannerRows(canvas);
    expect.soft(rows.map((r) => r.victory)).toEqual([false, false, false, true]);
    if (shots) await page.screenshot({ path: `${shots}/rewards-${width}.png` });
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('.loot:not([hidden])')];
    expect(buttons).toHaveLength(3);
    const boxes = buttons.map((b) => b.getBoundingClientRect());
    for (const [i, button] of buttons.entries()) {
      const box = button.getBoundingClientRect();
      expect.soft(box.top).toBeGreaterThan(rows.at(-1)?.bottom ?? height);
      expect.soft(box.right).toBeLessThanOrEqual(width);
      expect.soft(box.bottom).toBeLessThanOrEqual(height);
      expect
        .soft(button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)))
        .toBe(true);
      for (const other of boxes.slice(i + 1))
        expect
          .soft(
            box.bottom <= other.top ||
              other.bottom <= box.top ||
              box.right <= other.left ||
              other.right <= box.left,
          )
          .toBe(true);
      button.click();
    }
    expect(pickupDrop.mock.calls).toEqual([
      [1, 0, 0],
      [2, 0, 0],
      [3, 0, 0],
    ]);
    for (const time of [12.26, 12.6, 13]) {
      await render(time);
      const later = bannerRows(canvas);
      expect
        .soft(
          later.map((r) => r.victory),
          String(time),
        )
        .toEqual([false, false, false, true]);
      expect.soft(later.at(-1)?.bottom ?? height).toBeLessThan(boxes[0]?.top ?? 0);
    }
    store.setState((s) => ({ dots: [{ kind: 'enemy', x: s.me.x, z: s.me.z }] }));
    for (const button of buttons) {
      const box = button.getBoundingClientRect();
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))).toBe(
        true,
      );
    }
    layer.clear();
    store.setState((s) => ({ map: { ...s.map, finale: false }, loot: [] }));
    await render(13.1);
    expect(layer.group.children[0]?.visible).toBe(false);
    expect(labels?.classList.contains('finale-rewards')).toBe(false);
    expect(host.querySelectorAll('.loot:not([hidden])')).toHaveLength(0);
  } finally {
    hud.dispose();
    layer.dispose();
    rig.dispose();
    destroySim(sim);
    renderer.dispose();
    canvas.remove();
    host.remove();
  }
});

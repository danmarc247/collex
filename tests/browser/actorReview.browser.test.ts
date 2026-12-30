/** Every registered figure as the game draws it: its clips, its feet and, on demand, its pictures. */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { mountActorReviewTab } from '../../src/game/hud/debug/actorReviewTab';
import { createReviewFigure } from '../../src/game/view/actorReview/figure';
import { slideLimit } from '../../src/game/view/actorReview/footSlide';
import { REVIEW_MODELS } from '../../src/game/view/actorReview/registry';
import { walks } from '../../src/game/view/actorReview/verdict';

const shots = import.meta.env.VITE_REVIEW_SHOTS;

// openspec: enemy-mesh-quality, "Measured sliding" and "Required clips".
test.each(REVIEW_MODELS.map((m) => [m.id, m] as const))(
  '%s keeps its feet and has its clips',
  async (_, model) => {
    const figure = await createReviewFigure(model);
    try {
      expect(figure.missing).toEqual([]);
      const slide = figure.slide();
      if (!walks(model)) expect(slide).toBeNull();
      else {
        console.info(`${model.id}: slide ${slide?.toFixed(3)} of ${slideLimit(model.height).toFixed(3)} m`);
        expect(slide).toBeLessThanOrEqual(slideLimit(model.height));
      }
    } finally {
      figure.dispose();
    }
  },
);

test('the MODELS tab lists every model once, checks it and plays its clips in three panes', async () => {
  await page.viewport(1280, 900);
  const log = vi.fn();
  const host = document.createElement('div');
  host.className = 'hud';
  const tab = mountActorReviewTab({ log });
  host.append(tab.el);
  document.body.append(host);
  try {
    const rows = [...host.querySelectorAll<HTMLElement>('[data-model]')];
    expect(rows.map((r) => r.dataset.model)).toEqual(REVIEW_MODELS.map((m) => m.id));
    const text = (id: string) => host.querySelector(`[data-testid=${id}]`)?.textContent;
    await vi.waitFor(() => expect(text('dbg-models-status')).toBe(`${rows.length} MODELS, 0 FAILED`), {
      timeout: 60_000,
      interval: 200,
    });
    expect(rows.filter((r) => !r.textContent?.includes('PASS'))).toEqual([]);
    const shown = REVIEW_MODELS[0]?.id.replaceAll('_', ' ').toUpperCase();
    expect(text('dbg-models-title')).toContain(`${shown} //`);
    const boss = REVIEW_MODELS.find((m) => m.body.type === 'boss');
    host.querySelector<HTMLButtonElement>(`[data-model=${boss?.id}] button`)?.click();
    const name = boss?.id.replaceAll('_', ' ').toUpperCase();
    await vi.waitFor(() => expect(text('dbg-models-title')).toContain(`${name} //`), { timeout: 10_000 });
    expect(host.querySelector('[data-act=Death_A]')).toBeTruthy();
    const held = host.querySelector<HTMLButtonElement>('[data-act=Attack]');
    held?.click();
    expect(held?.getAttribute('aria-pressed')).toBe('true');
    expect(log).not.toHaveBeenCalled();
    if (shots) await page.screenshot({ element: tab.el, path: `${shots}/_tab.png` });
  } finally {
    tab.dispose?.();
    host.remove();
  }
}, 90_000);

const W = 260;
const H = 300;
let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  if (!shots) return;
  const canvas = document.createElement('canvas');
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true, antialias: true });
  await renderer.init();
  renderer.setSize(W, H, false);
});
afterAll(() => renderer?.dispose());

test.skipIf(!shots).each(REVIEW_MODELS.map((m) => [m.id, m] as const))('picture of %s', async (_, model) => {
  const acts = [
    'move',
    ...(model.clips.includes('Attack') ? ['Attack', 'Death_A'] : model.clips.slice(1, 2)),
  ];
  const cells: [string, number, number][] = [
    ['move', 0.6, 0.6],
    ['move', 0.75, 0.6],
    ['move', 0.9, Math.PI / 2],
    ['move', 1.05, Math.PI / 2],
    [acts[1] ?? 'move', 0.9, 0.6],
    [acts[2] ?? acts[1] ?? 'move', 1.6, Math.PI - 0.6],
  ];
  await page.viewport(W * 6 + 20, H + 40);
  const sheet = document.createElement('canvas');
  sheet.width = W * 6;
  sheet.height = H;
  document.body.append(sheet);
  const strip = sheet.getContext('2d') as CanvasRenderingContext2D;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2a3036);
  const key = new THREE.DirectionalLight(0xfff0da, 3.8);
  key.position.set(3, 5, 4);
  const rim = new THREE.DirectionalLight(0x89d7ff, 2.5);
  rim.position.set(-4, 3, -4);
  scene.add(
    key,
    rim,
    new THREE.HemisphereLight(0xbcc8d8, 0x30343c, 1.6),
    new THREE.GridHelper(8, 16, 0x607583, 0x46535b),
  );
  const figure = await createReviewFigure(model);
  scene.add(figure.root);
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 60);
  try {
    for (const [i, [act, at, yaw]] of cells.entries()) {
      figure.play(act);
      for (let t = 0; t < at; t += 1 / 60) figure.update(1 / 60);
      const far = model.height * 2.5;
      camera.position.set(Math.sin(yaw) * far, model.height * 1.1, Math.cos(yaw) * far);
      camera.lookAt(0, model.height * 0.5, 0);
      await new Promise(requestAnimationFrame);
      renderer.render(scene, camera);
      strip.drawImage(renderer.domElement as HTMLCanvasElement, i * W, 0);
      strip.fillStyle = '#fff';
      strip.font = '13px monospace';
      strip.fillText(i === 0 ? model.id : act, i * W + 8, 18);
    }
    await page.screenshot({ element: sheet, path: `${shots}/${model.id}.png` });
  } finally {
    figure.dispose();
    sheet.remove();
  }
});

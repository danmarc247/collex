/** The three REVIEW jumps in the running game: the call reaches the HUD and the floor, calm or not. */
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { applyLook } from '../../src/engine/look';
import { loadViews } from '../../src/game/boot/registry';
import { reviews } from '../../src/game/contracts/reviews';
import { createGame } from '../../src/game/game';
import type { Game } from '../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';
import { ensureBuiltInSectorsRegistered } from '../../src/sim/sectors/registerBuiltInSectors';
import { readPartnerCall } from '../../src/sim/systems/relayPartners';
import type { Sim } from '../../src/sim/world/sim';

test.each([
  ['partner-kroll', false],
  ['partner-solis', false],
  ['partner-pell', true],
] as const)('%s, calm: %s', async (id, calm) => {
  await page.viewport(1280, 720);
  ensureBuiltInSectorsRegistered();
  const review = reviews.find((r) => r.id === id);
  if (!review) throw new Error(id);
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:1280px;height:720px';
  const hudRoot = document.createElement('div');
  hudRoot.style.cssText = 'position:fixed;inset:0';
  document.body.append(canvas, hudRoot);
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  const faults: unknown[] = [];
  let game: Game | undefined;
  try {
    await renderer.init();
    applyLook(renderer);
    const views = await loadViews({ warn: (name, reason) => faults.push([name, reason]) });
    let sim!: Sim;
    views.push((_, world) => {
      sim = world;
      return { update() {}, dispose() {} };
    });
    game = await createGame({
      canvas,
      hudRoot,
      renderer,
      backend: 'webgl2',
      testMode: true,
      review,
      scene: review.scene,
      seed: 7,
      settings: { ...DEFAULT_SETTINGS, reducedMotion: calm, reduceFlashing: calm },
      rawSave: undefined,
      modules: { audio: null, narrator: null, views },
      showFps: false,
      quality: 'low',
      onFatal: (reason) => faults.push(reason),
    });
    await game.frame();
    for (let i = 0; i < 100 && !readPartnerCall(sim); i++) game.step(6);
    expect(readPartnerCall(sim)?.operator).toBe(id.replace('partner-', ''));
    for (let i = 0; i < 3; i++) await game.frame();
    const chip = hudRoot.querySelector<HTMLElement>('[data-testid=partner-chip]');
    expect(chip?.checkVisibility()).toBe(true);
    expect(chip?.textContent).toMatch(/[A-Z]{4}/);
    // Software frames can take longer than the line stays, so its words are checked and not its visibility.
    const line = hudRoot.querySelector('[data-testid=partner-line]');
    expect(line?.textContent).toMatch(/^(VESPER KROLL|DR\. MAREN SOLIS|PELL HARGREAVE)./);
    const shots: string | undefined = import.meta.env.VITE_SHOTS;
    if (shots) await page.screenshot({ path: `${shots}/${id}.png` });
    expect(faults).toEqual([]);
  } finally {
    game?.dispose();
    renderer.dispose();
    canvas.remove();
    hudRoot.remove();
  }
});

/** Specs sector-signature-relics and signature-tradeoffs on WebGL 2: every relic leaves its mark in the scene. */
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { applyLook, createPipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { createCameraRig } from '../../src/game/camera';
import { createActorsView } from '../../src/game/view/actors';
import { createLevelView } from '../../src/game/view/level';
import type { ViewContext } from '../../src/game/view/types';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { SIGNATURE_RELICS } from '../../src/sim/items/signatureRelics.data';
import { spawnEnemy } from '../../src/sim/systems/combat';
import type { SimEvent } from '../../src/sim/world/events';
import { Decoy, Player, Position } from '../../src/sim/world/traits';

const W = 640;
const H = 360;
const COLUMNS = 4;
const ROWS = 4;
const shots = import.meta.env.VITE_REVIEW_SHOTS;
type RelicEvent = Extract<SimEvent, { type: 'relic' }>;

/** Radius and length as the simulation sends them. */
const SIZE: Partial<Record<RelicEvent['effect'], { radius: number; line?: number }>> = {
  clean_acquittal: { radius: 0.9 },
  opposite_poles: { radius: 0.8, line: 3 },
  overflow_valve: { radius: 0.8, line: 3.5 },
  uv_reserve: { radius: 0.6, line: 6 },
  three_party_accord: { radius: 1.6 },
  return_angle: { radius: 0.4 },
  blank_allowance: { radius: 6 },
  plotted_course: { radius: 0.8, line: 4 },
  frost_escrow: { radius: 0.7 },
  borrowed_skin: { radius: 1.6 },
  negative_space: { radius: 5 },
  fault_memory: { radius: 3 },
  dead_channel: { radius: 0.5, line: 5 },
};

function changed(a: ImageData, b: ImageData): number {
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4)
    if ([0, 1, 2].some((c) => Math.abs((a.data[i + c] as number) - (b.data[i + c] as number)) > 12)) n++;
  return n;
}

test.each([false, true])(
  'each relic draws its mark, reduced motion %s',
  async (reducedMotion) => {
    await page.viewport(W * COLUMNS, H * ROWS);
    const renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL: true });
    await renderer.init();
    renderer.setSize(W, H);
    applyLook(renderer);
    const scene = new THREE.Scene();
    const rig = createCameraRig(W / H, { testMode: true });
    const quality = QUALITY.mid;
    const ctx: ViewContext = { scene, renderer, quality, camera: rig.camera, testMode: true, reducedMotion };
    const sim = createSim({ scene: 'reference', seed: 7 }) as SimInternal;
    sim.level.tilesetId = 'corroded_noir';
    const focus = { x: 12, z: 12 };
    sim.world.queryFirst(Player, Position)?.set(Position, focus);
    for (const x of [14, 17])
      spawnEnemy(sim, 'standin', x, 12, { pack: 5, elite: false, level: 1, awake: true, guard: false });
    const pipeline = createPipeline(renderer, scene, rig.camera, quality);
    const level = createLevelView(ctx, sim);
    const actors = createActorsView(ctx, sim);
    const sheet = document.createElement('canvas');
    sheet.width = W * COLUMNS;
    sheet.height = H * ROWS;
    const g = sheet.getContext('2d', { willReadFrequently: true });
    if (!g) throw new Error('Missing capture canvas');
    document.body.append(sheet);
    try {
      await Promise.all([level.ready, actors.ready, actors.prepare(sim)]);
      rig.snap(focus.x, focus.z);
      let last = 0;
      const draw = async (time: number, events: readonly SimEvent[], left: number, top: number) => {
        const dt = time - last;
        last = time;
        const frame = { focus, alpha: 1, time, tick: 60, dt, azimuth: rig.azimuth };
        level.update(sim, events, frame);
        actors.update(sim, events, frame);
        await new Promise(requestAnimationFrame);
        pipeline.render();
        g.drawImage(renderer.domElement, left, top);
        return g.getImageData(left, top, W, H);
      };
      await draw(1, [], 0, 0);
      const later = [
        ...SIGNATURE_RELICS.slice(6),
        ...SIGNATURE_RELICS.filter((r) => r.effect === 'dead_channel'),
      ];
      expect(later).toHaveLength(13);
      const spot = (i: number) => [(i % COLUMNS) * W, Math.floor(i / COLUMNS) * H, 10 * (i + 1)] as const;
      const label = (text: string, left: number, top: number) => {
        g.fillStyle = '#e9e3cf';
        g.font = '16px monospace';
        g.fillText(text, left + 12, top + 24);
      };
      for (const [i, { effect, name }] of later.entries()) {
        const size = SIZE[effect];
        if (!size) throw new Error(effect);
        const [left, top, at] = spot(i);
        const from = size.line ? { x: 14, z: 12 } : focus;
        const line = size.line ? { line: { x: from.x + size.line, z: from.z } } : {};
        const bare = await draw(at, [], left, top);
        const event: RelicEvent = { type: 'relic', effect, ...from, radius: size.radius, ...line };
        await draw(at + 0.02, [event], left, top);
        const marked = await draw(at + 0.14, [], left, top);
        expect(changed(bare, marked), effect).toBeGreaterThan(150);
        label(name, left, top);
      }
      // The decoys of a dodge: one without ailments, then one that carries all four.
      const place = { x: 9, z: 12 };
      const screen = new THREE.Vector3(place.x, 1.1, place.z).project(rig.camera);
      const [px, py] = [((screen.x + 1) / 2) * W, ((1 - screen.y) / 2) * H];
      for (const [n, ailments] of [0, 15].entries()) {
        const [left, top, at] = spot(later.length + n);
        // Only the patch around the decoy: rain and poses change pixels elsewhere.
        const patch = () => g.getImageData(left + px - 40, top + py - 50, 80, 100);
        await draw(at, [], left, top);
        const bare = patch();
        await draw(at + 0.1, [], left, top);
        const noise = changed(bare, patch());
        const decoy = sim.world.spawn(Decoy({ steps: 600, ailments }), Position(place));
        await draw(at + 0.2, [], left, top);
        const shown = changed(bare, patch());
        expect(shown, `decoy ${ailments}`).toBeGreaterThan(noise + 300);
        decoy.destroy();
        label(ailments ? 'Contagious Decoy Coat, four ailments' : 'Plain decoy', left, top);
      }
      if (shots)
        await page.screenshot({
          path: `${shots}/${reducedMotion ? 'reduced-motion' : 'marks'}.png`,
          element: sheet,
        });
    } finally {
      sheet.remove();
      actors.dispose();
      level.dispose();
      destroySim(sim);
      rig.dispose();
      renderer.dispose();
    }
  },
  120_000,
);

/** Specs skill-kinds, floodlight-strobe and pole-cannon-ring on WebGL 2: every mark shows in the scene. */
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
import { createSkillLoadout, SKILL_DEFS } from '../../src/sim/systems/skills';
import { beginLasting, clearLasting } from '../../src/sim/systems/skills/lasting';
import { STROBE, WEAPONS } from '../../src/sim/tuning';
import type { SimEvent } from '../../src/sim/world/events';
import { Player, Position, PrevPosition } from '../../src/sim/world/traits';

const W = 640;
const H = 360;
const shots = import.meta.env.VITE_REVIEW_SHOTS;
const SKILLS = ['rail_lock', 'return_policy', 'slurry_trench', 'capacitor_overdrive'] as const;

/** One flag per pixel that differs. */
const changed = (a: ImageData, b: ImageData): boolean[] =>
  Array.from({ length: W * H }, (_, p) =>
    [0, 1, 2].some((c) => Math.abs((a.data[p * 4 + c] as number) - (b.data[p * 4 + c] as number)) > 12),
  );
const count = (mask: readonly boolean[]) => mask.filter(Boolean).length;

test.each([false, true])(
  'each skill, the light cone and the ring draw their mark, reduced motion %s',
  async (reducedMotion) => {
    await page.viewport(W * 3, H * 2);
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
    const hero = sim.world.queryFirst(Player, Position);
    hero?.set(Position, focus);
    hero?.set(PrevPosition, focus);
    const pipeline = createPipeline(renderer, scene, rig.camera, quality);
    const level = createLevelView(ctx, sim);
    const actors = createActorsView(ctx, sim);
    const sheet = document.createElement('canvas');
    sheet.width = W * 3;
    sheet.height = H * 2;
    const g = sheet.getContext('2d', { willReadFrequently: true });
    if (!g) throw new Error('Missing capture canvas');
    document.body.append(sheet);
    try {
      await Promise.all([level.ready, actors.ready, actors.prepare(sim)]);
      rig.snap(focus.x, focus.z);
      let last = 0;
      const draw = async (time: number, events: readonly SimEvent[], cell: number) => {
        const [left, top] = [(cell % 3) * W, Math.floor(cell / 3) * H];
        const frame = { focus, alpha: 1, time, tick: 60, dt: time - last, azimuth: rig.azimuth };
        last = time;
        level.update(sim, events, frame);
        actors.update(sim, events, frame);
        await new Promise(requestAnimationFrame);
        pipeline.render();
        g.drawImage(renderer.domElement, left, top);
        return g.getImageData(left, top, W, H);
      };
      const label = (text: string, cell: number) => {
        g.fillStyle = '#e9e3cf';
        g.font = '16px monospace';
        g.fillText(text, (cell % 3) * W + 12, Math.floor(cell / 3) * H + 24);
      };
      await draw(1, [], 0);

      const masks: boolean[][] = [];
      for (const [i, id] of SKILLS.entries()) {
        const def = SKILL_DEFS[id];
        const bare = await draw(10 * (i + 1), [], i);
        beginLasting(sim, { ...createSkillLoadout(), castDistance: 0 }, 0, { ...def, paint: 0 }, 1);
        const mask = changed(bare, await draw(10 * (i + 1) + 0.01, [], i));
        clearLasting(sim);
        expect(count(mask), id).toBeGreaterThan(150);
        for (const [j, other] of masks.entries())
          expect(count(mask.map((on, p) => on !== other[p])), `${id} and ${SKILLS[j]}`).toBeGreaterThan(150);
        masks.push(mask);
        label(def.name, i);
      }

      const at = { x: focus.x, z: focus.z, angle: Math.PI / 2 };
      const cone: SimEvent = {
        type: 'heroEffect',
        effect: 'strobe',
        ...at,
        radius: STROBE.range,
        arc: STROBE.arc,
      };
      const swing: SimEvent = {
        type: 'swing',
        entity: -1,
        weapon: 'halberd',
        ...at,
        arc: Math.PI * 2,
        range: WEAPONS.halberd.range[2],
      };
      for (const [i, [name, event, after]] of (
        [
          ['Light cone', cone, reducedMotion ? 0.3 : 0.05],
          // The swing trail is gone by then, the ring is not.
          ['Full-circle ring', swing, 0.3],
        ] as const
      ).entries()) {
        const cell = 4 + i;
        const bare = await draw(60 + 10 * i, [], cell);
        await draw(60 + 10 * i + 0.01, [event], cell);
        const mask = changed(bare, await draw(60 + 10 * i + 0.01 + after, [], cell));
        expect(count(mask), name).toBeGreaterThan(150);
        label(name, cell);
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

import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { applyLook, createPipeline } from '../../src/engine/look';
import { BREAK_KINDS, createPictureBreak } from '../../src/engine/pictureBreak';
import { QUALITY } from '../../src/engine/quality';

const SIZE = 128;

/** A picture with shapes in all four quarters, drawn through the real picture chain. */
test.each([
  ['mid', true],
  ['ultra', true],
  ['ultra', false],
] as const)(
  'seven disturbances on %s, WebGL 2 %s: different, in every quarter, never brighter, gone afterwards',
  async (tier, forceWebGL) => {
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL });
    await renderer.init();
    renderer.setSize(SIZE, SIZE);
    applyLook(renderer);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0.1, 0.12, 0.16);
    const geo = new THREE.PlaneGeometry(0.16, 0.16);
    const mat = new THREE.MeshBasicNodeMaterial({ color: 0xc0c8d0 });
    for (let i = 0; i < 25; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(((i % 5) - 2) * 0.4, (Math.floor(i / 5) - 2) * 0.4, 0);
      scene.add(m);
    }
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 2;
    const read = document.createElement('canvas');
    read.width = read.height = SIZE;
    const g = read.getContext('2d', { willReadFrequently: true });
    if (!g) throw Error('No canvas');
    const pipeline = createPipeline(renderer, scene, camera, { ...QUALITY[tier], grain: false });
    const picture = createPictureBreak();
    pipeline.controls.pictureBreak = picture.frame;
    pipeline.controls.tornColor = 0xe6e8ec;
    const shoot = async (): Promise<Uint8ClampedArray> => {
      await new Promise(requestAnimationFrame);
      renderer.info.reset();
      pipeline.render();
      g.drawImage(canvas, 0, 0);
      return g.getImageData(0, 0, SIZE, SIZE).data;
    };
    const mean = (d: Uint8ClampedArray) =>
      d.reduce((s, v, i) => (i % 4 === 3 ? s : s + v), 0) / (SIZE * SIZE * 3);
    /** Share of pixels that differ, one number per quarter. */
    const moved = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
      const n = [0, 0, 0, 0];
      for (let i = 0; i < a.length; i += 4) {
        const x = (i / 4) % SIZE;
        const y = Math.floor(i / 4 / SIZE);
        const q = (x < SIZE / 2 ? 0 : 1) + (y < SIZE / 2 ? 0 : 2);
        if (Math.abs((a[i] ?? 0) - (b[i] ?? 0)) > 24) n[q] = (n[q] ?? 0) + 1;
      }
      return n.map((v) => v / (SIZE * SIZE * 0.25));
    };
    try {
      const rest = await shoot();
      const calls = renderer.info.render.drawCalls;
      const pictures: Uint8ClampedArray[] = [];
      let now = 0;
      for (const kind of BREAK_KINDS) {
        now += 4;
        expect(picture.start(kind, now)).toBe(true);
        // Scenario: Seven kinds
        picture.update(now + 0.08, 1, false);
        const at = await shoot();
        for (const [q, share] of moved(rest, at).entries())
          expect(share, `${kind}, quarter ${q}`).toBeGreaterThan(0.01);
        for (const [i, other] of pictures.entries())
          expect(Math.max(...moved(other, at)), `${kind} and ${BREAK_KINDS[i]}`).toBeGreaterThan(0.04);
        pictures.push(at);
        // Scenario: No flash
        for (const age of [0, 0.05, 0.1, 0.2, 0.4]) {
          picture.update(now + age, 1, false);
          expect(Math.abs(mean(await shoot()) - mean(rest)), `${kind} at ${age}`).toBeLessThan(25.5);
        }
        // Scenario: Length
        picture.update(now + 1.01, 1, false);
        // Scenario: At rest
        expect(await shoot()).toEqual(rest);
        expect(renderer.info.render.drawCalls).toBe(calls);
      }
      // Scenario: Calm settings
      picture.start('melee', now + 4);
      picture.update(now + 4, 1, true);
      const rim = await shoot();
      picture.update(now + 4.2, 1, true);
      expect(await shoot()).toEqual(rim);
      let inside = 0;
      for (let y = 8; y < SIZE - 8; y++)
        for (let x = 8; x < SIZE - 8; x++) {
          const i = (y * SIZE + x) * 4;
          inside = Math.max(inside, Math.abs((rim[i] ?? 0) - (rest[i] ?? 0)));
        }
      expect(inside).toBeLessThan(6);
      expect(Math.max(...moved(rest, rim))).toBeGreaterThan(0.001);
    } finally {
      pipeline.dispose();
      geo.dispose();
      mat.dispose();
      renderer.dispose();
    }
  },
);

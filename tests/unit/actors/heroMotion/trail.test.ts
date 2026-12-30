import { readFile } from 'node:fs/promises';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { heroGeometry } from '../../../../src/game/view/actors/heroFile';
import { HeroTrail } from '../../../../src/game/view/actors/heroMotion/trail';
import { DRAWN_BONES } from '../../../../src/game/view/actors/heroStance';
import { heroPuppet } from '../../fixtures/heroPuppet';

const dressed = async (calm = false) => {
  const p = await heroPuppet('halberd', { calm });
  const bytes = new Uint8Array(await readFile('public/assets/characters/hero/k04.glb')).buffer;
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, '');
  let mesh: THREE.Mesh | undefined;
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) mesh = o;
  });
  const geometry = heroGeometry((mesh as THREE.Mesh).geometry);
  const skin = geometry.getAttribute('skinIndex');
  const bone = DRAWN_BONES.map((name) => p.hero.i(name));
  for (let i = 0; i < skin.count * 4; i++) skin.array[i] = bone[skin.array[i] as number] as number;
  p.motion.trail = new HeroTrail(geometry, p.hero);
  const place = geometry.getAttribute('position');
  const rest = Float32Array.from(place.array);
  /** The farthest any corner is from its place in the drawing pose. */
  const off = () => {
    let most = 0;
    for (let i = 0; i < rest.length; i += 3)
      most = Math.max(
        most,
        Math.hypot(...[0, 1, 2].map((k) => (place.array[i + k] as number) - (rest[i + k] as number))),
      );
    return most;
  };
  return { p, off, groups: p.motion.trail.groups };
};

describe('Parts that hang trail behind', () => {
  // Scenario: Antennas trail
  it('antennas, hoses and pack leave their place and return to it', async () => {
    const { p, off, groups } = await dressed();
    for (const g of groups) expect(g.corners.length).toBeGreaterThan(8);
    let most = 0;
    const see = () => {
      most = Math.max(most, off());
    };
    p.hold({ z: 1 }, 40, see).hold({}, 30, see);
    expect(most).toBeGreaterThan(0.02);
    expect(most).toBeLessThanOrEqual(0.1101);
    p.hold({}, 120);
    expect(off()).toBeLessThan(0.008);
  });

  it('with reduced motion they do not move', async () => {
    const { p, off } = await dressed(true);
    p.hold({ z: 1 }, 40).hold({}, 10);
    expect(off()).toBe(0);
  });
});

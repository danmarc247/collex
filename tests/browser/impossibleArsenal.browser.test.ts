/** openspec: impossible-arsenal, on the WebGL 2 fallback: the real files come into the hand and move. */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { CASTS } from '../../src/game/contracts/impossibleArmour';
import { READY } from '../../src/game/contracts/impossibleArsenal';
import { WeaponHolder } from '../../src/game/view/actors/arsenal/impossible/holder';
import { figureMaker, releaseImpossible } from '../../src/game/view/actors/arsenal/impossible/models';
import { warmImpossible } from '../../src/game/view/actors/arsenal/impossible/warm';
import { standingWearer } from '../../src/game/view/actors/arsenal/impossible/wearers';
import { WornCast } from '../../src/game/view/actors/arsenal/impossible/worn';
import { setInkTier } from '../../src/game/view/ink/look';

let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ canvas: document.createElement('canvas'), forceWebGL: true });
  await renderer.init();
  renderer.setSize(192, 192, false);
});
afterAll(() => renderer.dispose());

test('every finished model replaces the one of its class, moves by game time and leaves nothing behind', async () => {
  setInkTier('mid');
  const errors = vi.spyOn(console, 'error');
  const warnings = vi.spyOn(console, 'warn');
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 3));
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 20);
  camera.position.set(0.4, 0.6, 3);
  camera.lookAt(0.2, 0.4, 0);
  const target = new THREE.RenderTarget(192, 192);
  const picture = async () => {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    return new Uint8Array(await renderer.readRenderTargetPixelsAsync(target, 0, 0, 192, 192));
  };
  const differing = (a: Uint8Array, b: Uint8Array) => {
    let n = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs((a[i] ?? 0) - (b[i] ?? 0)) > 6) n++;
    return n;
  };
  const warm = warmImpossible(scene);
  const slot = new THREE.Group();
  const anchor = new THREE.Mesh();
  slot.add(anchor);
  scene.add(slot);
  const sent: THREE.Texture[] = [];
  const holder = new WeaponHolder(
    figureMaker((t) => {
      renderer.initTexture(t);
      sent.push(t);
    }),
  );
  anchor.material = new THREE.MeshBasicNodeMaterial({ visible: false });
  const empty = await picture();
  for (const id of READY) {
    sent.length = 0;
    holder.hold(anchor, id, 0);
    // The model of the class is there until the file has come and its three maps lie on the card, one per picture.
    expect(anchor.visible).toBe(true);
    await vi.waitFor(() => expect(holder.hold(anchor, id, 0)).toBe(true), { timeout: 15000, interval: 20 });
    expect(anchor.visible).toBe(false);
    expect(sent).toHaveLength(3);
    const still = await picture();
    expect(differing(still, empty)).toBeGreaterThan(400);
    holder.hold(anchor, id, 2.6);
    expect(differing(await picture(), still)).toBeGreaterThan(5);
    holder.hold(anchor, id, null);
  }
  holder.dispose();
  // The armour: each piece shows its own plates only, from the same material.
  camera.position.set(1.6, 1.8, -3.4);
  camera.lookAt(0, 0.95, 0);
  const bare = await picture();
  const wearer = standingWearer(slot);
  const cast = new WornCast(figureMaker());
  for (const model of CASTS) {
    const all = new Map((['head', 'chest', 'gloves', 'boots'] as const).map((k) => [k, model as string]));
    await vi.waitFor(() => expect(cast.wear(wearer, all, null, 0)).toBe(true), {
      timeout: 15000,
      interval: 20,
    });
    expect(slot.getObjectByName(`impossible_${model}`)).toBeDefined();
    const whole = differing(await picture(), bare);
    cast.wear(wearer, new Map([['head', model]]), null, 0);
    const one = differing(await picture(), bare);
    expect(one).toBeGreaterThan(60);
    expect(whole).toBeGreaterThan(one * 3);
    cast.wear(null, all, null, 0);
  }
  cast.dispose();
  expect(differing(await picture(), bare)).toBe(0);
  camera.position.set(0.4, 0.6, 3);
  camera.lookAt(0.2, 0.4, 0);
  releaseImpossible();
  warm.dispose();
  expect(slot.children).toEqual([anchor]);
  expect(differing(await picture(), empty)).toBe(0);
  expect(errors).not.toHaveBeenCalled();
  expect(warnings).not.toHaveBeenCalled();
  target.dispose();
});

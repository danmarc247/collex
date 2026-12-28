/**
 * Shader warm-up: compiles what a scene can show, not only what it shows right now. Effects wait
 * hidden in the scene until combat needs them; without this each one compiles, and stalls the
 * game, the first time it appears.
 */
import type * as THREE from 'three/webgpu';

const NEVER_DRAWN = 'neverDrawn';

/**
 * Hides an object that only carries something else (a skeleton, say) and keeps it out of the warm-up:
 * no shaders are compiled for it, and it is not drawn while the level loads. `false` shows it again.
 */
export function setNeverDrawn(o: THREE.Object3D, never: boolean): void {
  o.visible = !never;
  o.userData[NEVER_DRAWN] = never;
}

function spriteWarmCount(sprite: THREE.Sprite): number {
  let cap = 0;
  const attrs = sprite.geometry?.attributes;
  if (attrs) {
    for (const key in attrs) {
      const attr = attrs[key] as THREE.InstancedBufferAttribute | undefined;
      if (attr?.isInstancedBufferAttribute) {
        cap = cap === 0 ? attr.count : Math.min(cap, attr.count);
      }
    }
  }
  // RenderObject.getCacheKey() splits on `object.count > 1`, so warm multi-slot instanced sprites
  // with count 2 whenever buffer capacity allows.
  return cap >= 2 ? 2 : 1;
}

/**
 * Makes every drawable object in the scene visible to the compiler. Returns a function that puts
 * everything back. Lights keep their state: a different set of lights is a different shader.
 */
export function revealForWarmup(scene: THREE.Object3D): () => void {
  const undo: (() => void)[] = [];
  const visit = (o: THREE.Object3D): void => {
    if ((o as THREE.Light).isLight || o.userData[NEVER_DRAWN] === true) return;
    const { visible, frustumCulled } = o;
    const mesh = o as THREE.InstancedMesh & { isBatchedMesh?: boolean };
    const sprite = o as THREE.Sprite;
    const count = mesh.isInstancedMesh ? mesh.count : sprite.isSprite ? sprite.count : -1;
    // Level chunks outside the starting view use a zero camera mask, independently of
    // frustumCulled. Include them in compilation without changing dedicated render layers.
    const masked = mesh.isMesh && o.layers.mask === 0;
    if (!visible || frustumCulled || count === 0 || masked) {
      undo.push(() => {
        if (masked) o.layers.disableAll();
        o.visible = visible;
        o.frustumCulled = frustumCulled;
        if (count === 0) {
          if (mesh.isInstancedMesh) mesh.count = 0;
          else if (sprite.isSprite) sprite.count = 0;
        }
      });
      if (masked) o.layers.enable(0);
      o.visible = true;
      o.frustumCulled = false;
      if (count === 0) {
        if (mesh.isInstancedMesh) mesh.count = 1;
        else if (sprite.isSprite) sprite.count = spriteWarmCount(sprite);
      }
    }
    for (const c of o.children) visit(c);
  };
  visit(scene);
  return () => {
    for (const f of undo) f();
  };
}
